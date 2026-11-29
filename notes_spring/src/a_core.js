// spring.js -- A karst spring in your room, in mixed reality: a rocky opening in your real floor, clear blue spring water just below it, and under the
// floor a flooded limestone basin lit by beams of light from the opening, the vent where the spring boils up, and beyond it an underwater cave you can
// swim into, following the cave divers' guideline. Modelled on the springs of the Floridan aquifer: 72 F water, Ocala Limestone, scalloped passages
// with white sand floors. In VR without passthrough, the spring opens in a woodland clearing instead. Built into spring.html by build.py.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true }); renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.02, 600), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, UP = V3(0, 1, 0), smooth = (a, b, x) => { const t = clampN((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash3 = (x, y, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise3(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf); const L = lerpN;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v), L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1; }
const fbm3 = (x, y, z, o = 3) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise3(x * f, y * f, z * f); f *= 2.1; a *= 0.5; } return s; };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const texOf = (draw, w = 256, h = 256) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
// the portal: the opening writes 1 into the stencil buffer; everything under the floor draws only there while your head is above the floor
const UNDER = []; function under(m) { if (m.userData.under) return m; m.userData.under = true; m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; UNDER.push(m); return m; }
let portalOn = null; function setPortal(on) { if (on === portalOn) return; portalOn = on; for (const m of UNDER) m.stencilFunc = on ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc; }
const SPRING = new THREE.Group(); scene.add(SPRING);
const addU = (mesh) => { (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(under); mesh.renderOrder = 1; SPRING.add(mesh); return mesh; };
// water level: just below your floor; the opening is an irregular oval about 1.8 x 1.3 m
const WATER_Y = -0.22, OPEN_A = 0.9, OPEN_B = 0.65, openR = (a) => 1 + 0.08 * Math.sin(a * 3 + 0.7) + 0.05 * Math.sin(a * 5 + 2.1);
const openPt = (a, k = 1) => V3(Math.cos(a) * OPEN_A * openR(a) * k, 0, Math.sin(a) * OPEN_B * openR(a) * k);
