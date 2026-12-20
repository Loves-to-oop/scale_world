renderer.setAnimationLoop = f => { window.LOOP = f; };
setTimeout(async () => { const W = ms => new Promise(r => setTimeout(r, ms));
  const run = async n => { for (let i = 0; i < n; i++) { LOOP(); if (i % 6 === 5) await W(16); } };
  clock.getDelta = () => 1 / 30;
  let bad = 0; const ok = (name, pass, detail) => { if (!pass) bad++; console.log(`LOG ${pass ? "pass" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`); };
  const plane = (label, px, py, pz, th, hw, hh) => ({ label, polygon: [{x:-hw,y:0,z:-hh},{x:hw,y:0,z:-hh},{x:hw,y:0,z:hh},{x:-hw,y:0,z:hh}],
    matrix: new THREE.Matrix4().multiply(new THREE.Matrix4().makeTranslation(px,py,pz)).multiply(new THREE.Matrix4().makeRotationY(th)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)) });
  const floorP = (px, pz, hw, hd) => ({ label: "floor", matrix: new THREE.Matrix4().makeTranslation(px,0,pz),
    polygon: [{x:-hw,y:0,z:-hd},{x:hw,y:0,z:-hd},{x:hw,y:0,z:hd},{x:-hw,y:0,z:hd}] });
  try {
    begin(); renderer.xr.isPresenting = true; MRS.on = true; MRS.placed = false; MRS.t0 = performance.now();
    scene.background = null; setBoxRoom(0, 0, 4.2, 3.6); ROOM.H = 2.7;
    camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld(true);
    const P = [ plane("wall",0,1.35,-1.8,0,2.1,1.35), plane("wall",2.1,1.35,0,-Math.PI/2,1.8,1.35), plane("wall",0,1.35,1.8,Math.PI,2.1,1.35),
                plane("wall",-2.1,1.35,0,Math.PI/2,1.8,1.35), floorP(0,0,2.1,1.8), plane("window",-0.7,1.35,-1.79,0,0.55,0.6),
                plane("wall",0,1.35,-1.9,Math.PI,2.1,1.35), plane("wall",2.1,1.35,-3.7,-Math.PI/2,1.8,1.35), plane("wall",0,1.35,-5.5,0,2.1,1.35),
                plane("wall",-2.1,1.35,-3.7,Math.PI/2,1.8,1.35), floorP(0,-3.7,2.1,1.8) ];
    mrFit(P); MRS.placed = true; MRS.fitted = true; await run(16);
    const C = LOCK.C;
    ok("the light lock stands in YOUR room, not next door", Math.abs(C.x) < 2.1 && Math.abs(C.z) < 1.8, `at ${C.x.toFixed(2)},${C.z.toFixed(2)}`);
    ok("it is up against a wall, the collar closing the gap", (LOCK.gap ?? 9) <= 0.25, `gap ${(LOCK.gap ?? -1).toFixed(2)} m`);
    const bs = LOCK.n.clone(), hall = toWorld(V3((HALL.x0+HALL.x1)/2,0,0)).sub(C).setY(0).normalize(), shaft = toWorld(V3(BORE.x,0,BORE.z)).sub(C).setY(0).normalize();
    { const fl = []; BASE.g.traverse(o => { if (o.isMesh && o.userData.kind === "deck") fl.push(o.getWorldPosition(V3()).y); });
      const deck = fl.length ? Math.max(...fl) : 99;
      ok("the base's deck is level with your own floor, not a step up", Math.abs(deck) < 0.15, `deck at ${deck.toFixed(2)} m, your floor at 0.00`); }
    { LOCK.bst = "closing"; for (let k = 0; k < 300 && LOCK.outOpen < 0.99; k++) await run(2); await run(6);   // the drum turned, as it is when you step out
      const out = LOCK.C.clone().addScaledVector(LOCK.n, 0.2).setY(1.0), rc = new THREE.Raycaster(out, LOCK.n.clone(), 0.05, 2.6);
      const hit = [MRFIT, LOCK.g].flatMap(g => rc.intersectObject(g, true)).filter(h => h.object !== LOCK.portal);
      ok("you can walk out of the lock without walking through steel", hit.length === 0, hit.length ? `blocked by ${hit[0].object.geometry.type} at ${hit[0].distance.toFixed(2)} m` : "clear"); }
    { // a body's width of rays, shin to head, walking out of the turned lock and down the hall
      const solids = [WORLD, LOCK.g, MRFIT]; let first = null;
      for (let lat = -0.3; lat <= 0.301; lat += 0.03) for (const h of [0.15, 0.5, 1.0, 1.4, 1.8]) {
        const rc = new THREE.Raycaster(LOCK.C.clone().addScaledVector(LOCK.t2, lat).setY(h), LOCK.n.clone(), 0.02, 7.5);
        const hs = solids.flatMap(g => rc.intersectObject(g, true)).filter(x => x.object.visible && x.object !== LOCK.portal && x.object.material && x.object.material.colorWrite !== false);
        for (const x of hs) if (!first || x.distance < first.distance) first = x; }
      ok("no bars: a whole body walks out of the lock and down the hall", !first, first ? `${first.object.geometry.type} at ${first.distance.toFixed(2)} m` : "clear for 7.5 m"); }
    ok("the base is out through the lock's opening, not behind you", hall.dot(bs) > 0.9 && shaft.dot(bs) > 0.9, `hall ${hall.dot(bs).toFixed(2)}, shaft ${shaft.dot(bs).toFixed(2)}`);
    ok("your room has an outside when you leave it", !!(MRFIT.userData.mod && MRFIT.userData.mod.children.length > 6), `${MRFIT.userData.mod ? MRFIT.userData.mod.children.length : 0} parts`);
    MRS.mode = "outside"; await run(6); ok("that module shows only once you are out in the base", MRFIT.userData.mod.visible);
    MRS.mode = "inside"; await run(6); ok("and is hidden while you are in your room", !MRFIT.userData.mod.visible);
    { // the round trip, walked: into the lock, out into the hall, back into the lock
      if (!TIS.built) buildTissue(); LOCK.bst = "open"; LOCK.outOpen = 0; MRS.mode = "inside";
      camera.position.copy(LOCK.C.clone().setY(1.6)); camera.updateMatrixWorld(true); for (let k = 0; k < 400 && LOCK.bst !== "sealed"; k++) await run(2);
      camera.position.copy(LOCK.C.clone().addScaledVector(LOCK.n, 2.0).setY(1.6)); camera.updateMatrixWorld(true); await run(20);
      camera.position.copy(LOCK.C.clone().setY(1.6)); camera.updateMatrixWorld(true); for (let k = 0; k < 500 && MRS.mode !== "inside"; k++) await run(2);
      ok("you can get back into your own room through the lock", MRS.mode === "inside" && LOCK.outOpen < 0.05, `${LOCK.bst}, drum at ${(LOCK.outOpen * 180).toFixed(0)} degrees`);
      await run(6); let leak = 0; WORLD.traverse(o => { if (!o.isMesh || !o.visible) return;
        if ([].concat(o.material).some(m => m.colorWrite !== false && !(m.stencilWrite && m.stencilFunc === THREE.EqualStencilFunc))) leak++; });
      ok("home again, nothing of the base is drawn into your room", leak === 0, `${leak} unmasked meshes`);
      camera.position.set(0, 1.6, 0); camera.updateMatrixWorld(true); }
    renderer.xr.isPresenting = false; MRS.on = false; MRS.mode = "outside";
    // the melanoma
    startTumor(); await run(4);
    ok("the tissue's wall stands right behind the cut, not 80 cm back with air in between", WALLR - BORE.r <= 0.2, `${((WALLR - BORE.r) * 100).toFixed(0)} cm`);
    const c0 = TUM.cells[0], d0 = Math.hypot(c0.x - BORE.x, c0.z - BORE.z);
    ok("the first cell is held in the cut face, not hanging in the shaft", d0 >= BORE.r - 0.001, `${d0.toFixed(2)} m from the shaft's axis, wall at ${BORE.r}`);
    goToCab(); await run(10); goToMelanoma();
    for (let k = 0; k < 500 && Math.abs(CAB.y - CAB.goal) > 0.01; k++) await run(2);
    const M = melanomaAim(); yaw = Math.atan2(-Math.cos(M.a), -Math.sin(M.a)); pitch = Math.atan2(M.y-(ME.y+1.6), Math.hypot(M.x-ME.x, M.z-ME.z)); await run(4);
    const eye = camera.getWorldPosition(V3()), cellW = toWorld(V3(M.x, M.y, M.z));
    const rc = new THREE.Raycaster(eye, cellW.clone().sub(eye).normalize(), 0.05, eye.distanceTo(cellW) - 0.12);
    const blockers = [BASE.g, LOCK.g].filter(Boolean).flatMap(g => rc.intersectObject(g, true));
    ok("nothing of the base stands between your eyes and the melanoma", blockers.length === 0, blockers.length ? blockers[0].object.geometry.type : "clear view");
    const n0 = (() => { let n = 0; scene.traverse(o => { if (o.isMesh) n++; }); return n; })();
    await run(120);
    const n1 = (() => { let n = 0; scene.traverse(o => { if (o.isMesh) n++; }); return n; })();
    ok("nothing is being rebuilt every frame", n1 <= n0 + 2, `${n0} meshes, then ${n1}`);
    setSpeed(4); while (TUM.t < 600) await run(16); setSpeed(0); await run(4);
    const inAir = TUM.cells.filter(c => !c.dead && !c.inLymph && Math.hypot(c.x - BORE.x, c.z - BORE.z) < BORE.r - 0.001).length;
    ok("no cell of the grown tumour hangs in the open shaft", inAir === 0, `${inAir} of ${TUM.cells.filter(c=>!c.dead).length}`);
    let worstC = 0, worstT = 0;
    for (const a of [0, 1.57, 3.14, 4.71]) { yaw = a; await run(3); renderer.info.reset(); renderer.render(scene, camera);
      worstC = Math.max(worstC, renderer.info.render.calls); worstT = Math.max(worstT, renderer.info.render.triangles); }
    ok("it can run on a Quest", worstC < 300 && worstT < 1.2e6, `worst view ${worstC} draw calls, ${(worstT/1e6).toFixed(2)}M triangles`);
    // the elevator on the left stick
    goToCab(); await run(10); ok("the stick does nothing unless you are standing in the elevator", (() => { const was = CAB.aboard; CAB.aboard = false; const r = elevatorStick(1, 1/30); CAB.aboard = was; return r === false; })());
    const y0 = CAB.y; for (let i = 0; i < 900; i++) { elevatorStick(1, 1/30); await run(1); }
    ok("held down, it takes you the whole depth of the bore", CAB.y < BORE.bottom + 2.0, `${CAB.y.toFixed(1)} m of ${BORE.bottom} (${(-CAB.y/10).toFixed(2)} mm into the back)`);
    for (let i = 0; i < 1200 && CAB.y < -0.05; i++) { elevatorStick(-1, 1/30); await run(1); }
    ok("and brings you back to the surface", CAB.y > -0.2, `${CAB.y.toFixed(2)} m`);
    { // the wrist menu: aim at "faster", press, and the growth speeds up
      scene.add(WRIST.m); renderer.xr.isPresenting = true; WRIST.m.visible = true; wristDraw();
      const eye = camera.getWorldPosition(V3()), fwd = V3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
      WRIST.m.position.copy(eye).addScaledVector(fwd, 0.35); WRIST.m.lookAt(eye); WRIST.m.updateMatrixWorld(true);
      const B = WRIST.btn.find(b => b.id === "faster"), u = (B.x + B.w / 2) / 768, v = 1 - (B.y + B.h / 2) / 620;
      const p = V3((u - 0.5) * 0.2, (v - 0.5) * 0.2 * 620 / 768, 0).applyMatrix4(WRIST.m.matrixWorld), d0 = daysPerSec();
      const id = wristHitId(eye, p.sub(eye).normalize()); if (id) wristPress(id);
      ok("the wrist menu's 'faster' speeds up the growth", id === "faster" && daysPerSec() > d0 * 1.5, `${d0.toFixed(1)} -> ${daysPerSec().toFixed(1)} days a second`);
      renderer.xr.isPresenting = false; scene.remove(WRIST.m); }
    ok("the immunotherapy button is labelled immunotherapy", /immuno/.test(btnLabel(ACTIONS.findIndex(a => a[0] === "immunotherapy"))));
    { const nm = TUMC.nuc.material.color; ok("living nuclei are grey-brown, not the purple of a stain", !(nm.b > nm.r), "#" + nm.getHexString()); }
    { let sticks = 0; TIS.g.traverse(o => { if (o.isMesh && o.userData.kind === "collagen") sticks++; });
      ok("the dermis is not stacked platforms of sticks", sticks === 0, `${sticks} stick meshes`); }
    ok("2.1 mm down on the upper back is still dermis, not fat (dermis there is ~2.9 mm)", !/fat of the back|below the dermis/.test(depthWords(BORE.bottom + 1.2)), depthWords(BORE.bottom + 1.2));
    ok("no purple 'UV' beam staged over the first cell", !TUMC.flash.visible);
    { // nothing you can see is ever deleted to make room: that is what made the tumour seem to slide downward
      const before = TUM.cells.length, r = retireOne(), visibleGone = r && TUM.cells.length < before;
      ok("a full tumour never deletes cells you can see to make room", !visibleGone || TUM.cells.every(c => dBore(c.x, c.z) <= WALLR + 0.15), r ? "retired a hidden cell" : "nothing deleted"); }
    ok("the first cell starts in the basal layer, at the measured depth of the back's epidermis (0.118 mm)", Math.abs(-(TUM.cells[0] ? ybm(TUM.sx, TUM.sz) : -1.15) / 10 - 0.118) < 0.03, `membrane at ${(-ybm(TUM.sx, TUM.sz) / 10).toFixed(3)} mm`);
    { CAB.y = CAB.stops[1][1]; const eye = -(CAB.y + 1.6) / 10;
      ok("at the junction stop the readout gives the depth at your eyes, not the floor", Math.abs(eye - 0.112) < 0.02 && /junction/.test(depthWords(CAB.y + 1.6)), `${eye.toFixed(2)} mm, ${depthWords(CAB.y + 1.6)}`);
      ok("the lymph vessel stop puts the vessel at eye level", Math.abs(CAB.stops[4][1] + 1.6 - LYMPH.y) < 0.05); }
    { let top = -99; TIS.g.traverse(o => { if (o.isMesh && o.userData.kind === "cutface") { o.geometry.computeBoundingBox(); top = Math.max(top, o.geometry.boundingBox.max.y + o.position.y); } });
      ok("the shaft's skin wall stops at the skin surface (it rose 0.8 m above it, so the skin looked twice as thick)", top <= 0.05, `top of the wall ${top.toFixed(2)} m, skin surface 0`); }
    ok("no errors anywhere in the run", !FAIL.err, FAIL.err || "none");
    console.log(`LOG ==== ${bad === 0 ? "ALL CHECKS PASS" : bad + " CHECK(S) FAILED"} ====`);
  } catch (e) { console.log("ERR " + e.message + " " + e.stack); } }, 1500);
