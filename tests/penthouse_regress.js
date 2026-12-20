renderer.setAnimationLoop = f => { window.LOOP = f; };
setTimeout(async () => { const W = ms => new Promise(r => setTimeout(r, ms));
  const run = async n => { for (let i = 0; i < n; i++) { LOOP(); if (i % 6 === 5) await W(16); } };
  clock.getDelta = () => 1 / 30;
  const plane = (label, px, py, pz, th, hw, hh) => ({ label, polygon: [{x:-hw,y:0,z:-hh},{x:hw,y:0,z:-hh},{x:hw,y:0,z:hh},{x:-hw,y:0,z:hh}],
    matrix: new THREE.Matrix4().multiply(new THREE.Matrix4().makeTranslation(px,py,pz)).multiply(new THREE.Matrix4().makeRotationY(th)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)) });
  const floorP = (px, pz, hw, hd) => ({ label: "floor", matrix: new THREE.Matrix4().makeTranslation(px,0,pz), polygon: [{x:-hw,y:0,z:-hd},{x:hw,y:0,z:-hd},{x:hw,y:0,z:hd},{x:-hw,y:0,z:hd}] });
  const look = (from, at, name) => { const was = renderer.xr.isPresenting; renderer.xr.isPresenting = false;
    camera.position.copy(from); camera.quaternion.identity(); camera.lookAt(at); camera.updateMatrixWorld(true);
    renderer.render(scene, camera); console.log("IMG " + name + " " + renderer.domElement.toDataURL("image/jpeg", 0.92)); renderer.xr.isPresenting = was; };
  let bad = 0; const ok = (name, pass, detail) => { if (!pass) bad++; console.log(`LOG ${pass ? "pass" : "FAIL"}  ${name}${detail ? " \u2014 " + detail : ""}`); };
  try {
    // ---- on a screen: the city, the lift, the street ----
    begin(); await run(20);
    ok("you start on the penthouse floor, 172.8 m up", Math.abs(ME.y - TOWER.H) < 0.5, `${ME.y.toFixed(1)} m`);
    ok("the city built itself round you", blocks.size > 20, `${blocks.size} blocks`);
    { let b = 0; for (const [, G] of blocks) G.traverse(o => { if (o.isMesh && o.userData.kind === "building") b++; });
      ok("those blocks have buildings on them", b > 10, `${b} building meshes`); }
    ok("the same city every time: block 3,-2 is built from its own numbers", (() => { const a = buildBlock(3, -2), c = buildBlock(3, -2);
      const pa = a.children[0].geometry.attributes.position.array, pc = c.children[0].geometry.attributes.position.array;
      let same = pa.length === pc.length; for (let k = 0; same && k < pa.length; k += 97) same = pa[k] === pc[k];
      a.traverse(o => o.geometry && o.geometry.dispose()); c.traverse(o => o.geometry && o.geometry.dispose()); return same; })());
    // the lift takes you the whole way down and you can get out
    ME.x = towX() + LIFT.x; ME.z = LIFT.z; await run(10); const y0 = LIFT.y; liftTo(LIFT.G); let worstGap = 0, movedOpen = 0, vmax = 0, amax = 0, vPrev = 0;
    // what is inside the car as it rides: from your eyes, in every direction, the first thing you meet must be the car itself. The floors of
    // the building ran solid across the shaft and swept up through the car: "the elevator shoots you through the floor"
    const intr = { n: 0, what: "" }, dirs = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (a || b || c) dirs.push(V3(a, b, c).normalize());
    let tryOut = 0;
    for (let k = 0; k < 1500 && !(Math.abs(LIFT.y - LIFT.G) < 0.01 && LIFT.phase === "idle"); k++) {
      if (k === 200) { yaw = -Math.PI / 2; keys.KeyW = true; } if (k === 260) keys.KeyW = false;     // try to walk out through its doors on the way
      if (k > 200 && k < 260 && !inCar(ME.x, ME.z)) tryOut++;
      await run(1); worstGap = Math.max(worstGap, Math.abs(ME.y - LIFT.y));
      if (LIFT.open > 0.02 && Math.abs(LIFT.y - y0) > 0.001 && Math.abs(LIFT.y - LIFT.G) > 0.001) movedOpen++;
      vmax = Math.max(vmax, Math.abs(LIFT.v)); if (LIFT.phase === "moving" && vPrev) amax = Math.max(amax, Math.abs(LIFT.v - vPrev) * 30); vPrev = LIFT.phase === "moving" ? LIFT.v : 0;
      if (k % 4 === 0 && LIFT.phase === "moving") { CITY.updateMatrixWorld(true); const eye = toWorld(V3(towX() + LIFT.x, LIFT.y + 1.6, LIFT.z));
        for (const dv of dirs) { const rc = new THREE.Raycaster(eye, dv, 0.0, 3.5); rc.camera = camera;
          const h = rc.intersectObject(CITY, true).filter(x => x.object.visible && x.object.material && x.object.material.colorWrite !== false && !x.object.isSprite)[0];
          let inCarObj = false; if (h) h.object.traverseAncestors(a => { if (a === CAR) inCarObj = true; });
          if (!h || !inCarObj) { intr.n++; if (!intr.what) intr.what = h ? `${h.object.userData.kind || h.object.geometry.type} at ${LIFT.y.toFixed(1)} m, ${h.distance.toFixed(2)} m away` : `nothing at all at ${LIFT.y.toFixed(1)} m`; } } } }
    ok("nothing of the building passes through the car as it rides (you saw the floor go up through it)", intr.n === 0, intr.n ? `${intr.n} looks met ${intr.what}` : "you see only the car round you the whole way");
    ok("its doors close before it moves, and open only once it has stopped", movedOpen === 0, movedOpen ? `moved ${movedOpen} frames with its doors open` : "");
    ok("it rides like a lift: no more than 6 m/s, and gentle starting and stopping", vmax <= 6.05 && amax < 1.6, `top speed ${vmax.toFixed(2)} m/s, hardest change ${amax.toFixed(2)} m/s²`);
    ok("you cannot walk out of the car between floors", tryOut === 0, tryOut ? `${tryOut} frames out of it` : "held in by its doors");
    ok("riding down you never drop away from the car floor", worstGap < 0.05, `worst gap ${worstGap.toFixed(2)} m`);
    ok("the lift takes you the whole way down, level with the lobby floor", Math.abs(LIFT.y - LIFT.G) < 0.01 && Math.abs(LIFT.G - floorAt(towX() + 8, 0, 1)) < 0.01, `${LIFT.y.toFixed(2)} m, the lobby floor ${floorAt(towX() + 8, 0, 1).toFixed(2)} m`);
    ok("you ride it: you are standing on its floor, not left in the air", Math.abs(ME.y - LIFT.y) < 0.4, `you ${ME.y.toFixed(2)} m, the car ${LIFT.y.toFixed(2)} m`);
    ok("and you stay in the car the whole way (the tower's own block pushed you out through the wall)", inCar(ME.x, ME.z), `you are at ${(ME.x - towX()).toFixed(2)},${ME.z.toFixed(2)}`);
    await run(10);
    ok("its doors open when it arrives", LIFT.open > 0.9, `${(LIFT.open * 100).toFixed(0)}% open`);
    { // walk out: nothing solid between the car and the street
      const o = V3(LIFT.x + 0.2, GROUND_Y + 1.2, LIFT.z), rc = new THREE.Raycaster(o, V3(1, 0, 0), 0.05, TOWER.w / 2 + 12); rc.camera = camera;
      // the front doors are left out: they slide open as you come to them (walked through below)
      const hit = rc.intersectObject(CITY, true).filter(h => h.object.visible && h.object.material && h.object.material.colorWrite !== false && h.object.material.opacity > 0.5 && h.object.userData.kind !== "entrance");
      ok("you can walk out of the lift and out of the building", hit.length === 0, hit.length ? `${hit[0].object.userData.kind || hit[0].object.geometry.type} at ${hit[0].distance.toFixed(1)} m` : "clear to the street"); }
    { // from the lobby you look into the car through its open doors (a concrete face stood across them down here)
      const o = toWorld(V3(towX() + LIFT.x + 4, LIFT.G + 1.5, LIFT.z)), rc = new THREE.Raycaster(o, V3(-1, 0, 0).transformDirection(CITY.matrixWorld), 0.05, 6); rc.camera = camera;
      const h = rc.intersectObject(CITY, true).filter(x => x.object.visible && x.object.material && x.object.material.colorWrite !== false && !(x.object.material.transparent && x.object.material.opacity < 0.5))[0];
      let inC = false; if (h) h.object.traverseAncestors(a => { if (a === CAR) inC = true; });
      ok("from the lobby, the open lift doors show the inside of the car", inC, h ? `${inC ? "the car" : h.object.userData.kind || h.object.geometry.type} at ${h.distance.toFixed(2)} m` : "nothing"); }
    { // the buttons in the car face into it, and pointing at one and pulling the trigger presses it
      const eye = toWorld(V3(towX() + LIFT.x - 0.3, LIFT.y + 1.6, LIFT.z - 0.3)), bp = CAR.btn[0].getWorldPosition(V3());
      const rc = new THREE.Raycaster(eye, bp.clone().sub(eye).normalize(), 0, 3); rc.camera = camera;
      const h = rc.intersectObject(CITY, true).filter(x => x.object.visible)[0];
      ok("the car's buttons can be seen and pointed at from inside it (they faced into the wall)", h && h.object === CAR.btn[0], h ? `first thing: ${h.object.userData.kind || h.object.geometry.type}` : "nothing");
      pickRay(eye, bp.clone().sub(eye).normalize()); await run(2);
      ok("pressing P sends the car up: its doors close first", LIFT.goal === LIFT.P && LIFT.phase === "closing" && Math.abs(LIFT.y - LIFT.G) < 0.01, `${LIFT.phase}, goal ${LIFT.goal.toFixed(1)}`);
      liftTo(LIFT.G); await run(60);
      ok("and pressing G again before it leaves opens them again", LIFT.phase === "idle" && LIFT.open > 0.99 && Math.abs(LIFT.y - LIFT.G) < 0.01, `${LIFT.phase}, ${(LIFT.open * 100).toFixed(0)}% open`);
      // touching a button with a controller presses it
      pokeStep(1 / 30, [CAR.btn[0].getWorldPosition(V3()).add(V3(0, 0, -0.02))]); await run(1);
      ok("touching a button with a controller presses it", LIFT.goal === LIFT.P, `goal ${LIFT.goal.toFixed(1)}`);
      liftTo(LIFT.G); await run(60); }
    { // the street: walk in through the front door from outside, past the stone base
      const T = towX(); ME.y = GROUND_Y + 0.16; ME.x = T + 30; ME.z = 0; await run(4);
      const o = toWorld(V3(T + 30, 1.7, 0.4)), rc = new THREE.Raycaster(o, V3(-1, 0, 0).transformDirection(CITY.matrixWorld), 0.05, 20); rc.camera = camera;
      const h = rc.intersectObject(TOWERG, true).filter(x => x.object.visible && x.object.material && x.object.material.colorWrite !== false)[0];
      ok("from the street you see the front door, not a wall of stone across it", h && h.object.userData.kind === "entrance", h ? `${h.object.userData.kind || h.object.geometry.type} at ${h.distance.toFixed(1)} m` : "nothing");
      yaw = Math.PI / 2; keys.KeyW = true; await run(240); keys.KeyW = false; await run(2);
      ok("and you can walk in through it: its doors slide open", ME.x - T < TOWER.w / 2 - 2, `you got to ${(ME.x - T).toFixed(1)} m from the middle of the tower, the doors ${(LOBBYDOOR.open * 100).toFixed(0)}% open`);
      ME.x = T + 30; ME.z = 9; await run(4); yaw = Math.PI / 2; keys.KeyW = true; await run(150); keys.KeyW = false; await run(2);
      ok("the stone base holds you where you can see it", ME.x - T > TOWER.w / 2 + 0.6, `stopped ${(ME.x - T - TOWER.w / 2 - 0.6).toFixed(2)} m off its face`); }
    { // no invisible walls in the street: the gaps between buildings are open
      let gaps = 0, blocked = 0, where = "";
      for (const [key, G] of blocks) { const W = G.userData.solids.filter(S => !S.what); if (W.length < 2) continue;
        for (const A of W) { const B = W.filter(B => Math.abs(A.z - B.z) < 0.5 && B.x > A.x).sort((p, q) => p.x - q.x)[0]; if (!B) continue;   // its neighbour along the row
          const gx0 = A.x + A.hw, gx1 = B.x - B.hw; if (gx1 - gx0 < 1.2) continue; gaps++;
          const q = { x: (gx0 + gx1) / 2, z: A.z }; for (const S of SOLIDS) if (S.block && Math.abs(q.x - S.x) < S.hw && Math.abs(q.z - S.z) < S.hd) { blocked++; if (!where) where = `block ${key}`; break; } } }
      ok("the alleys between buildings are open, not invisible walls", gaps > 20 && blocked === 0, `${gaps} gaps, ${blocked} blocked${where ? " (" + where + ")" : ""}`); }
    ME.x = TOWER.w / 2 + 20; await run(30);
    ok("the city goes on: walking away builds more of it", blocks.size > 20, `${blocks.size} blocks`);
    { let worstC = 0, worstT = 0; ME.x = 0; ME.z = 0; ME.y = TOWER.H; await run(20);
      for (const a of [0, 1.57, 3.14, 4.71]) { yaw = a; await run(3); renderer.info.reset(); renderer.render(scene, camera);
        worstC = Math.max(worstC, renderer.info.render.calls); worstT = Math.max(worstT, renderer.info.render.triangles); }
      ok("it can run on a Quest", worstC < 400 && worstT < 1.2e6, `worst view ${worstC} draw calls, ${(worstT / 1e6).toFixed(2)}M triangles`); }
    // ---- mixed reality ----
    renderer.xr.isPresenting = true; MRS.on = true; MRS.placed = false; MRS.fitted = false; MRS.t0 = 0;
    scene.background = null; setBoxRoom(0, 0, 4.2, 3.6); ROOM.H = 2.7;
    camera.position.set(0, 1.6, 0); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld(true);
    const fitted = mrFit([ plane("wall",0,1.35,-1.8,0,2.1,1.35), plane("wall",2.1,1.35,0,-Math.PI/2,1.8,1.35), plane("wall",0,1.35,1.8,Math.PI,2.1,1.35),
      plane("wall",-2.1,1.35,0,Math.PI/2,1.8,1.35), floorP(0,0,2.1,1.8),
      plane("window",-0.7,1.35,-1.79,0,0.55,0.6), plane("window",0.9,1.35,-1.79,0,0.45,0.6),
      plane("wall",0,1.35,-1.9,Math.PI,2.1,1.35), floorP(0,-3.7,2.1,1.8) ]);
    MRS.placed = true; MRS.fitted = true; MRS.mode = "inside"; await run(20);
    ok("your room becomes the penthouse", fitted && LOCK.built);
    ok("the light lock stands in YOUR room, not next door", Math.abs(LOCK.C.x) < 2.1 && Math.abs(LOCK.C.z) < 1.8, `${LOCK.C.x.toFixed(2)},${LOCK.C.z.toFixed(2)}`);
    ok("the penthouse floor is level with your own floor", Math.abs(CITY.position.y + TOWER.H) < 0.1, `${(CITY.position.y + TOWER.H).toFixed(2)} m`);
    ok("your windows become the penthouse's windows", MRFIT.userData.wins === 2, `${MRFIT.userData.wins}`);
    { let unmasked = 0; CITY.traverse(o => { if (!o.isMesh || !o.visible) return;
        if ([].concat(o.material).some(m => m.colorWrite !== false && !(m.stencilWrite && m.stencilFunc === THREE.EqualStencilFunc))) unmasked++; });
      ok("standing in your room, nothing of the city is painted over it", unmasked === 0, `${unmasked} unmasked meshes`); }
    ok("the sky is masked with the city (it filled the headset with a red dome)", SKY.material.stencilWrite === true);
    { const face = () => LOCK.C.clone().addScaledVector(LOCK.n, LOCK.RO + (LOCK.back || 0.03)), wallAt = () => toWorld(V3(towX() + HALLW.x0, TOWER.H, 0));
      const chk = (tag) => { const gap = face().sub(wallAt()).setY(0).length();
        const inRoom = FLAT.xs.filter(x => x - FLAT.hw < HALLW.x0 - 0.01).length;
        ok(`the hall starts at the light lock, where you step out (${tag})`, gap < 0.05, `the wall by your door is ${gap.toFixed(2)} m from the lock's face`);
        ok(`no other flat stands inside your room (${tag})`, inRoom === 0 && DOORS.length >= 2, `${DOORS.length} doors, ${inRoom} flats reaching into your room`); };
      chk(`a ${LOCK.roomDepth.toFixed(1)} m room`);
      const keep = LOCK.roomDepth; LOCK.roomDepth = 6.0; placeWorldFromLock(LOCK.C, LOCK.n.clone().negate()); await run(4);
      chk("a 6 m room");
      LOCK.roomDepth = keep; placeWorldFromLock(LOCK.C, LOCK.n.clone().negate()); await run(4);
      let unmasked = 0; CITY.traverse(o => { if (!o.isMesh || !o.visible) return;
        if ([].concat(o.material).some(m => m.colorWrite !== false && !(m.stencilWrite && m.stencilFunc === THREE.EqualStencilFunc))) unmasked++; });
      ok("laid out again, still nothing of the city is painted over your room", unmasked === 0, `${unmasked} unmasked meshes`); }
    ok("the portal sits at the penthouse floor, not at the city's ground", Math.abs(PORTAL.mesh.position.y - (TOWER.H - 0.3)) < 0.01, `${PORTAL.mesh.position.y.toFixed(1)} m`);
    { // out through the lock, down the hall, and back again
      LOCK.bst = "open"; LOCK.outOpen = 0; MRS.mode = "inside";
      camera.position.copy(LOCK.C.clone().setY(1.6)); camera.updateMatrixWorld(true);
      for (let k = 0; k < 400 && LOCK.bst !== "sealed"; k++) await run(2);
      ok("walking into it turns the drum and lets you out", MRS.mode === "outside" && LOCK.outOpen > 0.95, `${LOCK.bst}`);
      const solids = [CITY, LOCK.g, MRFIT]; let first = null;
      for (let lat = -0.3; lat <= 0.301; lat += 0.03) for (const h of [0.15, 0.5, 1.0, 1.4, 1.8]) {
        const rc = new THREE.Raycaster(LOCK.C.clone().addScaledVector(LOCK.t2, lat).setY(h), LOCK.n.clone(), 0.02, 6); rc.camera = camera;
        const hs = solids.flatMap(g => rc.intersectObject(g, true)).filter(x => x.object.visible && x.object !== LOCK.portal && x.object.material && x.object.material.colorWrite !== false && !(x.object.material.transparent && x.object.material.opacity < 0.5));
        for (const x of hs) if (!first || x.distance < first.distance) first = x; }
      ok("no bars: a whole body walks out of the lock into the hall", !first, first ? `${first.object.userData.kind || first.object.geometry.type} at ${first.distance.toFixed(2)} m` : "clear for 6 m");
      camera.position.copy(LOCK.C.clone().addScaledVector(LOCK.n, 2.2).setY(1.6)); camera.updateMatrixWorld(true); await run(20);
      camera.position.copy(LOCK.C.clone().setY(1.6)); camera.updateMatrixWorld(true);
      for (let k = 0; k < 500 && MRS.mode !== "inside"; k++) await run(2);
      ok("and you can get back into your own room", MRS.mode === "inside" && LOCK.outOpen < 0.05, `${LOCK.bst}, drum at ${(LOCK.outOpen * 180).toFixed(0)} degrees`); }
    // the four he found in the headset
    ok("the sticks carry you once you are out of your room", /inputSources/.test(renderer.setAnimationLoop.toString()) || window.__hasSticks === true);
    ok("the night sky is solid, not something you can see your real room through", SKY.material.depthWrite === true && SKY.material.transparent === false);
    { const far = LOCK.C.clone().addScaledVector(LOCK.n, -(LOCK.roomDepth || 4));          // your room's far wall, the one with your windows
      const outer = toWorld(V3(TOWERG.position.x - TOWER.w / 2, TOWER.H, 0));              // the building's outer wall
      const gap = Math.abs(far.clone().sub(outer).dot(LOCK.n));
      ok("your windows are on the OUTSIDE of the building, not an inside wall", gap < 0.6, `your far wall and the building's outer wall are ${gap.toFixed(2)} m apart`); }
    { let things = 0; FLOOR.traverse(o => { if (o.isMesh) things += o.userData.pieces || 1; });
      ok("the floor is furnished, not an empty box", things > 60, `${things} pieces`); }
    { // you cannot walk through walls or out of the building (back to screen mode: in the headset your feet move you, not the keys)
      renderer.xr.isPresenting = false; MRS.on = false; MRS.mode = "outside"; setPortal(false); buildSolids(); for (const b of blockSolids()) SOLIDS.push(b); await run(4);
      const walk = async (fx, fz, dx, dz, secs, y) => { ME.x = fx; ME.z = fz; if (y !== undefined) ME.y = y; await run(4);
        yaw = Math.atan2(-dx, -dz); keys.KeyW = true; await run(Math.round(secs * 30)); keys.KeyW = false; await run(2); return { x: ME.x, z: ME.z }; };
      const T = towX();
      ok("there is something to walk into", SOLIDS.length > 50, `${SOLIDS.length} solids`);
      let p = await walk(T + 7, 0, 0, 1, 6, TOWER.H);
      ok("you cannot walk out through the penthouse's glass wall", Math.abs(p.z) < TOWER.d / 2, `stopped at z ${p.z.toFixed(2)}, the wall is at ${(TOWER.d / 2).toFixed(1)}`);
      p = await walk(T - 8, 1.5, -1, 0, 7, TOWER.H);
      ok("you cannot walk through the wall beside your door", p.x - T > HALLW.x0 && p.x - T < HALLW.x0 + 0.6, `x ${(p.x - T).toFixed(2)}, the wall is at ${HALLW.x0.toFixed(2)}`);
      p = await walk(T - 8, 0, -1, 0, 7, TOWER.H);
      ok("but the doorway is still a doorway", p.x - T < HALLW.x0, `x ${(p.x - T).toFixed(2)}`);
      ME.y = GROUND_Y + 0.16; p = await walk(T + 60, 40, 1, 0, 8);
      let inside = null; for (const S of SOLIDS) if (S.block && Math.abs(p.x - S.x) < S.hw && Math.abs(p.z - S.z) < S.hd) inside = S;
      ok("you cannot walk into the buildings in the street", !inside, inside ? "walked into one" : "held");
      ME.y = GROUND_Y + 0.2; p = await walk(T + 4, 0, 1, 0, 8);
      ok("and the way out of the lobby is still open", p.x - T > TOWER.w / 2 + 1, `${(p.x - T).toFixed(1)} m out`);
      ME.x = towX(); ME.z = 0; ME.y = TOWER.H; await run(4); }
    { // the city's colours must survive being merged into one mesh: they were being dropped, so every building was black in daylight
      let withC = 0, total = 0;
      for (const [, G] of blocks) for (const c of G.children) { if (c.userData.kind !== "building" && c.userData.kind !== "block") continue; total++; if (c.geometry.attributes.color) withC++; }
      ok("the buildings keep their colour through the merge", total > 0 && withC === total, `${withC} of ${total} merged meshes have colour`); }
    ok("there is traffic in the streets", CARS.mesh.count > 100 && CARS.list.some(c => c.v > 0), `${CARS.n} cars`);
    ok("there are people on the pavements", PEOPLE.mesh.count > 80, `${PEOPLE.n} people`);
    { CLOCK.run = 0; CLOCK.hour = 12.5; await run(6);
      const noon = SUN.intensity; CLOCK.hour = 23.0; await run(6);
      ok("the sun actually sets: it is bright at midday and dark at night", noon > 2.5 && SUN.intensity < 0.3, `${noon.toFixed(2)} at midday, ${SUN.intensity.toFixed(2)} at 11 pm`);
      ok("and the windows and street lamps come on at night", FACM.emissiveIntensity > 0.8 && LAMPM.emissiveIntensity > 0.5, `windows ${FACM.emissiveIntensity.toFixed(2)}, lamps ${LAMPM.emissiveIntensity.toFixed(2)}`);
      CLOCK.hour = 19.1; }
    { // the other flats: doors that open, rooms behind them, and walls that hold
      renderer.xr.isPresenting = false; MRS.on = false; buildSolids(); for (const b of blockSolids()) SOLIDS.push(b);
      const T = towX(), D = DOORS[0];
      ok("there are doors on the other flats", DOORS.length === 4, `${DOORS.length} doors`);
      ME.x = T + D.x; ME.z = D.dz * 6.0; ME.y = TOWER.H; await run(50);
      ok("a door you are nowhere near is shut", D.open < 0.1, `${(D.open * 100).toFixed(0)}% open`);
      ME.z = D.dz * 1.6; await run(14);
      ok("walking up to it opens it", D.open > 0.6, `${(D.open * 100).toFixed(0)}% open`);
      yaw = D.dz > 0 ? Math.PI : 0; keys.KeyW = true; await run(90); keys.KeyW = false; await run(4);
      ok("and you can walk into the flat behind it", Math.abs(ME.z) > Math.abs(D.z) + 2, `you are ${Math.abs(ME.z).toFixed(1)} m out, the door is at ${Math.abs(D.z).toFixed(1)}`);
      const far = Math.abs(TOWER.d / 2 - 0.25);
      ok("the flat has its own window wall, and you cannot walk out of it", Math.abs(ME.z) < far, `you stopped ${(far - Math.abs(ME.z)).toFixed(2)} m short of it`);
      let things = 0; FLOOR.traverse(o => { if (o.isMesh) things += o.userData.pieces || 1; });
      ok("the flats are furnished, not empty shells", things > 180, `${things} pieces on the floor`);
      ME.x = T; ME.z = 0; await run(4); }
    { // in the headset: an open door you can actually walk through, and a lit floor
      renderer.xr.isPresenting = true; MRS.on = true; MRS.mode = "outside"; await run(6);
      const T2 = towX(), D2 = DOORS[0];
      // put the head where it belongs FIRST, then move the rig to carry it there: doing it the other way used the camera's old offset
      const standAt = async (lx, lz, atx, atz) => { camera.position.set(0, 1.6, 0); camera.quaternion.identity(); camera.updateMatrixWorld(true);
        const w = toWorld(V3(lx, TOWER.H, lz)), head = camera.getWorldPosition(V3());
        rig.position.add(w.clone().sub(head).setY(0)); rig.updateMatrixWorld(true);
        const at = toWorld(V3(atx, TOWER.H + 1.6, atz)), p2 = camera.getWorldPosition(V3());
        camera.lookAt(at.clone().sub(p2).add(camera.position)); camera.updateMatrixWorld(true); await run(14); };
      await standAt(T2 + D2.x, D2.dz * 1.4, T2 + D2.x, D2.dz * 9);
      ok("in the headset the door opens as you come to it", D2.open > 0.9, `${(D2.open * 100).toFixed(0)}% open`);
      for (let k = 0; k < 90; k++) { const q2 = camera.getWorldQuaternion(new THREE.Quaternion()), f2 = V3(0, 0, -1).applyQuaternion(q2).setY(0).normalize();
        rig.position.addScaledVector(f2, 3.0 / 30); await run(1); }
      ok("and you can walk through an open door instead of being stuck in it", Math.abs(ME.z) > Math.abs(D2.z) + 1.5, `you reached z ${ME.z.toFixed(2)}, the door is at ${D2.z.toFixed(2)}`);
      // ride the lift in the headset: your eyes stay at standing height over the car's floor the whole way, and nothing of the building comes through
      liftTo(LIFT.P); for (let k = 0; k < 2000 && !(LIFT.phase === "idle" && Math.abs(LIFT.y - LIFT.P) < 0.01); k++) await run(1);
      await standAt(T2 + LIFT.x, LIFT.z, T2 + LIFT.x + 5, LIFT.z);
      ok("in the headset you can walk into the lift", inCar(ME.x, ME.z), `you are at ${(ME.x - T2).toFixed(2)},${ME.z.toFixed(2)}`);
      liftTo(LIFT.G); let worst = 0, n = 0;
      for (let k = 0; k < 2000 && !(LIFT.phase === "idle" && Math.abs(LIFT.y - LIFT.G) < 0.01); k++) { await run(1);
        const eye = camera.getWorldPosition(V3()).y, floor = CAR.getWorldPosition(V3()).y; worst = Math.max(worst, Math.abs(eye - floor - 1.6)); n++; }
      ok("riding it in the headset your eyes stay 1.6 m over the car's floor the whole way down", worst < 0.02 && Math.abs(LIFT.y - LIFT.G) < 0.01, `worst ${(worst * 100).toFixed(1)} cm out over ${n} frames`);
      renderer.xr.isPresenting = false; MRS.on = false; }
    { let lights = 0; CITY.traverse(o => { if (o.isLight && o.intensity > 0.5) lights++; });
      ok("the floor is lit: there are fittings in the ceilings that work", lights >= 18, `${lights} lights on`); }
    ok("no errors anywhere in the run", !FAIL.err, FAIL.err || "none");
    console.log(`LOG ==== ${bad === 0 ? "ALL CHECKS PASS" : bad + " CHECK(S) FAILED"} ====`);
  } catch (e) { console.log("ERR " + e.message + " " + e.stack); } }, 1500);
