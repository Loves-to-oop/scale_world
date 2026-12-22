// i270_loop.js -- the start and the frame loop of i270.html (after i270.js, i270_steps.js, i270_plan.js)
// ---------- each frame ----------
const clock = new THREE.Clock(); let hudT = 0; const fwd = V3(), side = V3();
goPlace(PLACES[0]); setDate(NOW);
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, vr = renderer.xr.isPresenting; let mx = 0, my = 0, up = 0, run = 1;
  if (vr) { const v = xrInput(dt); mx = v.mx; my = v.my; up = v.up; run = v.run; rig.rotation.y = vrYaw; fwd.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())); }
  else { camera.rotation.set(pitch, yaw, 0, "YXZ"); camera.getWorldDirection(fwd); if (keys.KeyW || keys.ArrowUp) my -= 1; if (keys.KeyS || keys.ArrowDown) my += 1; if (keys.KeyD) mx += 1; if (keys.KeyA) mx -= 1; if (keys.ShiftLeft || keys.ShiftRight) run = 6; if (keys.KeyE) up = 1; if (keys.KeyQ) up = -1; }
  const fy = fwd.y; fwd.y = 0; fwd.normalize(); side.crossVectors(fwd, V3(0, 1, 0)).normalize(); const sp = (FLY ? 14 : 5) * run;
  P_.x += (fwd.x * -my + side.x * mx) * sp * dt; P_.z += (fwd.z * -my + side.z * mx) * sp * dt;
  const floor = standY(P_.x, P_.z); if (FLY) { P_.y = Math.max(floor + 0.5, P_.y + (up + (vr ? 0 : 0)) * sp * dt + (my ? -my * fy * sp * dt : 0)); } else { const target = floor; P_.y += (target - P_.y) * Math.min(1, dt * 8); if (Math.abs(target - P_.y) > 6) P_.y = target; }
  rig.position.set(P_.x, P_.y + (vr ? 0 : 0), P_.z); if (!vr) camera.position.y = 1.6;
  if (MODE === "explore") { if (PLAY) { setDate(NOW + RATE * dt); if (NOW >= T1) PLAY = false; } } else if (!APAUSE) stepStep(dt * aniSpeed());
  trafficStep(dt, NOW); WATER.material.uniforms.uT.value = t;
  sun.position.copy(rig.position).addScaledVector(SUN_DIR, 400); sun.target.position.copy(rig.position); sky.position.copy(rig.position);
  if ((hudT -= dt) <= 0) { hudT = 0.25; if (vr) drawPanel(); else drawHUD(); }
  renderer.render(scene, camera); });
