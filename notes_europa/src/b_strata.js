
// ---------- the rock under Glen Carbon, Illinois ----------
// Depths in feet below the ground. Down to the base of the St. Louis Limestone (770 ft) the units, their order, their rocks and fossils come from
// the Illinois State Geological Survey's map of the Bethalto Quadrangle next door (Devera 2004), and the Herrin Coal sits where Glen Carbon's own
// mines found it (54 to 190 ft down). The glacial deposits on top are the usual sequence for this part of Madison County. Below 770 ft there is no
// deep well log for Glen Carbon in anything I found, so the deeper units are the standard sequence of this edge of the Illinois Basin with typical
// thicknesses: approximate (the Bethalto map's one deep test found Devonian limestone at 1,169 ft, which agrees).
// Each: name, top, bottom, age, rock, texture kind, colour, fossils, source tag ("isgs" | "typical" | "regional").
// ---------- Europa's ice shell under Tara Regio (10° S, 75° W) ----------
// Depths in feet below the surface. No one has drilled Europa: the shell is probably 15-25 km thick (estimates run from a few km to more than 30);
// this one is 20 km. The layers follow the usual models: a thin radiation-battered skin, broken regolith, a cold brittle lid cracked by Jupiter's tides,
// possible pockets of liquid brine a few km down under chaos terrain like this (proposed for Thera Macula by Schmidt and others, 2011), stiff cold ice,
// then warm ice slowly convecting, and at the base ice frozen on from the ocean. Ages: the surface is young, about 40-90 million years; the ice below is recycled.
// Each: name, top, bottom, age, what it is, texture kind, colour, features, source tag.
const STRATA = [
  ["Frost and radiation-battered ice", 0, 30, "the surface: about 40-90 million years old", "ice grains and frost, darkened and reddened by sulfur from Io and by salts from below; Jupiter's radiation breaks the molecules in the top metre or so, making oxygen and hydrogen peroxide", "frost", "#d8d0c4", ["sulfur", "frost"], "model"],
  ["Regolith: broken, gardened ice", 30, 330, "tens of millions of years", "ice broken and stirred by small impacts: loose grains and blocks, with sodium chloride (table salt) seen from Earth at Tara Regio, probably from the ocean below", "regolith", "#c8c4bc", ["salt", "fracture"], "model"],
  ["Brittle lid: cold, cracked ice", 330, 6562, "unknown", "hard, cold ice (about -160 °C at the top), cracked by Jupiter's tides as Europa is squeezed every 3.55 days; the cracks open and close", "ice", "#b8c8d4", ["fracture", "band", "salt"], "model"],
  ["Slushy ice round a possible brine lens", 6562, 11483, "unknown", "salty, partly melted ice: chaos terrain like Tara Regio may sit over lakes of liquid brine a few km down (proposed under Thera Macula); if so, the shaft passes beside one", "brine", "#9ab8c8", ["brine", "salt", "bubble"], "possible"],
  ["Cold, stiff ice", 11483, 26247, "unknown", "ice still too cold to flow much, warming with depth: heat leaks up through it from the ocean", "ice", "#a8c0d4", ["band", "bubble"], "model"],
  ["Warm, convecting ice", 26247, 59055, "recycled over hundreds of thousands of years", "ice at -20 to -8 °C, warm enough to creep: blobs of warmer ice (diapirs) rise slowly through it like a lava lamp, and may push up the domes and chaos at the surface", "warmice", "#8eb4d0", ["diapir", "bubble"], "model"],
  ["Marine ice: frozen ocean water", 59055, 65617, "being added now", "seawater frozen onto the bottom of the shell: salty, layered, full of brine channels; Antarctica's ice shelves grow marine ice the same way", "marineice", "#7aa8c8", ["marine", "brine"], "model"]];
const FOSSIL_INFO = { frost: ["Frost crystals", "Ice frozen straight from vapour; on Europa's surface it forms where sunlight warms the ice a little by day."], sulfur: ["Sulfur stain", "Sulfur ions thrown out by Io's volcanoes ride Jupiter's magnetic field and are driven into Europa's trailing side, staining the ice brown-red."],
  salt: ["Salt crystals", "Sodium chloride and magnesium sulfate: the Hubble telescope saw table salt at Tara Regio (2019), very likely brought up from the ocean."], fracture: ["A crack in the ice", "Jupiter's tides flex the shell every 3.55 days; cracks open and close, and over time build the double ridges seen at the surface."],
  band: ["Banding in the ice", "Layers of cleaner and dustier ice, laid down as cracks filled and refroze."], brine: ["Frozen brine pocket", "Salty water trapped as the ice froze; deep in the shell some may still be liquid."], bubble: ["Trapped bubbles", "Gas caught in the ice as it froze, squeezed small by the pressure."],
  diapir: ["Rising warm ice (a diapir)", "A blob of warmer, softer ice rising through the colder ice around it, metres per year at most."], marine: ["Marine ice platelets", "Flat crystals that grew in the ocean water and stuck to the bottom of the shell, as they do under Antarctic ice shelves."] };
// rock features rather than fossils in the deep layers
const ROCKY = new Set(Object.keys(FOSSIL_INFO));
// the temperature of the ice (deg C) at a depth below the surface: about -160 °C at the top at Tara Regio by day, warming through the brittle lid, nearly
// steady in the convecting ice, reaching the freezing point of salty water at the base
function tempC(dm) { const z = Math.max(0, dm) / 1000; if (z <= 8) return -160 + 140 * Math.pow(z / 8, 0.75); if (z <= 18) return -20 + (z - 8) * 1.2; return -8 + (z - 18) * 3; }
const fmtTemp = c => `${Math.round(c * 9 / 5 + 32)} °F (${Math.round(c)} °C)`;
const depthAtTemp = T => { let lo = 0, hi = 20000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (tempC(m) < T) lo = m; else hi = m; } return lo / 0.3048; };
// things to pass on the way down: [depth in ft below the ground, title, what it is]
const MARKS = [[30, "Below Jupiter's radiation", "Charged particles from Jupiter's magnetic field break up the ice in the top metre or so; from here down the ice is shielded, and anything in it would be too."],
  [3281, "1 km down", "The pressure is about 12 times air pressure at Earth's surface: Europa's gravity is only a seventh of Earth's."], [9843, "A possible brine lake", "Under chaos terrain, liquid salty water may sit a few km down: the closest thing to a habitat near the surface."],
  [26247, "Into the warm ice", "From about 8 km down, the ice is warm enough to flow, very slowly, carrying heat up from the ocean."], [40354, "Deeper than Earth's deepest hole", "The Kola borehole in Russia reached 12.3 km; here the ice still goes on."],
  [59055, "Marine ice", "Ocean water frozen onto the bottom of the shell."], [65617, "The ocean", "About 100 km deep: two to three times as much water as all of Earth's oceans together, in total darkness under 20 km of ice."]];

