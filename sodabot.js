// sodabot.js -- a machine you could build from hardware-store and online parts that carries half-drunk soda cans from a side table in your room to the
// kitchen sink, pours them out and drops the empty can in the recycling, running on a ceiling track out of everyone's way. In mixed reality the side
// table, the track and a light-lock door stand in your own room; through the door is a house: a hallway, a dining room and the kitchen. Point at any part
// for what it is, what it costs and where to get it. Built into sodabot.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
// on a headset the machine is laid out for your own room (mixed reality): the sink a few metres away past a glass partition, no house; on a screen the
// whole house (add ?layout=mr to see the room layout on a screen)
const MRL = IS_HEADSET || /layout=mr/.test(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true }); renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.02, 300), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, sstep = (x, a, b) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hash(i, j, k = 0) { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul((k | 0) + 7919, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const HEMI = new THREE.HemisphereLight(0xfff6ea, 0x5a5048, 1.1); scene.add(HEMI); const SUN = new THREE.DirectionalLight(0xfff2dc, 2.0); SUN.position.set(-6, 9, 14); scene.add(SUN);
const BG = new THREE.Color(0x15181c);
// ---------- the house's coordinates (metres): the light-lock door's wall is z = 0, your room is z < 0, the house z > 0, the floor y = 0 ----------
const HOUSE = new THREE.Group(); scene.add(HOUSE);
// materials of things beyond the door: while you are in your room they are drawn only where the doorway lets you see them (stencil), so in mixed
// reality the house never covers your real room
const STENCILED = new Set();
function hmat(m) { STENCILED.add(m); return m; }
// fine variation in world space, so no surface shows a repeating tile: value noise added to the colour (amp), at a scale in metres (sc)
const NOISE = `float hs3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(hs3(i),hs3(i+vec3(1,0,0)),f.x),mix(hs3(i+vec3(0,1,0)),hs3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs3(i+vec3(0,0,1)),hs3(i+vec3(1,0,1)),f.x),mix(hs3(i+vec3(0,1,1)),hs3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){return vn3(p)*0.5+vn3(p*2.03)*0.25+vn3(p*4.01)*0.125+vn3(p*8.1)*0.0625;}`;
let MAT_ID = 0;
function surf(color, { rough = 0.8, metal = 0, sc = 1, amp = 0.08, kind = 0, house = true } = {}) { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }), id = ++MAT_ID;
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;\n" + NOISE).replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 q = vWP / ${sc.toFixed(3)}; float n = fbm3(q) - 0.47; vec3 c = diffuseColor.rgb;
        ${kind === 1 ? "float pl = floor(vWP.x / 0.127 + 0.5); float off = hs3(vec3(pl, 3.0, 1.0)) * 7.0; float bd = floor((vWP.z + off) / 1.6); float pv = hs3(vec3(pl, bd, 2.0)); c *= 0.82 + 0.3 * pv; c *= 1.0 + 0.25 * (fbm3(vec3(vWP.x * 40.0, 0.0, vWP.z * 2.0 + pv * 9.0)) - 0.5); float seam = min(abs(fract(vWP.x / 0.127 + 0.5) - 0.5), 0.5); c *= mix(0.55, 1.0, smoothstep(0.0, 0.02, seam)); float es = abs(fract((vWP.z + off) / 1.6) - 0.5); c *= mix(0.6, 1.0, smoothstep(0.495, 0.49, es));" : ""}
        ${kind === 2 ? "float s = step(0.86, hs3(floor(vWP * 260.0))); c = mix(c, vec3(0.92), s * 0.6); c = mix(c, c * 0.45, step(0.9, hs3(floor(vWP * 190.0 + 3.0))) * 0.7);" : ""}
        diffuseColor.rgb = c * (1.0 + ${amp.toFixed(3)} * n * 2.0); }`); };
  m.customProgramCacheKey = () => "surf" + id; return house ? hmat(m) : m; }
// the house's walls are only drawn through the doorway while you stand in your room (and the machine, its cans and anything else that goes in, likewise)
function setStencilView(inRoom) { for (const m of STENCILED) { m.stencilWrite = inRoom; m.stencilFunc = THREE.EqualStencilFunc; m.stencilRef = 1; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; } }
// ---------- the house beyond the door: a light lock, a hallway, a dining room and the kitchen; walls 12 cm, ceilings 2.74 m (9 ft) ----------
// Plan (metres, house coordinates): light lock x -0.6..0.6, z 0..1.4 (its inner door in the wall of your room, its outer door into the hall); hallway
// x -0.6..1.7, z 0..7.6; dining room x -4.8..-0.6, z 4.4..8.6 (doorway from the hall at z 5.7..6.9); kitchen x -4.8..-0.6, z 8.6..12.6 (open to the dining
// room at x -4.4..-2.6); the sink under the kitchen's back window.
const CEIL = MRL ? 3.05 : 2.74, WT = 0.12, WALLS = [];
const M = { wall: surf(0xe9e4da, { sc: 0.7, amp: 0.035 }), ceil: surf(0xf2efe8, { sc: 0.9, amp: 0.02 }), wood: surf(0x9a6a40, { rough: 0.55, sc: 0.4, amp: 0.04, kind: 1 }), trim: surf(0xf6f4ee, { rough: 0.45, sc: 0.3, amp: 0.02 }),
  counter: surf(0x5a5650, { rough: 0.35, sc: 0.05, amp: 0.1, kind: 2 }), cab: surf(0x8b9488, { rough: 0.6, sc: 0.3, amp: 0.03 }), steel: surf(0xc8ccd0, { rough: 0.28, metal: 0.9, sc: 0.08, amp: 0.05 }),
  glass: hmat(new THREE.MeshPhysicalMaterial({ color: 0xdfeaf2, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.12, depthWrite: false })), tile: surf(0xd9d6cf, { rough: 0.3, sc: 0.12, amp: 0.05 }) };
function box(w, h, d, mat, x, y, z, parent = HOUSE, solid = false) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); if (solid) WALLS.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }); return m; }
// a wall along x at constant z (or along z at constant x), from a to b, with openings { a, b, y0, y1 }
function wall(axis, c, a, b, ops = [], mat = M.wall) { const seg = (u0, u1, y0, y1, solid) => { if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return; const L = u1 - u0, um = (u0 + u1) / 2, ym = (y0 + y1) / 2;
    if (axis === "x") box(L, y1 - y0, WT, mat, um, ym, c, HOUSE, solid); else box(WT, y1 - y0, L, mat, c, ym, um, HOUSE, solid); };
  ops = [...ops].sort((p, q) => p.a - q.a); let u = a; for (const o of ops) { seg(u, o.a, 0, CEIL, true); seg(o.a, o.b, 0, o.y0, o.y0 > 0.3); seg(o.a, o.b, o.y1, CEIL, false); u = o.b; } seg(u, b, 0, CEIL, true); }
// floors and ceilings
for (const [x0, x1, z0, z1] of [[-0.6, 1.7, 0, 7.6], [-4.8, -0.6, 4.4, 8.6], [-4.8, -0.6, 8.6, 12.6]]) { const fl = box(x1 - x0, 0.02, z1 - z0, M.wood, (x0 + x1) / 2, -0.01, (z0 + z1) / 2); const ce = box(x1 - x0, 0.02, z1 - z0, M.ceil, (x0 + x1) / 2, CEIL + 0.01, (z0 + z1) / 2); }
// the light lock's walls (its doors are in the machine file's door logic)
wall("z", -0.6, 0, 1.4); wall("z", 0.6, 0, 1.4); box(1.2, 0.02, 1.4, M.ceil, 0, 2.4, 0.7);
wall("x", 1.4, -0.6, 0.6, [{ a: -0.45, b: 0.45, y0: 0, y1: 2.05 }]);
// the house side of your room's wall, beside the light lock (the track comes through it at x 1.2, 2.3 m up)
wall("x", 0.06, 0.6, 1.7, [{ a: 1.12, b: 1.28, y0: 2.2, y1: 2.7 }]);
// the hallway
wall("z", 1.76, 0, 7.6); wall("z", -0.66, 1.4, 4.4); wall("z", -0.66, 4.4, 8.6, [{ a: 5.7, b: 6.22, y0: 0, y1: 2.1 }, { a: 6.22, b: 6.38, y0: 0, y1: 2.7 }, { a: 6.38, b: 6.9, y0: 0, y1: 2.1 }]); box(WT, 0.1, 0.16, M.wall, -0.66, 2.15, 6.3); wall("x", 7.66, -0.6, 1.7);
// the dining room and the kitchen
wall("x", 4.34, -4.8, -0.6); wall("z", -4.86, 4.4, 8.6, [{ a: 5.6, b: 7.4, y0: 0.85, y1: 2.15 }]); wall("x", 8.6, -4.8, -0.6, [{ a: -4.4, b: -3.98, y0: 0, y1: 2.1 }, { a: -3.98, b: -3.82, y0: 0, y1: 2.7 }, { a: -3.82, b: -2.6, y0: 0, y1: 2.1 }]); box(0.16, 0.1, WT, M.wall, -3.9, 2.15, 8.6);
wall("z", -4.86, 8.6, 12.6, [{ a: 9.6, b: 11.0, y0: 0.95, y1: 2.15 }]); wall("z", -0.54, 8.6, 12.6, [{ a: 9.8, b: 11.2, y0: 0.95, y1: 2.15 }]); wall("x", 12.66, -4.8, -0.6, [{ a: -4.5, b: -3.3, y0: 1.05, y1: 2.05 }]);
// window glass and trim
for (const [ax, c, a, b, y0, y1] of [["z", -4.86, 5.6, 7.4, 0.85, 2.15], ["z", -4.86, 9.6, 11.0, 0.95, 2.15], ["z", -0.54, 9.8, 11.2, 0.95, 2.15], ["x", 12.66, -4.5, -3.3, 1.05, 2.05]]) {
  const L = b - a, um = (a + b) / 2, ym = (y0 + y1) / 2; if (ax === "x") { box(L, y1 - y0, 0.01, M.glass, um, ym, c); box(L + 0.1, 0.05, 0.2, M.trim, um, y0 - 0.02, c - 0.05); box(0.04, y1 - y0, 0.04, M.trim, um, ym, c); }
  else { box(0.01, y1 - y0, L, M.glass, c, ym, um); box(0.2, 0.05, L + 0.1, M.trim, c + (c < 0 && c < -2 ? 0.05 : -0.05), y0 - 0.02, um); box(0.04, y1 - y0, 0.04, M.trim, c, ym, um); } }
// baseboards
for (const [x0, x1, z0, z1] of [[-0.6, 1.7, 1.4, 7.6], [-4.8, -0.6, 4.4, 8.6], [-4.8, -0.6, 8.6, 12.6]]) { box(x1 - x0, 0.09, 0.015, M.trim, (x0 + x1) / 2, 0.045, z0 + 0.07); box(x1 - x0, 0.09, 0.015, M.trim, (x0 + x1) / 2, 0.045, z1 - 0.07); }
// the kitchen: base cabinets and a counter along the back wall, the sink, a faucet, a backsplash, upper cabinets beside the window
box(2.6, 0.86, 0.6, M.cab, -3.5, 0.43, 12.3, HOUSE, true); const ct = box(2.64, 0.04, 0.64, M.counter, -3.5, 0.9, 12.28);
// the sink: a stainless basin let into the counter (drawn as its rim, walls and floor), drain, faucet
const SINK = { x: -3.9, z: 12.3, top: 0.92, bottom: 0.72 };
{ const g = new THREE.Group(); g.position.set(SINK.x, 0, SINK.z); HOUSE.add(g); box(0.6, 0.012, 0.46, M.steel, 0, SINK.top - 0.005, 0, g); box(0.54, 0.008, 0.4, M.steel, 0, SINK.bottom, 0, g);
  for (const [w, d, x, z] of [[0.54, 0.008, 0, -0.2], [0.54, 0.008, 0, 0.2], [0.008, 0.4, -0.27, 0], [0.008, 0.4, 0.27, 0]]) box(w, SINK.top - SINK.bottom, d, M.steel, x, (SINK.top + SINK.bottom) / 2, z, g);
  const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.004, 24), surf(0x6a6e72, { metal: 0.9, rough: 0.3, sc: 0.05 })); dr.position.set(0.05, SINK.bottom + 0.005, 0.02); g.add(dr);
  const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.3, 16), M.steel); fp.position.set(0.18, SINK.top + 0.15, 0.24); g.add(fp); const sp = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 10, 24, Math.PI), M.steel); sp.rotation.y = Math.PI / 2; sp.position.set(0.18, SINK.top + 0.3, 0.13); g.add(sp); }
box(2.6, 0.5, 0.01, M.tile, -3.5, 1.17, 12.595); box(0.9, 0.75, 0.33, M.cab, -1.95 - 0.2, 1.75, 12.44); box(0.8, 0.75, 0.33, M.cab, -4.6 + 0.2, 1.75, 12.44);
// a fridge, a dining table with chairs, a runner and frames in the hall: so the rooms read as a house
box(0.75, 1.75, 0.7, surf(0xe8e8e6, { rough: 0.3, sc: 0.3, amp: 0.02 }), -1.0, 0.875, 12.2, HOUSE, true);
{ const tw = surf(0x6e4a2c, { rough: 0.5, sc: 0.25, amp: 0.05 }); box(1.6, 0.04, 0.9, tw, -2.8, 0.75, 6.4, HOUSE, true); for (const [x, z] of [[-3.5, 6.0], [-2.1, 6.0], [-3.5, 6.8], [-2.1, 6.8]]) box(0.05, 0.73, 0.05, tw, x, 0.365, z);
  for (const [x, z, r] of [[-3.2, 5.6, 0], [-2.4, 5.6, 0], [-3.2, 7.2, Math.PI], [-2.4, 7.2, Math.PI]]) { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = r; HOUSE.add(c); box(0.42, 0.04, 0.42, tw, 0, 0.45, 0, c); box(0.42, 0.45, 0.04, tw, 0, 0.7, -0.2, c); for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(0.03, 0.45, 0.03, tw, a, 0.225, b, c); } }
box(0.8, 0.01, 4.5, surf(0x7a3a2a, { rough: 0.9, sc: 0.06, amp: 0.12 }), 0.55, 0.006, 4.6);
for (const [z, c] of [[3.0, 0x56708a], [5.0, 0x8a6a4a]]) { box(0.03, 0.5, 0.7, M.trim, 1.69, 1.55, z); box(0.032, 0.42, 0.62, surf(c, { sc: 0.08, amp: 0.25 }), 1.69, 1.55, z); }
// lights: a ceiling fixture in each room
for (const [x, z] of [[0.55, 3.5], [-2.7, 6.5], [-2.7, 10.6], [0, 0.7]]) { const L = new THREE.PointLight(0xfff0dc, 3.2, 9, 1.6); L.position.set(x, CEIL - 0.25, z); HOUSE.add(L); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.08, 20), hmat(new THREE.MeshStandardMaterial({ color: 0xfff8ec, emissive: 0xfff0d8, emissiveIntensity: 1.2 }))); f.position.set(x, CEIL - 0.04, z); HOUSE.add(f); }
// ---------- outside the windows: a lawn, a fence, trees, the street and the houses across it, the sky ----------
{ const grass = surf(0x557a3a, { rough: 0.95, sc: 1.6, amp: 0.22 }); const g = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), grass); g.position.set(-2, -0.05, 6); HOUSE.add(g);
  const road = surf(0x3c3d3f, { rough: 0.9, sc: 0.5, amp: 0.15 }); box(8, 0.02, 160, road, -22, -0.03, 6); box(1.5, 0.05, 160, surf(0xa8a6a0, { sc: 0.4, amp: 0.1 }), -17.2, -0.02, 6);
  const fence = surf(0xb89a72, { rough: 0.8, sc: 0.2, amp: 0.12 }); for (let z = -6; z <= 22; z += 0.14) box(0.09, 1.5, 0.02, fence, -12, 0.75 - 0.05 * hash(z * 50 | 0, 3), z); box(0.05, 0.09, 28, fence, -11.96, 0.4, 8); box(0.05, 0.09, 28, fence, -11.96, 1.2, 8);
  const bark = surf(0x5a4632, { rough: 0.95, sc: 0.15, amp: 0.2 }); for (let i = 0; i < 9; i++) { const x = -7 - 3.5 * hash(i, 1), z = -2 + 26 * hash(i, 2) , h = 3 + 3 * hash(i, 3); if (x > -6.2 && z > 3 && z < 14) continue; const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h, 9), bark); t.position.set(x, h / 2, z); HOUSE.add(t);
    const leaf = surf(new THREE.Color().setHSL(0.27 + 0.05 * hash(i, 4), 0.45, 0.24 + 0.08 * hash(i, 5)), { rough: 0.9, sc: 0.5, amp: 0.35 }); for (let k = 0; k < 6; k++) { const r = 0.9 + 0.8 * hash(i, k + 10), s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), leaf); s.position.set(x + (hash(i, k + 20) - 0.5) * 2, h + (hash(i, k + 30) - 0.2) * 1.6, z + (hash(i, k + 40) - 0.5) * 2); s.scale.y = 0.8; HOUSE.add(s); } }
  for (let i = 0; i < 4; i++) { const z = -10 + 12 * i, c = [0xc9b9a0, 0x9aa8b0, 0xd8d0c2, 0xa89070][i]; const hb = box(9, 5.5, 8, surf(c, { sc: 0.35, amp: 0.06 }), -32, 2.75, z); const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.6, 4), surf(0x4a4040, { sc: 0.3, amp: 0.15 })); roof.rotation.y = Math.PI / 4; roof.position.set(-32, 6.8, z); roof.scale.set(1, 1, 0.8); HOUSE.add(roof);
    for (const [dz, dy] of [[-2, 1.6], [2, 1.6], [-2, 4.1], [2, 4.1]]) box(0.05, 1.2, 1.0, surf(0x2a3440, { rough: 0.2, sc: 0.3, amp: 0.1 }), -27.47, dy, z + dz); }
  const sky = hmat(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: {}, vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.86,0.9,0.94), vec3(0.42,0.62,0.86), smoothstep(0.0, 0.5, h)); gl_FragColor = vec4(c, 1.0); }" })); const sk = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), sky); sk.position.set(-2, 0, 6); sk.renderOrder = -5; HOUSE.add(sk); }
// ---------- your room (z < 0): in mixed reality your real room; on a screen or in VR a plain stand-in room 10 ft high. In it: the side table with its
// coaster, the track overhead, and the light-lock door ----------
const ROOMH = 3.05;
const R = { trim: surf(0xf4f2ec, { rough: 0.45, sc: 0.3, amp: 0.02, house: false }), door: surf(0xeeebe4, { rough: 0.5, sc: 0.4, amp: 0.02, house: false }), table: surf(0x7a5236, { rough: 0.5, sc: 0.3, amp: 0.05, house: false }) };
const STANDIN = new THREE.Group(); HOUSE.add(STANDIN);
{ const fl = surf(0x8a8278, { rough: 0.95, sc: 0.08, amp: 0.12, house: false }), wl = surf(0xd8d2c6, { sc: 0.8, amp: 0.03, house: false }), ce = surf(0xefece6, { sc: 0.9, amp: 0.02, house: false });
  box(6, 0.02, 6, fl, 0.4, -0.01, -3, STANDIN); box(6, 0.02, 6, ce, 0.4, ROOMH, -3, STANDIN); box(0.1, ROOMH, 6, wl, -2.6, ROOMH / 2, -3, STANDIN); box(0.1, ROOMH, 6, wl, 3.4, ROOMH / 2, -3, STANDIN); box(6, ROOMH, 0.1, wl, 0.4, ROOMH / 2, -6, STANDIN);
  box(2.15, ROOMH, 0.1, wl, -1.6, ROOMH / 2, -0.05, STANDIN); box(0.67, ROOMH, 0.1, wl, 0.785, ROOMH / 2, -0.05, STANDIN); box(2.12, ROOMH, 0.1, wl, 2.34, ROOMH / 2, -0.05, STANDIN); box(0.16, 2.2, 0.1, wl, 1.2, 1.1, -0.05, STANDIN); box(0.16, ROOMH - 2.7, 0.1, wl, 1.2, (ROOMH + 2.7) / 2, -0.05, STANDIN); box(0.9, ROOMH - 2.05, 0.1, wl, 0, (ROOMH + 2.05) / 2, -0.05, STANDIN);
  const sofa = surf(0x55606e, { rough: 0.9, sc: 0.05, amp: 0.1, house: false }); box(2.0, 0.42, 0.9, sofa, -1.2, 0.21, -4.2, STANDIN); box(2.0, 0.45, 0.2, sofa, -1.2, 0.62, -4.6, STANDIN); box(0.2, 0.25, 0.9, sofa, -2.15, 0.55, -4.2, STANDIN); box(0.2, 0.25, 0.9, sofa, -0.25, 0.55, -4.2, STANDIN); }
{ const L = new THREE.PointLight(0xfff0dc, 3.0, 10, 1.4); L.position.set(0.4, ROOMH - 0.3, -3); STANDIN.add(L); }
const ROOM_WALLS = [{ x0: -2.6, x1: -0.45, z0: -0.1, z1: 0.0 }, { x0: 0.45, x1: 3.4, z0: -0.1, z1: 0.0 }, { x0: -2.7, x1: -2.55, z0: -6, z1: 0 }, { x0: 3.35, x1: 3.5, z0: -6, z1: 0 }, { x0: -2.6, x1: 3.4, z0: -6.1, z1: -5.95 }];
// the light-lock door as it stands in your room: casing and a thin surround (stand it against a wall of your room); its two sliding doors
const PORTAL = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.05), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, side: THREE.DoubleSide }));
PORTAL.position.set(0, 1.025, 0.001); PORTAL.renderOrder = -10; HOUSE.add(PORTAL);
{ box(0.08, 2.13, 0.16, R.trim, -0.49, 1.065, 0); box(0.08, 2.13, 0.16, R.trim, 0.49, 1.065, 0); box(1.06, 0.08, 0.16, R.trim, 0, 2.09, 0); }
const DOOR_IN = box(0.9, 2.04, 0.04, R.door, 0, 1.02, -0.01), DOOR_OUT = box(0.9, 2.04, 0.04, surf(0xeeebe4, { rough: 0.5, sc: 0.4, amp: 0.02 }), 0, 1.02, 1.4);
for (const d of [DOOR_IN, DOOR_OUT]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.03), d === DOOR_IN ? surf(0xb8bcc0, { metal: 0.8, rough: 0.3, house: false }) : M.steel); h.position.set(-0.35, 0, 0.03); d.add(h); const h2 = h.clone(); h2.position.z = -0.03; d.add(h2); }
const LL = { inner: 0, outer: 0, last: "room" };
// the side table with the coaster: a round wooden top 50 cm across, 60 cm high
const TABLE = { x: 1.2, z: -2.2, top: 0.6 };
{ const g = new THREE.Group(); TABLE.g = g; g.position.set(TABLE.x, 0, TABLE.z); HOUSE.add(g); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 40), R.table); top.position.y = TABLE.top - 0.0125; g.add(top); g.userData.part = "table"; top.userData.part = "table";
  for (let i = 0; i < 3; i++) { const a = i * 2.094, l = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, TABLE.top - 0.02, 10), R.table); l.position.set(Math.cos(a) * 0.17, (TABLE.top - 0.02) / 2, Math.sin(a) * 0.17); l.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); l.userData.part = "table"; g.add(l); } }
// which side of the door you are on, and the two doors: the inner one opens for you from your room while the outer is shut; once you are in the light
// lock it closes behind you, then the outer one opens; the same in reverse
function lightLockStep(dt, p) { const inLock = p.z > 0.05 && p.z < 1.35 && Math.abs(p.x) < 0.6, inRoom = p.z <= 0.05, inHouse = !inLock && !inRoom; let ti = 0, to = 0;
  if (inRoom) { LL.last = "room"; ti = LL.outer < 0.02 && Math.abs(p.x) < 1.0 && p.z > -1.3 ? 1 : 0; }
  else if (inHouse) { LL.last = "house"; to = LL.inner < 0.02 && Math.abs(p.x) < 1.0 && p.z < 2.7 ? 1 : 0; }
  else if (LL.last === "room") { ti = 0; to = LL.inner < 0.02 ? 1 : 0; if (p.z > 1.0 && LL.outer > 0.9) LL.last = "room"; }
  else { to = 0; ti = LL.outer < 0.02 ? 1 : 0; }
  const k = dt / 1.3; LL.inner = clampN(LL.inner + Math.sign(ti - LL.inner) * Math.min(k, Math.abs(ti - LL.inner)), 0, 1); LL.outer = clampN(LL.outer + Math.sign(to - LL.outer) * Math.min(k, Math.abs(to - LL.outer)), 0, 1);
  DOOR_IN.position.x = -0.92 * LL.inner; DOOR_OUT.position.x = -0.92 * LL.outer; return { inRoom, inLock, inHouse }; }
// ---------- the HUD: glowing brackets round the thing named, a leader line out to its name (no box behind it: a soft dark glow keeps it readable),
// the name large in cream (italic when it is a Latin name), what it is and its size in cyan under a rule; drawn on top, the same apparent size at any
// distance. B (or L) hides and shows it ----------
const LBL = (() => { const G = new THREE.Group(); scene.add(G); const pool = [], CY = "#8ff0ff";
  const brT = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.strokeStyle = CY; g.lineWidth = 12; g.lineCap = "round"; g.shadowColor = "rgba(0,10,16,0.9)"; g.shadowBlur = 10;
    for (const [x, y, sx, sy] of [[16, 16, 1, 1], [240, 16, -1, 1], [16, 240, 1, -1], [240, 240, -1, -1]]) { g.beginPath(); g.moveTo(x, y + sy * 62); g.lineTo(x, y); g.lineTo(x + sx * 62, y); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  function make() { const c = document.createElement("canvas"); c.width = 2048; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); sp.renderOrder = 60;
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(), V3()]), new THREE.LineBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.9, depthTest: false })); ln.renderOrder = 59; ln.frustumCulled = false;
    const br = new THREE.Sprite(new THREE.SpriteMaterial({ map: brT, transparent: true, depthTest: false, toneMapped: false })); br.renderOrder = 61;
    G.add(sp, ln, br); return { c, t, sp, ln, br, txt: "", w: 0.5 }; }
  // "green alga (Chlamydomonas), 10 µm" -> name Chlamydomonas (Latin, italic), detail "green alga · 10 µm"; "mould thread (hypha)" -> name "mould thread", detail "hypha";
  // "dust: a quartz grain 12 µm across" -> name "dust", detail "a quartz grain 12 µm across"
  function split(s) { let m = s.match(/^(.*?)\s*\(([^)]+)\)\s*,?\s*(.*)$/); if (m) { const out = [m[1], m[3]].filter(Boolean).join(" · "); return /^[A-Z]/.test(m[2]) ? { name: m[2], det: out, lat: true } : { name: m[1], det: [m[2], m[3]].filter(Boolean).join(" · "), lat: false }; }
    m = s.match(/^([^:]+):\s*(.*)$/); if (m) return { name: m[1], det: m[2], lat: false }; m = s.match(/^([A-Z][a-z]+)\s+(.*)$/); if (m) return { name: m[1], det: m[2], lat: true }; return { name: s, det: "", lat: false }; }
  function text(L, s, right) { const key = s + right; if (L.txt === key) return; L.txt = key; const g = L.c.getContext("2d"), P = split(s); g.clearRect(0, 0, 2048, 256);
    g.font = `${P.lat ? "italic " : ""}600 96px Georgia, serif`; const nw = g.measureText(P.name).width; g.font = "600 62px -apple-system, Helvetica, sans-serif"; const dw = P.det ? g.measureText(P.det).width : 0; const w = Math.min(2000, Math.max(nw, dw) + 40), x0 = right ? 20 : 2048 - 20 - w;
    g.shadowColor = "rgba(0,8,14,0.95)"; g.shadowBlur = 14; g.fillStyle = "#fff1c8"; g.font = `${P.lat ? "italic " : ""}600 96px Georgia, serif`; g.fillText(P.name, x0 + 10, 108, 1980);
    g.strokeStyle = CY; g.lineWidth = 5; g.beginPath(); g.moveTo(right ? 0 : 2048, 138); g.lineTo(right ? x0 + w : x0, 138); g.stroke();
    if (P.det) { g.fillStyle = "#c8f4ff"; g.font = "600 62px -apple-system, Helvetica, sans-serif"; g.fillText(P.det, x0 + 10, 212, 1980); } L.t.needsUpdate = true; }
  // items: { text, at: the world point named, pos: where the label's rule starts }
  const _c = V3();
  function show(items) { while (pool.length < items.length) pool.push(make()); camera.getWorldPosition(_c);
    pool.forEach((L, i) => { const it = items[i], on = !!it; L.sp.visible = L.ln.visible = L.br.visible = on; if (!on) return; const right = it.pos.clone().project(camera).x >= it.at.clone().project(camera).x; text(L, it.text, right);
      const d = Math.max(0.2, _c.distanceTo(it.pos)), h = d * (renderer.xr.isPresenting ? 0.075 : 0.1); L.sp.scale.set(h * 8, h, 1); L.sp.center.set(right ? 0 : 1, 138 / 256 * 0 + 0.46); L.sp.position.copy(it.pos);
      const db = Math.max(0.2, _c.distanceTo(it.at)), bs = db * 0.065; L.br.position.copy(it.at); L.br.scale.set(bs, bs, 1);
      const a = L.ln.geometry.attributes.position, dir = it.pos.clone().sub(it.at), off = Math.min(dir.length(), bs * 0.5); dir.normalize(); a.setXYZ(0, it.at.x + dir.x * off, it.at.y + dir.y * off, it.at.z + dir.z * off); a.setXYZ(1, it.pos.x, it.pos.y, it.pos.z); a.setXYZ(2, it.pos.x, it.pos.y, it.pos.z); a.needsUpdate = true; }); }
  return { show, hide: () => show([]), G }; })();
// ---------- the machine ----------
// A carriage runs under a ceiling track of 2040 V-slot aluminium extrusion hung 2.3 m up on threaded rod, from a dock over the side table, along your
// room's wall, through a 3-inch port in the wall into the hallway, round two corners on turntables, through the dining room and into the kitchen, to a
// point over the sink: 19 m of track. It lowers a three-fingered gripper on a winch line to lift the can off a weighing coaster, carries it to a pour
// cradle on the wall over the sink, which tips the can out, then turns the other way and lets the empty can slide down a chute into the recycling bin.
const PARTS = {
  table: { name: "Side table", spec: "any small table; the coaster sits on it", qty: 1, price: 0, buy: "you have one", what: "where people set their half-finished cans down" },
  coaster: { name: "Weighing coaster", spec: "3D-printed PETG pad 11 cm across over a load cell; a 4 mm lip centres the can", qty: 1, price: 2, buy: "3D print (STL), about 40 g of PETG", what: "the can is set down here; the load cell under it tells the machine a can is waiting and how full it is" },
  loadcell: { name: "Load cell, 1 kg, with HX711 amplifier", spec: "aluminium bar strain gauge + 24-bit HX711 board", qty: 1, price: 9, buy: "Amazon: \"HX711 load cell 1kg kit\"", what: "weighs the can: about 15 g empty, 200 g half-drunk, 370 g full; a reading over 30 g for 3 s means a can is waiting" },
  esp32c3: { name: "ESP32-C3 SuperMini", spec: "Wi-Fi microcontroller, USB-C powered", qty: 1, price: 5, buy: "Amazon / AliExpress: \"ESP32-C3 SuperMini\"", what: "reads the load cell and tells the carriage over Wi-Fi (ESPHome or plain MQTT) that a can is waiting" },
  usb: { name: "USB-C cable and 5 V charger", spec: "2 m cable, any phone charger", qty: 1, price: 6, buy: "Amazon / any store", what: "powers the coaster's board" },
  track: { name: "V-slot 2040 aluminium extrusion", spec: "20 × 40 mm, 1.5 m lengths joined end to end with joining strips; 19 m in all", qty: 13, price: 13, buy: "OpenBuilds Part Store or Amazon: \"V-slot 2040 1500mm\"", what: "the rail the carriage rolls on, hung along the walls just under the ceiling, out of everyone's way" },
  joiner: { name: "Joining strips and T-nuts", spec: "M5 drop-in T-nuts, 2040 joining plates", qty: 14, price: 2, buy: "OpenBuilds / Amazon", what: "join the extrusion lengths so the wheels roll over the joints smoothly" },
  rod: { name: "Threaded rod, 3/8\"-16, with ceiling anchors", spec: "zinc-plated steel, cut to length; toggle-bolt or joist anchors; nuts and washers", qty: 20, price: 3, buy: "Home Depot / Lowe's: \"3/8 in. x 36 in. threaded rod\", \"snaptoggle\" anchors", what: "hang the track from the ceiling every metre or so" },
  bracket: { name: "Rod-to-extrusion bracket", spec: "steel angle bracket with an M5 T-nut and a 3/8\" coupling nut", qty: 20, price: 2, buy: "Home Depot (Simpson angle) + Amazon T-nuts", what: "holds the extrusion level under each rod" },
  port: { name: "Pass-through opening", spec: "16 × 50 cm slot cut in the drywall between two studs, above the door header (or anywhere in a plain wall), lined with 1×2 pine and trimmed; brush strip on both faces", qty: 3, price: 12, buy: "Home Depot: drywall saw, 1×2 pine, casing trim, \"brush strip\"", what: "lets the carriage, with the can lifted snug under it, through a wall: from your room into the hall, over the dining-room door, over the kitchen opening" },
  turntable: { name: "Corner turntable", spec: "6\" lazy-susan bearing, a 40 cm stub of extrusion on it, NEMA 17 stepper with GT2 belt and pulleys, A4988 driver, hall-sensor home", qty: 2, price: 34, buy: "Home Depot: lazy susan bearing; Amazon: NEMA17, GT2 kit, A4988", what: "turns the carriage 90° at a corner: it rolls on, the stub swings round with it, it rolls off" },
  carriage: { name: "Carriage body", spec: "3D-printed PETG housing with a clear acrylic side, 16 × 9 × 11 cm", qty: 1, price: 6, buy: "3D print (STL) + 2 mm acrylic offcut", what: "carries the battery, controller, drive and winch" },
  vwheel: { name: "V-slot wheels", spec: "Delrin dual-bearing V wheels with eccentric spacers", qty: 4, price: 3, buy: "OpenBuilds: \"Solid V Wheel kit\"", what: "ride in the extrusion's slots so the carriage can't fall or twist" },
  drive: { name: "Drive motor and wheel", spec: "12 V 60 rpm 37 mm metal gear motor with encoder; 60 mm polyurethane wheel pressed on the rail by a spring", qty: 1, price: 18, buy: "Amazon: \"37mm 12V 60rpm gear motor encoder\"; skate wheel", what: "drives the carriage along the rail at about 0.3 m/s" },
  battery: { name: "Battery pack", spec: "3S 18650 Li-ion, 11.1 V 2600 mAh with BMS", qty: 1, price: 22, buy: "Amazon: \"3S 18650 battery pack BMS\"", what: "powers the carriage; it recharges at the dock between runs (a run uses about 1%)" },
  esp32: { name: "ESP32 DevKit and motor driver", spec: "ESP32-WROOM DevKitC, TB6612FNG dual motor driver, LM2596 5 V buck", qty: 1, price: 16, buy: "Amazon", what: "the carriage's brain: runs the drive, the winch and the gripper, reads its sensors, talks to the coaster and the corners over Wi-Fi" },
  markers: { name: "Position markers", spec: "A3144 hall sensors on the carriage, 6 × 3 mm neodymium magnets glued on the rail at stops and corners; a limit switch at each end", qty: 1, price: 8, buy: "Amazon", what: "tell the carriage exactly where it is along the track" },
  winch: { name: "Winch", spec: "N20 12 V 100 rpm gear motor with encoder, 3D-printed 30 mm spool, 20 lb braided fishing line", qty: 1, price: 16, buy: "Amazon: N20 motor; Walmart / Amazon: PowerPro braid", what: "lowers and raises the gripper, about 12 cm/s" },
  gripper: { name: "Gripper", spec: "three 3D-printed fingers with TPU pads, driven by an MG996R servo through a lead screw hub", qty: 1, price: 14, buy: "3D print (STL) + Amazon: MG996R servo", what: "closes round the can's body to lift it" },
  tof: { name: "Distance sensor (looking down)", spec: "VL53L1X time-of-flight, 4 m range", qty: 1, price: 9, buy: "Amazon / Adafruit", what: "checks the space under the carriage is clear before it lowers; stops the winch if anything comes under it" },
  pir: { name: "Motion sensor", spec: "AM312 mini PIR", qty: 1, price: 2, buy: "Amazon", what: "notices a person nearby; the carriage won't lower while someone is moving beneath it" },
  dock: { name: "Charging dock", spec: "spring pogo-pin contacts on a printed block at the end of the track, 12.6 V Li-ion charger", qty: 1, price: 14, buy: "Amazon: \"pogo pin connector\", \"12.6V 1A charger\"", what: "the carriage parks here over the side table and charges" },
  power: { name: "12 V wall adapter and wiring", spec: "12 V 5 A adapter, 18 AWG wire stapled along the track, Wago connectors", qty: 1, price: 18, buy: "Amazon / Home Depot", what: "powers the corner turntables and the pour cradle" },
  cradle: { name: "Pour cradle", spec: "3D-printed cup with a spring clip, on a DS3225 270° 25 kg servo, wall bracket of 1\" aluminium angle", qty: 1, price: 28, buy: "3D print (STL) + Amazon: DS3225 270 servo; Home Depot: aluminium angle", what: "takes the can from the gripper, tips it over the sink to pour it out, then turns the other way and lets it go down the chute" },
  chute: { name: "Chute", spec: "half of a 3\" PVC pipe, 1.7 m, on two shelf brackets", qty: 1, price: 12, buy: "Home Depot: 3 in. PVC pipe, cut lengthwise", what: "rolls the empty can from the cradle to the recycling bin" },
  bin: { name: "Recycling bin", spec: "any open-topped bin about 75 cm tall", qty: 1, price: 20, buy: "Target / Home Depot", what: "where the empty cans end up" },
  sink: { name: "Kitchen sink", spec: "yours", qty: 1, price: 0, buy: "-", what: "where the soda is poured out" },
  can: { name: "A half-drunk can of soda", spec: "355 mL (12 oz) aluminium can", qty: 0, price: 0, buy: "-", what: "what the machine is for" } };
const PICK = []; function part(o, key) { o.traverse(c => { if (c.isMesh) { c.userData.part = key; PICK.push(c); } }); return o; }
for (const c of HOUSE.children) if (c.userData.part === "table") part(c, "table");
// track materials: anodised aluminium, the part in your room drawn normally, the rest only through the door while you are in your room
const ALU_R = surf(0xb9bdc2, { rough: 0.35, metal: 0.85, sc: 0.05, amp: 0.05, house: false }), ALU_H = surf(0xb9bdc2, { rough: 0.35, metal: 0.85, sc: 0.05, amp: 0.05 });
const ZINC_R = surf(0x9ea3a8, { rough: 0.4, metal: 0.8, sc: 0.02, amp: 0.15, house: false }), ZINC_H = surf(0x9ea3a8, { rough: 0.4, metal: 0.8, sc: 0.02, amp: 0.15 });
const TRACK_Y = 2.62;
// the 2040 profile: 20 mm wide, 40 mm tall, a T-slot in each narrow face and two in each broad face
const PROFILE = (() => { const s = new THREE.Shape(), w = 0.01, h = 0.02, so = 0.003, sd = 0.0045; const pts = [[-w, -h], [-so, -h], [-so, -h + sd], [so, -h + sd], [so, -h], [w, -h], [w, -h + 0.007], [w - sd, -h + 0.007], [w - sd, -h + 0.013], [w, -h + 0.013], [w, h - 0.013], [w - sd, h - 0.013], [w - sd, h - 0.007], [w, h - 0.007], [w, h], [so, h], [so, h - sd], [-so, h - sd], [-so, h], [-w, h], [-w, h - 0.007], [-w + sd, h - 0.007], [-w + sd, h - 0.013], [-w, h - 0.013], [-w, -h + 0.013], [-w + sd, -h + 0.013], [-w + sd, -h + 0.007], [-w, -h + 0.007]];
  s.moveTo(...pts[0]); for (const p of pts.slice(1)) s.lineTo(...p); return s; })();
function rail(x0, z0, x1, z1, mat, parent = HOUSE) { const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.ExtrudeGeometry(PROFILE, { depth: L, bevelEnabled: false }), m = new THREE.Mesh(g, mat); m.position.set(x0, TRACK_Y, z0); m.rotation.y = Math.atan2(x1 - x0, z1 - z0); parent.add(m); return part(m, "track"); }
const ROUTE = MRL ? [V3(1.2, 0, -2.2), V3(1.2, 0, 0.7), V3(-1.0, 0, 0.7), V3(-1.0, 0, 2.4)] : [V3(1.2, 0, -2.2), V3(1.2, 0, 6.3), V3(-3.9, 0, 6.3), V3(-3.9, 0, 12.15)], TT = 0.21;
if (!MRL) { rail(1.2, -2.45, 1.2, 0, ALU_R); rail(1.2, 0, 1.2, 6.3 - TT, ALU_H); rail(1.2 - TT, 6.3, -3.9 + TT, 6.3, ALU_H); rail(-3.9, 6.3 + TT, -3.9, 12.3, ALU_H); }
// hangers every metre or so: rod up to the ceiling, an angle bracket at the rail
let MR_CEIL = ROOMH;
function hanger(x, z, parent = HOUSE) { const inRoom = z < 0 || MRL, top = MRL ? MR_CEIL : inRoom ? ROOMH : CEIL, rodM = inRoom ? ZINC_R : ZINC_H, r = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, top - TRACK_Y - 0.02, 8), rodM); r.position.set(x, (top + TRACK_Y + 0.02) / 2, z); parent.add(r); part(r, "rod");
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.04), rodM); b.position.set(x, TRACK_Y + 0.026, z); parent.add(b); part(b, "bracket"); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 16), rodM); a.position.set(x, top - 0.003, z); parent.add(a); part(a, "rod"); }
if (!MRL) { for (let z = -2.3; z < 6.0; z += 1.05) hanger(1.2, z); for (let x = 0.9; x > -3.7; x -= 1.05) hanger(x, 6.3); for (let z = 6.7; z < 12.3; z += 1.05) hanger(-3.9, z); }
// the pass-throughs: framed slots 16 cm wide where the track crosses a wall, from 2.2 to 2.7 m (above the door headers)
if (!MRL) for (const [x, z, alongX, house] of [[1.2, -0.11, false, false], [1.2, 0.06, false, true], [-0.66, 6.3, true, true], [-3.9, 8.6, false, true]]) { const tm = house ? surf(0xf4f2ec, { rough: 0.45, sc: 0.3, amp: 0.02 }) : surf(0xf4f2ec, { rough: 0.45, sc: 0.3, amp: 0.02, house: false }), g = new THREE.Group(); g.position.set(x, 2.45, z); if (alongX) g.rotation.y = Math.PI / 2; HOUSE.add(g);
  for (const [w, h, px, py] of [[0.22, 0.03, 0, -0.265], [0.22, 0.03, 0, 0.265], [0.03, 0.56, -0.095, 0], [0.03, 0.56, 0.095, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, house ? 0.14 : 0.03), tm); b.position.set(px, py, 0); g.add(b); } part(g, "port"); }
// the corner turntables
const TURN = [], TRACKG = new THREE.Group(), CEIL_H = CEIL; HOUSE.add(TRACKG);
function makeTurn(c, i, parent = HOUSE) { const CEIL = MRL ? MR_CEIL : CEIL_H; const g = new THREE.Group(); g.position.set(c.x, TRACK_Y, c.z); parent.add(g); const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 32), ZINC_H); plate.position.y = CEIL - TRACK_Y - 0.005; g.add(plate);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, CEIL - TRACK_Y - 0.1, 8), ZINC_H); rod.position.y = (CEIL - TRACK_Y) / 2 + 0.05; g.add(rod); const bear = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.012, 32), surf(0x8a8e92, { metal: 0.8, rough: 0.35 })); bear.position.y = 0.09; g.add(bear);
  const mot = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), surf(0x222428, { rough: 0.5, sc: 0.02 })); mot.position.set(0.1, 0.12, 0); g.add(mot); const spin = new THREE.Group(); spin.position.y = 0; g.add(spin);
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 32), ALU_H); disk.position.y = 0.075; spin.add(disk); const stub = new THREE.Mesh(new THREE.ExtrudeGeometry(PROFILE, { depth: 0.4, bevelEnabled: false }), ALU_H); stub.position.z = -0.2; spin.add(stub);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.02), ALU_H); arm.position.y = 0.045; spin.add(arm); part(g, "turntable"); spin.rotation.y = i === 0 ? 0 : -Math.PI / 2; return { g, spin }; }
if (!MRL) ROUTE.slice(1, 3).forEach((c, i) => TURN.push(makeTurn(c, i)));
// the coaster on the side table: printed pad, the load cell under it, the little board and its USB cable down a leg
{ const g = new THREE.Group(); TABLE.cg = g; g.position.set(TABLE.x, TABLE.top, TABLE.z); HOUSE.add(g); const pla = surf(0xf0efe9, { rough: 0.6, sc: 0.01, amp: 0.05, house: false });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.062, 0.006, 40), pla); base.position.y = 0.003; g.add(base); part(base, "coaster"); const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.005, 40), pla); pad.position.y = 0.0125; g.add(pad); part(pad, "coaster");
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.002, 6, 40), pla); lip.rotation.x = Math.PI / 2; lip.position.y = 0.016; g.add(lip); part(lip, "coaster");
  const cell = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.0127, 0.0127), surf(0xc0c4c8, { metal: 0.8, rough: 0.35, house: false })); cell.position.y = 0.006 + 0.0003; g.add(cell); part(cell, "loadcell");
  const hx = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.003, 0.021), surf(0x1a6a3a, { rough: 0.5, sc: 0.005, amp: 0.2, house: false })); hx.position.set(0.1, 0.0015, 0.05); g.add(hx); part(hx, "loadcell");
  const ec = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.003, 0.018), surf(0x1a1a28, { rough: 0.5, sc: 0.005, amp: 0.2, house: false })); ec.position.set(0.1, 0.0015, 0.08); g.add(ec); part(ec, "esp32c3");
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0.11, 0, 0.09), V3(0.2, -0.005, 0.12), V3(0.24, -0.02, 0.1), V3(0.23, -0.3, 0.08), V3(0.26, -0.6, 0.15), V3(0.5, -0.6, 0.6)]), 40, 0.0022, 6), surf(0x202020, { rough: 0.7, house: false })); g.add(cable); part(cable, "usb"); }
// the dock at the home end of the track, and the 12 V feed along the track
const TRACK_POWER = [];
const DOCK = new THREE.Group(); DOCK.position.set(1.2, TRACK_Y - 0.04, -2.43); HOUSE.add(DOCK); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.03), surf(0x30343a, { rough: 0.6, sc: 0.01, house: false })); DOCK.add(b); for (const x of [-0.012, 0.012]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.01, 8), surf(0xd8b050, { metal: 0.9, rough: 0.3, house: false })); p.rotation.x = Math.PI / 2; p.position.set(x, -0.01, 0.018); DOCK.add(p); } part(DOCK, "dock"); }
{ const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(1.2, TRACK_Y + 0.03, -2.43), V3(1.2, TRACK_Y + 0.03, -1.0), V3(1.2, TRACK_Y + 0.03, -0.15), V3(1.05, TRACK_Y + 0.03, -0.1), V3(0.75, 1.2, -0.1), V3(0.75, 0.32, -0.08)]), 40, 0.003, 6), surf(0x1a1a1a, { rough: 0.7, house: false })); HOUSE.add(w); part(w, "power"); TRACK_POWER.push(w);
  const ad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), surf(0x202020, { rough: 0.6, house: false })); ad.position.set(0.75, 0.3, -0.07); HOUSE.add(ad); part(ad, "power"); TRACK_POWER.push(ad); }
// the pour cradle on the kitchen wall over the sink, the chute and the bin
const CRADLE = { pivot: V3(-3.9, 1.32, 12.15), ang: 0, g: new THREE.Group(), clip: 1 };
{ const br = surf(0xc4c8cc, { metal: 0.8, rough: 0.35, sc: 0.05 }); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.45), br); arm.position.set(-3.9 + 0.07, 1.32, 12.37); HOUSE.add(arm); part(arm, "cradle"); const pl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.005), br); pl.position.set(-3.83, 1.32, 12.595); HOUSE.add(pl); part(pl, "cradle");
  const sv = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.054), surf(0x1a1c20, { rough: 0.5, sc: 0.02 })); sv.position.set(-3.9 + 0.055, 1.32, 12.15); HOUSE.add(sv); part(sv, "cradle");
  CRADLE.g.position.copy(CRADLE.pivot); HOUSE.add(CRADLE.g); const pet = surf(0x3a6a8a, { rough: 0.55, sc: 0.01, amp: 0.06 }); const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.08, 32, 1, true, 0, Math.PI * 1.55), pet); cup.material.side = THREE.DoubleSide; cup.position.y = -0.02; cup.rotation.y = 2.2; CRADLE.g.add(cup);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.004, 32), pet); bot.position.y = -0.06; CRADLE.g.add(bot); const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 10), br); ax.rotation.x = Math.PI / 2; ax.position.set(0.04, 0, 0); CRADLE.g.add(ax); part(CRADLE.g, "cradle");
  CRADLE.clipM = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.05, 0.03), surf(0xe0e0e0, { rough: 0.5 })); CRADLE.clipM.position.set(0.04, 0.0, 0); CRADLE.g.add(CRADLE.clipM); part(CRADLE.clipM, "cradle"); }
const CHUTE = { a: V3(-3.72, 1.22, 12.15), b: V3(-2.02, 1.07, 12.15) };
{ const d = CHUTE.b.clone().sub(CHUTE.a), L = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, L, 24, 1, true, Math.PI / 2, Math.PI), surf(0xeeeeea, { rough: 0.45, sc: 0.05, amp: 0.03 })); m.material.side = THREE.DoubleSide; m.position.copy(CHUTE.a).add(d.clone().multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); m.rotateY(Math.PI); HOUSE.add(m); part(m, "chute");
  for (const t of [0.15, 0.85]) { const p = CHUTE.a.clone().lerp(CHUTE.b, t), s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.43), surf(0x707478, { metal: 0.6, rough: 0.4 })); s.position.set(p.x, p.y - 0.045, 12.38); HOUSE.add(s); part(s, "chute"); } }
const BIN = { x: -1.78, z: 12.2, h: 0.76, cans: 0 };
{ const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, BIN.h, 32, 1, true), surf(0x2a5aa8, { rough: 0.55, sc: 0.2, amp: 0.05 })); m.material.side = THREE.DoubleSide; m.position.set(BIN.x, BIN.h / 2, BIN.z); HOUSE.add(m); part(m, "bin"); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.01, 32), m.material); b.position.set(BIN.x, 0.005, BIN.z); HOUSE.add(b); part(b, "bin"); }
// the sink (pointable)
for (const c of HOUSE.children) if (c.isGroup && c.position.x === SINK.x && c.position.z === SINK.z) part(c, "sink");
// ---------- the carriage ----------
const CAR = { g: new THREE.Group(), mats: [], s: 0, seg: 0, head: 0, drop: 0.05, claw: 0, spool: 0, can: null, batt: 0.96 };
function cmat(color, o = {}) { const m = surf(color, { ...o, house: false }); CAR.mats.push(m); return m; }
{ const g = CAR.g; HOUSE.add(g); const pet = cmat(0x2e3238, { rough: 0.55, sc: 0.01, amp: 0.06 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.16), pet); body.position.y = -0.1; g.add(body); part(body, "carriage");
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.085), cmat(0x9ab0c0, { rough: 0.1, metal: 0.2 })); win.material.transparent = true; win.material.opacity = 0.35; win.position.set(0.0455, -0.1, 0); win.rotation.y = Math.PI / 2; g.add(win); part(win, "carriage");
  const bat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.07), cmat(0x2a62b0, { rough: 0.5, sc: 0.01 })); bat.position.set(0.03, -0.12, -0.03); g.add(bat); part(bat, "battery");
  const brd = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.055), cmat(0x1a1a28, { rough: 0.5, sc: 0.004, amp: 0.3 })); brd.position.set(0.04, -0.085, 0.035); g.add(brd); part(brd, "esp32");
  for (const sd of [-1, 1]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.085, 0.15), cmat(0x707478, { metal: 0.8, rough: 0.35, sc: 0.02 })); pl.position.set(sd * 0.016, -0.015, 0); g.add(pl); part(pl, "carriage");
    for (const z of [-0.055, 0.055]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.011, 18), cmat(0xf0f0ea, { rough: 0.4 })); w.rotation.z = Math.PI / 2; w.position.set(sd * 0.0095, sd > 0 ? 0.0 : 0.0, z); w.position.y = 0.0; g.add(w); part(w, "vwheel"); } }
  const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.06, 18), cmat(0x9a9ea2, { metal: 0.8, rough: 0.35 })); mot.rotation.z = Math.PI / 2; mot.position.set(0.05, 0.0, 0.0); g.add(mot); part(mot, "drive");
  const dw = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 24), cmat(0xd86a1a, { rough: 0.6 })); dw.rotation.x = Math.PI / 2; dw.position.set(0.0, 0.03, 0.0); dw.rotation.z = 0; g.add(dw); part(dw, "drive"); CAR.dw = dw;
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 18), cmat(0xe8e2d0, { rough: 0.5 })); sp.rotation.x = Math.PI / 2; sp.position.set(0, -0.17, 0.03); g.add(sp); part(sp, "winch"); CAR.spool = sp;
  const n20 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.024), cmat(0xb0b4b8, { metal: 0.8, rough: 0.35 })); n20.position.set(0, -0.17, 0.06); g.add(n20); part(n20, "winch");
  const tof = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.018), cmat(0x101014, { rough: 0.5 })); tof.position.set(-0.025, -0.157, -0.06); g.add(tof); part(tof, "tof");
  const pir = new THREE.Mesh(new THREE.SphereGeometry(0.006, 14, 10, 0, 6.3, 0, 1.6), cmat(0xf4f4f0, { rough: 0.3 })); pir.rotation.x = Math.PI; pir.position.set(0.025, -0.157, -0.06); g.add(pir); part(pir, "pir");
  const hall = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.012), cmat(0x101014, { rough: 0.5 })); hall.position.set(0, 0.028, -0.07); g.add(hall); part(hall, "markers");
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.003, 8, 6), new THREE.MeshBasicMaterial({ color: 0x40ff80 })); led.position.set(0.046, -0.06, 0.07); g.add(led); CAR.led = led; CAR.mats.push(led.material); }
// the winch line and the gripper hanging on it
CAR.line = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 1, 5), cmat(0x2a6a3a, { rough: 0.7 })); HOUSE.add(CAR.line); part(CAR.line, "winch");
CAR.grip = new THREE.Group(); HOUSE.add(CAR.grip); CAR.fingers = [];
{ const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.045, 24), cmat(0x24272c, { rough: 0.55, sc: 0.01 })); hub.position.y = 0; CAR.grip.add(hub); part(hub, "gripper");
  const sv = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.04), cmat(0x1a3a8a, { rough: 0.5 })); sv.position.set(0, 0.035, 0); CAR.grip.add(sv); part(sv, "gripper");
  for (let i = 0; i < 3; i++) { const pv = new THREE.Group(), a = i * 2.094; pv.position.set(Math.cos(a) * 0.024, -0.02, Math.sin(a) * 0.024); pv.rotation.y = -a; CAR.grip.add(pv); const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.09, 0.014), cmat(0xf2f0ea, { rough: 0.55, sc: 0.01 })); f.position.set(0, -0.045, 0); pv.add(f);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.04, 0.016), cmat(0x202020, { rough: 0.95 })); pad.position.set(-0.006, -0.065, 0); pv.add(pad); part(pv, "gripper"); CAR.fingers.push(pv); } }
// ---------- cans: a 12 oz aluminium can, its print generic (a soda maker's colours, no brand) ----------
const CAN_PROFILE = [[0, 0.007], [0.019, 0.005], [0.026, 0.001], [0.0305, 0], [0.033, 0.006], [0.0333, 0.012], [0.0333, 0.104], [0.029, 0.116], [0.0272, 0.1205], [0.0285, 0.1222], [0.0272, 0.1232], [0.0262, 0.1218], [0, 0.1205]].map(p => new THREE.Vector2(p[0], p[1]));
const CAN_KINDS = [{ name: "cola", c: "#8a1418", c2: "#f2ece0", liquid: 0x3a1a0c }, { name: "lemon-lime soda", c: "#1e6a3a", c2: "#f4e04a", liquid: 0xe8edd0 }, { name: "orange soda", c: "#e0661a", c2: "#ffffff", liquid: 0xf08a20 }, { name: "root beer", c: "#4a2a1a", c2: "#e8c89a", liquid: 0x2a1408 }];
const CAN_TEX = CAN_KINDS.map((k, i) => { const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#c8ccd0"; g.fillRect(0, 0, 512, 256); g.fillStyle = k.c; g.fillRect(0, 40, 512, 176);
  g.strokeStyle = k.c2; g.lineWidth = 14; for (let j = 0; j < 3; j++) { g.beginPath(); for (let x = 0; x <= 512; x += 8) g.lineTo(x, 128 + j * 26 - 26 + 18 * Math.sin(x / 512 * Math.PI * 2 * 2 + j)); g.stroke(); } g.fillStyle = k.c2; g.font = "bold 44px Helvetica"; g.fillText(k.name.split(" ")[0].toUpperCase(), 40, 90); g.fillText(k.name.split(" ")[0].toUpperCase(), 296, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
function makeCan(kind) { const g = new THREE.Group(), lat = new THREE.LatheGeometry(CAN_PROFILE, 48), uv = lat.attributes.uv; for (let i = 0; i < uv.count; i++) { const y = lat.attributes.position.getY(i); uv.setXY(i, uv.getX(i), clampN((y - 0.012) / 0.092, 0, 1) * 0.75 + 0.125); }
  const m = new THREE.MeshStandardMaterial({ map: CAN_TEX[kind], metalness: 0.75, roughness: 0.32 }), mesh = new THREE.Mesh(lat, m); g.add(mesh); const tab = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0015, 0.01), new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.9, roughness: 0.3 })); tab.position.set(0, 0.1225, -0.008); g.add(tab);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.001, 0.012), new THREE.MeshBasicMaterial({ color: 0x101010 })); hole.position.set(0, 0.1222, 0.012); g.add(hole); g.userData.mats = [m, tab.material, hole.material]; part(g, "can"); HOUSE.add(g); return g; }
// ---------- running it: the clock (real time, halve or double it), cans being set down, the carriage's and the cradle's jobs ----------
const CLOCK = { t: 0, k: 0, on: true, K0: -1, K1: 4 }; const speedOf = () => Math.pow(2, CLOCK.k);
const SIM = { state: "docked, charging", cans: 0, ml: 0, log: [], next: 15, can: null, weighT: 0, wait: false };
function log(s) { const t = CLOCK.t, m = Math.floor(t / 60), sec = Math.floor(t % 60); SIM.log.unshift(`${m}:${String(sec).padStart(2, "0")}  ${s}`); SIM.log.length = Math.min(SIM.log.length, 8); }
const rnd = (() => { let s = 12345; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; })();
// a can set down on the coaster (by the simulated household, or by you with the button)
function setCanDown(by) { if (SIM.can) { log("the coaster already has a can on it"); return false; } const kind = Math.floor(rnd() * CAN_KINDS.length), vol = Math.round(110 + rnd() * 160), g = makeCan(kind);
  SIM.can = { g, kind, vol, vol0: vol, where: "coaster" }; g.position.set(TABLE.x, TABLE.top + 0.0145, TABLE.z); g.rotation.y = rnd() * 6.28; log(`${by} a can of ${CAN_KINDS[kind].name} down, ${vol} mL left in it`); SIM.weighT = 0; return true; }
const weight = () => SIM.can && SIM.can.where === "coaster" ? 14.5 + SIM.can.vol * 1.04 : 0;
// the track as three straight runs between the dock (over the coaster), the two corners and the point over the sink
const SEGS = []; function refreshSegs() { SEGS.length = 0; for (let i = 0; i < 3; i++) { const a = ROUTE[i], b = ROUTE[i + 1], d = b.clone().sub(a), L = d.length(); SEGS.push({ a, b, L, dir: d.normalize(), head: Math.atan2(d.x, d.z) }); } } refreshSegs();
CAR.seg = 0; CAR.d = 0; CAR.v = 0; CAR.head = SEGS[0].head; CAR.drop = 0.21; CAR.claw = 0.35;
const VMAX = 0.3, ACC = 0.25, WINCH = 0.12, STOW = 0.21, HUB_CAN = 0.155;
const carPos = () => SEGS[CAR.seg].a.clone().addScaledVector(SEGS[CAR.seg].dir, CAR.d);
// move along the current run toward distance `to` (trapezoid speed profile); true when there
function drive(to, dt) { const rem = to - CAR.d, s = Math.sign(rem), stopD = CAR.v * CAR.v / (2 * ACC); if (Math.abs(rem) < 0.0005) { CAR.d = to; CAR.v = 0; return true; }
  CAR.v = Math.abs(rem) <= stopD + 0.002 ? Math.max(0.03, CAR.v - ACC * dt) : Math.min(VMAX, CAR.v + ACC * dt); const step = Math.min(Math.abs(rem), CAR.v * dt); CAR.d += s * step; CAR.dw.rotation.y += step / 0.03; CAR.batt = Math.max(0.2, CAR.batt - step * 2e-5); return false; }
// someone standing under the carriage: it won't lower or raise the gripper over a person
function personUnder() { const p = USER.pos, c = carPos(); return Math.hypot(p.x - c.x, p.z - c.z) < 0.5 && p.z < 12.7; }
function winch(to, dt) { if (personUnder()) { if (!SIM.wait) { SIM.wait = true; log("someone is under it: waiting"); } return false; } if (SIM.wait) { SIM.wait = false; log("clear: carrying on"); }
  const rem = to - CAR.drop; if (Math.abs(rem) < 0.002) { CAR.drop = to; return true; } const st = Math.min(Math.abs(rem), WINCH * dt); CAR.drop += Math.sign(rem) * st; CAR.spool.rotation.y += st / 0.015; return false; }
function clawTo(to, dt) { const rem = to - CAR.claw; if (Math.abs(rem) < 0.01) { CAR.claw = to; return true; } CAR.claw += Math.sign(rem) * Math.min(Math.abs(rem), dt * 0.45); return false; }
function turnTo(head, ti, dt) { let d = head - CAR.head; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.003) { CAR.head = head; TURN[ti].spin.rotation.y = head; return true; } CAR.head += Math.sign(d) * Math.min(Math.abs(d), dt * (Math.PI / 2) / 2.5); TURN[ti].spin.rotation.y = CAR.head; return false; }
const DROP_COASTER = TRACK_Y - (TABLE.top + 0.0145 + HUB_CAN), DROP_CRADLE = TRACK_Y - (CRADLE.pivot.y - 0.062 + HUB_CAN);
// the carriage's job list; each step returns true when it is done
const JOB = { list: [], i: 0 };
function carriageJobs() { const S0 = SEGS[0], S1 = SEGS[1], S2 = SEGS[2], seg = (k, d) => () => { CAR.seg = k; CAR.d = d; return true; };
  return [["lowering to the can", dt => winch(DROP_COASTER, dt)], ["gripping", dt => clawTo(0, dt) && (grabCan(), true)], ["lifting", dt => winch(STOW, dt)],
    ["off to the kitchen", dt => drive(S0.L, dt)], ["turning at the first corner", dt => turnTo(S1.head, 0, dt)], ["", seg(1, 0)], ["through the dining room", dt => drive(S1.L, dt)], ["turning at the second corner", dt => turnTo(S2.head, 1, dt)], ["", seg(2, 0)],
    ["into the kitchen", dt => drive(S2.L, dt)], ["waiting for the cradle", () => CRADLE.ang === 0 && !CRADLE.busy], ["lowering into the pour cradle", dt => winch(DROP_CRADLE, dt)], ["letting go", dt => clawTo(0.35, dt) && (giveCan(), true)], ["lifting", dt => winch(STOW, dt)],
    ["heading home", dt => drive(0, dt)], ["turning at the second corner", dt => turnTo(S1.head, 1, dt)], ["", seg(1, S1.L)], ["back through the dining room", dt => drive(0, dt)], ["turning at the first corner", dt => turnTo(S0.head, 0, dt)], ["", seg(0, S0.L)],
    ["back along your room", dt => drive(0, dt)], ["docked, charging", () => (CAR.batt = Math.min(0.98, CAR.batt + 0.004), true)]]; }
function grabCan() { if (SIM.can) { SIM.can.where = "grip"; log("can lifted off the coaster"); } }
function giveCan() { if (SIM.can) { SIM.can.where = "cradle"; CRADLE.busy = true; CRADLE.job = 0; CRADLE.t = 0; CRADLE.can = SIM.can; SIM.can = null; log("can in the pour cradle"); } }
// the cradle: tip to 150° over the sink (3 s), hold while it drains (25 s), turn back past upright to -105° (3 s), open the clip; the can slides down the chute
CRADLE.drops = [];
function cradleStep(dt) { if (!CRADLE.busy) return; const C = CRADLE, can = C.can; C.t += dt;
  if (C.job === 0) { C.ang = Math.min(150, C.ang + dt * 50); if (C.ang >= 150) { C.job = 1; C.t = 0; log(`pouring out ${can.vol} mL of ${CAN_KINDS[can.kind].name}`); } }
  else if (C.job === 1) { const q = can.vol > 0.5 ? Math.max(2, 24 * Math.sqrt(can.vol / can.vol0)) * dt : 0; const out = Math.min(can.vol, q); can.vol -= out; SIM.ml += out; if (can.vol <= 0.5 && rnd() < dt / 1.4) C.drops.push({ p: canMouth(can), v: 0 }); if (C.t > 25) { C.job = 2; C.t = 0; can.vol = 0; } }
  else if (C.job === 2) { C.ang = Math.max(-105, C.ang - dt * 50); if (C.ang <= -105) { C.job = 3; C.t = 0; C.clip = 0; can.where = "slide"; can.s = 0; can.sv = 0; can.from = can.g.position.clone(); can.ft = 0; log("empty can down the chute"); } }
  else if (C.job === 3) { C.ang = Math.min(0, C.ang + dt * 40); if (C.ang >= 0 && can.where === "bin") { C.busy = false; C.clip = 1; C.can = null; } } }
function canMouth(can) { return can.g.localToWorld(V3(0, 0.122, 0.012)).applyMatrix4(new THREE.Matrix4().copy(HOUSE.matrixWorld).invert()); }
// the empty can sliding down the chute (rolling friction small: it speeds up, about 1.2 s) and dropping into the bin
function canStep(can, dt) { if (!can) return; const g = can.g;
  if (can.where === "coaster") return;
  if (can.where === "grip") { const h = CAR.grip.position; g.position.set(h.x, h.y - HUB_CAN, h.z); g.rotation.set(0, CAR.head, 0); return; }
  if (can.where === "cradle") { const p = CRADLE.g.position, a = CRADLE.ang * Math.PI / 180, q = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), a); g.position.copy(V3(0, -0.062, 0).applyQuaternion(q).add(p)); g.quaternion.copy(q); return; }
  if (can.where === "slide") { can.ft += dt; const k = Math.min(1, can.ft / 0.35); can.g.position.lerpVectors(can.from, CHUTE.a, k * k); if (k >= 1) { can.where = "chute"; can.sv = 0.6; } return; }
  if (can.where === "chute") { const d = CHUTE.b.clone().sub(CHUTE.a), L = d.length(); can.sv += 9.81 * (d.y < 0 ? -d.y / L : 0) * 0.85 * dt; can.s += can.sv * dt; const p = CHUTE.a.clone().addScaledVector(d, Math.min(1, can.s / L)); g.position.set(p.x, p.y - 0.005, p.z); g.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize());
    if (can.s >= L) { can.where = "fall"; can.vel = d.normalize().multiplyScalar(can.sv); } return; }
  if (can.where === "fall") { can.vel.y -= 9.81 * dt; g.position.addScaledVector(can.vel, dt); g.rotateX(dt * 6); const floorY = 0.02 + Math.min(BIN.h - 0.12, BIN.cans * 0.018);
    if (g.position.y < floorY) { const a = rnd() * 6.28, r = rnd() * 0.1; g.position.set(BIN.x + Math.cos(a) * r, floorY, BIN.z + Math.sin(a) * r); g.rotation.set(Math.PI / 2 * (0.6 + 0.4 * rnd()), rnd() * 6.28, 0); can.where = "bin"; BIN.cans++; SIM.cans++; log(`can in the recycling (${SIM.cans} so far)`); } } }
function simStep(dt) { CLOCK.t += dt;
  if (!SIM.can && CLOCK.t >= SIM.next) { setCanDown("someone sets"); SIM.next = CLOCK.t + 120 + -Math.log(1 - rnd()) * 600; }
  if (!JOB.list.length) { SIM.state = "docked, charging"; if (SIM.can && SIM.can.where === "coaster") { SIM.weighT += dt; if (SIM.weighT > 3) { JOB.list = carriageJobs(); JOB.i = 0; log(`coaster reads ${weight().toFixed(0)} g: fetching it`); } } }
  else { const [name, fn] = JOB.list[JOB.i]; if (name) SIM.state = SIM.wait ? "waiting: someone is under it" : name; if (fn(dt)) { JOB.i++; if (JOB.i >= JOB.list.length) { JOB.list = []; log("back at the dock"); } } }
  cradleStep(dt); canStep(SIM.can, dt); if (CRADLE.can) canStep(CRADLE.can, dt);
  for (const d of CRADLE.drops) { d.v += 9.81 * dt; d.p.y -= d.v * dt; } CRADLE.drops = CRADLE.drops.filter(d => d.p.y > SINK.bottom); }
// ---------- drawing the moving parts each frame ----------
const STREAM = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.006, 1, 10, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color() } },
  vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "uniform float uT; uniform vec3 uC; varying vec2 vU; float h(float x){ return fract(sin(x*91.3)*4375.5); } void main(){ float s = sin(vU.y*60.0 + uT*40.0)*0.5+0.5; float e = abs(vU.x - 0.5); vec3 c = mix(uC, vec3(1.0), 0.25*s + 0.4*smoothstep(0.15,0.0,abs(e-0.25))); gl_FragColor = vec4(c, 0.78); }" }));
HOUSE.add(STREAM); STREAM.visible = false;
const DROPM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.003, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a2010, roughness: 0.1, transparent: true, opacity: 0.8 }), 20); DROPM.count = 0; HOUSE.add(DROPM);
STENCILED.add(STREAM.material); STENCILED.add(DROPM.material);
function drawMachine(t) { const p = carPos(); CAR.g.position.set(p.x, TRACK_Y, p.z); CAR.g.rotation.y = CAR.head; CAR.grip.position.set(p.x, TRACK_Y - CAR.drop, p.z); CAR.grip.rotation.y = CAR.head;
  const lt = TRACK_Y - 0.185, lb = TRACK_Y - CAR.drop + 0.055, L = Math.max(0.001, lt - lb); CAR.line.visible = L > 0.01; CAR.line.position.set(p.x, (lt + lb) / 2, p.z + 0.03 * Math.cos(CAR.head)); CAR.line.scale.set(1, L, 1);
  for (const f of CAR.fingers) f.rotation.z = CAR.claw; CRADLE.g.rotation.z = CRADLE.ang * Math.PI / 180; CRADLE.clipM.position.y = CRADLE.clip ? 0 : 0.03;
  CAR.led.material.color.set(SIM.wait ? 0xffa020 : JOB.list.length ? 0x40a0ff : 0x40ff80);
  const pouring = CRADLE.busy && CRADLE.job === 1 && CRADLE.can && CRADLE.can.vol > 0.5; STREAM.visible = pouring; if (pouring) { const m = canMouth(CRADLE.can), b = V3(m.x - 0.02, SINK.bottom, m.z); STREAM.position.copy(m).add(b).multiplyScalar(0.5); STREAM.scale.set(0.6 + 0.4 * Math.sqrt(CRADLE.can.vol / CRADLE.can.vol0), m.y - b.y, 1); STREAM.material.uniforms.uT.value = t; STREAM.material.uniforms.uC.value.set(CAN_KINDS[CRADLE.can.kind].liquid); }
  const mm = new THREE.Matrix4(); DROPM.count = Math.min(20, CRADLE.drops.length); for (let i = 0; i < DROPM.count; i++) { mm.makeTranslation(CRADLE.drops[i].p.x, CRADLE.drops[i].p.y, CRADLE.drops[i].p.z); DROPM.setMatrixAt(i, mm); } DROPM.instanceMatrix.needsUpdate = true; }
// ---------- what you see on the screen or on the board: the clock and speed, what the machine is doing, the log, the part you point at ----------
const VIEW = { labels: true, list: false, sel: null };
const HTMLP = document.createElement("div"); HTMLP.style.cssText = "position:fixed;left:12px;top:10px;width:380px;z-index:2;background:rgba(6,16,22,.8);border:1px solid rgba(143,240,255,.35);color:#e6f6fa;font:13px/1.45 -apple-system,Helvetica,sans-serif;padding:10px 14px;border-radius:10px;display:none"; document.body.appendChild(HTMLP);
const BAR = document.createElement("div"); BAR.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:3;display:none;gap:8px"; document.body.appendChild(BAR);
const ACTIONS = [["Pause / run", () => CLOCK.on = !CLOCK.on], ["½× slower", () => setSpeed(CLOCK.k - 1)], ["2× faster", () => setSpeed(CLOCK.k + 1)], ["Set a can down", () => setCanDown("you set")], ["Parts list", () => VIEW.list = !VIEW.list], [MRL ? "Fit to my room" : "Labels", () => { if (MRL) { MRS.fitted = false; MRS.tryNow = true; } else VIEW.labels = !VIEW.labels; }], ["Doorway here", () => placeHouse(1.4)]];
for (const [t, f] of ACTIONS) { const b = document.createElement("button"); b.textContent = t; b.style.cssText = "padding:9px 13px;font:600 13px -apple-system,sans-serif;border:1px solid rgba(143,240,255,.5);border-radius:8px;background:rgba(8,26,34,.88);color:#dff8ff;cursor:pointer"; b.onclick = e => { e.stopPropagation(); f(); }; BAR.appendChild(b); }
function setSpeed(k) { CLOCK.k = clampN(k, CLOCK.K0, CLOCK.K1); }
const speedWords = () => CLOCK.k === 0 ? "×1 (real time)" : CLOCK.k < 0 ? "×½ (half speed)" : `×${speedOf()}`;
const TOTAL = Object.values(PARTS).reduce((s, p) => s + p.price * p.qty, 0);
function cardText(k) { const P = PARTS[k]; return `<b style="color:#fff1c8;font:600 16px Georgia,serif">${P.name}</b><br><span style="color:#c8f4ff">${P.spec}</span><br>${P.qty ? `Qty ${P.qty} · about $${P.price}${P.qty > 1 ? " each" : ""}<br>` : ""}<span style="color:#ffd890">Where: ${P.buy}</span><br>${P.what}`; }
function readout() { const L = [`<b style="font-size:15px">The soda-can machine</b> · ${speedWords()}${CLOCK.on ? "" : " · PAUSED"}`, `Now: <b>${SIM.state}</b>`,
    `Coaster: ${weight() ? weight().toFixed(0) + " g (a can is waiting)" : "empty"} · cans emptied ${SIM.cans} · poured ${SIM.ml.toFixed(0)} mL`, `Carriage battery ${(CAR.batt * 100).toFixed(0)}% · ${(SEGS.reduce((s, q) => s + q.L, 0)).toFixed(1)} m of track, 0.3 m/s`].concat(MRS.on && MRS.diag ? [`<span style="color:#9ff0c0">${MRS.diag}</span>`] : []);
  return L.join("<br>") + `<div style="margin-top:6px;color:#9fc8d4;font:12px/1.4 ui-monospace,Menlo,monospace">${SIM.log.slice(0, 6).join("<br>")}</div>` + (VIEW.sel ? `<div style="margin-top:8px;border-top:1px solid rgba(143,240,255,.3);padding-top:6px">${cardText(VIEW.sel)}</div>` : "")
    + (VIEW.list ? `<div style="margin-top:8px;border-top:1px solid rgba(143,240,255,.3);padding-top:6px;max-height:40vh;overflow:auto"><b>Parts list</b> (about $${TOTAL.toFixed(0)} in all)<br>${Object.values(PARTS).filter(p => p.qty).map(p => `${p.qty} × ${p.name} · $${(p.price * p.qty).toFixed(0)} · <span style="color:#ffd890">${p.buy}</span>`).join("<br>")}</div>` : ""); }
// the board in the headset: the same text, with buttons you point at
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 1280; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.625), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.visible = false; scene.add(m); return { c, t, m, g: c.getContext("2d"), btns: [] }; })();
function drawBoard() { const g = PANEL.g; g.clearRect(0, 0, 1024, 1280); g.fillStyle = "rgba(6,16,22,0.88)"; g.beginPath(); g.roundRect(0, 0, 1024, 1280, 30); g.fill(); g.strokeStyle = "rgba(143,240,255,0.5)"; g.lineWidth = 3; g.stroke();
  const txt = readout().replace(/<br>/g, "\n").replace(/<div[^>]*>/g, "\n").replace(/<[^>]+>/g, ""); g.fillStyle = "#e6f6fa"; g.font = "30px -apple-system, Helvetica"; let y = 60; for (const line of txt.split("\n")) { y = wrapText(g, line, 36, y, 950, 38); if (y > 1060) break; }
  PANEL.btns = []; ACTIONS.slice(0, 6).forEach(([t], i) => { const x = 30 + (i % 3) * 325, yy = 1080 + Math.floor(i / 3) * 95; PANEL.btns.push({ x, y: yy, w: 310, h: 80, i }); g.fillStyle = "rgba(20,60,80,0.95)"; g.beginPath(); g.roundRect(x, yy, 310, 80, 14); g.fill(); g.fillStyle = "#dff8ff"; g.font = "600 30px -apple-system"; g.fillText(t, x + 20, yy + 52); }); PANEL.t.needsUpdate = true; }
function wrapText(g, txt, x, y, w, lh) { let line = ""; for (const word of txt.split(" ")) { if (g.measureText(line + word).width > w && line) { g.fillText(line, x, y); y += lh; line = ""; } line += word + " "; } g.fillText(line, x, y); return y + lh; }
// pointing at a part: the nearest pointable thing along the ray; while you are in your room, things beyond the door count only if you see them through it
const RC = new THREE.Raycaster(); const _inv = new THREE.Matrix4();
function pickRay(o, d) { RC.set(o, d); RC.far = 25; const hits = RC.intersectObjects(PICK, false); _inv.copy(HOUSE.matrixWorld).invert(); const ol = o.clone().applyMatrix4(_inv), dl = o.clone().add(d).applyMatrix4(_inv).sub(ol).normalize();
  for (const h of hits) { if (!h.object.visible) continue; const pl = h.point.clone().applyMatrix4(_inv); if (USER.inRoom && pl.z > 0.05) { const t = -ol.z / dl.z; if (!(t > 0)) continue; const x = ol.x + dl.x * t, y = ol.y + dl.y * t; if (!(Math.abs(x) < 0.45 && y < 2.05 && LL.inner > 0.6)) continue; } return { key: h.object.userData.part, point: h.point }; } return null; }
let HOVER = null;
function updateLabels() { if (!VIEW.labels || !HOVER) { LBL.hide(); return; } const P = PARTS[HOVER.key], cam = camera.getWorldPosition(V3()), up = V3(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), right = V3(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())), d = cam.distanceTo(HOVER.point);
  LBL.show([{ text: `${P.name}: ${P.qty ? "about $" + P.price + (P.qty > 1 ? " each · " : " · ") : ""}${P.buy}`, at: HOVER.point, pos: HOVER.point.clone().addScaledVector(up, 0.12 * d).addScaledVector(right, 0.08 * d) }]); }
let uiT = 0; function drawUI(dt) { uiT -= dt; if (uiT > 0) return; uiT = 0.25; if (renderer.xr.isPresenting) drawBoard(); else HTMLP.innerHTML = readout(); }
// ---------- the room layout (headset): everything stands in your own room, seen in passthrough. The house is not drawn. The sink counter (with its cradle,
// chute and bin) backs onto one of your real walls, the side table stands across the room, the glass partition with an open door frame crosses the room
// between them, and the track runs from the table round two corners to the sink, as long as the room allows. Without a room scan from the headset
// (Space Setup) a fixed layout is used: the table by you, the partition a metre ahead, the sink about 4 m away ----------
let PARTG = null, OUTLET_SIDE = 1, FITTED = false;
function buildPartition(z, x0, x1, xd) { if (PARTG) { HOUSE.remove(PARTG); PARTG.traverse(o => o.geometry && o.geometry.dispose()); } PARTG = new THREE.Group(); HOUSE.add(PARTG);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe6f0f4, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }), alu = surf(0xb9bdc0, { metal: 0.85, rough: 0.35, sc: 0.05, amp: 0.02, house: false }), trim = R.trim;
  // the door frame (casing): 0.9 m opening, 2.05 m high, nothing to open
  box(0.08, 2.13, 0.16, trim, xd - 0.49, 1.065, z, PARTG); box(0.08, 2.13, 0.16, trim, xd + 0.49, 1.065, z, PARTG); box(1.06, 0.08, 0.16, trim, xd, 2.09, z, PARTG);
  for (const [a, b] of [[x0, xd - 0.53], [xd + 0.53, x1]]) { if (b - a < 0.15) continue; const xm = (a + b) / 2, w = b - a;
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, 0.006), glass); p.position.set(xm, 1.2, z); p.renderOrder = 5; PARTG.add(p);
    for (const y of [0.012, 2.4]) box(w, 0.025, 0.04, alu, xm, y, z, PARTG); box(0.03, 2.4, 0.04, alu, a < xd ? a : b, 1.2, z, PARTG); }
  PARTG.traverse(o => { if (o.isMesh) o.userData.part = o.material === glass || o.material === alu ? "partition" : "doorframe"; }); }
// the track along the route: rails between the corner turntables (and a short stub past the home end for the dock), hangers to the ceiling about
// every metre, the dock, and the 12 V feed from the dock down to an outlet
function buildTrack() { for (const c of [...TRACKG.children]) { TRACKG.remove(c); c.traverse(o => o.geometry && o.geometry.dispose()); } TURN.length = 0;
  const d0 = ROUTE[1].clone().sub(ROUTE[0]).normalize(), home = ROUTE[0].clone().addScaledVector(d0, -0.25);
  for (let i = 0; i < 3; i++) { const a = i === 0 ? home : ROUTE[i].clone().addScaledVector(ROUTE[i + 1].clone().sub(ROUTE[i]).normalize(), TT), b = i === 2 ? ROUTE[3].clone().addScaledVector(ROUTE[3].clone().sub(ROUTE[2]).normalize(), 0.15) : ROUTE[i + 1].clone().addScaledVector(ROUTE[i + 1].clone().sub(ROUTE[i]).normalize(), -TT);
    rail(a.x, a.z, b.x, b.z, ALU_R, TRACKG); const L = a.distanceTo(b), n = Math.max(1, Math.round(L / 1.05)); for (let k = 0; k <= n; k++) { const p = a.clone().lerp(b, (k + 0.3) / (n + 0.6)); hanger(p.x, p.z, TRACKG); } }
  for (let i = 1; i <= 2; i++) { const T = makeTurn(ROUTE[i], i - 1, TRACKG); const din = ROUTE[i].clone().sub(ROUTE[i - 1]); T.spin.rotation.y = Math.atan2(din.x, din.z); TURN.push(T); }
  const dk = ROUTE[0].clone().addScaledVector(d0, -0.23); DOCK.position.set(dk.x, TRACK_Y - 0.04, dk.z); DOCK.rotation.y = Math.atan2(d0.x, d0.z) - Math.PI;
  for (const o of TRACK_POWER) o.visible = false;
  const side = V3(d0.z, 0, -d0.x).multiplyScalar(OUTLET_SIDE), outlet = dk.clone().addScaledVector(side, OUTLET_SIDE === 1 && !FITTED ? 0.35 : 0.43);
  const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(dk.x, TRACK_Y + 0.03, dk.z), V3(dk.x, TRACK_Y + 0.03, dk.z).addScaledVector(side, 0.2), V3(outlet.x, 2.2, outlet.z), V3(outlet.x, 1.0, outlet.z), V3(outlet.x, 0.32, outlet.z)]), 40, 0.003, 6), surf(0x1a1a1a, { rough: 0.7, house: false })); TRACKG.add(w); part(w, "power");
  const ad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), surf(0x202020, { rough: 0.6, house: false })); ad.position.set(outlet.x, 0.3, outlet.z); TRACKG.add(ad); part(ad, "power");
  refreshSegs(); CAR.seg = 0; CAR.d = 0; CAR.head = SEGS[0].head; }
function moveTable(x, z) { TABLE.x = x; TABLE.z = z; TABLE.g.position.set(x, 0, z); TABLE.cg.position.set(x, TABLE.top, z); }
if (MRL) {
  // the sink counter, the cradle, the chute and the bin move from the house's kitchen to the end of the room route
  const D = V3(ROUTE[3].x - (-3.9), 0, ROUTE[3].z - 12.15), box3 = new THREE.Box3(), c = V3(), sz = V3();
  for (const ch of [...HOUSE.children]) { if (ch === STANDIN || ch === TRACKG || ch.isLight) continue; box3.setFromObject(ch); if (box3.isEmpty()) continue; box3.getCenter(c); box3.getSize(sz);
    const tagged = (() => { let t = false; ch.traverse(o => { if (o.userData.part) t = true; }); return t; })();
    const kitchen = c.x > -4.9 && c.x < -1.4 && c.z > 11.7 && c.z < 12.8 && c.y < 1.45 && sz.y < 1.2 && sz.x < 3 && sz.z < 3;
    if (kitchen) ch.position.add(D); else if (!tagged) ch.visible = false; else { let port = false; ch.traverse(o => { if (o.userData.part === "port") port = true; }); if (port) ch.visible = false; } }
  for (const o of [DOOR_IN, DOOR_OUT, PORTAL]) o.visible = false;
  CRADLE.pivot.add(D); CHUTE.a.add(D); CHUTE.b.add(D); BIN.x += D.x; BIN.z += D.z; SINK.x += D.x; SINK.z += D.z;
  buildTrack(); buildPartition(0, -2.53, 2.53, 0); setStencilView(false);
}
// ---------- fitting the layout to your room, from the walls and ceiling of the headset's room scan. Everything is worked out in the layout's own frame,
// where the sink counter's back lies along z = WALLZ and the counter spans x from CX0 to CX1 (the bin at its +x end) ----------
const WALLZ = 2.87, CX0 = -1.95, CX1 = 1.35;
// walls: [{ a: [x, z], b: [x, z], n: [x, z] (pointing into the room) }] in world (floor) coordinates; head: [x, z]; ceil: ceiling height or null
function fitRoom(walls, head, ceil) { if (!walls.length) return null; let best = null;
  for (const W of walls) { const ax = W.b[0] - W.a[0], az = W.b[1] - W.a[1], len = Math.hypot(ax, az); if (len < 2.0) continue;
    // the layout frame: +z into this wall, +x along it
    const nz = [-W.n[0], -W.n[1]], th = Math.atan2(nz[0], nz[1]), X = [Math.cos(th), -Math.sin(th)], Z = [Math.sin(th), Math.cos(th)];
    const toL = (x, z, O) => [(x - O[0]) * X[0] + (z - O[1]) * X[1], (x - O[0]) * Z[0] + (z - O[1]) * Z[1]];
    // the counter sits on the wall's usable span, centred where possible
    const mid = [(W.a[0] + W.b[0]) / 2, (W.a[1] + W.b[1]) / 2], ua = (W.a[0] - mid[0]) * X[0] + (W.a[1] - mid[1]) * X[1], ub = (W.b[0] - mid[0]) * X[0] + (W.b[1] - mid[1]) * X[1], u0 = Math.min(ua, ub), u1 = Math.max(ua, ub);
    const cc = (CX0 + CX1) / 2, half = (CX1 - CX0) / 2, shift = Math.max(u0 + half, Math.min(u1 - half, 0)) - cc;
    // origin O so that local (shift + x, z) lands on the wall line at z = WALLZ
    const O = [mid[0] - WALLZ * Z[0] + shift * X[0], mid[1] - WALLZ * Z[1] + shift * X[1]];
    const Lw = walls.map(w => ({ a: toL(w.a[0], w.a[1], O), b: toL(w.b[0], w.b[1], O) }));
    // how far the room reaches from a point along a direction (to the nearest wall)
    const reach = (px, pz, dx, dz) => { let t = 30; for (const w of Lw) { const ex = w.b[0] - w.a[0], ez = w.b[1] - w.a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue; const qx = w.a[0] - px, qz = w.a[1] - pz, s = (qx * ez - qz * ex) / den, u = (qx * dz - qz * dx) / den; if (s > 0.05 && u >= -0.02 && u <= 1.02) t = Math.min(t, s); } return t; };
    const Sx = ROUTE[3].x, Sz = ROUTE[3].z;
    // the last leg (into the sink) is 1.7 m where the room is deep enough, shorter in a smaller room, down to 0.7 m
    for (const lastLeg of [1.7, 1.2, 0.7]) { const zc = Sz - lastLeg, xR = reach(Sx, zc, 1, 0), xL = reach(Sx, zc, -1, 0);
    if (xR > 25 || xL > 25) continue;
    for (const side of [1, -1]) { const xt = side > 0 ? Sx + xR - 0.55 : Sx - xL + 0.55; if (Math.abs(xt - Sx) < 0.6) continue; const zt = zc - reach(xt, zc, 0, -1) + 0.55; if (zc - zt < 0.8) continue;
      const len2 = (zc - zt) + Math.abs(xt - Sx) + (Sz - zc); if (!best || len2 > best.len) {
        const hl0 = toL(head[0], head[1], O); let zp = (zt + zc) / 2; if (Math.abs(hl0[1] - zp) < 0.6) { const up = hl0[1] + 0.6, dn = hl0[1] - 0.6; zp = up < zc - 0.3 ? up : dn > zt + 0.35 ? dn : zp; } const pR = reach(Sx, zp, 1, 0), pL = reach(Sx, zp, -1, 0), hl = toL(head[0], head[1], O);
        best = { O, th, route: [[xt, zt], [xt, zc], [Sx, zc], [Sx, Sz]], len: len2, part: { z: zp, x0: Sx - pL + 0.3, x1: Sx + pR - 0.3, xd: Math.max(Sx - pL + 0.9, Math.min(Sx + pR - 0.9, xt > Sx ? (Sx + xt) / 2 - 0.3 : (Sx + xt) / 2 + 0.3)) }, head: hl }; } } } }
  return best; }
function applyRoom(F, ceil) { HOUSE.position.set(F.O[0], 0, F.O[1]); HOUSE.rotation.set(0, F.th, 0); HOUSE.updateMatrixWorld(true);
  if (ceil && ceil > TRACK_Y + 0.15) MR_CEIL = ceil; for (let i = 0; i < 3; i++) ROUTE[i].set(F.route[i][0], 0, F.route[i][1]);
  OUTLET_SIDE = F.route[0][0] > F.route[3][0] ? 1 : -1; FITTED = true; moveTable(F.route[0][0], F.route[0][1]); buildTrack(); buildPartition(F.part.z, F.part.x0, F.part.x1, F.part.xd); }
// read the room scan: walls (vertical planes labelled wall) as floor segments, and the ceiling height
function roomFromPlanes(frame, ref, head) { const L = []; let ceil = null; const hx = head ? head.x : 0, hz = head ? head.z : 0;
  frame.detectedPlanes.forEach(P => { const pose = frame.getPose(P.planeSpace, ref); if (!pose) return; L.push({ label: P.semanticLabel || "", polygon: P.polygon, m: new THREE.Matrix4().fromArray(pose.transform.matrix) }); });
  // a room scan can hold several rooms (Space Setup keeps them all, and the headset reports them all at once): only the room you are standing in is
  // used. Its floor is the floor outline round your feet; its walls are the walls along that outline, or, with no such floor, the walls you can see
  // from where you stand (nothing between you and their middles); its ceiling is the one over your head
  const flat = (p, y) => p.polygon.map(q => V3(q.x, 0, q.z).applyMatrix4(p.m)), inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].z > z) !== (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) c = !c; return c; };
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9))); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
  const cross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  const floors = L.filter(p => /floor/i.test(p.label)).map(flat), myFloor = floors.find(P => inside(P, hx, hz)) || null;
  const ceils = L.filter(p => /ceiling/i.test(p.label)), myCeil = ceils.find(p => inside(flat(p), hx, hz)) || ceils.sort((a, b) => V3().setFromMatrixPosition(a.m).setY(0).distanceTo(V3(hx, 0, hz)) - V3().setFromMatrixPosition(b.m).setY(0).distanceTo(V3(hx, 0, hz)))[0];
  if (myCeil) ceil = V3().setFromMatrixPosition(myCeil.m).y;
  // every wall as a floor segment (the burgess.html method), its normal turned toward you
  const all = L.filter(p => /wall/i.test(p.label) && !/art/i.test(p.label)).map(p => { const pos = V3().setFromMatrixPosition(p.m), xa = V3(1, 0, 0).transformDirection(p.m), za = V3(0, 0, 1).transformDirection(p.m), useX = Math.abs(xa.y) < Math.abs(za.y), t = (useX ? xa : za).clone().setY(0).normalize();
    const hv = p.polygon.map(q => useX ? q.x : q.z), lo = Math.min(...hv), hi = Math.max(...hv), c = pos.clone().addScaledVector(t, (lo + hi) / 2), W = hi - lo;
    return { a: [c.x - t.x * W / 2, c.z - t.z * W / 2], b: [c.x + t.x * W / 2, c.z + t.z * W / 2], m: [c.x, c.z] }; });
  let mine;
  // along each edge of your floor, the nearest wall (the far face of a wall shared with the next room is a few cm farther out, and is left out)
  if (myFloor) { all.forEach(w => { w.d = 1e9; for (let i = 0, j = myFloor.length - 1; i < myFloor.length; j = i++) { const d = segD(w.m[0], w.m[1], myFloor[i].x, myFloor[i].z, myFloor[j].x, myFloor[j].z); if (d < w.d) { w.d = d; w.e = i; } } });
    const par = (u, v) => Math.abs((u.b[0] - u.a[0]) * (v.b[0] - v.a[0]) + (u.b[1] - u.a[1]) * (v.b[1] - v.a[1])) / (Math.hypot(u.b[0] - u.a[0], u.b[1] - u.a[1]) * Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1) > 0.9;
    mine = all.filter(w => w.d < 0.4 && !all.some(o => o !== w && o.e === w.e && o.d < w.d && par(o, w))); }
  else mine = all.filter(w => all.every(o => o === w || !cross([hx, hz], w.m, o.a, o.b)));
  if (mine.length < 3 && myFloor) return { walls: boundsToWalls(myFloor), ceil, src: "planes" };
  const walls = mine.map(w => { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz) || 1; let nx = -dz / l, nz = dx / l; if (nx * (hx - w.m[0]) + nz * (hz - w.m[1]) < 0) { nx = -nx; nz = -nz; } return { a: w.a, b: w.b, n: [nx, nz] }; });
  return { walls, ceil, src: "planes" }; }
// the Guardian boundary (bounded-floor space): its outline's edges stand in for walls, each with its normal pointing into the boundary. Nearly straight
// runs of a hand-drawn outline are merged into long edges
function boundsToWalls(P) { const n = P.length; if (n < 3) return []; let cx = 0, cz = 0; for (const q of P) { cx += q.x / n; cz += q.z / n; }
  // Douglas-Peucker on the closed outline (tolerance 15 cm): split at the two points farthest apart, simplify each half
  const dp = (pts, tol) => { if (pts.length < 3) return pts; const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1e-9; let mi = -1, md = 0;
    for (let k = 1; k < pts.length - 1; k++) { const d = Math.abs((pts[k].x - a.x) * dz - (pts[k].z - a.z) * dx) / L; if (d > md) { md = d; mi = k; } }
    if (md <= tol) return [a, b]; const l = dp(pts.slice(0, mi + 1), tol), r = dp(pts.slice(mi), tol); return l.slice(0, -1).concat(r); };
  let i0 = 0, i1 = 0, far = 0; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = Math.hypot(P[a].x - P[b].x, P[a].z - P[b].z); if (d > far) { far = d; i0 = a; i1 = b; } }
  const h1 = P.slice(i0, i1 + 1), h2 = P.slice(i1).concat(P.slice(0, i0 + 1)), S = dp(h1, 0.15).slice(0, -1).concat(dp(h2, 0.15).slice(0, -1));
  const walls = []; for (let k = 0; k < S.length; k++) { const A = S[k], B = S[(k + 1) % S.length], dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz); if (l < 0.3) continue;
    let nx = -dz / l, nz = dx / l; if (nx * (cx - (A.x + B.x) / 2) + nz * (cz - (A.z + B.z) / 2) < 0) { nx = -nx; nz = -nz; } walls.push({ a: [A.x, A.z], b: [B.x, B.z], n: [nx, nz] }); }
  return walls; }
function roomFromBounds(frame, ref, bs) { const pose = frame.getPose(bs, ref); if (!pose) return null; const m = new THREE.Matrix4().fromArray(pose.transform.matrix);
  return { walls: boundsToWalls(bs.boundsGeometry.map(p => V3(p.x, 0, p.z).applyMatrix4(m))), ceil: null, src: "bounds" }; }
// ---------- you: where you stand in the house's coordinates; walking (keys or stick), looking, mixed reality ----------
const USER = { pos: V3(), inRoom: true }, MRS = { on: false, placed: false };
let started = false, yaw = Math.PI, pitch = -0.05, drag = null; const keys = {}, prevB = {};
rig.position.set(0.2, 0, -4.4); camera.position.set(0, 1.6, 0); rig.rotation.y = 0;
// in mixed reality: the light-lock door about 2.6 m in front of you (stand facing a wall of your room and press "Doorway here" to put it 1.4 m away)
function placeHouse(dist = 2.6) { if (!renderer.xr.isPresenting) return; const head = camera.getWorldPosition(V3()), f = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
  HOUSE.position.set(head.x + f.x * dist, 0, head.z + f.z * dist); HOUSE.rotation.set(0, Math.atan2(f.x, f.z), 0); HOUSE.updateMatrixWorld(true); MRS.placed = true; placeBoard(); }
function placeBoard() { const p = HOUSE.localToWorld(V3(-0.6, 1.35, -1.9)), head = camera.getWorldPosition(V3()); PANEL.m.position.copy(p); PANEL.m.lookAt(head.x, p.y, head.z); PANEL.m.visible = true; }
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); HTMLP.style.display = "block"; BAR.style.display = "flex"; log("the machine is docked over the side table, charging"); }
document.getElementById("intro")?.addEventListener("click", begin);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; });
addEventListener("pointermove", e => { const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); RC.setFromCamera(ndc, camera); HOVER = started ? pickRay(RC.ray.origin.clone(), RC.ray.direction.clone()) : null; if (!drag) return; yaw -= (e.clientX - drag.x) * 0.004; pitch = clampN(pitch - (e.clientY - drag.y) * 0.004, -1.3, 1.3); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener("pointerup", e => { if (drag && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4 && e.target === renderer.domElement) { const h = HOVER; VIEW.sel = h ? h.key : null; } drag = null; });
addEventListener("keydown", e => { keys[e.code] = true; if (!started) return; if (e.code === "Space") { CLOCK.on = !CLOCK.on; e.preventDefault(); } if (e.code === "KeyL") VIEW.labels = !VIEW.labels; if (e.code === "KeyP") VIEW.list = !VIEW.list; if (e.code === "KeyC") setCanDown("you set");
  if (e.code === "BracketRight" || e.code === "Equal") setSpeed(CLOCK.k + 1); if (e.code === "BracketLeft" || e.code === "Minus") setSpeed(CLOCK.k - 1); });
addEventListener("keyup", e => keys[e.code] = false);
// walls you can't walk through: the house's, the light lock's doors while shut, and on a screen or in VR the stand-in room's
function blocked(x, z) { const r = 0.2; const test = b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r; for (const b of WALLS) if (test(b)) return true; if (!MRS.on) for (const b of ROOM_WALLS) if (test(b)) return true;
  if (LL.inner < 0.85 && test({ x0: -0.45, x1: 0.45, z0: -0.04, z1: 0.02 })) return true; if (LL.outer < 0.85 && test({ x0: -0.45, x1: 0.45, z0: 1.38, z1: 1.42 })) return true; return false; }
function walk(dx, dz) { const inv = new THREE.Matrix4().copy(HOUSE.matrixWorld).invert(), h = camera.getWorldPosition(V3()).applyMatrix4(inv), dl = V3(dx, 0, dz).transformDirection(inv).multiplyScalar(Math.hypot(dx, dz));
  let mx = dl.x, mz = dl.z; if (blocked(h.x + mx, h.z)) mx = 0; if (blocked(h.x + mx, h.z + mz)) mz = 0; const w = V3(mx, 0, mz).transformDirection(HOUSE.matrixWorld).multiplyScalar(Math.hypot(mx, mz)); rig.position.add(w); }
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; }); const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, -2)]), new THREE.LineBasicMaterial({ color: 0x8ff0ff, transparent: true, opacity: 0.6 })); c.add(ray);
  c.addEventListener("selectstart", () => { if (c.userData.hand !== "right") return; const o = c.getWorldPosition(V3()), d = V3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())); const hit = new THREE.Raycaster(o, d).intersectObject(PANEL.m)[0];
    if (hit && hit.uv) { const x = hit.uv.x * 1024, y = (1 - hit.uv.y) * 1280; for (const B of PANEL.btns) if (x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h) ACTIONS[B.i][1](); return; } const h = pickRay(o, d); VIEW.sel = h ? h.key : null; }); return c; });
// a comfort vignette while you glide with the stick (on by default)
const VIG = new THREE.Mesh(new THREE.RingGeometry(0.16, 1.2, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false })); VIG.position.z = -0.3; VIG.renderOrder = 99; camera.add(VIG); let vigK = 0;
async function enterXR(mode) { const s = await navigator.xr.requestSession(mode, { optionalFeatures: ["local-floor", "bounded-floor", "plane-detection"] }); MRS.t0 = performance.now(); MRS.bounded = null; s.requestReferenceSpace("bounded-floor").then(b => { MRS.bounded = b; }).catch(() => {}); renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); MRS.on = mode === "immersive-ar"; MRS.placed = false;
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); camera.position.set(0, 0, 0); HOUSE.position.set(0, 0, 0); HOUSE.rotation.set(0, 0, 0); if (!MRS.on) { rig.position.set(0.2, 0, -4.4); rig.rotation.y = Math.PI; MRS.placed = true; placeBoard(); }
  s.addEventListener("end", () => { MRS.on = false; MRS.placed = false; PANEL.m.visible = false; HOUSE.position.set(0, 0, 0); HOUSE.rotation.set(0, 0, 0); rig.position.set(0.2, 0, -4.4); rig.rotation.set(0, 0, 0); camera.position.set(0, 1.6, 0); }); }
const VRB = document.getElementById("vr"), ARB = document.createElement("button"); ARB.style.cssText = "display:none;position:fixed;right:18px;bottom:70px;z-index:6;padding:12px 20px;font:600 15px -apple-system,sans-serif;border:0;border-radius:10px;background:#2a5a8a;color:#fff;cursor:pointer"; document.body.appendChild(ARB);
if (navigator.xr) { navigator.xr.isSessionSupported("immersive-ar").then(ok => { if (ok) { ARB.textContent = "Mixed reality: in your room"; ARB.style.display = "block"; ARB.onclick = () => enterXR("immersive-ar"); } }).catch(() => {}); navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) VRB.onclick = () => enterXR("immersive-vr"); }).catch(() => {}); }
// ---------- each frame ----------
const clock = new THREE.Clock(); let lastIn = null;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.1), vr = renderer.xr.isPresenting, t = clock.elapsedTime; let moving = 0;
  // in mixed reality nothing of the stand-in room is drawn and the background is your room: before your head's pose arrives, nothing is placed
  STANDIN.visible = !MRS.on; scene.background = MRS.on ? null : BG; HOUSE.visible = !MRS.on || MRS.placed;
  if (vr) { const headUp = camera.getWorldPosition(V3()).y > 0.5;
    // in your room: fit the layout to the room scan's walls (Space Setup) or, failing that, to the edges of your Guardian boundary. The room data can
    // arrive a while after the session starts, so keep checking (twice a second) until it fits, even after the fixed layout has been put down; the
    // "Fit to my room" button checks again at once
    if (MRL && MRS.on && headUp && !MRS.fitted && (MRS.tryNow || frameN % 36 === 0)) { MRS.tryNow = false; tryFitRoom(); }
    if (MRL && MRS.on && MRS.fitted && frameN % 72 === 0) { const n = renderer.xr.getFrame()?.detectedPlanes?.size ?? -1; if (n > (MRS.nPlanes || 0)) { MRS.fitted = false; MRS.tryNow = true; } }
    if (!MRS.placed && headUp && (!MRL || !MRS.on || performance.now() - (MRS.t0 || 0) > 5000)) placeHouse(MRL ? 1.2 : 2.6); }
  if (vr) {
    for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp) continue; const a = gp.axes, ax = a.length >= 4 ? a[2] : a[0], ay = a.length >= 4 ? a[3] : a[1];
      if (src.handedness === "left") { if (!MRS.on && Math.hypot(ax, ay) > 0.15) { const q = camera.getWorldQuaternion(new THREE.Quaternion()), f = V3(0, 0, -1).applyQuaternion(q).setY(0).normalize(), r = V3(1, 0, 0).applyQuaternion(q).setY(0).normalize(); const v = 1.4 * dt; walk((f.x * -ay + r.x * ax) * v, (f.z * -ay + r.z * ax) * v); moving = 1; } }
      else { if (!MRS.on && Math.abs(ax) > 0.7 && !prevB.turn) { const hp = camera.getWorldPosition(V3()); rig.rotation.y -= Math.sign(ax) * Math.PI / 6; rig.updateMatrixWorld(true); const hp2 = camera.getWorldPosition(V3()); rig.position.add(hp.sub(hp2)); prevB.turn = true; } else if (Math.abs(ax) < 0.3) prevB.turn = false;
        const bA = gp.buttons[4]?.pressed, bB = gp.buttons[5]?.pressed; if (bA && !prevB.a) CLOCK.on = !CLOCK.on; if (bB && !prevB.b) VIEW.labels = !VIEW.labels; prevB.a = bA; prevB.b = bB; } }
    const rc = CTRL.find(c => c.userData.hand === "right"); if (rc && frameN % 3 === 0) HOVER = pickRay(rc.getWorldPosition(V3()), V3(0, 0, -1).applyQuaternion(rc.getWorldQuaternion(new THREE.Quaternion()))); }
  else { camera.rotation.set(pitch, yaw, 0, "YXZ"); const sp = (keys.ShiftLeft || keys.ShiftRight ? 3.0 : 1.4) * dt, f = V3(-Math.sin(yaw), 0, -Math.cos(yaw)), r = V3(Math.cos(yaw), 0, -Math.sin(yaw)); let dx = 0, dz = 0;
    if (keys.KeyW || keys.ArrowUp) { dx += f.x; dz += f.z; } if (keys.KeyS || keys.ArrowDown) { dx -= f.x; dz -= f.z; } if (keys.KeyA) { dx -= r.x; dz -= r.z; } if (keys.KeyD) { dx += r.x; dz += r.z; } if (keys.ArrowLeft) yaw += 1.6 * dt; if (keys.ArrowRight) yaw -= 1.6 * dt;
    if (dx || dz) { const n = Math.hypot(dx, dz); walk(dx / n * sp, dz / n * sp); } }
  vigK += ((moving ? 0.55 : 0) - vigK) * Math.min(1, dt * 6); VIG.material.opacity = vr ? vigK : 0; VIG.visible = vr && vigK > 0.01;
  HOUSE.updateMatrixWorld(true); USER.pos.copy(camera.getWorldPosition(V3())).applyMatrix4(new THREE.Matrix4().copy(HOUSE.matrixWorld).invert());
  if (!MRL) { const zone = lightLockStep(dt, USER.pos); USER.inRoom = zone.inRoom; if (USER.inRoom !== lastIn) { setStencilView(USER.inRoom); lastIn = USER.inRoom; } } else USER.inRoom = false;
  // the moving things are drawn only through the doorway while they are beyond it and you are in your room
  const carIn = USER.inRoom && CAR.g.position.z > 0.06; for (const m of CAR.mats) { m.stencilWrite = carIn; m.stencilFunc = THREE.EqualStencilFunc; m.stencilRef = 1; }
  for (const can of [SIM.can, CRADLE.can]) if (can) for (const m of can.g.userData.mats) { m.stencilWrite = USER.inRoom && can.g.position.z > 0.06; m.stencilFunc = THREE.EqualStencilFunc; m.stencilRef = 1; }
  for (const ch of HOUSE.children) if (ch.userData.mats && ch.position.z > 0.06 && ch.userData.inBin !== USER.inRoom) { for (const m of ch.userData.mats) { m.stencilWrite = USER.inRoom; m.stencilFunc = THREE.EqualStencilFunc; m.stencilRef = 1; } ch.userData.inBin = USER.inRoom; }
  if (started && CLOCK.on) { let left = dt * speedOf(); while (left > 1e-6) { const h = Math.min(left, 0.05); simStep(h); left -= h; } }
  drawMachine(t); updateLabels(); drawUI(dt); frameN++; renderer.render(scene, camera); });
let frameN = 0;
function tryFitRoom() { const fr = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(), ses = renderer.xr.getSession(); if (!fr || !ref) return;
  const feats = ses && ses.enabledFeatures ? ses.enabledFeatures : null, planes = fr.detectedPlanes ? fr.detectedPlanes.size : -1, hp = camera.getWorldPosition(V3()); let R2 = null, nWalls = 0, nB = 0;
  if (planes > 0) { const r = roomFromPlanes(fr, ref, camera.getWorldPosition(V3())); nWalls = r.walls.length; if (nWalls) R2 = r; }
  if (MRS.bounded && MRS.bounded.boundsGeometry) nB = MRS.bounded.boundsGeometry.length;
  if (!R2 && nB >= 3) R2 = roomFromBounds(fr, ref, MRS.bounded);
  const F = R2 && fitRoom(R2.walls, [hp.x, hp.z], R2.ceil);
  if (F) { applyRoom(F, R2.ceil); MRS.placed = true; MRS.fitted = true; MRS.nPlanes = planes; placeBoard(); log(R2.src === "bounds" ? "laid out inside your Guardian boundary" : "laid out against your walls (room scan)"); }
  MRS.diag = `room scan: ${planes < 0 ? "not offered by this browser" : planes + " planes, " + nWalls + " walls"}${feats ? (feats.includes("plane-detection") ? "" : " (permission not given)") : ""} · Guardian: ${MRS.bounded ? nB + " points" : "not available"} · layout: ${MRS.fitted ? (R2.src === "bounds" ? "your Guardian boundary" : "your walls") : R2 ? "room too small or odd shape for the counter, fixed layout" : "fixed (no room data yet)"}`; }
