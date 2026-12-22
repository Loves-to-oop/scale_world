// cor_loop.js -- the start and the frame loop of cor.html (after cor.js and cor_world.js)
const START = { x: 40, y: levelUp() - 4, z: 110, yaw: Math.atan2(-DOWN.x, -DOWN.z) };   // where the dive begins: just below the new I-270 bridges, in the deep channel, facing downstream
// ---------- start, and each frame ----------
let started = false; function begin() { if (started) return; started = true; document.getElementById("intro")?.classList.add("gone"); startAudio(); }
document.getElementById("intro")?.addEventListener("click", () => { if (IS_HEADSET && navigator.xr) enterVR(); else begin(); });
async function enterVR() { if (!navigator.xr) return; let s; try { s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] }); } catch (err) { alert("The headset would not start VR: " + (err.message || err)); return; }
  renderer.xr.setReferenceSpaceType("local"); await renderer.xr.setSession(s); camera.position.set(0, 0, 0); begin(); s.addEventListener("end", () => camera.position.set(0, 0.05, 0)); }
const VRB = document.getElementById("vr"); if (navigator.xr) navigator.xr.isSessionSupported("immersive-vr").then(ok => { if (ok && VRB) { VRB.textContent = "Enter VR"; VRB.style.display = "block"; VRB.onclick = e => { e.stopPropagation(); enterVR(); }; } }).catch(() => {});
sub.pos.set(START.x, START.y, START.z); sub.yaw = START.yaw;
const clock = new THREE.Clock(); let panT = 0, sonT = 0;
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); physics(dt); if (!renderer.xr.isPresenting) camera.rotation.set(lookPitch, lookYaw, 0, "YXZ");
  WATER_Y = waterAt(sub.pos.x, sub.pos.z); worldStep(dt); updateView(); for (const l of LAMPS) l.intensity = sub.lights ? 60 : 0;
  if ((sonT -= dt) <= 0) { sonT = 1 / 6; sonarRender(); } if ((panT -= dt) <= 0) { panT = 0.25; drawPanel(); }
  renderer.render(scene, camera); });
