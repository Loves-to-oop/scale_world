// london_people.js -- the people near you, as MakeHuman bodies (CC0) dressed for London in 1066 or 1285 (london_data/people: the garments
// are built in Blender from the evidence in london_data/people/DRESS.md), walking and standing with motion capture of modern people
// (Carnegie Mellon University). Further off, everyone stays the light instanced figure of london1066.js: this takes over the nearest
// few (fewer on the headset), wearing the same colours, and hands them back as they move away.
const LP = { ready: false, protos: {}, free: {}, byI: new Map(), R: IS_HEADSET ? 20 : 30, MAX: IS_HEADSET ? 10 : 20, frame: 0 };
// who a body can stand in for (a body is one MakeHuman figure with every garment it may wear; the page switches them per person).
// Townspeople only for now: clergy, soldiers, William and the bishops stay the instanced figures (their dress is not built yet).
const LP_KINDS = new Set(["walk", "stand", "talk", "sell", "guard", "bow"]);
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
    g.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material;
      if (/eyebrow/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; } else { m.transparent = false; m.opacity = 1; m.depthWrite = true; }
      if (/hair|moustache|beard/i.test(o.name)) m.side = THREE.DoubleSide; });
    LP.protos[k] = g; LP.free[k] = []; }
  LP.ready = true; }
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
  const mix = new THREE.AnimationMixer(root), act = {};
  for (const c of P.animations) act[c.name] = mix.clipAction(c);
  act.stand.play(); scene.add(root);
  const level = [];   // the standing clip bows the head (the person recorded was looking down): ease neck and head back toward level
  root.traverse(o => { if (o.isBone && /^(Neck|Neck1|Head)$/.test(o.name)) level.push([o, o.quaternion.clone()]); });
  return { k, root, parts, skin, mix, act, level, mode: "stand", i: -1, seen: 0, x: 0, z: 0, v: 0 }; }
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
    H.act.stand.time = Math.random() * 4; }
  const dt = Math.max(1e-3, LP.dt || 0.016), sp = Math.hypot(x - H.x, z - H.z) / dt; H.v += (Math.min(sp, 3) - H.v) * Math.min(1, dt * 6); H.x = x; H.z = z;
  H.root.position.set(x, y, z); H.root.rotation.y = h; H.seen = LP.frame;
  const m = H.v > 0.25 ? "walk" : "stand";
  if (m !== H.mode) { const a = H.act[H.mode], b = H.act[m]; b.reset().play(); a.crossFadeTo(b, 0.35, false); H.mode = m; }
  if (m === "walk") H.act.walk.timeScale = clampN(H.v / 0.894, 0.5, 2.2);   // the clip covers 0.89 m a second
  return true; };
function lpStep(H, dt) { H.mix.update(dt); const k = H.mode === "stand" ? 0.65 : 0.3; for (const [b, q0] of H.level) b.quaternion.slerp(q0, k); }
function lpRelease(i) { const H = LP.byI.get(i); if (!H) return; LP.byI.delete(i); H.root.visible = false; H.i = -1; LP.free[H.k].push(H); }
LP_DROP = lpRelease;
// after the crowd is drawn: let go of anyone not drawn this frame; move the bodies' limbs
LP_FRAME = (dt) => { LP.dt = dt; if (!LP.ready) return;
  for (const [i, H] of LP.byI) if (H.seen !== LP.frame) lpRelease(i);
  for (const H of LP.byI.values()) lpStep(H, dt);
  LP.frame++; };
