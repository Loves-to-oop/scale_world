// bronze_villager.js -- the first villager for the Bronze Age world (southern Britain, c. 900 BC): a MakeHuman body (CC0) dressed in clothes
// reconstructed from the evidence, moving with real motion capture (CMU). Built into bronze_villager.html by build.py.
//
// Evidence (lifeways dossier, s. 3): Must Farm, Cambridgeshire, built c. 850 BC (Gibson, Knight et al. 2024, doi:10.17863/CAM.106697): all its cloth
// is plant fibre, mostly flax in plain weave, undyed; a composite necklace of amber, Kimmeridge shale and siltstone beads with blue and turquoise glass
// beads (glass probably made in Iran); bronze bracelets and rings; a bronze 'bugle-shaped' fitting probably from a belt or strap. Bronze pins are the
// dress fastener of the British and Irish Late Bronze Age. No garment of this date survives in Britain, so every CUT shown is invented, and so are the
// shoes; wool is inferred (Danish Bronze Age wool clothing; sheep common in Britain) but no British wool cloth of the period survives.
const IS_HEADSET = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, IS_HEADSET ? 1 : 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.xr.enabled = true; renderer.shadowMap.enabled = !IS_HEADSET; renderer.shadowMap.type = THREE.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 400), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clampN = THREE.MathUtils.clamp, DEG = Math.PI / 180, TAU = Math.PI * 2;
let sd = 900; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); layoutCam(); });

// ---------- a summer morning on chalk downland (setting only: the world itself comes later) ----------
const SKY = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = mix(vec3(0.78, 0.82, 0.84), vec3(0.42, 0.58, 0.78), pow(h, 0.6)); gl_FragColor = vec4(c, 1.0); }" }));
scene.add(SKY); scene.fog = new THREE.Fog(0xc7d0d4, 30, 220);
scene.add(new THREE.HemisphereLight(0xdfe8f0, 0x4a5a30, 1.25));
const SUN = new THREE.DirectionalLight(0xfff1dc, 2.4); SUN.position.set(-6, 9, 5); SUN.castShadow = true; SUN.shadow.mapSize.set(2048, 2048);
Object.assign(SUN.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 }); SUN.shadow.bias = -0.0005; SUN.shadow.normalBias = 0.02; scene.add(SUN, SUN.target);
function grassTex() { const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"); g.fillStyle = "#5d6d34"; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 26000; i++) { const x = rnd() * N, y = rnd() * N, l = 4 + rnd() * 9, a = -Math.PI / 2 + (rnd() - 0.5) * 0.9, k = rnd();
    g.strokeStyle = k < 0.5 ? `rgba(${70 + k * 60 | 0},${92 + k * 50 | 0},${40 + k * 20 | 0},.55)` : `rgba(${120 + k * 40 | 0},${120 + k * 30 | 0},${60 + k * 20 | 0},.35)`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const GROUND = new THREE.Mesh(new THREE.CircleGeometry(200, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 0.95 })); GROUND.receiveShadow = true; scene.add(GROUND);


// ---------- the villager ----------
const PATH_R = 3.2, WALK_SPEED = 0.983 / (37 / 30);   // the CMU walk (82_11) covers 0.98 m per 37-frame cycle at 30 fps: 0.80 m/s
let V = null, MIX = null, ACT = {}, BONES = {}, mode = "walk", ang = 0, standT = 0, HEIGHT = 0;
async function loadVillager() { const L = new GLTFLoader.GLTFLoader(); const buf = await (await fetch(BRZ_MODELS.villager_f1)).arrayBuffer();
  const g = await new Promise((res, rej) => L.parse(buf, "", res, rej)); V = g.scene; scene.add(V);
  V.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material; if (m.map) m.map.anisotropy = 4;
      // MakeHuman exports every material as alpha-blended: skin and eyes are solid; hair and brows are cut-outs (sorted blending would show the scalp through the hair)
      if (/braid|eyebrow/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.alphaToCoverage = true; m.depthWrite = true; o.castShadow = false; }
      else if (m.transparent) { m.transparent = false; m.opacity = 1; m.depthWrite = true; } }
    if (o.isBone) BONES[o.name] = o; });
  MIX = new THREE.AnimationMixer(V); for (const c of g.animations) ACT[c.name] = MIX.clipAction(c);
  ACT.walk.play(); const box = new THREE.Box3().setFromObject(V); HEIGHT = box.max.y - box.min.y; READY = true; drawCap(); }
function setMode(m) { if (m === mode || !V) return; const a = ACT[mode], b = ACT[m]; b.reset().play(); a.crossFadeTo(b, 0.45, false); mode = m; standT = 0; drawDock(); }

// ---------- what she wears, and how sure we are ----------
// status: "found" = this kind of object is documented for Britain c. 900 BC; "inferred" = likely, but not found from this time and place; "invented" = not known
const ITEMS = [
  { t: "Linen dress", s: "inferred", bone: "Spine", d: [0, 0.05, -0.9],
    x: "Undyed linen, woven in plain weave. All the cloth found at Must Farm (built c. 850 BC) is plant fibre, mostly flax woven this way, the finest at 28 by 26 threads per centimetre, with spindle whorls and loom weights in the houses. <b>The cut is invented:</b> no garment of this date survives anywhere in Britain, so nobody knows the shape of a dress." },
  { t: "Wool cloak", s: "inferred", bone: "Spine1", d: [0, 0.05, 1.1],
    x: "Undyed brown wool. Wool clothing is well preserved in Danish Bronze Age graves (the Egtved girl, 1370 BC, wore only wool), and sheep were common in Late Bronze Age Britain, but <b>no British wool cloth of this date survives</b> (at Must Farm it may simply have burned away). Its shape is invented." },
  { t: "Bronze pin", s: "found", bone: "RightShoulder", d: [-0.15, 0.05, -0.6],
    x: "Bronze pins are the dress fasteners of the British and Irish Late Bronze Age; brooches (fibulae) come later. This plain pin is one choice among the types found." },
  { t: "Belt and bronze fitting", s: "found", bone: "Hips", d: [0, 0.1, -0.7],
    x: "A bronze 'bugle-shaped' fitting from Must Farm was probably worn on a belt or strap. The leather belt itself is inferred: no Late Bronze Age leather survives in Britain." },
  { t: "Necklace", s: "found", bone: "Neck", d: [0, -0.05, -0.55],
    x: "After the composite necklace in Must Farm's Structure 1: an amber centre bead (amber probably from Denmark) with black Kimmeridge shale and siltstone either side, among blue and turquoise glass beads, the largest group of Late Bronze Age glass beads in Britain; the glass was probably made in Iran. The exact order on the string is approximate." },
  { t: "Bronze bracelet", s: "found", bone: "LeftHand", d: [0.2, 0.05, -0.5],
    x: "Bronze bracelets and rings are among the Must Farm finds and in hoards of this period." },
  { t: "Shoes", s: "invented", bone: "LeftFoot", d: [0.3, 0.2, -0.8],
    x: "<b>Not known.</b> No shoes of this period survive in Britain. These simple leather shoes are a guess; she might as well have gone barefoot in summer." },
  { t: "Braid, skin, hair and eye colour", s: "invented", bone: "Head", d: [0.1, 0.05, -0.7],
    x: "<b>Not known.</b> Hairstyles of the time are unknown in Britain, and the ancient-DNA studies checked (Patterson et al. 2022 found that about half of southern Britons' ancestry came from new arrivals from France around 1000-875 BC) do not report skin, hair or eye colour. These are choices, not findings." },
  { t: "Her body and how she moves", s: "inferred", bone: "Hips", d: [1.2, 0.3, -2.4],
    x: () => `A MakeHuman body (CC0), ${(HEIGHT * 100).toFixed(0)} cm tall: Bronze Age women in Britain averaged about 161 cm (Roberts and Cox 2003, all Bronze Age skeletons; not yet checked against their tables). She walks and stands with motion captured from modern people (Carnegie Mellon University database, clips 82_11 and 77_02).` },
];
const TAGTXT = { found: "Found from this time", inferred: "Inferred", invented: "Not known: invented" };

// ---------- interface ----------
const css = document.createElement("style"); css.textContent = `
#cap{position:fixed;left:0;top:0;bottom:0;width:min(380px,34vw);box-sizing:border-box;overflow-y:auto;z-index:4;background:rgba(14,19,26,.68);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#f3f5f7;font:14.5px/1.55 system-ui,-apple-system,sans-serif;padding:22px 20px 110px;display:none}
#cap .eb{font:600 11px system-ui,sans-serif;letter-spacing:.11em;text-transform:uppercase;color:#f2b24a} #cap h2{font:600 23px/1.2 system-ui,sans-serif;margin:8px 0 6px} #cap .sub{color:#b9c4cd;margin-bottom:14px}
#cap .it{border-top:1px solid rgba(255,255,255,.12);padding:10px 2px;cursor:pointer} #cap .it:hover{background:rgba(255,255,255,.04)} #cap .it .h{display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-weight:600}
#cap .it .x{display:none;color:#dfe5ea;margin-top:6px} #cap .it.on .x{display:block} #cap .it.on .h{color:#ffd58f}
.tg{font:600 10px system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;padding:2px 7px;border-radius:99px;white-space:nowrap} .tg.found{background:rgba(111,190,140,.22);color:#a9e6bf} .tg.inferred{background:rgba(242,178,74,.22);color:#f6d08e} .tg.invented{background:rgba(230,110,100,.24);color:#ffb4aa}
#dock{position:fixed;left:min(380px,34vw);right:0;bottom:0;z-index:5;display:none;gap:10px;align-items:center;flex-wrap:wrap;padding:26px 18px 14px;color:#f3f5f7;font:13px system-ui,sans-serif;background:linear-gradient(to top,rgba(6,10,16,.7),rgba(6,10,16,0))}
#dock button{border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#f3f5f7;font:500 13px system-ui,sans-serif;padding:7px 14px;border-radius:99px;cursor:pointer} #dock button.on{background:#f3f5f7;color:#14181d;border-color:#f3f5f7} #dock .lab{color:#c4ced6}`;
document.head.appendChild(css);
const CAP = document.createElement("div"); CAP.id = "cap"; document.body.appendChild(CAP); const DOCK = document.createElement("div"); DOCK.id = "dock"; document.body.appendChild(DOCK);
let SEL = -1, READY = false, started = false;
function drawCap() { CAP.innerHTML = `<div class="eb">Bronze Age Britain, c. 900 BC</div><h2>A woman of southern England</h2><div class="sub">The first person for the Bronze Age world. Pick a part to look closer and read what is known.</div>` +
  ITEMS.map((it, i) => `<div class="it${i === SEL ? " on" : ""}" data-i="${i}"><div class="h"><span>${it.t}</span><span class="tg ${it.s}">${TAGTXT[it.s]}</span></div><div class="x">${typeof it.x === "function" ? it.x() : it.x}</div></div>`).join("");
  CAP.querySelectorAll(".it").forEach(e => e.onclick = ev => { ev.stopPropagation(); const i = +e.dataset.i; SEL = SEL === i ? -1 : i; if (SEL >= 0) setMode("stand"); drawCap(); }); }
function drawDock() { DOCK.innerHTML = `<button data-m="walk" class="${mode === "walk" ? "on" : ""}">Walking</button><button data-m="stand" class="${mode === "stand" ? "on" : ""}">Standing</button><span class="lab">Drag to look around her, scroll to come closer.</span>`;
  DOCK.querySelectorAll("button").forEach(b => b.onclick = e => { e.stopPropagation(); SEL = -1; setMode(b.dataset.m); drawCap(); }); }
function layoutCam() { const w = CAP.style.display === "block" ? CAP.offsetWidth : 0; if (w && !renderer.xr.isPresenting) camera.setViewOffset(innerWidth + w, innerHeight, 0, 0, innerWidth, innerHeight); else camera.clearViewOffset(); }
function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); if (!renderer.xr.isPresenting) { CAP.style.display = "block"; DOCK.style.display = "flex"; } drawCap(); drawDock(); layoutCam(); }
document.getElementById("intro")?.addEventListener("click", begin);
// orbit: around her (or the picked part)
let orbYaw = 35 * DEG, orbPitch = 8 * DEG, orbDist = 4.2, drag = null; const FOC = V3(0, 1, 0), focGoal = V3(0, 1, 0);
renderer.domElement.addEventListener("pointerdown", e => { begin(); drag = { x: e.clientX, y: e.clientY }; });
addEventListener("pointermove", e => { if (!drag) return; orbYaw -= (e.clientX - drag.x) * 0.005; orbPitch = clampN(orbPitch + (e.clientY - drag.y) * 0.004, -0.3, 1.2); drag = { x: e.clientX, y: e.clientY }; });
addEventListener("pointerup", () => drag = null);
renderer.domElement.addEventListener("wheel", e => { orbDist = clampN(orbDist * Math.exp(e.deltaY * 0.001), 0.5, 14); e.preventDefault(); }, { passive: false });

// ---------- VR: she walks round you ----------
async function enterVR() { let s; try { s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); } catch (err) { alert("The headset would not start VR: " + (err.message || err)); return; }
  renderer.xr.setReferenceSpaceType("local-floor"); await renderer.xr.setSession(s); begin(); CAP.style.display = DOCK.style.display = "none"; camera.clearViewOffset(); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); SEL = -1; setMode("walk");
  s.addEventListener("end", () => { CAP.style.display = "block"; DOCK.style.display = "flex"; layoutCam(); }); }
const VRB = document.getElementById("vr");
if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = e => { e.stopPropagation(); enterVR(); }; } }).catch(() => {});

// ---------- each frame ----------
const clock = new THREE.Clock(), camT = V3();
loadVillager();
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05), vr = renderer.xr.isPresenting;
  if (V) { MIX.update(dt);
    if (mode === "walk") { ang += WALK_SPEED / PATH_R * dt; } else if (SEL < 0 && !vr) { standT += dt; if (standT > 9) setMode("walk"); }
    if (vr && mode === "stand") { standT += dt; if (standT > 9) setMode("walk"); }
    V.position.set(Math.cos(ang) * PATH_R, 0, -Math.sin(ang) * PATH_R); V.rotation.y = ang + Math.PI;   // walking anticlockwise seen from above, facing along the path
  }
  if (!vr) { if (V) { const it = ITEMS[SEL]; if (it && BONES[it.bone]) BONES[it.bone].getWorldPosition(focGoal); else { V.getWorldPosition(focGoal); focGoal.y = 1.0; } }
    FOC.lerp(focGoal, 1 - Math.exp(-dt * 4)); const dist = SEL >= 0 ? Math.min(orbDist, 1.3) : orbDist;
    let yaw = orbYaw; if (SEL >= 0 && V) { const d = ITEMS[SEL].d; yaw = V.rotation.y + Math.atan2(d[0], -d[2]); }
    camT.set(Math.sin(yaw) * Math.cos(orbPitch), Math.sin(orbPitch), Math.cos(yaw) * Math.cos(orbPitch)).multiplyScalar(dist).add(FOC); if (camT.y < 0.15) camT.y = 0.15;
    camera.position.copy(camT); camera.lookAt(FOC); }
  SUN.target.position.set(0, 0, 0); renderer.render(scene, camera); });
