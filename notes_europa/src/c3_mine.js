// ---------- no coal mine on Europa: these keep the names the rest of the program uses, with nothing in them ----------
const HER = ["", -1e9, -1e9], MINE_TOP = -1e9, MINE_FLOOR = -1e9, MINE_OBJS = [], MINE_CHUNKS = [], MINE_BULBS = [], MINE = new THREE.Group(), MINEK = new Set(), inMineXZ = () => false;
// where a point in the world is in the hole's own frame (in mixed reality the hole is turned to face you when it is placed)
const holeLocal = (x, z) => { const dx = x - HOLE.position.x, dz = z - HOLE.position.z, c = Math.cos(HOLE.rotation.y), s = Math.sin(HOLE.rotation.y); return [dx * c - dz * s, dx * s + dz * c]; };
