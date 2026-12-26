// london_people.js -- the people near you, as MakeHuman bodies (CC0) dressed for London in 1066 or 1285 (london_data/people: the garments
// are built in Blender from the evidence in london_data/people/DRESS.md), walking and standing with motion capture of modern people
// (Carnegie Mellon University: walking, standing about, talking, bowing, hammering, raking, sitting, kneeling, a mother holding her baby,
// shared by all the bodies from london_data/people/clips.glb, each clip looping without a seam). Further off, everyone stays the light instanced figure of london1066.js: this takes over the nearest
// few (fewer on the headset), wearing the same colours, and hands them back as they move away.
const LP = { ready: false, protos: {}, free: {}, byI: new Map(), R: IS_HEADSET ? 20 : 30, MAX: IS_HEADSET ? 10 : 20, frame: 0 };
// who a body can stand in for (a body is one MakeHuman figure with every garment it may wear; the page switches them per person).
// Townspeople only for now: clergy, soldiers, William and the bishops stay the instanced figures (their dress is not built yet).
const LP_KINDS = new Set(["walk", "stand", "talk", "serve", "sell", "guard", "bow", "cheer", "hammer", "chop", "reap", "mix", "sit"]);   // (kneeling and praying stay the simple figures: no fitting recording yet)
LP.clipSrc = null; LP.clips = {};
function lpBodyFor(L, i) {
  const r = L.role, man = r === "eng" || r === "noble" || r === "norman", old = hash(i * 13 + 51, 77) < 0.33, P = LP.protos;
  if (man) return old && P.m2 ? "m2" : P.m1 ? "m1" : null;
  if (r === "woman") return old && P.f2 ? "f2" : P.f1 ? "f1" : null;
  if (r === "child") return L.girl ? (P.g1 ? "g1" : null) : (P.b1 ? "b1" : null);
  return null; }
async function lpLoad() {
  if (typeof LP_MODELS === "undefined") return;
  await meshopt_decoder.MeshoptDecoder.ready;
  const loader = new GLTFLoader.GLTFLoader(); loader.setMeshoptDecoder(meshopt_decoder.MeshoptDecoder);
  for (const [k, url] of Object.entries(LP_MODELS)) {
    const buf = Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0)).buffer;
    const g = await new Promise((res, rej) => loader.parse(buf, "", res, rej));
    if (k === "clips") { LP.clipSrc = g; continue; }
    g.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material;
      if (/eyebrow/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; } else { m.transparent = false; m.opacity = 1; m.depthWrite = true; }
      if (/hair|moustache|beard/i.test(o.name)) m.side = THREE.DoubleSide; });
    LP.protos[k] = g; LP.free[k] = []; }
  if (!LP.clipSrc) return;
  for (const k in LP.protos) LP.clips[k] = lpRebase(LP.protos[k], LP.clipSrc);
  LP.ready = true; }
// the clips were recorded onto m1's skeleton: put each onto another body's by its own rest pose (rotation = this body's rest x m1's rest
// inverted x the clip's; the hips' movement scaled to this body's hip height). Two more changes are baked in here, once, never applied to
// the bones frame by frame (the mixer rewrites a bone only when its value changes, so a per-frame nudge piles up and then snaps back -- the
// twitch): the neck and head eased toward level while standing and talking (the people recorded often looked down or about), and the
// fingers curled (motion capture records none and MakeHuman's rest hand is open and splayed), more round a tool or the baby.
const LP_LEVEL = { Neck: 1, Neck1: 1, Head: 1 }, LP_FINGERS = { LeftFingerBase: [0.35, 0.85], RightFingerBase: [0.35, 0.85], LeftHandFinger1: [0.45, 0.95], RightHandFinger1: [0.45, 0.95], LThumb: [0.15, 0.35], RThumb: [0.15, 0.35] };
function lpRebase(proto, src) {
  const r0 = {}, r1 = {}, out = {};
  src.scene.traverse(o => { if (o.isBone) r0[o.name] = { q: o.quaternion.clone(), p: o.position.clone() }; });
  proto.scene.traverse(o => { if (o.isBone) r1[o.name] = { q: o.quaternion.clone(), p: o.position.clone() }; });
  const q = new THREE.Quaternion(), v3 = new THREE.Vector3();
  const fx = new THREE.Vector3(1, 0, 0), curl = new THREE.Quaternion();
  for (const clip of src.animations) {
    const lv = /^idle/.test(clip.name) ? 0.55 : /^(talk|baby)/.test(clip.name) ? 0.3 : 0, grip = /^(hammer|chop|rake|baby)/.test(clip.name) ? 1 : 0, seen = new Set();
    const tracks = clip.tracks.map(t => {
      const dot = t.name.lastIndexOf("."), bone = t.name.slice(0, dot), prop = t.name.slice(dot + 1), a = r0[bone], b = r1[bone];
      if (!a || !b) return t.clone();
      if (LP_FINGERS[bone]) return null;   // the recorded fingers are noise: replaced below by a steady curl
      const v = t.values.slice();
      if (prop === "quaternion") { seen.add(bone); const C = b.q.clone().multiply(a.q.clone().invert()), F = LP_FINGERS[bone];
        if (F) curl.setFromAxisAngle(fx, F[grip]);
        for (let k = 0; k < v.length; k += 4) { q.fromArray(v, k).premultiply(C); if (lv && LP_LEVEL[bone]) q.slerp(b.q, lv); if (F) q.multiply(curl); q.toArray(v, k); } }
      else if (prop === "position") { const s = b.p.length() / Math.max(1e-6, a.p.length()); for (let k = 0; k < v.length; k += 3) v3.fromArray(v, k).sub(a.p).multiplyScalar(s).add(b.p).toArray(v, k); }
      else return t.clone();
      return new t.constructor(t.name, t.times, v); }).filter(Boolean);
    for (const bone in LP_FINGERS) if (r1[bone]) {   // the fingers held curled
      const c = r1[bone].q.clone().multiply(curl.setFromAxisAngle(fx, LP_FINGERS[bone][grip])); tracks.push(new THREE.QuaternionKeyframeTrack(bone + ".quaternion", [0, clip.duration], [...c.toArray(), ...c.toArray()])); }
    out[clip.name] = new THREE.AnimationClip(clip.name, clip.duration, tracks); }
  return out; }
lpLoad().catch(e => console.warn("London people did not load:", e));

// dress a body for one person: switch on what they wear (DRESS.md), in their colours (looks() in london1066.js)
const LINEN = [0xddd4be, 0xc9bc9c, 0xece6d6];
const LP_OUTER = /^(cloak|mantle|headrail|veil|hood|surcote|wimple|belt|purse|wraps|beard|moustache|barbette|fillet)/;   // outer layers win where they lie close over another (they are skinned separately, so a moving arm can bring the two together)
function lpDress(H, L, i) {
  const r = L.role, h = k => hash(i * 13 + k, 77), w = {}, put = (k, c) => { w[k] = c; };
  const man = r === "eng" || r === "noble" || r === "norman", rich = r === "noble" || r === "norman", child = r === "child", girl = child && L.girl;
  if (ERA !== 1285) {   // 1066 (and 1100: the same cut of clothes)
    if (man || (child && !girl)) {
      put("tunic66", L.tunic); put("hose", L.hose); put("shoes66", L.shoes); put("belt66", L.belt);
      if (r === "norman") put("hair_nor", L.hair); else put("hair_eng", L.hair);
      if (man && r !== "norman") { if (L.mous) put("moustache", L.hair); if (L.beard) put("beard", L.hair); }
      if (!rich && h(60) < 0.7 || rich && h(60) < 0.3) put("wraps66", [0xd6cbb0, 0xb8ad95, 0xa85a3c, 0x8c877d, 0x56708a][(h(61) * 5) | 0]);   // leg wrappings, often a contrasting colour
      if (man && L.hasCloak) put(rich ? "cloak66l" : "cloak66", L.cloak);
      if (L.hood) { put("hood85", L.cloak); delete w.hair_eng; }   // a hood with a shoulder cape (the Skjoldehamn hood is of this kind)
    } else {   // women and girls
      put("gown66", L.tunic); put("shoes66", L.shoes);   /* knee hose under the gown are never seen: not drawn */
      if (girl) put("braid01", L.hair); else { put("headrail66", L.rail); if (L.mantle) put("mantle66", L.cloak); }
    }
  } else {   // 1285
    if (man || (child && !girl)) {
      put("hose", L.hose); put("shoes85", L.shoes); put("belt85", L.belt); put("hair_85", L.hair);
      if (L.surcote && !child) { put("cote85l", L.tunic); put("surcote85", L.surcote); } else put("cote85", L.tunic);
      if (man && L.beard) put("beard", L.hair);
      if (L.hood) { put("hood85", L.cloak); delete w.hair_85; } else if (L.lcoif) put("coif85", LINEN[(h(62) * 3) | 0]);
      if (man && !rich && !L.hood && h(63) < 0.12) { put("hat85", 0xc8b27a); if (!w.coif85) put("coif85", LINEN[0]); }   // a straw hat for outdoor work
      if (man && h(64) < 0.5) put("purse85", 0xd8cdb5);   // tawed leather, whitish
      if (man && L.hasCloak) put("cloak66l", L.cloak);
    } else {
      put("cote85w", L.tunic); put("shoes66", L.shoes);
      if (girl) put("braid01", L.hair);
      else {
        if (L.surcote) put("surcote85w", L.surcote);
        if (L.barb) { put("barbette85", 0xece6d6); put("fillet85", 0xece6d6); put("net85", L.hair); } else { put("wimple85", L.rail); put("veil85", L.rail); }
        if (L.mantle) put("mantle85w", L.cloak);
      }
    }
  }
  for (const [name, m] of H.parts) { const c = w[name]; m.visible = c !== undefined; if (c !== undefined) m.material.color.setHex(name === "braid01" ? 0xffffff : c); if (name === "braid01" && c !== undefined) m.material.color.lerp(new THREE.Color(c), 0.6); }
  for (const m of H.skin) m.material.color.setHex(0xffffff).lerp(new THREE.Color(L.skin), 0.25).multiplyScalar(1.05);
  H.root.scale.setScalar(child ? L.s / 0.69 : L.s); }
function lpMake(k) {
  const P = LP.protos[k], root = SkeletonUtils.clone(P.scene), parts = new Map(), skin = [];
  root.traverse(o => { if (!o.isMesh) return; o.material = o.material.clone(); const n = o.name.replace(/^Human\.?/, "").replace(/[._]?\d{3}$/, "");   /* three drops the "." of Blender's "Human." and ".001" */
    if (/^(male|female)\d+/.test(n)) skin.push(o); else if (!/^(low-poly|eyebrow)/.test(n)) parts.set(n, o);
    if (LP_OUTER.test(n)) { o.material.polygonOffset = true; o.material.polygonOffsetFactor = -2; o.material.polygonOffsetUnits = -6; o.renderOrder = 1; } });
  const mix = new THREE.AnimationMixer(root); scene.add(root);
  const level = [], bones = {};   // level: neck and head, eased a little toward level while standing about (the people recorded often looked down)
  root.traverse(o => { if (!o.isBone) return; bones[o.name] = o; if (/^(Neck|Neck1|Head)$/.test(o.name)) level.push([o, o.quaternion.clone()]); });
  return { k, root, parts, skin, mix, act: {}, level, bones, clip: null, i: -1, seen: 0, x: 0, z: 0, v: 0, baby: null }; }
const LP_ONCE = new Set(["bow", "wave"]);
function lpAction(H, name) {
  let a = H.act[name]; if (a) return a;
  a = H.act[name] = H.mix.clipAction(LP.clips[H.k][name]);
  if (LP_ONCE.has(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  return a; }
function lpPlay(H, name) {   // cross-fade to another movement, from a different point in it for each person (so a crowd is not in step)
  if (H.clip === name) return; const b = lpAction(H, name); b.reset(); b.enabled = true; b.setEffectiveWeight(1); b.setEffectiveTimeScale(1);
  if (!LP_ONCE.has(name)) b.time = (hash(H.i * 7 + name.length, 91) * b.getClip().duration) % b.getClip().duration;
  b.play(); const a = H.clip && H.act[H.clip]; if (a) a.crossFadeTo(b, 0.5, false); H.clip = name; }
// what the person is doing (london1066.js's kind and their speed) to a movement
function lpWant(H, kind, i) {
  const h = k => hash(i * 13 + k, 77), walking = H.clip === "walk" || H.clip === "slowwalk";
  if (H.v > (walking ? 0.15 : 0.32)) return H.v < 0.66 ? "slowwalk" : "walk";
  const idle = ["idle1", "idle2", "idle3"][(h(70) * 3) | 0];
  switch (kind) {
    case "talk": case "serve": return "talk";   // only ever someone's turn in a conversation (with a partner, a customer, or you)
    case "sell": return H.near && AG2[i]?.seller ? "talk" : idle;   // a shopkeeper waiting for custom; calling to you when you come close
    case "bow": return "bow";
    case "cheer": return "wave";
    case "hammer": return "hammer";
    case "chop": return "chop";   // an axe swung two-handed (CMU 80_71, chopping wood): hewing timber
    case "reap": case "mix": return "rake";   // (mixing mortar with a hoe: the same pull and push)
    case "sit": return "sit";
    case "kneel": case "pray": return "kneel";
  }
  return H.mother ? "baby" : idle; }
// called from Crowd.set for each person drawn this frame: true if a body has them
LP_TAKE = (i, x, y, z, h, kind, walkAmt, d2) => {
  if (!LP.ready) return false;
  let H = LP.byI.get(i);
  if (H && (d2 > (LP.R + 4) ** 2 || !LP_KINDS.has(kind))) { lpRelease(i); H = null; }
  if (!H) {
    if (d2 > LP.R * LP.R || !LP_KINDS.has(kind) || LP.byI.size >= LP.MAX) return false;
    const A = AG2[i]; if (A && A.i === i && (A.prop || A.veh || A.rower || A.plough || A.torch)) return false;   // carrying, driving, rowing: their things go with the simple figure
    const L = crowd.L[i], k = L && lpBodyFor(L, i); if (!k) return false;
    H = LP.free[k].pop() || lpMake(k); H.i = i; H.root.visible = true; lpDress(H, L, i); H.x = x; H.z = z; H.v = 0; LP.byI.set(i, H);
    H.mother = L.role === "woman" && hash(i * 13 + 73, 77) < 0.12;   // a mother with her swaddled baby (infants in arms: about 4% of a medieval street crowd)
    H.mix.stopAllAction(); H.clip = null; }
  const dt = Math.max(1e-3, LP.dt || 0.016), sp = Math.hypot(x - H.x, z - H.z) / dt; H.v += (Math.min(sp, 3) - H.v) * Math.min(1, dt * 6); H.x = x; H.z = z;
  H.root.position.set(x, y, z); H.root.rotation.y = h; H.seen = LP.frame;
  H.near = d2 < 20; H.kindNow = kind; lpPlay(H, lpWant(H, kind, i));
  if (H.clip === "walk") H.act.walk.timeScale = clampN(H.v / 0.895, 0.6, 2.2);   // the clips cover 0.9 and 0.5 m a second
  if (H.clip === "slowwalk") H.act.slowwalk.timeScale = clampN(H.v / 0.51, 0.6, 1.6);
  return true; };
const _lpA = new THREE.Vector3(), _lpB = new THREE.Vector3(), _lpC = new THREE.Vector3(), _lpD = new THREE.Vector3();
function lpBaby(H) {   // a swaddled baby (linen bands round a small body, the face showing) lying in the crook of the arm
  const g = new THREE.Group(), lin = new THREE.MeshStandardMaterial({ color: 0xddd4be, roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 4, 10), lin); body.rotation.z = Math.PI / 2; g.add(body);
  for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.008, 4, 14), new THREE.MeshStandardMaterial({ color: 0xc9bc9c, roughness: 1 })); b.rotation.y = Math.PI / 2 + 0.35; b.position.x = -0.15 + k * 0.07; g.add(b); }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 8), new THREE.MeshStandardMaterial({ color: 0xeac4a8, roughness: 0.8 })); head.position.x = 0.23; g.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), lin); cap.position.x = 0.235; cap.rotation.z = -Math.PI / 2 - 0.3; g.add(cap);
  scene.add(g); return g; }
// tools in the hand for the work clips: a hammer (masons, carpenters, threshing stands in), a wooden hay rake held in both hands
const LP_WOOD = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.85 }), LP_IRON = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.5, metalness: 0.6 });
function lpTool(kind) {
  const g = new THREE.Group();
  if (kind === "hoe") { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.75, 6), LP_WOOD); h.position.y = 0.875; g.add(h); const bl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.02), LP_IRON); bl.position.set(0, 1.78, 0.03); bl.rotation.x = 0.5; g.add(bl); }   // a larry: the mason's labourer's hoe for mortar
  else if (kind === "axe") { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.78, 6), LP_WOOD); h.position.y = 0.3; g.add(h); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.028), LP_IRON); hd.position.set(0.05, 0.64, 0); g.add(hd); }
  else if (kind === "hammer") { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.34, 6), LP_WOOD); h.position.y = 0.12; g.add(h); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.035), LP_IRON); hd.position.y = 0.28; g.add(hd); }
  else { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.75, 6), LP_WOOD); h.position.y = 0.875; g.add(h); const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.035, 0.035), LP_WOOD); bar.position.y = 1.75; g.add(bar);
    for (let k = 0; k < 9; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.004, 0.09, 4), LP_WOOD); t.position.set(-0.24 + k * 0.06, 1.75, 0.04); t.rotation.x = Math.PI / 2; g.add(t); } }
  g.visible = false; scene.add(g); return g; }
const _lpY = new THREE.Vector3(0, 1, 0);
function lpTools(H) {
  const want = H.clip === "hammer" ? "hammer" : H.clip === "chop" ? "axe" : H.clip === "rake" ? (H.kindNow === "mix" ? "hoe" : "rake") : null;
  for (const k of ["hammer", "axe", "rake", "hoe"]) if (H.tools && H.tools[k]) H.tools[k].visible = false;
  if (!want || !H.root.visible) return;
  H.tools = H.tools || {}; const T = H.tools[want] || (H.tools[want] = lpTool(want)), B = H.bones; T.visible = true; T.scale.setScalar(H.root.scale.x); H.root.updateMatrixWorld(true);
  if (want === "axe") {   // the haft held in both fists near its end, the head out beyond them in the plane of the swing, its edge leading
    B.RightHand.getWorldPosition(_lpA); B.RightForeArm.getWorldPosition(_lpB); const fore = _lpA.clone().sub(_lpB).normalize();
    const side = new THREE.Vector3().setFromMatrixColumn(H.root.matrixWorld, 0).normalize(), ax = fore.clone().cross(side).normalize().negate(), y = ax.lengthSq() > 0.5 ? ax : fore, x = y.clone().cross(side).normalize(), z = x.clone().cross(y).normalize();
    T.position.copy(_lpA).addScaledVector(y, -0.05); T.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
  else if (want === "hammer") {   // gripped in the right fist, the handle across the line of the forearm
    B.RightHand.getWorldPosition(_lpA); B.RightForeArm.getWorldPosition(_lpB); const fore = _lpA.clone().sub(_lpB).normalize();
    const side = new THREE.Vector3().setFromMatrixColumn(H.root.matrixWorld, 0).normalize(), ax = fore.clone().cross(side).normalize().negate();
    T.position.copy(_lpA).addScaledVector(fore, 0.06); T.quaternion.setFromUnitVectors(_lpY, ax.lengthSq() > 0.5 ? ax : fore); }
  else {   // the shaft runs through both hands and on down to the ground, the head at the lower end
    B.RightHand.getWorldPosition(_lpA); B.LeftHand.getWorldPosition(_lpB); const lo = _lpA.y < _lpB.y ? _lpA : _lpB, hi = lo === _lpA ? _lpB : _lpA;
    const fwd = new THREE.Vector3().setFromMatrixColumn(H.root.matrixWorld, 2).normalize();   // and always forward and down, toward the ground in front
    const ax = lo.clone().sub(hi).normalize().add(fwd.multiplyScalar(0.75).add(new THREE.Vector3(0, -0.7, 0))).normalize();
    const mid = _lpA.clone().add(_lpB).multiplyScalar(0.5); T.position.copy(mid).addScaledVector(ax, -0.45); T.quaternion.setFromUnitVectors(_lpY, ax); } }
function lpStep(H, dt) {
  H.mix.update(dt); lpTools(H);
  const holding = H.clip === "baby";
  if (holding && !H.baby) H.baby = lpBaby(H);
  if (H.baby) { H.baby.visible = holding && H.root.visible;
    if (holding) { const B = H.bones; H.root.updateMatrixWorld(true);
      B.RightHand.getWorldPosition(_lpA); B.LeftForeArm.getWorldPosition(_lpB); B.LeftHand.getWorldPosition(_lpC); B.RightForeArm.getWorldPosition(_lpD);
      const mid = _lpA.clone().add(_lpB).add(_lpC).add(_lpD).multiplyScalar(0.25); mid.y += 0.05;
      H.baby.position.copy(mid); const ax = _lpB.clone().sub(_lpA); ax.y *= 0.3; ax.normalize();   // from the right hand toward the left elbow: the head in the crook of the arm
      H.baby.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), ax); H.baby.scale.setScalar(H.root.scale.x); } } }
function lpRelease(i) { const H = LP.byI.get(i); if (!H) return; LP.byI.delete(i); H.root.visible = false; if (H.baby) H.baby.visible = false; if (H.tools) for (const k in H.tools) H.tools[k].visible = false; H.i = -1; LP.free[H.k].push(H); }
LP_DROP = lpRelease;
// after the crowd is drawn: let go of anyone not drawn this frame; move the bodies' limbs
LP_FRAME = (dt) => { LP.dt = dt; if (!LP.ready) return;
  for (const [i, H] of LP.byI) if (H.seen !== LP.frame) lpRelease(i);
  for (const H of LP.byI.values()) lpStep(H, dt);
  LP.frame++; };
