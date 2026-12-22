// The I-270 Mississippi River bridges (IDOT structures 060-0350 EB and 060-0351 WB), from the bid plans of IDOT contract 76J90 (sealed
// March 22, 2022; Horner & Shifrin with Parsons) and the reports filed with them. Feet and plan elevations (NAVD 1988), as on the plans.
// Sheets 214-220 (EB general plan and elevation), 506-512 (WB), 19-26 (typical sections); structure geotechnical report (SCI Engineering,
// rev. Oct 5, 2021) for the rock. Sources and the meaning of each number are in the comments.
const BRIDGE = {
  // EB baseline stations of the bearings and pier centrelines (sheets 215-218), and the profile grade elevation there
  stations: [["W abut. brg", 177987.88, 452.94], ["Pier 1", 178105.05, 453.52], ["Pier 2", 178251.72, 454.26], ["Pier 3", 178371.05, 454.85],
    ["Pier 4", 178579.97, 455.90], ["Pier 5", 178815.97, 457.08], ["Pier 6", 179051.97, 458.26], ["Pier 7", 179287.97, 459.44],
    ["Pier 8", 179523.97, 460.62], ["Pier 9", 179759.97, 461.80], ["Pier 10", 179954.47, 462.77], ["Pier 11", 180148.97, 463.74],
    ["Pier 12", 180384.97, 464.92], ["Pier 13", 180620.97, 465.89], ["Pier 14", 180856.97, 465.00], ["Pier 15", 181092.97, 463.82],
    ["Pier 16", 181328.97, 462.64], ["Pier 17", 181523.47, 461.66], ["Pier 18", 181709.47, 460.73], ["Pier 19", 181945.47, 459.55],
    ["Pier 20", 182181.47, 458.37], ["Pier 21", 182417.47, 457.19], ["Pier 22", 182653.47, 456.01], ["Pier 23", 182889.47, 454.83],
    ["Pier 24", 183075.01, 453.91], ["Pier 25", 183256.55, 453.00], ["E abut. brg", 183436.30, 452.10]],
  backToBack: 5456.5,            // 5456'-6" back to back of abutments
  units: [[0, 3], [3, 10], [10, 17], [17, 24], [24, 26]],   // continuous units by span index: 3, 7, 7, 7, 2 spans (sheet 215-219)
  navSpans: [14, 15, 16],        // the three 220' navigation openings (Coast Guard, ADD exhibit C; marked on sheet 506)
  lowSteelNav: 452.52,           // proposed low steel at the navigation spans (USCG letter, Jan 15, 2020)
  // top of rock at each pier, EB / WB (structure geotechnical report, rev. 2021, table of design rock elevations)
  rock: { EB: [386.5, 385.9, 391.5, 385.6, 384.7, 383.7, 380.9, 373.0, 372.9, 370.3, 364.7, 364.7, 347.3, 342.4, 340.7, 347.6, 346.3, 345.0, 381.2, 381.2, 381.2, 381.2, 381.2, 381.2, 381.2],
          WB: [385.6, 385.9, 389.1, 380.9, 385.7, 385.4, 382.6, 374.6, 368.9, 367.7, 366.4, 356.3, 346.5, 343.1, 344.6, 345.5, 344.1, 343.6, 381.2, 381.2, 381.2, 381.2, 381.2, 381.2, 381.2] },
  waterEWSE: 412.67,             // estimated water surface elevation on the plans (sheet 215)
  designHWE: 433.4,              // design high water elevation (sheet 215)
  // cross section (sheet 22): each deck 58'-10" out to out over the river (64' at the west end), 15' between decks, 146' overall at the west end;
  // 4 x 12' lanes (one a "future lane"), 10' inside shoulder; the baselines (profile grade lines) 35' apart; 6 steel plate girders each
  // sheet 231: units 3-5 58'-10" out to out, 56' roadway between 44" constant-slope parapets 1'-5" wide, 6 girders at 10'-5"; units 1-2
  // 66'-10" out to out with 7 girders (unit 1 at 10'-0"), to carry the Riverview Drive ramp lanes; slab 8 1/4" before grinding, 2% crown
  deckWidth: 58.83, deckWidthW: 66.83, gap: 15, parapetH: 44 / 12, parapetW: 17 / 12, deckThick: 8.25 / 12,
  // web depth by span (sheets 215-218, 231): 60" unit 1 tapering to 83" at pier 3; 80" units 2-4; 83" to 70" at pier 24; 70" unit 5
  web: [60, 60, 71, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 76, 70, 70],
  expansionPiers: [3, 10, 17, 24],   // modular joints at the unit ends (sheet 222); their caps 15' wide, the others 8'
  // EB pier table (sheets 385-457): [cap top, shaft top, shaft tip, ground or riverbed, top of rock], plan elevations
  piers: [[445.73, 418.5, 360.5, 419.5, 386.0], [446.46, 421.0, 359.5, 422.0, 385.0], [445.83, 415, 366.0, 398.3, 391.5], [446.09, 415, 360.1, 386.5, 385.6],
    [447.39, 415, 358.1, 383.6, 383.6], [448.61, 415, 358.2, 387.6, 383.7], [449.81, 415, 355.2, 400.0, 387.7], [450.97, 415, 347.0, 385.8, 372.5],
    [452.15, 415, 347.4, 377.8, 372.9], [453.79, 415, 343.5, 370.9, 369.0], [454.48, 415, 338.7, 366.9, 364.2], [455.73, 415, 338.8, 367.8, 364.3],
    [456.73, 415, 321.2, 363.8, 346.7], [455.89, 415, 316.9, 365.0, 342.4], [454.71, 415, 315.2, 369.2, 340.7], [453.46, 415, 322.1, 376.8, 347.6],
    [452.76, 415, 320.8, 391.6, 346.3], [451.56, 415, 317.5, 416.0, 343.0], [450.45, 415, 326.0, 416.0, 339.5], [449.27, 413.5, 325.5, 414.5, 339.0],
    [448.09, 414.2, 323.7, 415.2, 337.2], [446.91, 412.7, 323.2, 413.7, 336.7], [445.66, 413.0, 320.0, 414.0, 333.5], [444.95, 412.2, 318.7, 413.2, 332.2],
    [445.05, 411.3, 318.8, 412.3, 332.3]],
  // each river pier (sheets 430-433): 3 drilled shafts 9'-0" dia in permanent steel casing at 25' centres, 8'-6" rock sockets; a transfer beam
  // 61'-2" x 9'-8" x 12'-0" with round ends; 3 columns 7'-0" dia; cap 64' x 8' x 8' (15' wide at expansion piers), round ends
  shaftDia: 9, shaftSpacing: 25, transfer: [61.17, 9.67, 12], colDia: 7, cap: [64, 8, 8],
  skewDeg: 12,                   // substructure skew, 12 degrees 0' (sheets 215-218)
  // the 1966 bridge (sheet 506 notes): steel girder and concrete slab, about 5411' long by 62'-9" wide, 43 spans; to be removed after the
  // EB structure is complete; the new WB bridge is built on its alignment
  // the 1966 bridge (1962 Sverdrup & Parcel plans): continuous steel plate girders, two girders with floorbeams and stringers per roadway, pin-and-
  // link suspended spans; two 27' roadways; 43 spans, west to east:
  old: { length: 5411, width: 62.75, opened: "1966-09-02",
    spans: [47, 47, 95, 120, 120, 95, 139, 176, 176, 139, 139, 176, 176, 139, 139, 176, 176, 139, 194, 242.5, 242.5, 242.5, 194, 144, 176, 176, 139, 95, 120, 120, 95, 69, 87, 87, 69, 69, 87, 87, 69, 47, 47, 47, 47] }
};
