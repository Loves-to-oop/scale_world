// ws1903.js -- The first World Series, Game 1: Thursday, October 1, 1903, at the Huntington Avenue Baseball Grounds in Boston. Pittsburgh
// Pirates 7, Boston Americans 3. You arrive on Rogers Street, buy a ticket, go in under the grandstand, and walk anywhere or take a seat. The
// park is rebuilt from the descriptions and photographs: a covered grandstand behind home plate on 28-ft columns, open bleachers down both
// lines, a 14-ft board fence, a field 530 ft deep to centre with a tool shed in play, and an overflow crowd of thousands standing in the
// outfield behind ropes (a ball hit into them was a ground-rule triple). Every play of the game comes from the official record (Retrosheet).
// Built into ws1903.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
// ---------- a black box: how far the last visit got, and any error, kept in local storage. If the last visit never got going, this one
// starts at a lighter quality level (2 full, 1 light, 0 minimal); ?q=0, 1 or 2 in the address sets it by hand. ----------
const DIAG = (() => { const K = "ws1903diag2"; let prev = null; try { prev = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) {} const qp = new URLSearchParams(location.search).get("q");
  const q = qp !== null ? clampQ(+qp) : prev ? (prev.stable ? prev.q : clampQ(prev.q - 1)) : (IS_HEADSET ? 1 : 2), cur = { q, stage: "loading", stable: false, err: "", when: Date.now() };
  const save = () => { try { localStorage.setItem(K, JSON.stringify(cur)); } catch (e) {} }; save();
  addEventListener("error", e => { cur.err = String(e.message || e.error || "error").slice(0, 160) + (e.lineno ? " (line " + e.lineno + ")" : ""); save(); }); addEventListener("unhandledrejection", e => { cur.err = String(e.reason || "promise").slice(0, 160); save(); });
  addEventListener("DOMContentLoaded", () => { const card = document.querySelector("#intro .card"); if (!card) return; const p = document.createElement("p"); p.className = "dim"; p.style.fontSize = "13px";
    p.textContent = prev && !prev.stable ? `Last time it stopped while ${prev.stage}${prev.err ? " (error: " + prev.err + ")" : ""}, at quality ${prev.q}. Trying quality ${q} now (2 full, 1 light, 0 minimal).` : `Quality ${q} (2 full, 1 light, 0 minimal; add ?q=0 to the address for the lightest).`; card.appendChild(p); });
  return { q, prev, stage: s => { cur.stage = s; save(); }, stable: () => { if (!cur.stable) { cur.stable = true; save(); } } }; })();
function clampQ(v) { return Math.max(0, Math.min(2, v | 0)); }
const QL = DIAG.q;
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.xr.enabled = true; renderer.xr.setFramebufferScaleFactor(QL === 0 ? 0.75 : 1); renderer.shadowMap.enabled = QL >= 2; renderer.shadowMap.type = THREE.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 4000), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0), FT = 0.3048;
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const R = mulberry(1903);
const tex = (w, h, draw, rep = [1, 1]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const box = (w, h, d, mat, x, y, z, ry = 0, P = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; P.add(m); return m; };

// ---------- the field: home plate at the origin, centre field due north (-z), the right-field line toward the north-east ----------
// dir(a): the direction from home at angle a (radians) from the line to centre field, positive toward right field.
const dir = a => V3(Math.sin(a), 0, -Math.cos(a)), D45 = Math.PI / 4;
const BASE = 90 * FT, MOUND = 60.5 * FT;
const B1 = dir(D45).multiplyScalar(BASE), B3 = dir(-D45).multiplyScalar(BASE), B2 = V3(0, 0, -BASE * Math.SQRT2), PM = V3(0, 0, -MOUND);
// the fence: how far it is from home plate in any direction (set from the 1902 atlas's lot lines, below)
let fenceDist = deg => 100;
// the ropes that held the overflow crowd back (reconstructed: the crowd was deepest where the fence was farthest)
const ROPE = [[-45, 290], [-22.5, 330], [0, 420], [22.5, 320], [45, 265]];
const ropeDist0 = deg => { for (let i = 0; i < ROPE.length - 1; i++) if (deg <= ROPE[i + 1][0]) { const t = (deg - ROPE[i][0]) / (ROPE[i + 1][0] - ROPE[i][0]); return lerpN(ROPE[i][1], ROPE[i + 1][1], t) * FT; } return ROPE[4][1] * FT; };

const ropeDist = deg => Math.min(ropeDist0(deg), fenceDist(deg) - 4);
