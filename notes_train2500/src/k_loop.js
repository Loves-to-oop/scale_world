// ---------- the loop ----------
const clock = new THREE.Clock(); let hudT = 0, signT0 = 0, matT = 0, loopErrs = 0, lastZone = "", lastTownSaid = "";
function resetWorld() { for (const [k, g] of TILES) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); } TILES.clear(); for (const [, g] of LIFE) { unanchor(g); g.traverse(o => o.isInstancedMesh && o.dispose()); } LIFE.clear(); for (const t of TOWNS) if (t.built) { unanchor(t.built); t.built = null; t.harbour = null; } const R = routeAt(JR.s); buildRivers(R.x, R.z); for (const L of LEVELS) { L.ox = NaN; } updateGround(R.x, R.z, 99); }
{ const R = routeAt(JR.s); recentre(R.x, R.z); updateGround(R.x, R.z, 99); buildRivers(R.x, R.z); worldMats(WORLD); }
renderer.setAnimationLoop(() => { try { frame(); } catch (e) { if (loopErrs++ < 5) console.error(e); renderer.render(scene, camera); } });
function frame() { const dt = Math.min(clock.getDelta(), 0.1), vr = renderer.xr.isPresenting;
  // the train: physics in small steps (time may run fast), the clock
  const simDt = dt * JR.rate, n = Math.max(1, Math.ceil(simDt / 0.05)); for (let k = 0; k < n; k++) journeyStep(simDt / n); if (started) { hour += simDt / 3600; if (hour >= 24) hour -= 24; }
  const R = routeAt(JR.s), Ra = routeAt(JR.s + 40), Rb = routeAt(JR.s - 40); if (Math.hypot(R.x - ORIGIN.x, R.z - ORIGIN.z) > 1500) recentre(R.x, R.z);
  const ty = Math.max(R.y, terrainH(R.x, R.z) + 0.3) + 1.1; TRAIN.position.set(R.x - ORIGIN.x, ty, R.z - ORIGIN.z); TRAIN.rotation.set(0, R.h, 0); TRAIN.rotateX(Math.atan2(Ra.y - Rb.y, 80) * 0.5);
  // you: in mixed reality your room rides along, turned so the train runs along its longest wall; in VR and on a screen you stand in the car's aisle
  if (arMode && vr) { rig.position.set(0, 0, 0); rig.rotation.set(0, ROOM.yaw, 0); roomUpdate(); ROOM.g.visible = true; }
  else { ROOM.g.visible = false; let mx = 0, my = 0;
    if (vr) { for (const src of renderer.xr.getSession()?.inputSources || []) { const gp = src.gamepad; if (!gp || src.handedness !== "left") continue; const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0], gp.axes[1]]; if (Math.hypot(ax[0], ax[1]) > 0.2) { mx = ax[0]; my = ax[1]; } } }
    else { camera.rotation.set(pitch, yaw, 0, "YXZ"); if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1; if (keys.ArrowLeft) yaw += 1.6 * dt; if (keys.ArrowRight) yaw -= 1.6 * dt; }
    if (mx || my) { const q = camera.quaternion, f = V3(0, 0, -1).applyQuaternion(q).setY(0).normalize(), s = V3(1, 0, 0).applyQuaternion(q).setY(0).normalize(); P_.x = clampN(P_.x + (f.x * -my + s.x * mx) * 1.2 * dt, VR_WALK[0] - 0.9, VR_WALK[1] + 0.9); P_.z = clampN(P_.z + (f.z * -my + s.z * mx) * 1.2 * dt, VR_WALK[2], VR_WALK[3]); }
    rig.position.set(P_.x, 0, P_.z); rig.rotation.set(0, 0, 0); }
  // the world round the train
  updateGround(R.x, R.z); streamTiles(R.x, R.z); streamLife(R.x, R.z); streamTowns(R.x, R.z); if (Math.hypot(R.x - ribbonAt.x, R.z - ribbonAt.z) > 6000) buildRivers(R.x, R.z);
  if ((matT -= dt) <= 0) { matT = 1.5; worldMats(WORLD); }
  // the sun, the sky
  const lat = LAT0 - R.z / KZ, S = sunDir(hour, lat), el = S.el, dayL = clampN(Math.sin(el) * 4 + 0.35, 0, 1), dusk = clampN(1 - Math.abs(Math.sin(el)) * 5, 0, 1) * (el > -0.2 ? 1 : 0);
  sun.position.copy(TRAIN.position).addScaledVector(S.v, 800); sun.target.position.copy(TRAIN.position); sun.intensity = 2.9 * clampN(Math.sin(el) * 3, 0, 1); sun.color.setRGB(1, 0.92 - 0.3 * dusk, 0.8 - 0.45 * dusk); hemi.intensity = 0.1 + 1.0 * dayL;
  const upC = new THREE.Color(0.30, 0.50, 0.82).multiplyScalar(0.03 + 0.97 * dayL), hor = new THREE.Color(0.86, 0.84, 0.78).multiplyScalar(0.04 + 0.96 * dayL).lerp(new THREE.Color(0.95, 0.55, 0.30), dusk * 0.6);
  skyMat.uniforms.up.value.copy(upC); skyMat.uniforms.hor.value.copy(hor); skyMat.uniforms.sd.value.copy(S.v); skyMat.uniforms.tm.value = hour * 3600; scene.fog.color.copy(hor); sky.position.copy(TRAIN.position);
  sunDisc.position.copy(TRAIN.position).addScaledVector(S.v, 45000); sunDisc.lookAt(TRAIN.position); sunDisc.visible = el > -0.03; water.position.set(TRAIN.position.x, WATER, TRAIN.position.z); seaMat.normalMap.offset.x = (hour * 3600 * 0.00002) % 1; riverMat.normalMap.offset.y = -(hour * 3600 * 0.0004) % 1;
  // labels near the line
  for (const L of LABELS) { const d = Math.hypot(L.x - R.x, L.z - R.z); L.sp.visible = labelsOn && d < 9000 && d > 150; if (L.sp.visible) L.sp.position.y = terrainH(L.x, L.z) + L.yOff; }
  // the guide: a note on each new region, and as each named place comes near
  const zn = zoneOf(R.x, R.z); if (started && zn !== lastZone && msgT <= 0) { lastZone = zn; say(REGION_NOTE[zn], 16); }
  const nt = nearTownNote(); if (started && nt && nt.name !== lastTownSaid && Math.hypot(nt.x - R.x, nt.z - R.z) < 5000 && !ROUTE.stations.some(st => st.name === nt.name)) { lastTownSaid = nt.name; say(`<b>${nt.name}</b> · ${NOTES[nt.name]}`, 16); }
  msgT -= dt; if (msgT <= 0 && MSG.style.display !== "none") { MSG.style.display = "none"; TOAST.m.visible = false; msgText = ""; }
  fadeStep(dt); pointer(); audioStep();
  if ((signT0 -= dt) <= 0) { signT0 = 0.5; drawSign(); drawMap(); if (vr) drawPanel(); }
  if ((hudT -= dt) <= 0) { hudT = 0.4; if (!vr && started) { const st = nextStation(); HUD.innerHTML = `<b>Uruk to Giza, about 2560 BC</b> · ${hm(hour)}${JR.rate > 1 ? ` (time ×${JR.rate})` : ""}<br>${JR.v < 0.1 ? (JR.stopped ? "standing at <b>" + prevStation().name + "</b>" : "stopped") : Math.round(JR.v * 3.6) + " km/h" + (JR.a > 0.05 ? ", accelerating" : JR.a < -0.05 ? ", braking" : "")} · next <b>${st.name}</b> in ${Math.round((st.s - JR.s) / 1000)} km · ${Math.round((ROUTE.L - JR.s) / 1000)} km to Giza<br><span style="color:#d8c8a8">${REGION_NOTE[zn].split(":")[0]}</span><br><span style="color:#c8b898;font-size:12.5px">drag to look · WASD walk the aisle · N next station · P previous · T time speed · space stop / go · I about here · L labels · M sound</span>`; } }
  renderer.render(scene, camera); }
