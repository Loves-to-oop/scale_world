// the submarine dock takes the place of hole.js's coal mine: the floor you can walk off the lift onto at the bottom (built in g_ocean.js)
const HER = ["", -1e9, -1e9], MINE_TOP = LAD_BOT + 4.2, MINE_FLOOR = LAD_BOT, MINE_OBJS = [], MINE_CHUNKS = [], MINE_BULBS = [], MINE = new THREE.Group(), MINEK = new Set();
const holeLocal = (x, z) => { const dx = x - HOLE.position.x, dz = z - HOLE.position.z, c = Math.cos(HOLE.rotation.y), s = Math.sin(HOLE.rotation.y); return [dx * c - dz * s, dx * s + dz * c]; };
function inMineXZ(x, z) { return dockWalk(...holeLocal(x, z)); }
