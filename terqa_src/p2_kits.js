// ---------- small things, many times over: instanced by kind ----------
const KIT = {};
// the small things of the town's houses (jars, ovens, ladders, pole ends...) are drawn in 48 m squares, only as near as the houses' detail
const KIT_FAR = /^(pop|wil|tam|pile|b:horse)/, KIT_TOWN = new Set(["jar", "sjar", "oven", "ovenfire", "polend", "ladder", "socket", "ash", "quern", "rubber"]); let KIT_TOWN_ON = false;
function put(key, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) { const town = KIT_TOWN_ON && KIT_TOWN.has(key), cs = town ? 48 : 140; if (!KIT_FAR.test(key)) key += (town ? "#" : "@") + Math.floor(x / cs) + "," + Math.floor(z / cs); if (!KIT[key]) KIT[key] = { geo, mat, list: [], near: !KIT_FAR.test(key), town, cx: (Math.floor(x / cs) + 0.5) * cs, cz: (Math.floor(z / cs) + 0.5) * cs }; KIT[key].list.push([x, y, z, sx, sy, sz, ry, rx, rz]); }
function buildKits() { for (const k in KIT) { const K = KIT[k]; if (!K.list.length) continue; const im = new THREE.InstancedMesh(K.geo, K.mat, K.list.length); K.list.forEach(([x, y, z, sx, sy, sz, ry, rx, rz], i) => { O3.position.set(x, y, z); O3.rotation.set(rx, ry, rz); O3.scale.set(sx, sy, sz); O3.updateMatrix(); im.setMatrixAt(i, O3.matrix); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); K.im = im; } }
const lathe = (pts, seg = 10) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// a storage jar (pithos), about 1 m tall, its mouth stopped with clay and sealed; a water jar; a beer vat; a bowl; the bread oven (tannur)
const JAR_G = lathe([[0.02, 0], [0.18, 0.04], [0.34, 0.3], [0.38, 0.55], [0.32, 0.8], [0.16, 0.95], [0.15, 1.02], [0.17, 1.05], [0.0, 1.07]]);
const SJAR_G = lathe([[0.02, 0], [0.12, 0.03], [0.2, 0.2], [0.21, 0.32], [0.13, 0.45], [0.08, 0.5], [0.1, 0.53], [0.0, 0.53]]);
const VAT_G = lathe([[0.02, 0], [0.4, 0.06], [0.58, 0.45], [0.6, 0.8], [0.52, 1.1], [0.46, 1.18], [0.5, 1.22], [0.42, 1.22], [0.36, 1.0]], 12);
const BOWL_G = lathe([[0.0, 0], [0.12, 0.01], [0.17, 0.06], [0.18, 0.08], [0.16, 0.08], [0.11, 0.03], [0, 0.03]]);
const OVEN_G = lathe([[0.42, 0], [0.42, 0.5], [0.3, 0.85], [0.16, 0.95], [0.14, 0.92], [0.27, 0.82]], 9);
const CYL_G = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), BOX_G = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), SPHERE_G = new THREE.SphereGeometry(1, 10, 7);
const KM = { pot: M(0xd8cca8, { roughness: 0.9 }), potRed: M(0xd0c09c, { roughness: 0.9 }),   // Khana pottery: pale yellow to white
  clay: M(0x8a7254, { roughness: 1 }), seal: M(0x9a7a58, { roughness: 1 }), bitumen: M(0x1e1812, { roughness: 0.4 }), wood: new THREE.MeshStandardMaterial({ map: WOOD_TEX, roughness: 0.85 }),
  reed: new THREE.MeshStandardMaterial({ map: REEDMAT_TEX, roughness: 0.95, side: THREE.DoubleSide }), straw: M(0xc8b07a), cloth: M(0xd8ccb0, { side: THREE.DoubleSide }), stone: M(0x8a8478, { roughness: 0.9 }), tablet: M(0xa08462, { roughness: 0.95 }), basket: M(0xb09060, { roughness: 1 }),
  bronze: M(0xa8803a, { metalness: 0.75, roughness: 0.35 }), dark: M(0x1a140e, { roughness: 1 }), ash: M(0x4a4440, { roughness: 1 }), fire: new THREE.MeshBasicMaterial({ color: 0xff8a3a }) };
const jar = (x, z, s = 1, y) => put("jar", JAR_G, KM.pot, x, y ?? standH(x, z, 99), z, s, s, s, hash(x | 0, z | 0) * 6);
const sjar = (x, z, s = 1, y) => put("sjar", SJAR_G, KM.potRed, x, y ?? standH(x, z, 99), z, s, s, s, hash(x | 0, z | 0) * 6);
const oven = (x, z, y) => { const gy = y ?? standH(x, z, 99); put("oven", OVEN_G, KM.clay, x, gy, z); put("ovenfire", CYL_G, KM.fire, x, gy + 0.05, z, 0.25, 0.04, 0.25); };

