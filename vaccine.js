// vaccine.js -- how the mRNA COVID-19 vaccine (BNT162b2, Pfizer-BioNTech, as first authorised) works inside a human cell, at 10,000,000 times
// life size (1 nm is 1 cm), in mixed reality: your room becomes a slab of a fibroblast near the injection site, about 400 x 400 x 250 nm, just
// inside its plasma membrane. A lipid nanoparticle the size of a beach ball comes to the membrane, is taken in, its mRNA escapes, ribosomes the size
// of footballs read it on the rough ER that is your floor, and spike proteins 20 cm tall come out on the far side of the membrane. Built into
// vaccine.html by build.py.
//
// Evidence: every number is from the dossier compiled for this page (EMA/FDA assessment reports and product information; the Stanford
// sequencing of vial remnants; Szebeni 2023 for the product's particles; Kim 2024 for fibroblasts; Huotari & Helenius 2011 for endosomes;
// Gilleron 2013 and Wittrup 2015 for escape; Yan 2016, Morisaki 2016, Wu 2016 for translation; Watanabe 2020 for glycans; Princiotta 2003 for
// antigen presentation; Milo 2013 for crowding). Every molecule is drawn from its atomic structure in the Protein Data Bank (CC0) or an openly
// licensed model (Trollmann & Bockmann 2022 LNP, Sikora 2021 full-length spike, both CC BY). What is estimated or scaled is labelled where shown.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.02, 200), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, DEG = Math.PI / 180, TAU = Math.PI * 2;
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
let sd = 4242; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
const BG = new THREE.Color(0x1c1612); scene.background = BG; scene.fog = new THREE.Fog(0x1c1612, 6, 16);
scene.add(new THREE.HemisphereLight(0xfff4e8, 0x3a3028, 1.6)); const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 4, 3); scene.add(key);

// ---------- the room and the cell ----------
// Local frame of WORLD: the plasma membrane is the plane z = 0; the cell's inside (your room) is z > 0, the outside z < 0; your floor is y = 0,
// and on it lies a sheet of rough endoplasmic reticulum. The room is taken as 4.4 m wide, 4 m deep and 2.6 m high (440 x 400 x 260 nm).
const WORLD = new THREE.Group(); scene.add(WORLD); const RW = 4.4, RD = 4.0, RH = 2.6, OUT = 1.0;   // OUT: how much of the outside is shown
const LABELS = new THREE.Group(); WORLD.add(LABELS);
function label(text, col = "#f2b24a", small) { const c = document.createElement("canvas"); c.width = 1024; c.height = 200; const g = c.getContext("2d"); let fs = small ? 46 : 56; g.font = `600 ${fs}px system-ui,sans-serif`; while (g.measureText(text).width > 980 && fs > 28) { fs -= 2; g.font = `600 ${fs}px system-ui,sans-serif`; }
  g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 9; g.beginPath(); g.moveTo(14, 84); g.lineTo(14, 186); g.stroke(); g.strokeStyle = col; g.lineWidth = 4; g.stroke(); g.fillStyle = col; g.beginPath(); g.arc(14, 186, 9, 0, TAU); g.fill();
  g.lineJoin = "round"; g.strokeStyle = "rgba(4,8,12,.85)"; g.lineWidth = 11; g.strokeText(text, 30, 66); g.fillStyle = "#fff"; g.fillText(text, 30, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false, sizeAttenuation: false, fog: false }));
  s.scale.set(0.3, 0.0586, 1); s.center.set(14 / 1024, 14 / 200); s.renderOrder = 90; return s; }
function tag(text, x, y, z, col, small) { const s = label(text, col, small); s.position.set(x, y, z); LABELS.add(s); return s; }

// ---------- the molecules (meshes built from atomic structures; embedded; 1 nm = 1 cm) ----------
const MOL = {}, MOLMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.0 });
async function loadMolecules() { const L = new GLTFLoader.GLTFLoader();
  for (const [k, url] of Object.entries(VAX_MODELS)) { const buf = await (await fetch(url)).arrayBuffer(); const g = await new Promise((res, rej) => L.parse(buf, "", res, rej)); g.scene.updateMatrixWorld(true); const parts = [];
    g.scene.traverse(o => { if (o.isMesh) { let q = o.geometry.clone().applyMatrix4(o.matrixWorld); if (q.index) q = q.toNonIndexed(); if (!q.attributes.color) { const c = new Float32Array(q.attributes.position.count * 3).fill(0.7); q.setAttribute("color", new THREE.BufferAttribute(c, 3)); }
      else if (q.attributes.color.itemSize === 4) { const a = q.attributes.color, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { c[i * 3] = a.getX(i); c[i * 3 + 1] = a.getY(i); c[i * 3 + 2] = a.getZ(i); } q.setAttribute("color", new THREE.BufferAttribute(c, 3)); }
      for (const n of Object.keys(q.attributes)) if (!["position", "normal", "color"].includes(n)) q.deleteAttribute(n); if (!q.attributes.normal) q.computeVertexNormals(); parts.push(q); } });
    const geo = BufferGeometryUtils.mergeGeometries(parts); geo.computeBoundingBox(); MOL[k] = geo; } }
// orientations, from each structure itself: the ER-bound ribosome's translocon (Sec61, OST) is at +y in its file: turned over, so it points down into
// the ER membrane; the full-length spike's anchor is at -y (its narrow end): stood on the membrane pointing out of the cell
function prepMolecules() { const flip = new THREE.Matrix4().makeRotationX(Math.PI); for (const k of ["ribo_er", "ribo_er_lod"]) if (MOL[k]) MOL[k].applyMatrix4(flip);
  const out = new THREE.Matrix4().makeRotationX(-Math.PI / 2); for (const k of ["spike_full"]) if (MOL[k]) { MOL[k].applyMatrix4(out); MOL[k].computeBoundingBox(); }
  for (const k in MOL) MOL[k].computeBoundingBox(); }
// many copies of one molecule, near ones in full detail and far ones simplified
function swarm(name, list, near = 2.5, cap = 0) { const hi = MOL[name], lo = MOL[name + "_lod"] || hi, n = Math.max(list.length, cap);
  const H = new THREE.InstancedMesh(hi, MOLMAT, n), Lo = new THREE.InstancedMesh(lo, MOLMAT, n); H.frustumCulled = Lo.frustumCulled = false; WORLD.add(H, Lo);
  const S = { H, Lo, list, near, name, update() { const cam = WORLD.worldToLocal(camera.getWorldPosition(V3())); let h = 0, l = 0;
      for (const it of this.list) { if (it.hidden) continue; const d = it.p.distanceTo(cam); O3.position.copy(it.p); O3.quaternion.copy(it.q); O3.scale.setScalar(it.s || 1); O3.updateMatrix(); if (d < this.near && lo !== hi) H.setMatrixAt(h++, O3.matrix); else Lo.setMatrixAt(l++, O3.matrix); }
      H.count = h; Lo.count = l; H.instanceMatrix.needsUpdate = Lo.instanceMatrix.needsUpdate = true; } };
  if (lo === hi) { S.update = function () { let l = 0; for (const it of this.list) { if (it.hidden) continue; O3.position.copy(it.p); O3.quaternion.copy(it.q); O3.scale.setScalar(it.s || 1); O3.updateMatrix(); H.setMatrixAt(l++, O3.matrix); } H.count = l; Lo.count = 0; H.instanceMatrix.needsUpdate = true; }; }
  SWARMS.push(S); S.update(); return S; }
const O3 = new THREE.Object3D(), SWARMS = [];
const qY = a => new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), a), qR = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * TAU, rnd() * TAU, rnd() * TAU));


// ---------- what each thing is (the cards: title, text, documented or not) ----------
const INFO = {
  membrane: ["The plasma membrane", "The cell's outer skin: a double layer of lipids about 4 nm thick (4 cm here; 3.6-4.3 nm measured, Mitra 2004), with proteins floating in it. Everything outside it is the space between cells in the muscle's connective tissue.", "known"],
  actin: ["Actin filaments", "The cell's cortex: filaments 7 nm thick, most within about 10-200 nm of the membrane, in a mesh whose compartments are about 230 nm across in fibroblasts (Morone 2006). They are drawn here as tubes with their 37-nm half-turn marked; their number and directions in this slab are illustrative.", "inferred"],
  mt: ["Microtubule", "A hollow tube 25 nm across built from 13 protofilaments of tubulin: a track for motors that carry cargo. How many cross a 250-nm slab under the membrane of a fibroblast is not documented: one is shown.", "inferred"],
  er: ["Rough endoplasmic reticulum (ER)", "A flattened sac whose interior (the lumen) is 30-50 nm across (Shibata 2010; Schroeder 2019); its outer face is studded with ribosomes making proteins that go into the lumen, as the spike protein does. Fibroblasts, which make and export collagen, have a lot of it. Making your floor an ER sheet is a choice: where the ER lies in a real cell varies.", "inferred"],
  crowd: ["The crowd", "The inside of a cell is packed: about 2-4 million proteins in every cubic micrometre (Milo 2013), one every 6-8 nm. In your room that is about 140,000 molecules, one every 6-8 cm: the slider shows a share of them (as generic spheres sized like average proteins) so that you can see the rest.", "known"],
  ribosome: ["Ribosome (80S)", "The machine that reads mRNA and builds proteins: 25-30 nm across, made of RNA and about 80 proteins. Structure: a translating human ribosome (PDB 6Y0G); on the ER, docked on its protein channel Sec61 with TRAP and OST (PDB 9N9J with 6Y0G). A fibroblast-like cell has about 6 million (Princiotta 2003): about 80-240 in a slab like your room.", "known"],
  proteasome: ["Proteasome (26S)", "The cell's shredder: proteins tagged for disposal are unfolded and cut into peptides, some of which end up shown on MHC class I. About 45 nm long (PDB 5GJR). About 800,000 per cell in L929 cells (Princiotta 2003): a dozen or so in a slab this size.", "known"],
  lnp: ["Lipid nanoparticle", "The vaccine's carrier: in the product about 50-200 nm, mostly 50-80 nm (cryo-EM; DLS average 84 nm, Szebeni 2023), made of four lipids: the ionizable ALC-0315, DSPC, cholesterol and the PEG-lipid ALC-0159 (46.3 : 9.4 : 42.7 : 1.6). About 150,000-190,000 lipids and, on average, about 3 mRNAs per 80-nm particle (calculated; never measured). Model: a molecular simulation of a 33-nm particle of these lipids (Trollmann & Bockmann 2022, CC BY), scaled up to 80 nm.", "inferred"],
  mrna: ["The vaccine mRNA (tozinameran)", "4,284 nucleotides: a cap, a 5' untranslated region from human alpha-globin, the code for the full spike protein (3,825 nucleotides) with two prolines that hold it in its pre-fusion shape (K986P, V987P), a 3' untranslated region, and a tail of about 110 A's. Every U is N1-methylpseudouridine. Stretched out it would be about 2.5 um long: 25 m here; folded on itself, a tangle only about 20 cm across.", "known"],
  spike: ["Spike protein (as the vaccine encodes it)", "Three chains of 1,273 amino acids, about 20 nm tall, with 22 sugar chains (glycans) on each (66 in all). Structure: the spike made from the BNT162b2 sequence (PDB 7L7K), with glycan stubs grafted at its 22 sites.", "known"],
  spikefull: ["Spike on the cell surface", "Full-length spike with its stalk, anchor and glycans (Sikora 2021, CC BY: the natural sequence, which differs from the vaccine's in two residues). It tilts on hinges in its stalk. How many end up on a vaccinated cell is not documented.", "inferred"],
  mhc: ["MHC class I (HLA-A*02:01)", "The cell's display case: it shows short pieces of the cell's proteins to passing T cells. This one holds YLQPRTFLL, a piece of spike (PDB 7P3D). A cell carries roughly 50,000-300,000 MHC class I; a cell making spike might show a few to a few thousand spike pieces among them.", "known"],
  srp: ["Signal recognition particle (SRP)", "It grabs the spike's signal peptide (its first 13 amino acids) as it comes out of the ribosome, pauses translation, and brings the ribosome to the ER (PDB 7NFX: the SRP's RNA, its proteins, and a signal sequence in magenta).", "known"],
  endosome: ["Endosome", "A bubble of membrane from the cell's surface, maturing from about pH 6.8 to 5.9 (early) and 6.0-4.9 (late) as proton pumps fill it; late endosomes are 250-1000 nm across (Huotari & Helenius 2011): larger than your room.", "known"],
  clathrin: ["Clathrin coat", "A cage of three-legged clathrin molecules that pulls a pit of membrane into a vesicle (cryo-EM cage, PDB 1XI4, 72 nm; scaled here to about 100 nm, as an 80-nm particle needs a larger cage). Coated pits that complete take 20 to over 120 seconds (Mettlen 2018).", "inferred"],
  nucleus: ["The nucleus", "The cell's DNA is in the nucleus, several micrometres away: 50 m or more from your room. The vaccine mRNA has no signal to enter it and is read and broken down in the cytoplasm (EMA assessment).", "known"] };

// ---------- the plasma membrane: a lipid bilayer about 4 nm thick (4 cm), its two leaflets' head groups 0.8 nm apart as fine grain ----------
const canvasTex = (w, h, draw, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; if (rep) t.repeat.set(...rep); t.anisotropy = 8; return t; };
const HEADS = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#d9c7a0"; g.fillRect(0, 0, w, h); for (let k = 0; k < 2600; k++) { const x = rnd() * w, y = rnd() * h, r = 2.2 + rnd() * 1.3; g.fillStyle = rnd() < 0.15 ? "#e8b2a0" : rnd() < 0.3 ? "#cfd6e0" : "#e6dcc2"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }, [RW / 0.3, RH / 0.3]);   // a head group every ~0.8 nm: one dot per ~1 cm
const MEMBRANE = new THREE.Group(); WORLD.add(MEMBRANE);
{ const face = new THREE.MeshStandardMaterial({ map: HEADS, roughness: 0.8, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), core = new THREE.MeshStandardMaterial({ color: 0xa48a5c, roughness: 0.9, transparent: true, opacity: 0.18, depthWrite: false });
  for (const z of [0.02, -0.02]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), face); p.position.set(0, RH / 2, z); p.renderOrder = 10; MEMBRANE.add(p); }
  const slab = new THREE.Mesh(new THREE.BoxGeometry(RW, RH, 0.036), core); slab.position.y = RH / 2; slab.renderOrder = 9; MEMBRANE.add(slab); }
tag("Plasma membrane: a lipid bilayer 4 nm thick", -1.6, 2.35, 0.05, "#f2b24a");
tag("Outside the cell", -1.6, 2.1, -0.4, "#9ad0ff", true); tag("Inside: the cytoplasm (your room)", 1.0, 2.1, 0.6, "#9ad0ff", true);

// ---------- the cell's cortex: actin filaments (7 nm, 7 cm), mostly within ~200 nm (2 m) of the membrane, mesh ~230 nm (fibroblasts) ----------
const ACTIN_TEX = canvasTex(64, 256, (g, w, h) => { g.fillStyle = "#9a6a58"; g.fillRect(0, 0, w, h); for (let k = 0; k < 74; k++) { const y = k * h / 74; g.fillStyle = k % 2 ? "#b07c68" : "#86584a"; g.beginPath(); g.arc(w * (0.35 + 0.3 * Math.sin(k * 0.95)), y, 9, 0, TAU); g.fill(); } }, [1, 1]);
const ACTIN = []; { const mat = new THREE.MeshStandardMaterial({ map: ACTIN_TEX, roughness: 0.7 }), geos = [];
  for (let k = 0; k < 6; k++) { const z = 0.08 + rnd() * 0.3, ang = rnd() * Math.PI, a = V3(rr(-1.5, 1.5), rr(0.4, 2.2), z), d = V3(Math.cos(ang), Math.sin(ang), rr(-0.08, 0.08)).normalize(), L0 = rr(2.5, 5), b = a.clone().addScaledVector(d, L0 / 2); a.addScaledVector(d, -L0 / 2);   // lying along the membrane, mostly within ~0.5 m of it
    const L = a.distanceTo(b), g = new THREE.CylinderGeometry(0.035, 0.035, L, 10, 1, true); ACTIONS_tex(g, L); const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); geos.push(g); ACTIN.push([a, b]); }
  const m = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), mat); WORLD.add(m); m.userData.info = INFO.actin; }
function ACTIONS_tex(g, L) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L / 0.74); }   // one texture repeat per 74 nm (the filament's half-pitch is ~37 nm)
// a microtubule: a hollow tube 25 nm across (25 cm), 13 protofilaments; one crossing the room (their density in the cortex is not documented)
{ const MT = canvasTex(256, 64, (g, w, h) => { g.fillStyle = "#7da0c8"; g.fillRect(0, 0, w, h); for (let i = 0; i < 13; i++) { g.fillStyle = "#5f84b0"; g.fillRect(i * w / 13, 0, 3, h); } for (let j = 0; j < 8; j++) { g.fillStyle = j % 2 ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.08)"; g.fillRect(0, j * h / 8, w, h / 8); } }, [1, 30]);
  const a = V3(-2.6, 2.45, 3.7), b = V3(2.6, 2.3, 3.0), L = a.distanceTo(b), g = new THREE.CylinderGeometry(0.125, 0.125, L, 26, 1, true), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: MT, roughness: 0.6, side: THREE.DoubleSide }));
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); WORLD.add(m); m.userData.info = INFO.mt; tag("Microtubule (25 nm)", 1.6, 2.15, 3.1, "#9ad0ff", true); }

// ---------- the floor: a sheet of rough ER (its lumen 30-50 nm, its membranes 4 nm), with a cut-away to see into it ----------
const ER_Y = 0.0, ER_LUMEN = 0.4, PIT = { x: 1.1, z: 2.5, w: 1.3, d: 1.1 };
{ const tex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#c9a8b4"; g.fillRect(0, 0, w, h); for (let k = 0; k < 2200; k++) { g.fillStyle = rnd() < 0.25 ? "#d9bcc6" : "#b896a4"; g.beginPath(); g.arc(rnd() * w, rnd() * h, 2.4, 0, TAU); g.fill(); } }, [RW / 0.3, RD / 0.3]);
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, transparent: true, opacity: 0.7, depthWrite: false });
  // the sheet's top membrane, with a hole where the cut-away is
  const sh = new THREE.Shape(); sh.moveTo(-RW / 2, 0.15); sh.lineTo(RW / 2, 0.15); sh.lineTo(RW / 2, RD); sh.lineTo(-RW / 2, RD); sh.closePath();
  const hole = new THREE.Path(); hole.moveTo(PIT.x - PIT.w / 2, PIT.z - PIT.d / 2); hole.lineTo(PIT.x + PIT.w / 2, PIT.z - PIT.d / 2); hole.lineTo(PIT.x + PIT.w / 2, PIT.z + PIT.d / 2); hole.lineTo(PIT.x - PIT.w / 2, PIT.z + PIT.d / 2); hole.closePath(); sh.holes.push(hole);
  const g = new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.3 / (RW / 0.3), uv.getY(i) / 0.3 / (RD / 0.3));
  const m = new THREE.Mesh(g, top); m.position.y = ER_Y + 0.04; m.renderOrder = 8; WORLD.add(m); m.userData.info = INFO.er;
  // the cut-away: the lumen below (40 cm deep here), its far membrane at the bottom, walls cut through
  const lum = new THREE.MeshStandardMaterial({ color: 0x5a3c4a, roughness: 1, side: THREE.BackSide }); const box = new THREE.Mesh(new THREE.BoxGeometry(PIT.w, ER_LUMEN + 0.08, PIT.d), lum); box.position.set(PIT.x, ER_Y - ER_LUMEN / 2, PIT.z); WORLD.add(box);
  const bot = new THREE.Mesh(new THREE.PlaneGeometry(PIT.w, PIT.d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, color: 0xb09aa6, roughness: 0.9 })); bot.position.set(PIT.x, ER_Y - ER_LUMEN, PIT.z); WORLD.add(bot);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(PIT.w + 0.06, 0.04, PIT.d + 0.06), new THREE.MeshStandardMaterial({ color: 0xc9a8b4, transparent: true, opacity: 0.0 })); rim.position.set(PIT.x, ER_Y + 0.02, PIT.z); WORLD.add(rim);
  tag("Rough ER: your floor (its membrane, ribosomes on it)", -1.5, 0.35, 3.2, "#f2b24a"); tag("Cut-away: inside the ER (its lumen, 40 nm deep here)", PIT.x - 0.5, 0.25, PIT.z + 0.4, "#9ad0ff", true); }

// ---------- the crowd: 2-4 million proteins per cubic micrometre (Milo 2013): about 140,000 in your room, one every 6-8 cm ----------
const CROWD = (() => { const N = IS_HEADSET ? 60000 : 140000, p = new Float32Array(N * 3), s = new Float32Array(N), c = new Float32Array(N * 3), col = new THREE.Color();
  for (let i = 0; i < N; i++) { p[i * 3] = rr(-RW / 2, RW / 2); p[i * 3 + 1] = rr(0.08, RH); p[i * 3 + 2] = rr(0.06, RD); s[i] = 0.025 + Math.pow(rnd(), 3) * 0.06; col.setHSL(rr(0.02, 0.6), 0.25, rr(0.45, 0.7)); c.set([col.r, col.g, col.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("size", new THREE.BufferAttribute(s, 1)); g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  const m = new THREE.ShaderMaterial({ uniforms: { uScale: { value: innerHeight / 2 }, uT: { value: 0 } }, transparent: false, vertexColors: true,
    vertexShader: "attribute float size; varying vec3 vC; uniform float uScale, uT; void main(){ vC = color; vec3 q = position + 0.01 * vec3(sin(uT*1.3+position.y*40.0), sin(uT*1.1+position.z*37.0), sin(uT*0.9+position.x*41.0)); vec4 mv = modelViewMatrix * vec4(q,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }",
    fragmentShader: "varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d,d); if (r > 0.25) discard; float sh = 0.55 + 0.45 * sqrt(1.0 - 4.0 * r); gl_FragColor = vec4(vC * sh, 1.0); }" });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; WORLD.add(pts); return { pts, N, set(f) { g.setDrawRange(0, Math.round(N * f)); pts.visible = f > 0; } }; })();
let CROWD_F = 0.02; CROWD.set(CROWD_F);

// ---------- the mRNA: a tube 2 nm thick (2 cm), its 4,284 nucleotides 0.59 nm apart along it (2.5 um: 25 m), coloured by region ----------
// Regions (Stanford sequencing of vial remnants): 5' UTR ~54 nt, coding 3,825 nt, 3' UTR ~295 nt, poly(A) ~110 nt (30 + linker + 70).
const NT = 4284, NT_LEN = 0.0059, REG = [[0, 54, 0xf2b24a, "5' UTR"], [54, 3879, 0x4fa3e0, "spike code"], [3879, 4174, 0xa070e0, "3' UTR"], [4174, 4284, 0xe0e0e0, "poly(A) tail"]];
const MRNA_TEX = canvasTex(8, 64, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, 0, w, h / 3); }, [1, 1]);   // one band per codon (3 nt, 1.8 cm)
function mrnaTube(points, pad = 0) { const curve = new THREE.CatmullRomCurve3(points), L = curve.getLength(), seg = Math.min(6000, Math.ceil(L / 0.012)), g = new THREE.TubeGeometry(curve, seg, 0.01, 6, false);
  const col = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const s = uv.getX(i), nt = s * NT; let k = 0; while (k < 3 && nt > REG[k][1]) k++; c.setHex(REG[k][2]); col.set([c.r, c.g, c.b], i * 3); uv.setXY(i, uv.getY(i), s * L / 0.0177); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); const tex = MRNA_TEX.clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.5 })); m.userData = { curve, L, tex, info: INFO.mrna }; return m; }
// a folded strand: 25 m of contour packed into a tangle ~20 cm across (radius of gyration ~9 nm for an RNA this long: Hyeon 2006)
function coilPoints(center, R, n = 1400) { const P = []; let p = V3(), d = V3(1, 0, 0); for (let i = 0; i < n; i++) { d.add(V3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(0.9)).normalize(); p.addScaledVector(d, 25 / n); if (p.length() > R) { p.multiplyScalar(R / p.length()); d.reflect(p.clone().normalize()); } P.push(p.clone().add(center)); } return P; }

// ---------- the actors (made once the molecules have loaded) ----------
const ACT = {}; let READY = false;
function buildActors() { prepMolecules();
  const bbER = MOL.ribo_er.boundingBox, erY = ER_Y + 0.04 - bbER.min.y - 0.03;   // the translocon set into the ER membrane
  const onFloor = []; for (let k = 0; k < 34; k++) { let x, z; do { x = rr(-2.0, 2.0); z = rr(0.5, 3.8); } while (Math.abs(x - PIT.x) < PIT.w / 2 + 0.3 && Math.abs(z - PIT.z) < PIT.d / 2 + 0.3); onFloor.push({ p: V3(x, erY, z), q: qY(rnd() * TAU) }); }
  ACT.riboER = swarm("ribo_er", onFloor, 1.2); ACT.riboER.Lo.userData.info = ACT.riboER.H.userData.info = INFO.ribosome;
  const free = []; for (let k = 0; k < 14; k++) free.push({ p: V3(rr(-2, 2), rr(0.5, 2.3), rr(0.4, 3.8)), q: qR() }); ACT.ribo = swarm("ribosome", free, 1.0); ACT.ribo.H.userData.info = ACT.ribo.Lo.userData.info = INFO.ribosome;
  const prot = []; for (let k = 0; k < 12; k++) prot.push({ p: V3(rr(-2, 2), rr(0.4, 2.3), rr(0.4, 3.8)), q: qR() }); ACT.prot = swarm("proteasome", prot, 1.0); ACT.prot.H.userData.info = ACT.prot.Lo.userData.info = INFO.proteasome;
  const mhc = []; for (let k = 0; k < 7; k++) mhc.push({ p: V3(rr(-1.9, 1.9), rr(0.3, 2.3), -0.07), q: qR() }); ACT.mhc = swarm("mhc", mhc); ACT.mhc.H.userData.info = INFO.mhc;
  const bbS = MOL.spike_full.boundingBox; ACT.spikeZ = 0.02 - bbS.max.z; ACT.spikes = swarm("spike_full", [], 99, 60); ACT.spikes.H.userData.info = INFO.spikefull;
  // the nanoparticles (outside), the clathrin cage, the endosome, the SRP, the vaccine's spike close up
  const lnpS = 0.8 / 0.33; ACT.lnps = [0, 1, 2].map(i => { const m = new THREE.Mesh(MOL[i ? "lnp_lod" : "lnp"], MOLMAT); m.scale.setScalar(lnpS * [1, 0.85, 1.1][i]); m.userData.info = INFO.lnp; WORLD.add(m); return m; });
  ACT.peg = new THREE.Mesh(new THREE.SphereGeometry(0.43, 32, 20), new THREE.MeshStandardMaterial({ color: 0xe8f0ff, transparent: true, opacity: 0.22, roughness: 0.3, depthWrite: false })); WORLD.add(ACT.peg);
  ACT.cage = new THREE.Mesh(MOL.clathrin_cage_lod, MOLMAT); ACT.cage.scale.setScalar(1.45); ACT.cage.userData.info = INFO.clathrin; WORLD.add(ACT.cage);
  ACT.pit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 24, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: HEADS, color: 0xffffff, roughness: 0.8, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); ACT.pit.rotation.x = Math.PI / 2; WORLD.add(ACT.pit);
  ACT.endo = new THREE.Mesh(new THREE.SphereGeometry(1.3, 48, 32), new THREE.MeshStandardMaterial({ map: HEADS, color: 0xffffff, roughness: 0.8, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); ACT.endo.position.set(-0.9, 1.45, 2.5); ACT.endo.userData.info = INFO.endosome; WORLD.add(ACT.endo);
  ACT.srp = new THREE.Mesh(MOL.srp, MOLMAT); ACT.srp.userData.info = INFO.srp; WORLD.add(ACT.srp);
  ACT.spikeV = new THREE.Mesh(MOL.spike_vaccine, MOLMAT); ACT.spikeV.userData.info = INFO.spike; WORLD.add(ACT.spikeV);
  ACT.eif = new THREE.Mesh(MOL.eif4e, MOLMAT); WORLD.add(ACT.eif); ACT.pabp = new THREE.Mesh(MOL.pabp, MOLMAT); WORLD.add(ACT.pabp); ACT.apoe = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(MOL.apoe, MOLMAT); WORLD.add(m); return m; });
  ACT.tap = new THREE.Mesh(MOL.tap, MOLMAT); WORLD.add(ACT.tap); ACT.tap.position.set(PIT.x - PIT.w / 2 - 0.35, ER_Y + 0.1, PIT.z); ACT.tap.userData.info = ["TAP transporter", "Pumps peptides from the cytoplasm into the ER, where MHC class I picks them up (PDB 8T4F).", "known"];
  ACT.nucleus = tag("To the nucleus: 50 m or more that way (several micrometres)", 2.0, 2.2, 3.9, "#ff9a7a");
  READY = true; }
function hideActors() { if (!READY) return; for (const m of [...ACT.lnps, ACT.peg, ACT.cage, ACT.pit, ACT.endo, ACT.srp, ACT.spikeV, ACT.eif, ACT.pabp, ...ACT.apoe, ACT.tap, ACT.nucleus]) m.visible = false; if (ACT.mrna) { ACT.mrna.removeFromParent(); ACT.mrna = null; }
  if (ACT.poly) { for (const o of ACT.poly.objs) o.removeFromParent(); ACT.poly = null; } ACT.spikes.list.length = 0; ACT.spikes.update(); for (const S of SWARMS) for (const it of S.list) it.hidden = false; clearChapterLabels(); }

// ---------- the polysome on the ER: ribosomes reading the mRNA where it lies on the floor ----------
// Real rates: elongation ~5.6 amino acids a second (3-10 measured), so 16.8 nucleotides a second; at 0.59 nm per nucleotide that is 9.9 nm/s:
// 9.9 cm a second here; one spike chain (1,273 aa) in about 3.8 minutes; a new ribosome starting every 30-60 s (Morisaki 2016,
// Yan 2016), so 1.2-5.3 um (1.2-5.3 m here) of strand between ribosomes. On the ER the ribosomes are anchored to their channels and the strand
// moves through them; here the strand is held still and the ribosomes move along it (the same relative motion), so that you can follow one.
const AA_RATE = 5.6, NT_PER_S = AA_RATE * 3, SPEED_V = NT_PER_S * NT_LEN;   // m per second at 1x
function floorMeander(center, w, d, L) { const P = []; let p = center.clone().add(V3(-w / 2 + 0.2, 0, -d / 2 + 0.2)), a = 0.3; const st = 0.03, n = Math.round(L / st);
  for (let i = 0; i < n; i++) { a += rr(-0.35, 0.35); const nx = p.x + Math.cos(a) * st, nz = p.z + Math.sin(a) * st; if (nx < center.x - w / 2 || nx > center.x + w / 2) a = Math.PI - a; if (nz < center.z - d / 2 || nz > center.z + d / 2) a = -a;
    p = V3(p.x + Math.cos(a) * st, center.y + 0.03 * Math.sin(i * 0.05), p.z + Math.sin(a) * st); P.push(p); } return P; }
function buildPolysome() { const c = V3(PIT.x - 0.1, ER_Y + 0.22, PIT.z - 0.15); const pts = floorMeander(c, 2.2, 1.9, NT * NT_LEN); const m = mrnaTube(pts); WORLD.add(m);
  const P = { m, curve: m.userData.curve, L: m.userData.L, ribos: [], objs: [m], nextStart: 0, made: 0, clock: 0 }; ACT.poly = P;
  // start partway through, with ribosomes already spaced along it (as after several minutes of reading)
  for (let s = 0.85; s > 0.03; s -= rr(0.12, 0.2)) addRibo(P, s);
  P.nextStart = rr(30, 60); return P; }
function addRibo(P, s) { const r = new THREE.Mesh(MOL.ribo_er_lod, MOLMAT), hi = new THREE.Mesh(MOL.ribo_er, MOLMAT); r.add(hi); hi.visible = false; r.userData = { s, aa: 0, info: INFO.ribosome, hi };
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xff3df0, roughness: 0.5 })); r.add(chain); r.userData.chain = chain;
  WORLD.add(r); P.ribos.push(r); P.objs.push(r); placeRibo(P, r); return r; }
function placeRibo(P, r) { const s = clampN(r.userData.s, 0, 1), p = P.curve.getPointAt(s), t = P.curve.getTangentAt(s); r.position.set(p.x, ER_Y + 0.04 - MOL.ribo_er.boundingBox.min.y - 0.03, p.z); r.rotation.set(0, Math.atan2(t.x, t.z), 0);
  const nt = s * NT, aa = clampN((nt - 54) / 3, 0, 1273); r.userData.aa = aa; const len = Math.min(0.5, aa * 0.0035 * 0.25); r.userData.chain.scale.y = Math.max(0.001, len); r.userData.chain.position.y = MOL.ribo_er.boundingBox.min.y; }
function polysomeStep(P, dt) { P.clock += dt; const ds = SPEED_V * dt / P.L;
  for (let i = P.ribos.length - 1; i >= 0; i--) { const r = P.ribos[i]; if (r.userData.leaving) { r.position.y += dt * 0.3; r.userData.leaving -= dt; if (r.userData.leaving <= 0) { r.removeFromParent(); P.ribos.splice(i, 1); } continue; }
    r.userData.s += ds; if ((r.userData.s * NT - 54) / 3 >= 1273) { r.userData.leaving = 4; P.made++; flash(r.position); continue; } placeRibo(P, r); }
  P.nextStart -= dt; if (P.nextStart <= 0) { P.nextStart = rr(30, 60); addRibo(P, 54 / NT); } }
const FLASHES = []; function flash(p) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffe080, transparent: true, opacity: 0.8 })); m.position.copy(p); WORLD.add(m); FLASHES.push([m, 1.2]); }

// ---------- the chapters ----------
// Each runs on its own clock at the chosen speed (the panel shows how much real time passes per second); its text gives the evidence.
const CHL = new THREE.Group(); WORLD.add(CHL); function clearChapterLabels() { while (CHL.children.length) CHL.remove(CHL.children[0]); }
function ctag(text, x, y, z, col, small) { const s = label(text, col, small); s.position.set(x, y, z); CHL.add(s); return s; }
let CH = 0, CHT = 0, SPEED = 1;
const CHAPTERS = [
  { t: "Your room, inside a cell", when: "", speed: 1,
    x: "At 10 million times life size, 1 nanometre is 1 centimetre, and your room is a slab about 440 x 400 x 260 nm just inside a fibroblast, a connective-tissue cell in the muscle you were injected in. A mouse study with Comirnaty-like particles found fibroblasts held the most vaccine mRNA; in monkeys, immune cells made most of the protein; no human study says which deltoid cells make it. Across your room stands the cell's outer membrane, 4 cm thick, the outside of the cell beyond it. Your floor is the rough ER, studded with ribosomes the size of footballs. Around you: actin filaments 7 cm thick, a microtubule, proteasomes, and the crowd: in a real cell, a protein every 6-8 cm, about 140,000 in your room (use the crowd slider; it starts at 2%). The jostling of molecules is shown slowed down: at real speed they would cross your room thousands of times a second.",
    setup() { } },
  { t: "The vaccine arrives", when: "minutes to hours after the injection", speed: 1,
    x: "One dose is 0.3 mL holding 30 micrograms of mRNA: about 13 trillion molecules, packed in roughly 2-10 trillion lipid nanoparticles (calculated; never counted). Here three come up to the cell, each the size of a beach ball (50-200 nm in the product, mostly 50-80 nm; 80 nm shown). Each is a ball of four lipids round, on average, about 3 mRNAs (calculated). The shimmering shell is its PEG-lipid coat, which leaves the particle within hours; proteins of the tissue fluid stick to it in its place (the round ones shown are ApoE, which steers such particles into liver cells; whether it does so in muscle is not documented).",
    setup() { const L = ACT.lnps; L[0].position.set(-0.6, 1.3, -0.5); L[1].position.set(0.9, 0.7, -0.45); L[2].position.set(1.7, 1.9, -0.55); for (const m of L) m.visible = true; ACT.peg.visible = true; ACT.peg.position.copy(L[0].position);
      ACT.apoe.forEach((a, i) => { a.visible = true; a.position.copy(L[1].position).add(V3(Math.cos(i * 1.7) * 0.36, Math.sin(i * 2.3) * 0.33, 0.1)); a.scale.setScalar(1); a.userData.info = ["ApoE", "Apolipoprotein E, a protein of the blood and tissue fluid that coats such particles (PDB 2L7B).", "known"]; });
      ctag("Lipid nanoparticle, 80 nm", -0.6, 1.85, -0.5); ctag("Its PEG coat, leaving within hours", -0.6, 0.75, -0.5, "#9ad0ff", true); ctag("ApoE (from the tissue fluid)", 0.9, 1.15, -0.4, "#9ad0ff", true); },
    step(dt, t) { const L = ACT.lnps; L.forEach((m, i) => { m.rotation.y += dt * 0.05; m.position.y += Math.sin(t * 0.3 + i) * 0.0008; }); ACT.peg.material.opacity = 0.22 * Math.max(0, 1 - t / 3600); ACT.peg.position.copy(L[0].position); } },
  { t: "Taken in", when: "a minute or two", speed: 1, dur: 120,
    x: "The particle is swallowed: a patch of membrane under it is pulled inward by a cage of clathrin molecules, and pinches off as a bubble with the particle inside. Coated pits that complete take 20 to over 120 seconds (Mettlen 2018); shown here at real speed, 80 seconds. Clathrin-coated vesicles are usually about 100 nm, so an 80-nm particle is near their upper limit; cells also take such particles in by macropinocytosis, swallowing a gulp of fluid (Gilleron 2013; Sahay 2013). Which route a fibroblast in muscle uses is not documented.",
    setup() { const L = ACT.lnps[0]; L.visible = true; L.position.set(0.2, 1.3, -0.45); ACT.pit.visible = true; ACT.cage.visible = true; ctag("Clathrin cage", 0.2, 2.0, 0.5); },
    step(dt, t) { const f = clampN(t / 80, 0, 1), L = ACT.lnps[0]; L.position.z = lerpN(-0.45, 0.6, THREE.MathUtils.smoothstep(f, 0.1, 1)); ACT.pit.position.set(0.2, 1.3, Math.min(L.position.z, 0.05)); ACT.pit.scale.set(1, 1, Math.max(0.05, f * 1.2));
      ACT.cage.position.copy(L.position); ACT.cage.material = MOLMAT; ACT.cage.visible = f > 0.1 && t < 105; ACT.cage.scale.setScalar(1.45 * clampN(f * 1.6, 0.3, 1)); if (t > 95) { ACT.pit.visible = false; } } },
  { t: "In the endosome: the mRNA escapes", when: "5-15 minutes after it is taken in", speed: 20, dur: 900,
    x: "The bubble joins an endosome, a sorting station larger than your room (late endosomes are 250-1000 nm: 2.5-10 m). Pumps fill it with protons: its pH falls from about 6.8 to 5.9 in 8-15 minutes (Huotari & Helenius 2011). The particle's ionizable lipid, ALC-0315 (pKa about 6.1), takes up their charge: about 5% charged at pH 7.4, half at 6.1. Charged, it pairs with the endosome's own lipids and breaks its membrane, and some mRNA gets out into the cytoplasm. How much: for small RNAs in similar particles only 1-2% escapes, 5-15 minutes after entry (Gilleron 2013; Wittrup 2015); for mRNA in the body, nobody has measured it. The rest is broken down or sent back out of the cell. Shown at 20 times real speed.",
    setup() { ACT.endoT = -99; ACT.endo.visible = true; const L = ACT.lnps[0]; L.visible = true; L.position.copy(ACT.endo.position).add(V3(0.2, -0.2, 0.3)); ACT.endoLab = ctag("Endosome: pH 6.8", -0.9, 2.95, 2.5); },
    step(dt, t) { const pH = lerpN(6.8, 5.9, clampN(t / 720, 0, 1)), ch = 1 / (1 + Math.pow(10, pH - 6.09)); if (t - (ACT.endoT || -99) > 5) { ACT.endoT = t; ACT.endoLab.removeFromParent(); ACT.endoLab = ctag(`Endosome: pH ${pH.toFixed(2)}; ALC-0315 ${Math.round(ch * 100)}% charged`, -0.9, 2.95, 2.5); }
      ACT.endo.material.color.setHSL(0.08 - 0.08 * clampN(t / 720, 0, 1), 0.5, 0.8);
      if (t > 600 && !ACT.mrna) { const o = ACT.lnps[0].position.clone(), pts = coilPoints(o.clone().add(V3(0.8, 0.2, 0.6)), 0.12, 900); const pre = []; for (let k = 0; k < 40; k++) pre.push(o.clone().lerp(pts[0], k / 40)); ACT.mrna = mrnaTube(pre.concat(pts)); WORLD.add(ACT.mrna); ctag("An mRNA gets out", o.x + 0.8, o.y + 0.5, o.z + 0.6); }
      if (ACT.mrna) ACT.mrna.material.opacity = 1; } },
  { t: "The mRNA", when: "", speed: 1,
    x: "One mRNA, 4,284 letters: a cap (to be read), a 5' untranslated region taken from human alpha-globin (gold), the instructions for the whole spike protein, 3,825 letters (blue; one dark band per three-letter codon), a 3' untranslated region (purple), and a tail of about 110 A's (white). Every U has been replaced by N1-methylpseudouridine, which keeps the cell's alarm sensors from reacting to it and lets it be read more. Stretched out it would be 2.5 micrometres long: 25 metres here; on its own it folds into a tangle about 20 cm across. Bound to its cap, eIF4E (PDB 1IPC); to its tail, poly(A)-binding protein (PDB 4F02).",
    setup() { const c = V3(0, 1.4, 1.7), pts = coilPoints(c, 0.11, 1500); ACT.mrna = mrnaTube(pts); WORLD.add(ACT.mrna); ACT.eif.visible = true; ACT.eif.position.copy(pts[0]).add(V3(0, 0.03, 0)); ACT.pabp.visible = true; ACT.pabp.position.copy(pts[pts.length - 1]);
      ctag("Cap + eIF4E", pts[0].x, pts[0].y + 0.15, pts[0].z); ctag("Poly(A) tail + its binding protein", pts[pts.length - 1].x, pts[pts.length - 1].y + 0.1, pts[pts.length - 1].z, "#9ad0ff", true); ctag("25 m of strand, folded", c.x, c.y + 0.35, c.z); },
    step(dt) { if (ACT.mrna) ACT.mrna.rotation.y += dt * 0.15; } },
  { t: "Read by ribosomes, on the ER", when: "from about an hour on", speed: 1,
    x: "Ribosomes start at the cap, scan to the start codon and read: about 5.6 amino acids a second (3-10 measured in human cells), so each moves along the strand about 10 cm a second here, and makes a spike chain of 1,273 amino acids in about 3.8 minutes. The first 13 amino acids are a signal: the signal recognition particle catches them as they come out, and brings the ribosome to a protein channel (Sec61) in the ER, through which the growing chain (magenta) is fed into the ER as it is made. A new ribosome starts every 30-60 seconds, so 4 to 19 read one strand at once. On the ER the ribosomes are anchored and the strand moves through them; here the strand is held still and the ribosomes move along it, the same relative motion. How the strand lies between them is not well documented. At real speed.",
    setup() { buildPolysome(); ACT.srp.visible = true; ctag("Each ribosome: one spike chain in about 4 minutes", PIT.x - 1.0, 0.75, PIT.z - 1.0); ACT.polyLab = ctag("", PIT.x + 0.9, 0.6, PIT.z - 1.0, "#9ad0ff", true); },
    step(dt) { const P = ACT.poly; if (!P) return; polysomeStep(P, dt); const nw = P.ribos[P.ribos.length - 1]; if (nw && nw.userData.aa < 80) { ACT.srp.visible = true; ACT.srp.position.copy(nw.position).add(V3(0.12, 0.2, 0)); } else ACT.srp.visible = false;
      if (Math.floor(P.clock * 2) !== Math.floor((P.clock - dt) * 2)) { ACT.polyLab.removeFromParent(); ACT.polyLab = ctag(`${P.ribos.length} ribosomes reading; ${P.made} spike chains finished`, PIT.x + 0.9, 0.6, PIT.z - 1.0, "#9ad0ff", true); } } },
  { t: "Inside the ER: spike takes shape", when: "minutes to hours", speed: 60,
    x: "Look into the cut-away. Inside the ER the new chain folds, sugar chains are added to it by the OST enzyme at 22 places on each chain (Watanabe 2020), and three chains come together as one spike, held in its pre-fusion shape by the two prolines the vaccine's code puts at 986-987. This is the spike the vaccine encodes, as solved from the BNT162b2 sequence (PDB 7L7K, with its glycan stubs in green). How long folding and leaving the ER take for this spike is not documented: hours, for proteins of its kind.",
    setup() { ACT.spikeV.visible = true; ACT.spikeV.position.set(PIT.x, ER_Y - ER_LUMEN + 0.1, PIT.z); ctag("Spike, folded, with its 66 sugar chains", PIT.x, 0.35, PIT.z); },
    step(dt, t) { ACT.spikeV.rotation.y += dt * 0.02; } },
  { t: "On the surface", when: "hours later", speed: 3600,
    x: "Spike leaves the ER, passes through the Golgi, where furin cuts it into its two parts S1 and S2 (the vaccine keeps that cutting site), and reaches the cell's surface: its tail binds the ER-exit machinery well and the retrieval machinery poorly, so it builds up there (Cattin-Ortola 2021). Here spikes appear on the far side of the membrane, standing on their stalks, which tilt on hinges (Turonova 2020): the shape is a full-length model with its glycans (Sikora 2021). How many reach the surface of one cell has never been measured; some S1 is shed. Shown at an hour a second.",
    setup() { ctag("Spikes on the outside of the cell", -1.2, 2.3, -0.3); },
    step(dt, t) { const S = ACT.spikes, want = Math.min(40, Math.floor(t / 600)); while (S.list.length < want) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.35, 0.35), rr(-0.35, 0.35), rnd() * TAU)); /* pointing out of the cell, tilted on its stalk */ S.list.push({ p: V3(rr(-2, 2), rr(0.3, 2.3), ACT.spikeZ), q }); } S.update(); } },
  { t: "Shown to the immune system", when: "hours to days", speed: 60,
    x: "Some of what a cell makes is broken down at once by proteasomes; their peptides are pumped into the ER by TAP and loaded onto MHC class I, which carries them to the surface for T cells to check. Of every 500 to 3,000 viral protein molecules destroyed, about one ends up displayed (Princiotta 2003). A cell carries roughly 50,000-300,000 MHC class I, most showing pieces of its own proteins; a cell making spike might show a few to a few thousand spike pieces among them. Highlighted: an MHC holding YLQPRTFLL, a piece of spike (PDB 7P3D). Antibody-making B cells recognise the intact spikes; T cells, these pieces.",
    setup() { ACT.tap.visible = true; ctag("TAP: peptides into the ER", ACT.tap.position.x, 0.45, ACT.tap.position.z); const m = ACT.mhc.list[0]; ctag("MHC class I with a spike peptide (YLQPRTFLL)", m.p.x, m.p.y + 0.12, m.p.z, "#ff9a7a"); ctag("Proteasome", ACT.prot.list[0].p.x, ACT.prot.list[0].p.y + 0.3, ACT.prot.list[0].p.z); } },
  { t: "Gone in days, and what it never does", when: "days", speed: 3600,
    x: "The mRNA does not last: its tail is trimmed, its cap removed, and it is cut up from both ends (half-lives of such mRNAs in cells: under 5 to over 15 hours). Production at the injection site peaks within a day and fades over about a week to ten days in animal studies. It never goes into the nucleus, which is 50 metres or more away at this scale: it has no signal to get in, and it is read and broken down out here in the cytoplasm. (One cell-line study reported DNA copies of the vaccine RNA; it has not been reproduced and showed no integration into the genome.) In people, vaccine mRNA has been found in lymph nodes for up to 60 days.",
    setup() { buildPolysome(); ACT.nucleus.visible = true; },
    step(dt, t) { const P = ACT.poly; if (!P) return; const f = clampN(t / (36 * 3600), 0, 1); P.m.material.transparent = true; P.m.material.opacity = 1 - f; for (const r of P.ribos) r.visible = f < 0.6; } }];
const VIEWS = [[0, 3.6, 0, -0.1], [0.3, 1.6, 0, -0.05], [0.4, 1.7, 0, -0.1], [-0.2, 4.2, 20, -0.05], [0.3, 2.6, 0, -0.15], [PIT.x - 0.4, PIT.z + 1.7, 0, -0.55], [PIT.x, PIT.z + 1.1, 0, -0.9], [0.2, 1.4, 8, -0.08], [-0.6, 1.6, -15, -0.1], [PIT.x - 0.4, PIT.z + 1.7, 0, -0.5]];
function gotoChapter(k) { CH = clampN(k, 0, CHAPTERS.length - 1); CHT = 0; hideActors(); const C = CHAPTERS[CH]; SPEED = C.speed; if (READY) C.setup(); if (!renderer.xr.isPresenting) { const v = VIEWS[CH]; ME.set(v[0], 0, v[1]); yaw = v[2] * DEG; pitch = v[3]; } drawCaption(); drawDock(); panelKey = ""; }

// ---------- the screen: the chapter text, a dock with the chapters, play, speed and the crowd ----------
const css = document.createElement("style"); css.textContent = `
#cap{position:fixed;left:0;top:0;bottom:0;width:min(400px,34vw);box-sizing:border-box;overflow-y:auto;z-index:4;background:rgba(14,19,26,.7);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#f3f5f7;font:15px/1.6 system-ui,-apple-system,sans-serif;padding:22px 22px 120px;display:none}
#cap .eb{font:600 11px system-ui,sans-serif;letter-spacing:.11em;text-transform:uppercase;color:#f2b24a} #cap h2{font:600 24px/1.2 system-ui,sans-serif;margin:8px 0 4px} #cap .when{color:#9ad0ff;font-size:13px;margin-bottom:10px}
#dock{position:fixed;left:0;right:0;bottom:0;z-index:5;display:none;flex-direction:column;gap:8px;padding:24px 18px 12px;color:#f3f5f7;font:13px system-ui,sans-serif;background:linear-gradient(to top,rgba(6,10,16,.88),rgba(6,10,16,.7) 60%,rgba(6,10,16,0))}
#dock .row{display:flex;align-items:center;gap:12px;flex-wrap:wrap} #stp{display:flex;gap:4px;height:34px} #stp div{flex:1;border-radius:6px;background:rgba(255,255,255,.12);color:#a7b4c0;font:600 12px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer}
#stp div.on{background:#f2b24a;color:#14181d} #stp div:hover:not(.on){background:rgba(255,255,255,.24);color:#fff}
#dock button{border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.06);color:#f3f5f7;font:500 12.5px system-ui,sans-serif;padding:6px 12px;border-radius:99px;cursor:pointer} #dock button.pp{width:40px;height:40px;border-radius:50%;background:#f3f5f7;color:#14181d;border:0;font-size:15px}
#dock input[type=range]{width:130px} #dock .lab{color:#a7b4c0} #dock b{font-weight:500;min-width:150px;display:inline-block}
#card{position:fixed;right:16px;top:16px;z-index:5;max-width:min(420px,38vw);background:rgba(14,19,26,.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#f3f5f7;font:14px/1.55 system-ui,sans-serif;padding:16px 18px;border-radius:14px;display:none}
#card b{display:block;font:600 18px system-ui,sans-serif} #card .tag{display:inline-block;margin:6px 0 8px;font:600 10.5px system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase;padding:2px 8px;border-radius:99px;background:rgba(111,168,220,.25);color:#bcd8f2} #card .tag.inf{background:rgba(242,178,74,.22);color:#f6d08e}`;
document.head.appendChild(css);
const CAP = document.createElement("div"); CAP.id = "cap"; document.body.appendChild(CAP); const DOCK = document.createElement("div"); DOCK.id = "dock"; document.body.appendChild(DOCK); const CARD = document.createElement("div"); CARD.id = "card"; document.body.appendChild(CARD);
let PAUSED = false;
const speedName = () => SPEED >= 3600 ? `${(SPEED / 3600).toFixed(SPEED >= 36000 ? 0 : 1)} h of real time a second` : SPEED >= 60 ? `${Math.round(SPEED / 60)} min of real time a second` : SPEED === 1 ? "real time" : `${SPEED}x real time`;
function fmtClock(t) { return t < 120 ? `${t.toFixed(0)} s` : t < 7200 ? `${(t / 60).toFixed(1)} min` : t < 172800 ? `${(t / 3600).toFixed(1)} h` : `${(t / 86400).toFixed(1)} days`; }
function drawCaption() { const C = CHAPTERS[CH]; CAP.innerHTML = `<div class="eb">${CH + 1} / ${CHAPTERS.length}</div><h2>${C.t}</h2>${C.when ? `<div class="when">${C.when}</div>` : ""}<div>${C.x}</div>`; CAP.style.display = started && !renderer.xr.isPresenting ? "block" : "none"; }
const SPEEDS = [1, 5, 20, 60, 600, 3600, 36000];
function drawDock() { DOCK.innerHTML = ""; const r1 = document.createElement("div"); r1.id = "stp"; CHAPTERS.forEach((C, i) => { const d = document.createElement("div"); d.textContent = i + 1; d.title = C.t; if (i === CH) d.className = "on"; d.onclick = e => { e.stopPropagation(); gotoChapter(i); }; r1.appendChild(d); });
  const r2 = document.createElement("div"); r2.className = "row"; const b = (h, f, cls) => { const x = document.createElement("button"); x.innerHTML = h; if (cls) x.className = cls; x.onclick = e => { e.stopPropagation(); f(); }; return x; };
  r2.append(b(PAUSED ? "&#9654;" : "&#10074;&#10074;", () => { PAUSED = !PAUSED; drawDock(); }, "pp"), b("&#9664; Back", () => gotoChapter(CH - 1)), b("Next &#9654;", () => gotoChapter(CH + 1)));
  const sp = document.createElement("span"); sp.className = "lab"; sp.innerHTML = `Speed: <b id="spd">${speedName()}</b>`; r2.append(sp, b("Slower", () => { SPEED = SPEEDS[Math.max(0, SPEEDS.indexOf(SPEED) - 1)] || 1; drawDock(); }), b("Faster", () => { SPEED = SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(SPEED) + 1)] || 1; drawDock(); }));
  const cr = document.createElement("span"); cr.className = "lab"; cr.innerHTML = `Crowd: <b id="crd" style="min-width:60px">${Math.round(CROWD_F * 100)}% of real</b>`; const sl = document.createElement("input"); sl.type = "range"; sl.min = 0; sl.max = 1; sl.step = 0.01; sl.value = Math.sqrt(CROWD_F); sl.oninput = () => { CROWD_F = Math.pow(+sl.value, 2); CROWD.set(CROWD_F); document.getElementById("crd").textContent = `${Math.round(CROWD_F * 100)}% of real`; panelKey = ""; }; sl.onclick = e => e.stopPropagation();
  r2.append(cr, sl); const clk = document.createElement("span"); clk.className = "lab"; clk.id = "clk"; r2.append(clk); DOCK.append(r1, r2); }
function showCard(info) { if (!info) { CARD.style.display = "none"; cardInfo = null; panelKey = ""; return; } CARD.innerHTML = `<b>${info[0]}</b><span class="tag${info[2] === "known" ? "" : " inf"}">${info[2] === "known" ? "Documented" : "Partly estimated: see text"}</span><div>${info[1]}</div>`; CARD.style.display = renderer.xr.isPresenting ? "none" : "block"; cardInfo = info; panelKey = ""; }
let cardInfo = null;
// pointing: the swarms report which molecule; the actors carry their card
const RC = new THREE.Raycaster(); function pick(o, d) { RC.set(o, d); RC.far = 20; const hits = RC.intersectObjects(WORLD.children, true); for (const h of hits) { let ob = h.object; if (!ob.visible) continue; while (ob && !ob.userData.info && ob.parent) ob = ob.parent; if (ob && ob.userData.info) return ob.userData.info; } return null; }

// ---------- moving about (screen): drag to look, WASD to walk ----------
let started = false, yaw = 0, pitch = -0.08, drag = null; const keys = {}, ME = V3(0, 0, 3.5);
addEventListener("keydown", e => { keys[e.code] = true; if (!started) begin(); if (e.code === "Space") { PAUSED = !PAUSED; drawDock(); } if (e.code === "Period") gotoChapter(CH + 1); if (e.code === "Comma") gotoChapter(CH - 1); }); addEventListener("keyup", e => keys[e.code] = false);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.004; pitch = clampN(pitch - (e.clientY - drag.y) * 0.004, -1.4, 1.4); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 5) { const v = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1), r = new THREE.Raycaster(); r.setFromCamera(v, camera); showCard(pick(r.ray.origin, r.ray.direction)); } drag = null; });
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); if (!renderer.xr.isPresenting) { DOCK.style.display = "flex"; } drawCaption(); drawDock(); }

// ---------- the headset: a panel on the left wrist; the right controller points ----------
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1024; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); m.renderOrder = 99; m.visible = false; return { c, t, m }; })();
let PBTN = [], HOVER = null, panelKey = "";
function wrapT(g, text, x, y, w, lh) { let line = ""; for (const wd of text.split(" ")) { if (line && g.measureText(line + wd).width > w) { g.fillText(line, x, y); line = ""; y += lh; } line += wd + " "; } g.fillText(line, x, y); return y + lh; }
function drawPanel() { const key = [CH, HOVER, PAUSED, SPEED, Math.round(CROWD_F * 100), cardInfo && cardInfo[0], Math.floor(CHT / 5)].join(); if (key === panelKey) return; panelKey = key; const g = PANEL.c.getContext("2d"), C = CHAPTERS[CH];
  g.clearRect(0, 0, 1024, 1024); g.fillStyle = "rgba(16,22,30,.95)"; g.beginPath(); g.roundRect(0, 0, 1024, 1024, 28); g.fill(); PBTN = [];
  const pill = (id, lab, x, y, w, h, on) => { PBTN.push({ id, x, y, w, h }); g.fillStyle = on ? "#f2b24a" : HOVER === id ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.09)"; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); g.fillStyle = on ? "#14181d" : "#f3f5f7"; g.font = "600 21px system-ui,sans-serif"; const tw = Math.min(g.measureText(lab).width, w - 14); g.fillText(lab, x + (w - tw) / 2, y + h / 2 + 7, w - 14); };
  CHAPTERS.forEach((Q, i) => pill("c" + i, String(i + 1), 24 + i * 89, 24, 80, 50, i === CH));
  [["back", "Back"], ["next", "Next"], ["play", PAUSED ? "Play" : "Pause"], ["slow", "Slower"], ["fast", "Faster"], ["less", "Crowd -"], ["more", "Crowd +"], ["place", "Re-place"]].forEach(([id, l], i) => pill(id, l, 24 + i * 123, 90, 115, 50, id === "play" && PAUSED));
  g.fillStyle = "#f2b24a"; g.font = "600 18px system-ui,sans-serif"; g.fillText(`${speedName()}  ·  crowd ${Math.round(CROWD_F * 100)}%  ·  clock ${fmtClock(CHT)}`, 28, 178);
  let y = 222; const T = cardInfo ? cardInfo : [C.t, C.x]; g.fillStyle = "#f3f5f7"; g.font = "600 30px system-ui,sans-serif"; y = wrapT(g, T[0], 28, y, 968, 36) + 6; g.font = "22px system-ui,sans-serif"; g.fillStyle = "#dfe6ec"; wrapT(g, T[1], 28, y, 968, 29); PANEL.t.needsUpdate = true; }
function press(id) { if (/^c\d+$/.test(id)) gotoChapter(+id.slice(1)); else if (id === "back") gotoChapter(CH - 1); else if (id === "next") gotoChapter(CH + 1); else if (id === "play") PAUSED = !PAUSED;
  else if (id === "slow") SPEED = SPEEDS[Math.max(0, SPEEDS.indexOf(SPEED) - 1)] || 1; else if (id === "fast") SPEED = SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(SPEED) + 1)] || 1;
  else if (id === "less") { CROWD_F = Math.max(0, CROWD_F - 0.05); CROWD.set(CROWD_F); } else if (id === "more") { CROWD_F = Math.min(1, CROWD_F + 0.05); CROWD.set(CROWD_F); } else if (id === "place") placeInFront(); panelKey = ""; drawDock(); }
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; });
  c.addEventListener("selectstart", () => { if (c.userData.hand === "right" && HOVER) { press(HOVER); return; } const p = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())); showCard(pick(p, d)); });
  const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf2b24a, depthTest: false, toneMapped: false })); ln.scale.z = 3; ln.renderOrder = 100; c.add(ln); c.userData.ln = ln; return c; });
// where the right-hand ray meets the wrist panel: a dot drawn over the panel (the panel itself is drawn over everything)
const CURSOR = new THREE.Mesh(new THREE.CircleGeometry(0.005, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false })); CURSOR.renderOrder = 101; CURSOR.visible = false; scene.add(CURSOR);
const CURSOR_RING = new THREE.Mesh(new THREE.RingGeometry(0.005, 0.0075, 24), new THREE.MeshBasicMaterial({ color: 0x14181d, depthTest: false, toneMapped: false })); CURSOR_RING.renderOrder = 101; CURSOR.add(CURSOR_RING);
[0, 1].forEach(i => { const g = renderer.xr.getControllerGrip(i); rig.add(g); g.addEventListener("connected", e => { if (e.data.handedness === "left") { PANEL.m.position.set(0, 0.08, 0.04); PANEL.m.rotation.set(-1.0, 0, 0); g.add(PANEL.m); } }); });
function xrInput() { HOVER = null; const rc = CTRL.find(c => c.userData.hand === "right"); if (rc && PANEL.m.parent) { const o = rc.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion())), h = new THREE.Raycaster(o, d).intersectObject(PANEL.m)[0];
    if (h) { const x = h.uv.x * 1024, y = (1 - h.uv.y) * 1024, b = PBTN.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); HOVER = b ? b.id : null; }
    rc.userData.ln.scale.z = h ? h.distance : 3; CURSOR.visible = !!h;
    if (h) { CURSOR.position.copy(h.point); PANEL.m.getWorldQuaternion(CURSOR.quaternion); } }
  else CURSOR.visible = false;
  let mx = 0, my = 0; for (const c of CTRL) { const gp = c.userData.gp; if (!gp || c.userData.hand !== "left") continue; mx = gp.axes[2] || 0; my = gp.axes[3] || 0; } return { mx: Math.abs(mx) > 0.15 ? mx : 0, my: Math.abs(my) > 0.15 ? my : 0 }; }

// ---------- mixed reality: the cell set out in your room ----------
// The membrane stands 2.3 m in front of where you look when you start (or press Re-place), across your view, the floor at your floor; you stand in
// the cytoplasm, with the outside of the cell beyond the membrane.
let MR = false;
function placeInFront() { const p = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(); const o = p.clone().addScaledVector(f, 2.3); o.y = 0;
  WORLD.position.copy(o); WORLD.rotation.set(0, Math.atan2(-f.x, -f.z), 0); }
async function enterXR(mode) { let s; try { s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor"] }); } catch (err) { alert("The headset would not start " + (mode === "immersive-ar" ? "mixed reality" : "VR") + ": " + (err.message || err)); return; }
  renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); camera.position.set(0, 0, 0); MR = mode === "immersive-ar"; scene.background = MR ? null : BG; scene.fog = MR ? null : scene.fog; begin(); PANEL.m.visible = true; CAP.style.display = DOCK.style.display = CARD.style.display = "none"; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); WORLD.position.set(0, 0, 0); WORLD.rotation.set(0, 0, 0); placeAfter = 10;
  s.addEventListener("end", () => { MR = false; scene.background = BG; scene.fog = new THREE.Fog(0x1c1612, 6, 16); PANEL.m.visible = false; DOCK.style.display = "flex"; drawCaption(); camera.position.set(0, 1.6, 0); WORLD.position.set(0, 0, 0); WORLD.rotation.set(0, 0, 0); }); }
let placeAfter = 0;
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px system-ui,sans-serif;border:0;border-radius:10px;background:#8a3a2a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Mixed reality: in your room"; ARB.style.display = "block"; ARB.onclick = e => { e.stopPropagation(); enterXR("immersive-ar"); }; } }).catch(() => {});
  navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = e => { e.stopPropagation(); enterXR("immersive-vr"); }; } }).catch(() => {}); }
document.getElementById("intro")?.addEventListener("click", () => begin());

// ---------- each frame ----------
const clock = new THREE.Clock(); let uiT = 0, swT = 0;
loadMolecules().then(() => { buildActors(); gotoChapter(0); }).catch(e => console.error("molecules", e));
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05), vr = renderer.xr.isPresenting;
  if (vr) { if (placeAfter > 0 && --placeAfter === 0) placeInFront(); const v = xrInput(); if (!MR && (v.mx || v.my)) { const f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize(), sd = V3(-f.z, 0, f.x); rig.position.addScaledVector(f, -v.my * dt * 1.2).addScaledVector(sd, v.mx * dt * 1.2); } }
  else { const f = V3(-Math.sin(yaw), 0, -Math.cos(yaw)), sd = V3(-f.z, 0, f.x); let mv = 1.2 * dt * (keys.ShiftLeft ? 3 : 1); if (keys.KeyW) ME.addScaledVector(f, mv); if (keys.KeyS) ME.addScaledVector(f, -mv); if (keys.KeyD) ME.addScaledVector(sd, mv); if (keys.KeyA) ME.addScaledVector(sd, -mv);
    rig.position.set(ME.x, 0, ME.z); camera.position.set(0, 1.6, 0); camera.rotation.set(pitch, yaw, 0, "YXZ"); }
  if (READY && !PAUSED) { const sdt = dt * SPEED; CHT += sdt; const C = CHAPTERS[CH]; if (C.step) C.step(sdt, CHT); }
  for (let i = FLASHES.length - 1; i >= 0; i--) { const [m] = FLASHES[i]; FLASHES[i][1] -= dt; m.material.opacity = Math.max(0, FLASHES[i][1] / 1.2); m.scale.multiplyScalar(1 + dt); if (FLASHES[i][1] <= 0) { m.removeFromParent(); FLASHES.splice(i, 1); } }
  CROWD.pts.material.uniforms.uT.value += dt * 0.05;   // the jostling, slowed down
  if ((swT -= dt) <= 0) { swT = 0.4; for (const S of SWARMS) if (S.list.length) S.update(); }
  if ((uiT -= dt) <= 0) { uiT = 0.25; if (vr) drawPanel(); else { const c = document.getElementById("clk"); if (c) c.textContent = `Clock: ${fmtClock(CHT)}${PAUSED ? " (paused)" : ""}`; } }
  renderer.render(scene, camera); });
