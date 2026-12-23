#!/usr/bin/env python
"""make_mesh.py - atomic coordinates (mmCIF/PDB) -> lightweight coloured surface mesh (GLB).

Pipeline
  1. read structure with gemmi (optionally build a biological assembly, select chains,
     drop hydrogens/waters/ligands)
  2. splat heavy atoms onto a regular grid and blur with a Gaussian whose width follows a
     chosen "display resolution" (Chimera molmap convention: sigma = 0.225 * resolution)
  3. pick the iso-level automatically so the enclosed volume matches the molecular volume
     estimated from the atoms (protein 1.21 A^3/Da, nucleic acid ~0.91 A^3/Da), times
     --volume-factor
  4. marching cubes (scikit-image), drop tiny floating fragments
  5. quadric decimation (fast-simplification) to a target triangle count
  6. colour each vertex by the group (chain / entity / molecule type) of the nearest atom
  7. write GLB (trimesh), one node per group if --split, plus a JSON sidecar with
     provenance (PDB id, citation, licence CC0, scale, counts)
  8. optional preview PNG made with a small numpy z-buffer rasteriser (no OpenGL needed)

Units: coordinates are in Angstrom.  --scale converts to output units.  Default 0.001
means 1 A -> 1 mm, i.e. metres at 10,000,000x (1 nm -> 1 cm).  Use --scale 1 to keep A.

Examples
  python make_mesh.py cif/7L7K.cif.gz -o out/spike.glb --res 8 --tris 5000 --color-by chain --png out/spike.png
  python make_mesh.py cif/6Y0G.cif.gz -o out/ribo.glb --res 14 --tris 15000 --color-by type --png out/ribo.png
  python make_mesh.py cif/7P3D.cif.gz -o out/mhc.glb --assembly 1 --res 5 --tris 3000 --split
"""
import argparse, json, os, sys, time, hashlib, colorsys
import numpy as np
import gemmi
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage import measure
import trimesh
import fast_simplification

NUCLEOTIDES = set("A C G U DA DC DG DT DU I DI PSU 1MA 2MG 5MC 7MG M2G OMC OMG OMU H2U 5MU 4AC 1MG 6MZ A2M MA6 UR3 B8N".split())
GLYCANS = set("NAG NDG MAN BMA FUC FUL GAL GLA SIA BGC GLC A2G NGA XYS".split()
              # CHARMM/GLYCAM-style names (as written by CHARMM-GUI; often truncated to 3 chars in PDB)
              + "BGLCNA AGLCNA BGLC BGL AMAN AMA BMAN AFUC AFU BFUC BGAL BGA AGAL ANE5 ANE ANE5AC".split())
PROTEIN_ALIASES = set("HSD HSE HSP HID HIE HIP CYX CYM CYSP ASH GLH LYN".split())  # MD force-field names

TYPE_COLOURS = {            # colour scheme for --color-by type (RGB 0-255)
    "protein": (110, 160, 215),
    "rna": (240, 170, 70),
    "dna": (200, 120, 60),
    "glycan": (120, 200, 110),
    "ligand": (230, 80, 80),
}
# Qualitative palette (Okabe-Ito + extras), cycled for chains/entities
PALETTE = [(230, 159, 0), (86, 180, 233), (0, 158, 115), (240, 228, 66), (0, 114, 178),
           (213, 94, 0), (204, 121, 167), (150, 150, 150), (170, 120, 230), (120, 200, 200),
           (220, 120, 120), (160, 200, 90)]


def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def residue_type(res):
    n = res.name.strip()
    if n in GLYCANS:
        return "glycan"
    if n in PROTEIN_ALIASES:
        return "protein"
    info = gemmi.find_tabulated_residue(n)
    if info is not None:
        if info.is_amino_acid():
            return "protein"
        if info.is_nucleic_acid():
            return "dna" if n.startswith("D") and len(n) == 2 else "rna"
    if n in NUCLEOTIDES:
        return "rna"
    return "ligand"


def load_atoms(path, assembly=None, chains=None, keep_ligands=True, keep_glycans=True, model=0, exclude=()):
    st = gemmi.read_structure(path)
    st.setup_entities()
    meta = {"pdb_id": st.name, "title": (st.info["_struct.title"] if "_struct.title" in st.info else "")}
    if assembly is not None:
        assemblies = {a.name: a for a in st.assemblies}
        a = assemblies.get(str(assembly))
        if a is None:
            sys.exit(f"assembly {assembly} not found; available {list(assemblies)}")
        m = gemmi.make_assembly(a, st[model], gemmi.HowToNameCopiedChain.AddNumber)
    else:
        m = st[model]
    # map subchain -> entity name for colour-by entity
    sub2ent = {}
    for ent in st.entities:
        for sc in ent.subchains:
            sub2ent[sc] = (ent.name, getattr(ent, "full_name", ""))
    chain_set = set(chains.split(",")) if chains else None
    xyz, rtype, chain, entity, vol, rname = [], [], [], [], [], []
    for ch in m:
        base = ch.name.split("-")[0] if assembly is not None else ch.name
        if chain_set and ch.name not in chain_set and base not in chain_set:
            continue
        for res in ch:
            if res.is_water() or res.name in exclude:
                continue
            t = residue_type(res)
            if t == "ligand" and not keep_ligands:
                continue
            if t == "glycan" and not keep_glycans:
                continue
            ent = sub2ent.get(res.subchain, ("?", ""))[0]
            # approx molecular volume per heavy atom (implicit H included)
            v = 14.6 if t in ("rna", "dna") else 17.0
            heavy = [x for x in res if not x.is_hydrogen()]
            if len(heavy) == 1 and heavy[0].name in ("CA", "P"):   # coarse (CA/P-only) models
                v = 290.0 if t in ("rna", "dna") else 135.0
            for at in res:
                if at.is_hydrogen():
                    continue
                if at.altloc not in ("\0", "A"):
                    continue
                p = at.pos
                xyz.append((p.x, p.y, p.z)); rtype.append(t); chain.append(ch.name)
                entity.append(ent); vol.append(v); rname.append(res.name)
    if not xyz:
        sys.exit("no atoms selected")
    ent_desc = {}
    for ent in st.entities:
        ent_desc[ent.name] = getattr(ent, "full_name", "") or ""
    meta["entity_descriptions"] = ent_desc
    meta["resnames"] = np.asarray(rname)
    return (np.asarray(xyz, np.float32), np.asarray(rtype), np.asarray(chain),
            np.asarray(entity), np.asarray(vol, np.float32), meta)


def density_surface(xyz, atom_vol, res=8.0, spacing=None, volume_factor=1.0, min_frac=0.002):
    """Gaussian-blurred atom density -> iso-surface enclosing ~ molecular volume."""
    sigma = 0.225 * res                       # Angstrom
    h = spacing or max(res / 3.0, 0.8)        # grid spacing, Angstrom
    pad = 3 * sigma + 2 * h
    lo = xyz.min(0) - pad
    hi = xyz.max(0) + pad
    shape = np.ceil((hi - lo) / h).astype(int) + 1
    if np.prod(shape) > 400 ** 3:
        sys.exit(f"grid {shape} too large: raise --res or --spacing")
    # trilinear splat of unit weights
    g = (xyz - lo) / h
    i0 = np.floor(g).astype(int); f = g - i0
    grid = np.zeros(shape, np.float32)
    for dx in (0, 1):
        wx = f[:, 0] if dx else 1 - f[:, 0]
        for dy in (0, 1):
            wy = f[:, 1] if dy else 1 - f[:, 1]
            for dz in (0, 1):
                wz = f[:, 2] if dz else 1 - f[:, 2]
                np.add.at(grid, (i0[:, 0] + dx, i0[:, 1] + dy, i0[:, 2] + dz), wx * wy * wz)
    grid = ndimage.gaussian_filter(grid, sigma / h, mode="constant", truncate=3.0)
    # iso-level that encloses target volume
    target = atom_vol.sum() * volume_factor
    nvox = int(round(target / h ** 3))
    flat = np.sort(grid.ravel())[::-1]
    nvox = min(max(nvox, 1), flat.size - 1)
    level = float(flat[nvox])
    verts, faces, normals, _ = measure.marching_cubes(grid, level, spacing=(h, h, h),
                                                      allow_degenerate=False)
    verts = verts + lo
    mesh = trimesh.Trimesh(verts, faces, process=True)
    raw_watertight = bool(mesh.is_watertight)
    # drop tiny disconnected fragments
    if min_frac > 0:
        parts = mesh.split(only_watertight=False)
        if len(parts) > 1:
            total = sum(len(p.faces) for p in parts)
            keep = [p for p in parts if len(p.faces) >= min_frac * total]
            mesh = trimesh.util.concatenate(keep)
    info = dict(sigma_A=round(sigma, 2), grid_spacing_A=round(h, 2), grid_shape=[int(s) for s in shape],
                iso_level=level, target_volume_A3=float(target),
                raw_triangles=int(len(mesh.faces)), raw_watertight=raw_watertight)
    return mesh, info


def decimate(mesh, target_tris):
    n = len(mesh.faces)
    if target_tris and n > target_tris:
        red = 1.0 - target_tris / n
        v, f = fast_simplification.simplify(mesh.vertices.astype(np.float32),
                                            mesh.faces.astype(np.int32), target_reduction=red, agg=7)
        mesh = trimesh.Trimesh(v, f, process=True)
    mesh.merge_vertices()
    mesh.update_faces(mesh.nondegenerate_faces())
    mesh.remove_unreferenced_vertices()
    trimesh.repair.fix_winding(mesh)
    # skimage winding can give inward normals: make the enclosed volume positive
    if mesh.volume < 0:
        mesh.invert()
    return mesh


def group_colours(keys, by, user_map=None):
    uniq = list(dict.fromkeys(keys))
    cmap = {}
    for i, k in enumerate(uniq):
        if user_map and k in user_map:
            cmap[k] = hex2rgb(user_map[k])
        elif by == "type":
            cmap[k] = TYPE_COLOURS.get(k, (180, 180, 180))
        elif by == "single":
            cmap[k] = (200, 200, 200)
        else:
            cmap[k] = PALETTE[i % len(PALETTE)] if len(uniq) <= len(PALETTE) else \
                tuple(int(255 * c) for c in colorsys.hsv_to_rgb(
                    (int(hashlib.md5(k.encode()).hexdigest()[:6], 16) % 360) / 360.0, 0.45, 0.9))
    return cmap


def colour_vertices(mesh, xyz, keys, cmap, smooth_k=1, factor=None):
    tree = cKDTree(xyz)
    _, idx = tree.query(mesh.vertices, k=smooth_k)
    if smooth_k == 1:
        cols = np.array([cmap[keys[i]] for i in idx], np.float32)
        if factor is not None:
            cols *= factor[idx][:, None]
    else:
        cols = np.array([[cmap[keys[j]] for j in row] for row in idx], np.float32).mean(1)
    rgba = np.concatenate([cols, np.full((len(cols), 1), 255, np.float32)], 1).astype(np.uint8)
    mesh.visual = trimesh.visual.ColorVisuals(mesh, vertex_colors=rgba)
    return mesh


# ---------------------------------------------------------------- preview renderer
def render_png(meshes, path, size=800, views=((10, 0), (10, 90), (80, 0)), bg=(18, 18, 24), title=None):
    """Software z-buffer render, orthographic, Lambert + ambient, per-face colour."""
    from PIL import Image, ImageDraw
    V = np.concatenate([m.vertices for m in meshes])
    offs = np.cumsum([0] + [len(m.vertices) for m in meshes])[:-1]
    F = np.concatenate([m.faces + o for m, o in zip(meshes, offs)])
    C = np.concatenate([m.visual.vertex_colors[:, :3] for m in meshes]).astype(np.float32)
    V = V - V.mean(0)
    tm = trimesh.Trimesh(V, F, process=False)
    VN = tm.vertex_normals
    panels = []
    for elev, azim in views:
        a, e = np.radians(azim), np.radians(elev)
        Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        Rx = np.array([[1, 0, 0], [0, np.cos(e), -np.sin(e)], [0, np.sin(e), np.cos(e)]])
        R = Rx @ Ry                      # camera looks down -Z, Y up (glTF convention)
        P = V @ R.T
        N = VN @ R.T
        r = np.abs(P[:, :2]).max() * 1.08
        s = (size / 2) / r
        X = P[:, 0] * s + size / 2; Y = size / 2 - P[:, 1] * s; Z = P[:, 2]
        light = np.array([-0.35, 0.55, 0.76]); light /= np.linalg.norm(light)
        vshade = 0.25 + 0.75 * np.clip(N @ light, 0, 1)
        VC = C * vshade[:, None]
        tri = F
        x0, x1, x2 = X[tri[:, 0]], X[tri[:, 1]], X[tri[:, 2]]
        y0, y1, y2 = Y[tri[:, 0]], Y[tri[:, 1]], Y[tri[:, 2]]
        zbuf = np.full((size, size), -np.inf, np.float32)
        img = np.zeros((size, size, 3), np.float32); img[:] = bg
        for t in range(len(tri)):
            xs = (x0[t], x1[t], x2[t]); ys = (y0[t], y1[t], y2[t])
            xmin = max(int(np.floor(min(xs))), 0); xmax = min(int(np.ceil(max(xs))), size - 1)
            ymin = max(int(np.floor(min(ys))), 0); ymax = min(int(np.ceil(max(ys))), size - 1)
            if xmax < xmin or ymax < ymin:
                continue
            px, py = np.meshgrid(np.arange(xmin, xmax + 1) + 0.5, np.arange(ymin, ymax + 1) + 0.5)
            d = (y1[t] - y2[t]) * (x0[t] - x2[t]) + (x2[t] - x1[t]) * (y0[t] - y2[t])
            if abs(d) < 1e-9:
                continue
            l0 = ((y1[t] - y2[t]) * (px - x2[t]) + (x2[t] - x1[t]) * (py - y2[t])) / d
            l1 = ((y2[t] - y0[t]) * (px - x2[t]) + (x0[t] - x2[t]) * (py - y2[t])) / d
            l2 = 1 - l0 - l1
            inside = (l0 >= -1e-4) & (l1 >= -1e-4) & (l2 >= -1e-4)
            if not inside.any():
                continue
            i0, i1, i2 = tri[t]
            z = l0 * Z[i0] + l1 * Z[i1] + l2 * Z[i2]
            sub = zbuf[ymin:ymax + 1, xmin:xmax + 1]
            upd = inside & (z > sub)
            if not upd.any():
                continue
            sub[upd] = z[upd]
            col = (l0[upd, None] * VC[i0] + l1[upd, None] * VC[i1] + l2[upd, None] * VC[i2])
            img[ymin:ymax + 1, xmin:xmax + 1][upd] = col
        # depth cue
        zz = zbuf.copy(); m = np.isfinite(zz)
        if m.any():
            zn = (zz[m] - zz[m].min()) / (np.ptp(zz[m]) + 1e-9)
            img[m] = img[m] * (0.65 + 0.35 * zn[:, None]) + np.array(bg) * (0.35 - 0.35 * zn[:, None])
        panels.append(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)))
    out = Image.new("RGB", (size * len(panels), size + (30 if title else 0)), bg)
    for i, p in enumerate(panels):
        out.paste(p, (i * size, 30 if title else 0))
    if title:
        ImageDraw.Draw(out).text((10, 8), title, fill=(230, 230, 230))
    out.save(path)


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", help="mmCIF / PDB (optionally .gz)")
    ap.add_argument("-o", "--out", required=True, help="output .glb")
    ap.add_argument("--assembly", default=None, help="biological assembly id (e.g. 1)")
    ap.add_argument("--chains", default=None, help="comma-separated chain ids to keep")
    ap.add_argument("--no-ligands", action="store_true", help="drop non-glycan ligands/ions")
    ap.add_argument("--no-glycans", action="store_true")
    ap.add_argument("--exclude-res", default="SOL,TIP3,NA,CL,SOD,CLA,POT,K",
                    help="comma-separated residue names to drop (MD water/ions)")
    ap.add_argument("--res", type=float, default=8.0, help="display resolution in A (blur), e.g. 5-15")
    ap.add_argument("--spacing", type=float, default=None, help="grid spacing A (default res/3)")
    ap.add_argument("--volume-factor", type=float, default=1.0, help="enclosed volume / molecular volume")
    ap.add_argument("--tris", type=int, default=5000, help="target triangle count (total)")
    ap.add_argument("--color-by", choices=["chain", "entity", "type", "single", "groups", "resname"], default="chain")
    ap.add_argument("--groups", default=None,
                    help='with --color-by groups: ordered "regex=Name" rules on chain id, first match wins, '
                         'e.g. "^S=40S,^L=60S,^D$=Sec61". Unmatched chains -> "other"')
    ap.add_argument("--rna-shade", type=float, default=1.0,
                    help="multiply colour of RNA atoms by this factor (e.g. 0.75 to darken rRNA)")
    ap.add_argument("--colors", default=None, help='JSON {"group": "#rrggbb"} overrides')
    ap.add_argument("--highlight", default=None, help='chain overrides "A4=#ff3030,B4=#ffffff"')
    ap.add_argument("--min-group-tris", type=int, default=300, help="with --split: minimum triangles per group")
    ap.add_argument("--split", action="store_true", help="separate surface + node per group")
    ap.add_argument("--scale", type=float, default=0.001, help="output units per A (0.001 = metres at 1e7x)")
    ap.add_argument("--no-center", action="store_true")
    ap.add_argument("--flip", action="store_true", help="with --align pca: flip the up (+Y) direction")
    ap.add_argument("--align", choices=["none", "pca"], default="none",
                    help="pca: rotate so the longest principal axis is +Y (glTF up). Default keeps PDB frame")
    ap.add_argument("--licence", default="PDB data: CC0 1.0 (wwPDB); please credit the depositors / primary citation",
                    help="licence/provenance string written to the JSON sidecar")
    ap.add_argument("--png", default=None, help="preview PNG path")
    a = ap.parse_args()
    t0 = time.time()
    xyz, rtype, chain, entity, avol, meta = load_atoms(a.input, a.assembly, a.chains,
                                                      not a.no_ligands, not a.no_glycans,
                                                      exclude=set(a.exclude_res.split(",")) if a.exclude_res else set())
    if a.color_by == "groups":
        import re
        rules = [r.rsplit("=", 1) for r in (a.groups or "").split(",") if r]
        lut = {}
        for cid in np.unique(chain):
            lut[cid] = next((name for rx, name in rules if re.search(rx, cid)), "other")
        keys = np.array([lut[c] for c in chain])
    else:
        keys = {"chain": chain, "entity": entity, "type": rtype, "single": np.full(len(chain), "all"),
                "resname": meta["resnames"]}[a.color_by]
    user = json.loads(a.colors) if a.colors else {}
    if a.highlight:                      # e.g. "A4=#ff3030,B4=#ffffff": chain-level overrides
        keys = keys.astype(object)
        for item in a.highlight.split(","):
            cid, col = item.split("=")
            keys[chain == cid] = "chain " + cid
            user["chain " + cid] = col
        keys = keys.astype(str)
    cmap = group_colours(list(keys), a.color_by, user)
    fac = np.where(np.isin(rtype, ["rna", "dna"]), a.rna_shade, 1.0).astype(np.float32)
    centre = np.zeros(3) if a.no_center else xyz.mean(0)
    meshes, ginfo = [], {}
    if a.split:
        groups = list(dict.fromkeys(keys))
        n_tot = len(xyz)
        for gname in groups:
            sel = keys == gname
            budget = max(a.min_group_tris, int(a.tris * sel.sum() / n_tot))
            m, info = density_surface(xyz[sel], avol[sel], a.res, a.spacing, a.volume_factor)
            m = decimate(m, budget)
            m = colour_vertices(m, xyz[sel], keys[sel], cmap, factor=fac[sel])
            m.metadata["name"] = str(gname)
            meshes.append(m); ginfo[str(gname)] = dict(atoms=int(sel.sum()), triangles=int(len(m.faces)))
        info = dict(mode="split")
    else:
        m, info = density_surface(xyz, avol, a.res, a.spacing, a.volume_factor)
        m = decimate(m, a.tris)
        m = colour_vertices(m, xyz, keys, cmap, factor=fac)
        m.metadata["name"] = "surface"
        meshes.append(m)
    # export (centre, optional PCA rotation, scale)
    rot = np.eye(3)
    if a.align == "pca":
        w, vec = np.linalg.eigh(np.cov((xyz - xyz.mean(0)).T))
        ax = vec[:, ::-1]                      # longest first
        y = -ax[:, 0] if a.flip else ax[:, 0]
        rot = np.stack([ax[:, 1], y, np.cross(ax[:, 1], y)])  # rows: new X, Y(longest), Z (right-handed)
    T = np.eye(4); T[:3, :3] = rot; T[:3, 3] = -rot @ centre
    scene = trimesh.Scene()
    for m in meshes:
        mm = m.copy()
        mm.apply_transform(T); mm.apply_scale(a.scale)
        mm.visual = trimesh.visual.ColorVisuals(mm, vertex_colors=m.visual.vertex_colors)
        scene.add_geometry(mm, node_name=m.metadata["name"], geom_name=m.metadata["name"])
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    scene.export(a.out, include_normals=True)
    ntri = sum(len(m.faces) for m in meshes)
    ext = (xyz.max(0) - xyz.min(0))
    side = dict(source=os.path.basename(a.input), pdb_id=meta["pdb_id"], title=meta["title"],
                licence=a.licence,
                atoms_used=int(len(xyz)), colour_by=a.color_by,
                colours={str(k): "#%02x%02x%02x" % tuple(v) for k, v in cmap.items()},
                display_resolution_A=a.res, triangles=int(ntri),
                vertices=int(sum(len(m.vertices) for m in meshes)),
                extent_A=[round(float(e), 1) for e in ext], scale_units_per_A=a.scale,
                centre_A=[round(float(c), 2) for c in centre],
                rotation=rot.round(6).tolist(),
                glb_bytes=os.path.getsize(a.out), surface=info,
                watertight=[bool(m.is_watertight) for m in meshes], groups=ginfo,
                seconds=round(time.time() - t0, 1))
    json.dump(side, open(os.path.splitext(a.out)[0] + ".json", "w"), indent=1)
    if a.png:
        meshes = [mm.copy().apply_transform(T) for mm in meshes]
        render_png(meshes, a.png, title=f'{meta["pdb_id"]}  {ntri} tris  res {a.res} A  colour={a.color_by}')
    print(json.dumps({k: side[k] for k in ("pdb_id", "atoms_used", "triangles", "vertices", "glb_bytes",
                                            "extent_A", "seconds")}))


if __name__ == "__main__":
    main()
