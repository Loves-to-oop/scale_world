// cor.js -- under the Mississippi at the Chain of Rocks, in a small submarine: the riverbed, the rock ledges, the low-water dam, the piers of
// the bridges and the water intakes, and the fish that live there; at the real murk of the water for the month you choose (with the sub's
// lights and its sonar to see by), or with the water made clear (labelled as such) to see the shape of things. Built into cor.html by build.py.
//
// Coordinates: metres; x east, z south (true north), y elevation above the NAVD88 datum in metres; origin at the new I-270 bridges' site
// (38.764475 N, 90.172529 W, the 404 permit application's location). The water conditions by month are from the evidence dossier
// (LTRM water-quality sites at river mile 193.2, USGS St. Louis gauge 07010000); the riverbed from COR_BED (cor_data/bed.js).
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: !IS_HEADSET });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.xr.enabled = true; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 20000);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, lerpN = THREE.MathUtils.lerp, DEG = Math.PI / 180, TAU = Math.PI * 2, FT = 0.3048;
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
// murk: light in water fades exponentially with the water path, and the path starts at the acrylic sphere, not at your eye (you sit in air,
// 0.95 m from the water): so every material's fog counts distance from the sphere's surface, and FogExp2's density is used as the
// attenuation per metre (exp(-k d), not the squared form)
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float wd = max(vFogDepth - 0.95, 0.0);
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp(-fogDensity * wd);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, wd);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`;
let sd0 = 977; const rnd = () => (sd0 = (sd0 * 16807) % 2147483647) / 2147483647;
const tex = (w, h, draw, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.repeat.set(...rep); return t; };

// ---------- the water, by month ----------
// Secchi depth (cm): median at LTRM site M193.2F (west, the Missouri-water side) and M193.2J (east), by season, 1993-1999; suspended
// sediment at St. Louis, median by month (mg/L), 1990-2022; water temperature at St. Louis, median by month (C), 1959-2022. (Life dossier 3.)
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SECCHI_W = [25, 25, 11, 11, 11, 11, 11, 11, 21, 21, 21, 25], SECCHI_E_RATIO = 22 / 15;   // east side about 1.5 times clearer (all-month medians 22 vs 15 cm)
const SSC = [96, 132, 249, 265, 330, 356, 259, 150, 139, 126, 115, 108], TEMP = [2.0, 3.1, 5.6, 11.9, 17.2, 25.4, 28.2, 28.1, 25.9, 18.9, 10.3, 5.2];
let MONTH = 0, CLEAR = false;
// how far you can see: taken here as the Secchi depth (a white disc's vanishing depth in daylight) at which contrast falls to 2%; the
// horizontal range under lamps has not been measured here (dossier, 7), so this is an approximation, and says so on the panel
function secchiAt(x) { const w = SECCHI_W[MONTH] / 100, e = w * SECCHI_E_RATIO, f = THREE.MathUtils.smoothstep(x, BED.x0 + BED.w * 0.3, BED.x0 + BED.w * 0.7); return lerpN(w, e, f); }

// ---------- the riverbed (from cor_data/bed.js when present; otherwise a placeholder trough, labelled) ----------
const BED = typeof COR_BED_RAW !== "undefined" ? (() => { const R = COR_BED_RAW, dec = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)), hc = new Int16Array(dec(R.h).buffer), d = new Float32Array(hc.length);
    for (let i = 0; i < hc.length; i++) d[i] = 90 + hc[i] / 100; return { ...R, d, flags: dec(R.f), w: R.nx * R.dx, placeholder: false }; })()
  : (() => { const nx = 200, nz = 300, x0 = -1000, z0 = -800, dx = 10, d = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * dx, z = z0 + j * dx, c = (x - 200 - z * 0.25) / 500; d[j * nx + i] = 120 - 9 * Math.exp(-c * c * 3) + 10 * THREE.MathUtils.smoothstep(Math.abs(c), 0.8, 1.2); }
  return { nx, nz, x0, z0, dx, w: nx * dx, d, flags: new Uint8Array(nx * nz), placeholder: true, lwrpUp: 118.65, lwrpDn: 117.35, dam: [[-800, 760], [-380, 735], [80, 895]] }; })();
const bedAt = (x, z) => { const fi = clampN((x - BED.x0) / BED.dx, 0, BED.nx - 1.001), fj = clampN((z - BED.z0) / BED.dx, 0, BED.nz - 1.001), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, D = BED.d, n = BED.nx;
  return lerpN(lerpN(D[j * n + i], D[j * n + i + 1], u), lerpN(D[(j + 1) * n + i], D[(j + 1) * n + i + 1], u), v); };
// the river's surface, by month and by side of the low-water dam: the median stage of the St. Louis gauge for the month (USGS 07010000,
// 2013-2022) above its low-water level (about 0.4 ft on the gauge, where the 9-ft channel needs dredging: NWS), added to the Low Water
// Reference Plane above and below the dam. An approximation (the river's slope changes with the flow), and the panel says so.
const STAGE = [3.2, 7.7, 13.3, 18.4, 22.2, 22.8, 20.9, 11.0, 9.4, 11.4, 7.4, 6.5];
const damZ = x => { const D = BED.dam; if (x <= D[1][0]) return lerpN(D[0][1], D[1][1], (x - D[0][0]) / (D[1][0] - D[0][0])); return lerpN(D[1][1], D[2][1], (x - D[1][0]) / (D[2][0] - D[1][0])); };
const upstreamOfDam = (x, z) => z < damZ(x);
const levelUp = () => BED.lwrpUp + (STAGE[MONTH] - 0.4) * FT, levelDn = () => BED.lwrpDn + (STAGE[MONTH] - 0.4) * FT;
const waterAt = (x, z) => upstreamOfDam(x, z) ? levelUp() : levelDn();
let WATER_Y = levelUp();
const bedFlag = (x, z) => { const i = Math.round((x - BED.x0) / BED.dx), j = Math.round((z - BED.z0) / BED.dx); return i < 0 || j < 0 || i >= BED.nx || j >= BED.nz ? 0 : BED.flags[j * BED.nx + i]; };

// ---------- the sub ----------
// A small two-person submersible with a clear acrylic sphere for a cabin: the vehicle is not a reconstruction of anything (no submarine
// has been down here); its size and speed (about 1.5 m/s, three knots) are those of such craft, which could not hold station in the
// river's main current (median 1.3 m/s at St. Louis, more in flood): so the "hold position" switch is a convenience, and says so.
const SUB = new THREE.Group(); scene.add(SUB); const rig = new THREE.Group(); SUB.add(rig); rig.add(camera); camera.position.set(0, 0.05, 0);
const sub = { pos: V3(0, 0, 0), yaw: 0, vel: V3(), hold: true, lights: true, maxV: 1.5 };
{ const frameM = M(0xf2f2ee, { roughness: 0.5 }), dark = M(0x26292d, { roughness: 0.6 }), yel = M(0xe0a42a, { roughness: 0.5 }), inside = M(0x26292d, { roughness: 0.6, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false })); dome.renderOrder = 50; SUB.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.04, 10, 64), frameM); ring.rotation.x = Math.PI / 2; ring.position.y = -0.45; SUB.add(ring);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.04, 40), inside); floor.position.y = -0.62; SUB.add(floor);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), inside); seat.position.set(0, -0.55, 0.25); SUB.add(seat);
  for (const s of [-1, 1]) { const skid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.6), yel); skid.position.set(s * 0.8, -1.25, 0); SUB.add(skid);
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.6, 6, 16), yel); tank.rotation.x = Math.PI / 2; tank.position.set(s * 1.15, -0.75, 0.2); SUB.add(tank);
    const thr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 16, 1, true), dark); thr.rotation.x = Math.PI / 2; thr.position.set(s * 1.25, -0.35, 1.1); SUB.add(thr);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.9), frameM); arm.position.set(s * 0.95, -0.9, -0.9); SUB.add(arm);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 16), dark); lamp.rotation.x = Math.PI / 2; lamp.position.set(s * 0.95, -0.9, -1.38); SUB.add(lamp); }
  // the console in front of the seat, below the line of sight
  const con = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.3, 0.03), inside); con.position.set(0, -0.32 - 0.58 * 0.02, -0.58 - 0.81 * 0.02); con.rotation.x = -0.62; SUB.add(con);   // the console: a slab just behind the two screens
  const cabin = new THREE.PointLight(0xffe2b8, 0.5, 1.8, 2); cabin.position.set(0, 0.5, 0.2); SUB.add(cabin); }   // a dim cabin lamp
// the lamps: two spotlights on the arms (always in the scene, dimmed to off when switched off)
const LAMPS = [-1, 1].map(s => { const l = new THREE.SpotLight(0xfff4e6, 60, 30, 0.42, 0.5, 2); l.position.set(s * 0.95, -0.9, -1.45); const t = new THREE.Object3D(); t.position.set(s * 0.6, -1.6, -8); SUB.add(l, t); l.target = t; return l; });
// the light in the murk: each lamp's beam, lit by the mud it shines through (a glowing cone, brighter near the lamp)
const BEAM_MAT = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color(0.55, 0.42, 0.26) }, uFade: { value: 1 } },
  vertexShader: "#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying float vT; varying vec3 vN, vV; void main(){ vT = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}",
  fragmentShader: "#include <logdepthbuf_pars_fragment>\nuniform vec3 uCol; uniform float uFade; varying float vT; varying vec3 vN, vV; void main(){\n#include <logdepthbuf_fragment>\n float edge = pow(abs(dot(vN, vV)), 1.5); float a = pow(vT, 2.2) * edge * uFade; gl_FragColor = vec4(uCol * a, a); }" });
const BEAMS = [-1, 1].map(s => { const L = 6, g = new THREE.ConeGeometry(1.6, L, 24, 1, true).translate(0, -L / 2, 0).rotateX(Math.PI / 2); const m = new THREE.Mesh(g, BEAM_MAT); m.position.set(s * 0.95, -0.9, -1.45); m.rotation.x = -0.12; SUB.add(m); m.renderOrder = 40; return m; });
// suspended sediment: particles in a box around the sub, drifting with the current, seen only where light reaches them
const NSED = IS_HEADSET ? 1500 : 3000, SED = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(NSED * 3); for (let i = 0; i < NSED * 3; i++) p[i] = (rnd() - 0.5) * 8; g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uOff: { value: V3() }, uLamp: { value: 1 }, uSize: { value: 2.0 * renderer.getPixelRatio() } },
    vertexShader: "#include <common>\n#include <logdepthbuf_pars_vertex>\nuniform vec3 uOff; uniform float uSize; varying float vL; void main(){ vec3 p = mod(position + uOff + 4.0, 8.0) - 4.0; vec4 mv = modelViewMatrix * vec4(p,1.0); vL = 1.0 - smoothstep(1.0, 7.0, length(p - vec3(0.0,-0.8,-2.5))); gl_PointSize = length(p) < 1.05 ? 0.0 : uSize * (3.0 / max(0.3, -mv.z));   /* none inside the dry cabin */ gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}",
    fragmentShader: "#include <logdepthbuf_pars_fragment>\nuniform float uLamp; varying float vL; void main(){\n#include <logdepthbuf_fragment>\n vec2 c = gl_PointCoord - 0.5; if (dot(c,c) > 0.25) discard; gl_FragColor = vec4(vec3(0.95,0.8,0.6), (0.15 + 0.85 * vL * uLamp)); }" });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; SUB.add(pts); return pts; })();

// ---------- the view: water, light, murk ----------
const MURK = new THREE.Color(0.30, 0.22, 0.13), DEEP = new THREE.Color(0.02, 0.015, 0.01), SKY = new THREE.Color(0.62, 0.74, 0.86);
scene.fog = new THREE.FogExp2(MURK.clone(), 1); const hemi = new THREE.HemisphereLight(0xcfdcea, 0x4a3c28, 0.9), sun = new THREE.DirectionalLight(0xfff0d8, 2.0); sun.position.set(-300, 600, 200); scene.add(hemi, sun);
// daylight under the water: Secchi depth's rule of thumb (1% of surface light at about 3 Secchi depths, dossier 3.4; approximate)
function ambientAt(depth) { const sd = secchiAt(sub.pos.x); return Math.exp(-4.6 * depth / (3 * sd)); }
function updateView() { const depth = WATER_Y - camera.getWorldPosition(V3()).y, under = depth > 0, sd = CLEAR ? 80 : secchiAt(sub.pos.x);
  if (!under) { scene.fog.color.copy(SKY); scene.fog.density = 0.0004; scene.background = SKY; hemi.intensity = 0.9; sun.intensity = 2.0; }
  else { const amb = CLEAR ? 0.6 : ambientAt(depth); scene.fog.color.copy(DEEP).lerp(MURK, Math.max(amb, LIGHTS_ON() ? 0.12 : 0)); scene.fog.density = CLEAR ? 0.012 : 3.9 / Math.max(0.05, sd);   // contrast down to 2% over one Secchi depth of water (clear water: ~300 m)
    scene.background = scene.fog.color; hemi.intensity = CLEAR ? 0.8 : 0.9 * amb; sun.intensity = CLEAR ? 1.2 : 2.0 * amb; }
  const vis = under && !CLEAR; BEAM_MAT.uniforms.uFade.value = vis && sub.lights ? 0.9 : 0; for (const b of BEAMS) b.visible = vis && sub.lights; SED.visible = under; SED.material.uniforms.uLamp.value = sub.lights ? 1 : 0.1; }
const LIGHTS_ON = () => sub.lights;

// ---------- the riverbed ----------
// the mesh samples the 5 m grid every 10 m (15 m on a headset): the sub's collision and the panel still use the full grid
const BEDMESH = (() => { const K = IS_HEADSET ? 3 : 2, nx = Math.floor((BED.nx - 1) / K) + 1, nz = Math.floor((BED.nz - 1) / K) + 1, x0 = BED.x0, z0 = BED.z0, dx = BED.dx * K, g = new THREE.PlaneGeometry((nx - 1) * dx, (nz - 1) * dx, nx - 1, nz - 1).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + x0 + (nx - 1) * dx / 2, z = p.getZ(i) + z0 + (nz - 1) * dx / 2, y = bedAt(x, z); p.setXYZ(i, x, y, z);
    const sl = Math.hypot(bedAt(x + dx, z) - bedAt(x - dx, z), bedAt(x, z + dx) - bedAt(x, z - dx)) / (2 * dx);
    const fl = bedFlag(x, z), src = fl & 3, rk = fl & 4; if (rk) c.setRGB(0.52, 0.50, 0.45); else if (src === 0 && !BED.placeholder) c.setRGB(0.36 + sl * 0.2, 0.42, 0.25); else c.setRGB(0.47 - sl * 0.3, 0.41 - sl * 0.28, 0.31 - sl * 0.18);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const sand = tex(256, 256, (cx, w, h) => { cx.fillStyle = "#8a8a8a"; cx.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { const v = 110 + rnd() * 60; cx.fillStyle = `rgb(${v},${v},${v})`; cx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } }, [((nx - 1) * dx) / 3, ((nz - 1) * dx) / 3]);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: sand, roughness: 1 })); scene.add(m); return m; })();

// ---------- sonar: a forward-looking imaging sonar (130 degrees wide, 20 degrees tall, 40 m range), drawn as a fan on the console ----------
// Computed from the scene: every surface in the beam returns an echo by how squarely it faces the sonar, at its range. (A real sonar's
// image also has speckle, multipath and shadows; this one shows the geometry, as the panel says.)
const SON = { range: 40, rt: new THREE.WebGLRenderTarget(256, 96, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera(20, Math.tan(65 * DEG) / Math.tan(10 * DEG), 0.5, 60) };
SON.cam.position.set(0, -1.0, -1.2); SON.cam.rotation.x = -0.18; SUB.add(SON.cam);
const SON_MAT = new THREE.ShaderMaterial({ uniforms: { uR: { value: SON.range } }, vertexShader: "varying vec3 vN, vP; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vP = mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }",
  fragmentShader: "uniform float uR; varying vec3 vN, vP; void main(){ float d = length(vP); float s = abs(dot(normalize(vN), normalize(-vP))); gl_FragColor = vec4(pow(s, 0.7) * (1.0 - 0.6 * d / uR), d / uR, 0.0, 1.0); }", side: THREE.DoubleSide });
const SON_DISP = new THREE.ShaderMaterial({ uniforms: { uT: { value: SON.rt.texture } }, vertexShader: "#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}",
  fragmentShader: `#include <logdepthbuf_pars_fragment>
uniform sampler2D uT; varying vec2 vU;
void main(){
#include <logdepthbuf_fragment>
  vec2 p = vec2(vU.x - 0.5, vU.y) * vec2(2.0, 1.0); float r = length(p), a = atan(p.x, p.y); if (r > 1.0 || abs(a) > 1.134) { gl_FragColor = vec4(0.02,0.03,0.04,1.0); return; }
  float u = 0.5 + 0.5 * tan(a) / tan(1.134), e = 0.0; for (int k = 0; k < 96; k++) { vec4 s = texture2D(uT, vec2(u, (float(k) + 0.5) / 96.0)); e += s.r * (1.0 - smoothstep(0.0, 0.02, abs(s.g - r))) * 0.45; }
  e = 1.0 - exp(-e * 5.0); /* display gain */ vec3 c = mix(vec3(0.02,0.05,0.07), vec3(1.0,0.78,0.25), e); float grid = step(0.995, fract(r * 4.0)) * 0.25 + step(abs(fract(a / 0.2618 + 0.5) - 0.5), 0.004) * 0.15; gl_FragColor = vec4(c + grid, 1.0); }` });
const SON_SCREEN = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), SON_DISP); SON_SCREEN.position.set(0.23, -0.32, -0.58); SON_SCREEN.rotation.x = -0.62; SUB.add(SON_SCREEN);
function sonarRender() { const hide = [SED, ...BEAMS, SUB]; const was = hide.map(o => o.visible); SED.visible = false; for (const b of BEAMS) b.visible = false;
  const kids = SUB.children.map(o => [o, o.visible]); for (const [o] of kids) if (o !== SON.cam) o.visible = false;
  const ov = scene.overrideMaterial, fog = scene.fog, bg = scene.background, xr = renderer.xr.enabled; scene.overrideMaterial = SON_MAT; scene.fog = null; scene.background = new THREE.Color(0, 1, 0); renderer.xr.enabled = false;
  renderer.setRenderTarget(SON.rt); renderer.render(scene, SON.cam); renderer.setRenderTarget(null); renderer.xr.enabled = xr; scene.overrideMaterial = ov; scene.fog = fog; scene.background = bg; for (const [o, v] of kids) o.visible = v; }

// ---------- the instruments ----------
const PANEL = (() => { const c = document.createElement("canvas"); c.width = 512; c.height = 344; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.282), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false })); m.position.set(-0.23, -0.32, -0.58); m.rotation.x = -0.62; SUB.add(m); return { c, t, m }; })();
const heading = () => ((-sub.yaw / DEG) % 360 + 360) % 360;
const DOWN = V3(-0.276, 0, 0.961).normalize();   // downstream here: south-southwest (the river's line between the bridges and the dam, from the survey map)
function currentAt(x, z, y) { const depth = WATER_Y - bedAt(x, z); return DOWN.clone().multiplyScalar(clampN(depth / 8, 0.25, 1.15) * 1.1 * (0.6 + 0.4 * clampN((y - bedAt(x, z)) / Math.max(1, depth), 0, 1))); }   // south, faster in deep water and up off the bed (shape illustrative; medians from the dossier)
function drawPanel() { if (typeof GOTO_T !== "undefined") GOTO_T -= 0.25; const g = PANEL.c.getContext("2d"), depth = WATER_Y - sub.pos.y, bed = sub.pos.y - bedAt(sub.pos.x, sub.pos.z), cur = currentAt(sub.pos.x, sub.pos.z, sub.pos.y).length(), sd = secchiAt(sub.pos.x);
  g.fillStyle = "#06090c"; g.fillRect(0, 0, 512, 344); g.fillStyle = "#f2b24a"; g.font = "600 22px system-ui,sans-serif"; g.fillText(MONTHS[MONTH] + (CLEAR ? "  ·  CLEAR WATER (not real)" : "") + (sub.boost ? "  ·  FAST (not a real sub)" : ""), 16, 30, 490);
  const rows = [["River level", `${(WATER_Y / FT).toFixed(1)} ft (approx.)`], ["Depth", `${Math.max(0, depth).toFixed(1)} m  (${Math.max(0, depth / FT).toFixed(0)} ft)`], ["Above the bed", `${bed.toFixed(1)} m`], ["Heading", `${heading().toFixed(0)}°`], ["Speed", `${sub.vel.length().toFixed(2)} m/s`],
    ["Current", `${cur.toFixed(1)} m/s downstream${sub.hold ? " (holding)" : ""}`], ["Water", `${TEMP[MONTH].toFixed(0)} °C · ${SSC[MONTH]} mg/L mud`], ["Secchi", `${(sd * 100).toFixed(0)} cm`], ["Riverbed", bedSource(sub.pos.x, sub.pos.z)], ["Near", GOTO_T > 0 ? GOTO_MSG : nearestPlace()], ["In view", IN_VIEW.length ? IN_VIEW.join(", ") : (CLEAR ? "no fish close by" : "nothing within sight")]];
  g.font = "17px system-ui,sans-serif"; rows.forEach(([a, b], i) => { g.fillStyle = "#8fa1b0"; g.fillText(a, 16, 58 + i * 24); g.fillStyle = "#eef3f6"; g.fillText(b, 140, 58 + i * 24, 360); });
  if (BED.placeholder) { g.fillStyle = "#ff8a6a"; g.font = "600 15px system-ui,sans-serif"; g.fillText("PLACEHOLDER RIVERBED", 330, 312); } PANEL.t.needsUpdate = true; }

// ---------- moving ----------
const keys = {}; addEventListener("keydown", e => { keys[e.code] = true; if (/^Digit[1-6]$/.test(e.code) && typeof gotoPlace === "function") gotoPlace(+e.code.slice(5) - 1); if (e.code === "KeyL") sub.lights = !sub.lights; if (e.code === "KeyC") CLEAR = !CLEAR; if (e.code === "KeyH") sub.hold = !sub.hold; if (e.code === "Period") MONTH = (MONTH + 1) % 12; if (e.code === "Comma") MONTH = (MONTH + 11) % 12; if (!started) begin(); });
addEventListener("keyup", e => keys[e.code] = false);
let lookYaw = 0, lookPitch = -0.1, drag = null; renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY }; }); addEventListener("pointerup", () => drag = null);
addEventListener("pointermove", e => { if (!drag) return; lookYaw = clampN(lookYaw - (e.clientX - drag.x) * 0.004, -1.8, 1.8); lookPitch = clampN(lookPitch - (e.clientY - drag.y) * 0.004, -1.3, 1.2); drag.x = e.clientX; drag.y = e.clientY; });
const CTRL = [0, 1].map(i => { const c = renderer.xr.getController(i); rig.add(c); c.addEventListener("connected", e => { c.userData.hand = e.data.handedness; c.userData.gp = e.data.gamepad; }); return c; });
function input(dt) { let thr = 0, turn = 0, up = 0, side = 0, boost = false;
  if (renderer.xr.isPresenting) { for (const c of CTRL) { const gp = c.userData.gp; if (!gp) continue; const ax = gp.axes[2] ?? 0, ay = gp.axes[3] ?? 0, was = c.userData.was || (c.userData.was = []), edge = k => gp.buttons[k]?.pressed && !was[k];
      if (c.userData.hand === "left") { thr = Math.abs(ay) > 0.15 ? -ay : 0; turn = Math.abs(ax) > 0.15 ? -ax : 0; if (gp.buttons[1]?.pressed) boost = true; if (edge(4)) sub.hold = !sub.hold; if (edge(5)) MONTH = (MONTH + 1) % 12; }
      else { up = Math.abs(ay) > 0.15 ? -ay : 0; side = Math.abs(ax) > 0.15 ? ax : 0; if (edge(4)) sub.lights = !sub.lights; if (edge(5)) CLEAR = !CLEAR; if (edge(1)) gotoPlace((GOTO_I + 1) % GOTO.length); }
      gp.buttons.forEach((b, k) => was[k] = b.pressed); } }
  else { if (keys.KeyW || keys.ArrowUp) thr += 1; if (keys.KeyS || keys.ArrowDown) thr -= 1; if (keys.KeyA || keys.ArrowLeft) turn += 1; if (keys.KeyD || keys.ArrowRight) turn -= 1; if (keys.KeyR || keys.KeyE) up += 1; if (keys.KeyF || keys.KeyQ) up -= 1; if (keys.ShiftLeft || keys.ShiftRight) boost = true; }
  sub.boost = boost; return { thr, turn, up, side, boost }; }
function physics(dt) { const c = input(dt), k = c.boost ? 6 : 1; sub.yaw += c.turn * (c.boost ? 0.9 : 0.5) * dt; const fwd = V3(-Math.sin(sub.yaw), 0, -Math.cos(sub.yaw)), right = V3(Math.cos(sub.yaw), 0, -Math.sin(sub.yaw));
  const want = fwd.multiplyScalar(c.thr).add(right.multiplyScalar(c.side * 0.5)).multiplyScalar(sub.maxV * k); want.y = c.up * 0.6 * (c.boost ? 4 : 1);   // fast: 6 times a real small sub's speed (labelled on the panel) if (!sub.hold) want.add(currentAt(sub.pos.x, sub.pos.z, sub.pos.y));
  sub.vel.lerp(want, Math.min(1, dt * (c.boost ? 2 : 0.8))); sub.pos.addScaledVector(sub.vel, dt);
  const floor = bedAt(sub.pos.x, sub.pos.z) + 1.4; if (sub.pos.y < floor) { sub.pos.y = floor; sub.vel.y = Math.max(0, sub.vel.y); } if (sub.pos.y > WATER_Y + 0.55) { sub.pos.y = WATER_Y + 0.55; sub.vel.y = Math.min(0, sub.vel.y); }
  SUB.position.copy(sub.pos); SUB.rotation.y = sub.yaw; SED.material.uniforms.uOff.value.addScaledVector(V3(0, 0, -1), dt * 0.05).sub(sub.vel.clone().multiplyScalar(dt)).add(V3(0, 0, 0)); }

