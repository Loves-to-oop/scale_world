"""Re-extract complete glycosylated spike trimers from the Sikora et al. 2021 (CC BY 4.0, Zenodo 4442942)
4-spike membrane system. The CHARMM->PDB export reuses/blank chain IDs, so protomers are split on residue
renumbering, grouped into trimers by head-centroid distance, and glycan residues are attached to the
protomer whose Asn ND2 / Ser-Thr OG is bonded (<2.0 A) to the glycan tree."""
import gemmi, numpy as np, sys
src = 'spike_models/sikora2021_zenodo4442942/sikora_4spikes_prot_glyc_membrane_nowater.pdb'
st = gemmi.read_structure(src); st.remove_hydrogens()
PROT = set(gemmi.find_tabulated_residue(n).name for n in ['ALA'])  # dummy
def is_prot(r):
    t = gemmi.find_tabulated_residue(r.name)
    return (t is not None and t.is_amino_acid()) or r.name in ('HSD', 'HSE', 'HSP', 'CYSP', 'CYS')
protomers, glyc, other = [], [], 0
cur, last = None, None
for ch in st[0]:
    for r in ch:
        if is_prot(r):
            if cur is None or r.seqid.num < last:
                cur = []; protomers.append(cur)
            cur.append(r); last = r.seqid.num
        elif r.name in ('BGL', 'AFU', 'BMA', 'AMA', 'BGA', 'ANE', 'AGA', 'BFU'):
            glyc.append(r)
        else:
            other += 1
print('protomers', len(protomers), [len(p) for p in protomers], 'glycan residues', len(glyc), 'other (lipid/ions)', other)
# short segments (10 palmitoylated CYSP residues per protomer, exported as separate segments) -> nearest protomer
main = [p for p in protomers if len(p) > 50]; frags = [p for p in protomers if len(p) <= 50]
def cas(p): return np.array([[a.pos.x, a.pos.y, a.pos.z] for r in p for a in r if a.name == 'CA'])
for f in frags:
    fc = cas(f).mean(0)
    best = min(range(len(main)), key=lambda i: np.min(np.linalg.norm(cas(main[i]) - fc, axis=1)))
    main[best] = sorted(main[best] + f, key=lambda r: r.seqid.num)
protomers = main
print('merged palmitoyl fragments:', len(frags), '-> protomers', [len(p) for p in protomers])
cent = np.array([np.mean([[a.pos.x, a.pos.y, a.pos.z] for r in p if r.seqid.num < 1100 for a in r if a.name == 'CA'], 0) for p in protomers])
# group into trimers: greedy nearest
left = list(range(len(protomers))); trimers = []
while left:
    i = left.pop(0); d = sorted(left, key=lambda j: np.linalg.norm(cent[i] - cent[j]))[:2]
    trimers.append([i] + d); left = [j for j in left if j not in d]
for t in trimers:
    print('trimer', t, 'inter-protomer head distances', [round(float(np.linalg.norm(cent[a] - cent[b])), 1) for a in t for b in t if a < b])
# glycan tree assignment: connectivity graph among glycan residues + attachment atoms
gpos = [np.array([[a.pos.x, a.pos.y, a.pos.z] for a in g]) for g in glyc]
from scipy.spatial import cKDTree
allg = np.concatenate(gpos); owner = np.concatenate([[k] * len(p) for k, p in enumerate(gpos)])
tree = cKDTree(allg)
parent = list(range(len(glyc)))
def find(x):
    while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
    return x
for i, j in tree.query_pairs(1.75):
    a, b = owner[i], owner[j]
    if a != b: parent[find(a)] = find(b)
# attachment: ND2 (Asn) or OG/OG1 (Ser/Thr) within 1.75 A of a glycan atom
att = {}
for pi, p in enumerate(protomers):
    for r in p:
        for an in ('ND2', 'OG', 'OG1'):
            a = r.find_atom(an, '*')
            if a is None: continue
            for k in tree.query_ball_point([a.pos.x, a.pos.y, a.pos.z], 1.75):
                att[find(owner[k])] = (pi, r.name, r.seqid.num)
glyc_by_prot = {}
unassigned = 0
for k in range(len(glyc)):
    root = find(k)
    if root in att:
        glyc_by_prot.setdefault(att[root][0], []).append(k)
    else:
        unassigned += 1
sites = {pi: sorted({v[2] for kk, v in att.items() if v[0] == pi}) for pi in range(len(protomers))}
print('unassigned glycan residues', unassigned)
for pi in range(len(protomers)):
    print('protomer', pi, 'glycan residues', len(glyc_by_prot.get(pi, [])), 'sites', len(sites[pi]), sites[pi][:30])
# write trimer 0 (and all trimers) as separate mmCIF with chains A,B,C + glycan chains Ag,Bg,Cg
for ti, t in enumerate(trimers):
    ns = gemmi.Structure(); ns.cell = st.cell; m = gemmi.Model('1')
    for letter, pi in zip('ABC', t):
        c = gemmi.Chain(letter)
        for r in protomers[pi]: c.add_residue(r)
        m.add_chain(c)
        g = gemmi.Chain(letter + 'g')
        for k in glyc_by_prot.get(pi, []):
            rr = glyc[k].clone(); rr.het_flag = 'H'; g.add_residue(rr)
        m.add_chain(g)
    ns.add_model(m); ns.setup_entities()
    out = f'spike_models/sikora2021_trimer{ti+1}_prot_glyc.cif'
    ns.make_mmcif_document().write_file(out); print('wrote', out, m.count_atom_sites())
