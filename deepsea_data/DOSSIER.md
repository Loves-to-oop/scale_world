# DEEPSEA CHALLENGER (DCV 1) and the Challenger Deep dive of 26 March 2012: modelling dossier

Compiled 25 Dec 2026. Each item is tagged:
- **[C]** confirmed, with the source given in brackets (source keys are listed in section 7)
- **[U]** uncertain, or the sources disagree
- **[I]** my inference from sourced facts, not stated anywhere
- **[NF]** I could not find it

Time zone: Chamorro Standard Time (ChST) = UTC+10. Every dive time below is ChST.

Main gaps: I found no published overall width/depth figure, no LED count, no thruster layout drawing, and no first-hand account of midwater life seen on the 26 March descent. The MTS/IEEE vehicle papers were not reachable (paywalled, or no open copy). The web-search quota ran out early, so everything below comes from directly fetched pages: the archived NatGeo deepseachallenge.com site, NatGeo News, L-3 Nautronix's peer-reviewed paper, Finite Elements' engineering blog, WHOI, the Gallo et al. 2015 abstract, NOAA and Wikipedia/Commons.

---

## 1. Exterior geometry

### Overall
| Item | Value | Status |
|---|---|---|
| Length/height (it operated vertically) | 7.3 m (24 ft). "Sleek, narrow"; "2.5-story-tall" | [C] [DSC-SYS], [NG-RET] |
| Mass in air | 11.8 t (NatGeo); "12-ton" in the journals | [C] [DSC-SYS], [DSC-THEN] |
| Three main sections | (1) a foam "beam", the largest part; (2) the pilot sphere "slung below the beam"; (3) below that, a lower "pod"/payload bay of science gear | [C] [DSC-SYS], [DSC-EQUIP] |
| Structure | No steel skeleton. The Isofloat syntactic foam (glass microspheres plus fibres in epoxy, SG ~0.7) is machined into slabs and glued into a layered "strong beam" that "fit the pilot sphere like a top hat". Foam is ~70% of the volume. The sphere hangs from the beam on **polyester straps**. A composite skin covers the foam. | [C] [DSC-SYS], [DSC-FACTS], [MB], [CFD], [RA-ISO] |
| Compression at depth | The foam beam shrank ~6.4 cm (2.5 in) at Challenger Deep, about 1% | [C] [DSC-FACTS], [DSC-SYS] |
| Cross-section | **Teardrop**, not a blade. It is sized "to accommodate the outer dimensions of the pilot capsule", with a rounded leading face and a tail cut off flat (a "Kamm" tail). The back of the profile is **hollow** to keep buoyancy balanced, and the aft face is **flat**. That flat face is the "foot" the sub rests on in its deck cradle. | [C] [CFD] |
| Top shape | The top section was made "more rounded" after model tests to stop rolling and yawing on ascent | [C] [CFD] |
| Width (side to side) | Not published. Must exceed the sphere's 1.22 m outer diameter plus foam and skin, so **~1.3–1.5 m** at the sphere | [I]; [NF] official |
| Depth (fore-aft, the long axis of the teardrop) | Not published. German Wikipedia's infobox gives "Breite 2.4 m" with no source. **~2.0–2.4 m** is plausible. Check by scaling the Woods Hole photos (sec. 6) against the 7.3 m length. | [U] |
| Front vs back | The LED panel is on the "front face". The thrusters push the sub forward with the flat Kamm tail trailing. | [C] [DSC-SYS], [CFD] |
| Fins | Two fins were added late (designed by Bruce Sutphen) to steady rotation about the vertical axis. Elsewhere described as "a stabilizer fin—basically a mini-airplane wing" that puts the sub on a **helical path** as it rises. Position along the hull is not stated. | [C] that fins exist [CFD], [DSC-EXP]; [U] where they are |

### Colour and markings
- Body is bright green: "Kawasaki-green sail", "electric-green sub", "lime-green sub", "tall green sub". [C] [EJ-POSTDIVE], [EJ-VERTIGO], [AP], [EJ-RECORD]
- The batteries sit inside the foam behind **clear plastic panels**, so the packs are visible on the sides. [C] [WP-EN], citing the Powerhouse Museum; see Commons "Batteries" photo
- Ballast-weight area at the bottom is **black** (Commons photo caption: "the black rectangle area is to put ballast weights"). [C] [COM]
- The hatch area was covered in "green cloth" in a pre-launch photo caption. [C] [DSC-SPHERE]
- Lettering and logos ("DEEPSEA CHALLENGER", National Geographic, Rolex): [NF] in text. Check against photos. [U]

### Pilot sphere position
- At the **base** of the vehicle, under the foam beam. The science pod and drop weights are below it. [C] [DSC-SYS], [WP-EN]
- The hatch and viewport face the **front** (leading face) [I]. Basis: on a normal recovery the sub is laid horizontal "with the hatch facing up" [DSC-SAFETY], and on deck it rests on its flat aft face [CFD].
- Offset fore-aft inside the teardrop: [U]. It most likely sits in the rounded leading part [I].

### Lights
| Item | Value | Status |
|---|---|---|
| Main LED array | A vertical panel/"tower" on the front face. Given as "seven-foot (two-meter) panel" [DSC-SYS], "eight-foot (two-meter)" [DSC-EXP], "8-foot (2.5-meter) tower" [NG-RET], and "8-foot-tall (2.4 m) stack" [NG-PICS]. Model it as **~2.0–2.5 m tall**. It lights up to ~30 m in clear water. Made from Allum's pressure-balanced, silicone-filled LED housings ("light bricks"). The LEDs near the centre ran hot and were replaced. | [C] exists; [U] exact height |
| LED count | [NF] | — |
| Fixed or deploying | Fixed panel on the face [C] [DSC-SYS]. The *deploying* lights are on the booms (next row). | |
| Booms | **Two** hydraulic booms, swung from inside the sphere. One carries a **1,000 W spotlight** [C] [CAM-EMAIL]. The other carries the 3-D camera pair at the end of a **2 m (6.6 ft)** boom [C] [DSC-EQUIP]. Both have pan-tilts [C] [EJ-SYD]. "Both booms extended and all her lights blazing" at launch [C] [EJ-RECORD]. Where they hinge on the hull: [U]. | |
| Lighting "scenes" | Lights could be set to preset "scene" settings | [C] [EJ-SYD] |
| Top lights | A fully redundant pair of LED beacon lights (own battery, up to 16 h) and a strobe (flashes for 30 h, visible for miles). The strobe switches on ~9 m below the surface on ascent. At night the sub is "like a UFO mothership". | [C] [DSC-SYS], [DSC-EXP], [CAM-EMAIL] |

### Thrusters
- **12 thrusters** in total. [C] [DSC-SYS]
- **6 horizontal**: "Three of the six horizontal thruster blades spin"; "six propellers of his horizontal thrusters". [C] [EJ-PREDIVE], [DSC-EXP]
- That leaves **6 vertical** [I]. "Vertical thrusters" are mentioned many times. [C]
- Arranged on **port and starboard** sides: "I lost the whole starboard side". [C] [NG-LEAK]
- The propellers are ducted, taken from motor-yacht bow thrusters, driven by custom oil-filled, pressure-compensated motors. [C] [CFD], [WP-EN]
- Height positions and spacing: [U]. The CFD notes the centreline of thrust was set at the centre of drag. [C] [CFD]
- Speeds: 3 kn forward, 2.5 kn vertical. "Cruise" and "Auto Altitude" modes. [C] [DSC-SYS]

### Ballast, descent and ascent
- **Total ballast ~500 kg** (1,100 lb). [C] [DSC-FACTS], [WP-EN]
- Breakdown in Cameron's own words (8 km dive): **350 kg of ascent weights** on "weight carriages" that "run down the slide-rails" with a "SHOONK". Then he "pulled the breaker on the shot-hopper magnet" to release **another 150 kg of steel shot**. [C] [CAM-EMAIL]
  - MacInnis instead gives "twin 450-pound (204-kilogram) ascent weights". [U] He may be counting carriage plus plate.
- The steel weight plates hang on **either side**, held by **electromagnets**. [C] [DSC-SYS], [NG-PICS]
- The commons photo is captioned "One of two main ballast weights", at the bottom. [C] [COM]
- **Trim shot**: steel shot in a hopper in the lower pod (136 kg/300 lb was poured in for the first dive). Small releases trim the sub neutral before landing (~23 kg/50 lb on the 8 km dive). [C] [EJ-PREDIVE], [CAM-EMAIL]
- Backup releases:
  - Weights drop automatically if power fails.
  - The surface can send an acoustic drop command.
  - A galvanic timed-release wire corrodes through in 11–13 h.
  - A "frangibolt" uses heat to break the bolts and jettison the whole weight assembly.
  - [C] [DSC-SYS]
- **Soft ballast / float bag**:
  - Gives **+400 kg lift**.
  - Pops out of a hatch at ~200 m depth on ascent.
  - A spring poppet valve on a 3,500 psi nitrogen bottle (oil-over-gas design) charges it.
  - It fills about 3 min after surfacing.
  - [C] [CAM-EMAIL], [DSC-EXP]
- Descent: pure gravity. The sub falls upright and **spins slowly on purpose** to stay on track. [C] [DSC-FACTS], [NG-DESC]
- Ascent: same principle in reverse; the stabiliser fin produces a helical path. [C] [DSC-EXP]
- The sub **gets lighter as it goes deeper**, because the foam compresses less than seawater. [C] [MB] This explains the slowing descent below.

### Science pod (below the sphere)
- Hydraulic "science door" with the manipulator on an extension rail, which unfolds out of the bay. [C] [EJ-SYD], [DSC-EQUIP]
- Manipulator arm with gripper, joystick-controlled. It "wore" a Rolex. [C] [DSC-EQUIP], [WP-EN]
- "Biobox" / "sample drawer": a thick plastic box with a close-fitting lid. [C]
- **Push cores**: 3 available. [C] [NG-BOTTOM]
- **Suction sampler ("slurp gun")**. [C] [DSC-EQUIP]
- **CTD** (conductivity–temperature–depth) sensor. [C] [DSC-THEN], [COM]
- Sizes of these parts: [NF]

### Cameras
- **External: 4 HD "mini-cams"**, each smaller than a soda can, in titanium housings. [C] [DSC-EQUIP], [DSC-FACTS]
  - 2 side by side at the end of the 2 m camera boom (3-D pair)
  - 2 on the manipulator **wrist** (one wide-angle, one macro, used as separate 2-D cameras)
- **Internal: 3**. [C] [DSC-EQUIP]
  - A **Red Epic** ("5K raw") on the viewport, feeding the "virtual viewport" screen
  - 2 tiny HD cameras (a 3-D pair) filming the pilot
- Totals disagree: "8 HD cameras including 4 outside" [DSC-THEN] vs "five cameras" on this dive [EJ-IMPOSSIBLE]. [U]

### Top of the sub ("upper pod")
- "Crammed with locating and lighting systems" [C] [DSC-SAFETY]:
  - 2 GPS beacons in glass pressure spheres (one sends position by satellite, one by marine VHF)
  - Radio direction finder
  - VHF radio with antenna (the "tip of the radio antennae" is the last part to go under) [C] [EJ-FIRSTDIVE]
  - LED beacons and strobe
  - **Two L-3 Nautronix GPM 300 acoustic modems** in full-ocean-depth titanium housings, "installed on the top" [C] [AAS]
- **Lifting point at the top**: a diver "grab[s] the crane hook, and attach[es] it to the top of the sub". Lift bags are fastened "to the top of the sub". [C] [EJ-POSTDIVE], [EJ-SUBTAMER]
- The Jervis Bay dummy sub had a "red canvas lift sling in the center" plus 4 tag lines at its centre and ends. [C] [EJ-JERVIS]

### Batteries
- About 70 bread-loaf-size lithium-polymer pouch packs (>1,000 cells in total) in oil-filled plastic boxes "mounted into the sub's sides". [C] [DSC-SYS], [DSC-FACTS]
- The packs are grouped by bus: "three main buses" (website) or "six battery buses" (Cameron). [U]
- One inspection counted "32 lithium-ion batteries" down the port side. [C] [EJ-PREDIVE]

### Floating at the surface
- Floats **upright**, with only the top showing: "rose up until the tip of her green sail was clearly visible". [C] [EJ-RECORD]
- On surfacing it "pogos back down about 5 m, then rises again and comes to rest". [C] [CAM-EMAIL]
- Height above the water: [NF]. My guess is roughly 1–2 m of the top section [U]. Check against photos.
- On recovery, divers attach more float bags and rig airbags to lay the sub **horizontal with the hatch facing up**. Then the crane lifts it. [C] [DSC-SAFETY], [DSC-EXP]

---

## 2. Pilot sphere and entry

| Item | Value | Status |
|---|---|---|
| Inner diameter | 109 cm (43 in) | [C] [DSC-SPHERE] |
| Outer diameter | 122 cm (48 in) | [C] [DSC-EXP] |
| Wall | 6.4 cm (2.5 in) steel. Forged; a photo shows it glowing red during manufacture. | [C] [DSC-SPHERE], [NG-PICS]; exact steel grade [NF] |
| Test | Tested twice at Penn State to 1,138 bar (16,500 psi), with 22 strain gauges. Buckling margin ~140% of test pressure. | [C] [DSC-SPHERE] |
| Hatch | 46 cm (18 in) diameter, **195 kg (430 lb)**, **bolted** shut. Opened with a **davit and hand winch**. On the front face [I]. | [C] [DSC-EXP] |
| Viewport | One port, **in the hatch**, cone-shaped: about fist-sized on the inside, much larger outside. Curved to cancel water's ~30% magnification. Sits **just below the pilot's knees**, so the pilot mostly watched the Red Epic feed on an eye-level screen (the "virtual viewport"). | [C] [DSC-EQUIP], [DSC-SPHERE] |
| How the pilot got in | **On deck, before launch**, with the sub lying horizontal in its cradle. He entered through the hatch and lay "on his back, with his knees bent… like an astronaut in a capsule on the launch pad". The crew then passed in the Red Epic, the joysticks and his heated clothing. MacInnis went in "feet first, turned around, grabbed a small handle… ducked my head under two video screens… lying on my back with the top of my head hard against the pressure hull". Photo caption: "Cameron slides into the pilot sphere". | [C] [DSC-EXP], [EJ-CHECKLIST], [EJ-LAUNCHPHOTOS] |
| Trunk/tube through foam | None described. The hatch is on the sphere itself. | [C]/[I] |

### Interior layout
Sources: [DSC-SPHERE], [EJ-CHECKLIST], [EJ-POSTDIVE], [AAS], [NG-RET]
- The seat sits above a set of **emergency batteries**. An **air bottle under the seat** is used to equalise pressure for in-water exit. [C]
- **To his right**: CO₂-scrubber canisters and oxygen tanks. [C]
- **To his left**: the "dashboard", an array of buttons and switches for everything from power to comms, plus circuit breakers. [C]
- **In front, inches from his face**: the HD "virtual viewport" screen. Beside it a **colour touch screen** shows batteries, O₂ and other systems. There were at least "two video screens" overhead, plus smaller screens for the other cameras, **sonar** and data. [C]
- **Seven joysticks** for thrusters, manipulator and camera/light booms. [C] [EJ-POSTDIVE]
- **Tablet PC** for text messages over the acoustic modem; a lightweight microphone and loudspeaker for voice. [C] [AAS], [EJ-CHECKLIST]
- Other equipment [C] [EJ-CHECKLIST], [DSC-SPHERE]:
  - Compass and sonar
  - Fire extinguisher, VHF radio
  - Emergency breathing system: a full-face mask on a closed-circuit rebreather
  - Controls for trim shot, cameras and lights
  - **"a red release switch to drop the ascent weights"**
- A **handlebar** to pull himself up and shift position. [C] [NG-RET]
- Food and water, and a condensate sump whose water can be pumped into a bag and drunk through a filter straw. [C] [DSC-SPHERE]

### Life support
- **Two compressed O₂ cylinders**: up to **56 h**. [C]
- CO₂ scrubber with a fan (the "soft whir of the scrubber fan"). [C] [CAM-EMAIL]
- Telemetry every **3 min** to the ship's doctor: O₂, CO₂, temperature, depth, battery. [C] [DSC-SPHERE], [EJ-DEEPSUB]

### Temperature inside
- On the Sydney harbour test: **39 °C (102 °F) at 100% humidity**. [C] [EJ-SYD]
- At launch it is a "sauna". As the sub falls into ~2 °C water it gets very cold: "feet are freezing, the back of my head is freezing", and condensation drips from the walls. [C] [NG-LUNAR]
- Interior temperature on 26 March itself: [NF]

### What he wore
- At launch: a breathable T-shirt and the bottom half of a fire-resistant suit. [C] [DSC-EXP]
- Packed with him: a change of clothes, a vacuum-packed electrically heated suit, a sleeping bag and other layers. All fabrics and tape were fire-resistant. [C] [DSC-SPHERE]
- Cameron is 1.9 m (6 ft 2 in) tall. [C] [DSC-EXP]

---

## 3. The dive, 26 March 2012 (ChST)

### Context
- **Ships**:
  - *Mermaid Sapphire*: mother ship, 60 aboard [EJ-ROUTE]
  - *Barakuda*: a smaller, slower survey ship carrying the lander team and scientists, 24 aboard [EJ-ROUTE]
  - *Prime RHIB*: 9–10 m comms boat [AAS]
  - *Octopus*: Paul Allen's yacht and helicopter, in support [NG-RET]
- The ships left Ulithi atoll on the morning of 24 March [DSC-NEWS24].
- The sonar was broken, so **no lander was dropped** before the dive [C] [NG-LEAK].
- Dive site: "about 300 miles (500 km) SW of Guam" [NG-RET] vs "200 miles (322 km)" [NG-LUNAR] [U]. Depth was measured in the **eastern basin** [C] [WP-CD].

### Timeline
| Time (ChST) | Event | Status |
|---|---|---|
| Pre-dawn (one photo caption says "around 2 a.m.") | Hatch bolted; sub hoisted from the cradle by the 23 t crane; airbags turn it upright in the water. The 2 a.m. time is only a caption and conflicts with a 05:15 start unless the sub sat at the surface ~3 h. | [C] process [DSC-EXP]; [U] 2 a.m. [NG-BOTTOM] |
| **05:15** | "Release, release, release!" Divers jettison the lift bags and he "left the starlit surface". | [C] [EJ-IMPOSSIBLE], [AP], [NG-DESC] |
| 05:25 | 1,219 m (4,000 ft), falling at **4.1 kn** (~2.1 m/s, ~125 m/min) | [C] [EJ-IMPOSSIBLE] |
| ~06:10 | 4,511 m (14,800 ft) | [C] [EJ-IMPOSSIBLE] |
| — | Around 3,960 m his voice grows fainter on the surface receivers | [C] [NG-DESC] |
| ~07:3x | 9,754 m (32,000 ft): slows to **2 kn**. Allen tweets "deeper than everest at 32160 speed 2.0 knots". | [C] [EJ-IMPOSSIBLE], [AP] |
| **07:52** | **Touchdown** after **2 h 36 min** (156 min); texts "All systems OK". Reported depth on arrival: **10,898 m / 35,756 ft**. | [C] [NG-BOTTOM], [AAS], [EJ-IMPOSSIBLE] |
| Bottom | Drives across a flat, tan, "very soft, almost gelatinous" plain, then climbs **~45 m** up the slope. A hydraulic leak coats the viewport; the manipulator fails; he loses **all starboard thrusters** ("just spinning in a circle"). He recovers one partial sediment sample, ~50 mL of "muddy seawater". | [C] [EJ-IMPOSSIBLE], [NG-LUNAR], [NG-LEAK] |
| ~10:26 to ~10:50 | Drops weights; starts ascent. Bottom time is **2 h 34 min** [EJ-IMPOSSIBLE], [WP-CD] or "about three hours" [NG-LEAK], [AAS]. Allen's tweets put the start at ~00:50 UTC (10:50 ChST) [COM-SVG]. "We took off so fast… the whole thing was just shaking." | [U] |
| **~12:00 noon** | **Surfaces**. Ascent **~70 min** [NG-LEAK], [NG-RET] vs **90 min** [EJ-IMPOSSIBLE], [WP-CD]; Allen's tweets suggest ~67 min. All of these fit a noon surfacing. Allen's helicopter spots the sub, which is then craned aboard. | [C] noon; [U] ascent length |
| Total | "seven-hour" dive operation | [C] [AP], [AAS] |

### Descent-rate model
Figures marked [I] are my arithmetic from the sourced times and depths above.
- Average over the whole descent: 10,898 m ÷ 156 min ≈ **70 m/min (2.3 kn)**. [I]
- Pre-dive estimates: ~150 m/min, ~5 kn, ~90 min. [C] [DSC-EXP], [NG-DESC]
- Segment rates [I]:
  - 0–1,219 m: ~122 m/min
  - 1,219–4,511 m: ~73 m/min
  - 4,511–10,898 m: ~63 m/min, ending at ~1 m/s (2 kn) below 9.75 km
- On the 8 km dive Cameron reported the same pattern: 4.5 kn at the start, falling to ~1.5 kn near the bottom; he then dumped shot to trim neutral and "drove the final 100m down on thrust". [C] [CAM-EMAIL]
- A bottom-detect alert comes at ~120 m altitude. [C] [DSC-EXP]
- Ascent speeds (8 km dive): 5.7 kn, slowing to 4.8 kn near the top; ~5 kn average. Pre-dive claim: ">7 knots". [C] [CAM-EMAIL], [DSC-EXP]
- The sub spins slowly on the way down and rises on a helix. [C]
- Official depth-vs-time charts made from the sub's own CTD exist on Commons (sec. 6).

### Depth figures and uncertainty
- 10,898 m (35,756 ft): Cameron's reading at touchdown. [C]
- **10,908 m (35,787 ft)**: recalculated maximum, used by WHOI and in Gallo et al. 2015. [C] [EJ-IMPOSSIBLE editor's note], [WHOI], [GALLO]
- Other measurements of the same basin, for context [C] [WP-CD]:
  - Kaikō 10,911 m (1995)
  - Nereus 10,902 m (2009)
  - Limiting Factor 10,925 ± 4 m (2019)
  - Greenaway et al. 2021 sonar estimate: deepest point 10,935 ± 6 m
- Expect a spread of roughly ±10–30 m between methods.

### What he saw
- "It was bleak… It looked like the moon." "Very lunar, very isolated." "Completely desolate" is the usual paraphrase. [C] [NG-LEAK], [NG-LUNAR]
- "I didn't see a fish"; "the only free swimmers I saw were small amphipods", none longer than ~2.5 cm. "The bottom was completely featureless", unlike the track-covered "eggshell" floor of the New Britain Trench. [C] [NG-LUNAR]
- **Video analysis later found more**: the Challenger Deep community seen on this dive was "**elpidiid holothurians** [sea cucumbers], **amphipods**, and **xenophyophores**", including "an abundant population of elpidiid holothurians". It was the deepest sea cucumber ever observed. No fish. [C] [GALLO], [DSC-NEXT]
- Model the floor as flat, tan, very fine sediment that lifts like smoke at the slightest thrust (as Cameron described at 8 km: "silken veils… tendrils like ectoplasm"), with sparse small white holothurians, tiny amphipods and xenophyophores. [C] description; [I] that the 8 km description carries over

### Light, visibility and environment
- Seeing range: ~30 m by the LED panel; 21 m was the practical visibility on the 8 km dive. [C] [DSC-SYS], [EJ-RECORD]
- On this dive a hydraulic-oil film coated the viewport late in the bottom time. [C]
- Water temperature:
  - Cameron: "36 °F [2.2 °C]" soon after leaving the surface (loose wording). [C] [NG-LUNAR]
  - Kaikō's in-situ measurement at 10,897 m: **2.6 °C**, salinity 34.7, **1,113 bar**. [C] [WP-CD]
- Pressure: "eight tons per square inch", about 1,000 atmospheres (~1,090–1,110 bar). [C] [DSC-MT]
- Cameron at the press conference: "I felt as if, in the space of one day, I'd gone to another planet and come back." [C]

### Surfacing and recovery sequence
[C] [DSC-EXP], [DSC-SAFETY], [EJ-POSTDIVE]
1. The float bag deploys at ~200 m.
2. The strobe comes on ~9 m below the surface.
3. The sub breaks the surface ("splash-up"), dips and settles upright.
4. Divers go in from a small boat or RHIB and attach float bags. The airbags lay the sub horizontal, hatch up.
5. The ship closes in using its thrusters. A diver attaches the crane hook to the top; tag lines are tensioned.
6. The sub is lifted over the bulwark into the cradle, and "four thick steel arms" lock it in.
7. Samples are taken out first. The hatch is then opened with the davit and hand winch, and the pilot climbs out.

Cameron came out to greetings from Don Walsh, holding a NatGeo flag. [C] [EJ-LAUNCHPHOTOS]

### Depth markers for a descent display
| Depth | Marker | Source |
|---|---|---|
| 0–200 m | Sunlight (euphotic) zone | [C] [NOAA] |
| 200–1,000 m | Twilight (dysphotic) zone; no significant light below 1,000 m | [C] [NOAA] |
| 1,000–4,000 m | Midnight (bathypelagic) zone | [C] [NOAA] |
| 3,810 m (12,500 ft) | *Titanic* | [C] [EJ-RECORD] |
| ~3,960 m (13,000 ft) | "Abyssal zone, where… bioluminescent creatures glow" (expedition's own marker) | [C] [DSC-EXP] |
| 4,000–6,000 m | Abyss (abyssopelagic); abyssal plains | [C] [NOAA] |
| 4,877 m (16,000 ft) | *Bismarck* | [C] [EJ-RECORD] |
| 6,000 m+ | Hadal zone (NOAA: 6,000 m; NatGeo: "below 20,000 ft") | [C] [NOAA], [NG-RET] |
| 6,096 m (20,000 ft) | Maximum working depth of the Mir subs | [C] [EJ-RECORD] |
| 8,221 m | DEEPSEA CHALLENGER's New Britain Trench dive, 7 Mar 2012 | [C] [CAM-EMAIL] |
| 8,849 m | Height of Everest (Allen's "deeper than everest" tweet at 9.8 km) | [C] [AP]; Everest's height is general knowledge |
| 10,898 / 10,908 m | Cameron's touchdown / recalculated maximum | [C] |
| 10,911–10,913 m (35,800 ft = 10,912 m per NatGeo) | *Trieste*, 23 Jan 1960, western basin: 4 h 48 min down, 20 min on the bottom, 3 h 15 min up | [C] [DSC-THEN], [WP-CD] |

---

## 4. Midwater life, bioluminescence and marine snow
- **No first-hand account of midwater animals on the 26 March descent was found.** [NF]
  - NatGeo's live story only *predicted* that "bioluminescent creatures likely began flickering into view" around 3,960 m. [U] [NG-DESC]
  - Cameron said that "within a minute or two I'm out of sunlight, and you're in total darkness for most of this dive". [C] [NG-LUNAR]
- Related observations on other dives:
  - New Britain Trench at 8.2 km: plate-sized jellyfish (~30 cm) resting on or swimming ~2 m above the bottom; white anemones on the rocks; many amphipods. [C] [CAM-EMAIL], [EJ-RECORD]
  - Gallo et al. report an ulmariid scyphozoan jelly at 8,233 m and jellyfish feeding behaviour. [C] [GALLO]
- Marine snow: [NF] in the sources fetched. On ascents Cameron saw "dusty flakes and small brown slabs streaming down", but that was **sediment** shed from the fairing (a "smoke trail"), not marine snow. [C] [EJ-DEEPSUB]
- Recommendation: marine snow and occasional bioluminescent flashes in the upper ~1,000–4,000 m are generic deep-sea phenomena [I]. Label them as such in the world if you include them.

---

## 5. Topside equipment for a launch/recovery set

| Item | Detail | Source |
|---|---|---|
| *Mermaid Sapphire* | ROV and diving support vessel built 2009. **63 m long, 15 m beam**, 2,070 GT, red hull, DP2, 2 × 2,575 kW Caterpillar engines. Bow and stern thrusters hold position during launch. Captain Stuart Buckle. | [C] [WP-MS], [EJ-TOUR] |
| Crane | **23-tonne knuckle-boom crane** (plus a 5 t auxiliary). Launch from the **starboard** side. Pelican hook on steel wire. About 4 minutes from cradle to sea. | [C] [WP-MS], [EJ-OCEANSWELLS], [EJ-FIRSTDIVE], [EJ-JERVIS], [EJ-SUBTAMER] |
| Sub hangar and cradle | A white hangar on the main deck that slides back. Cradle with **four thick steel arms** that swing up to lock the sub. Port-side ladder to reach the lower pod. A sphere-electronics technician works at a computer in front of the sub. | [C] [EJ-VERTIGO], [EJ-POSTDIVE], [EJ-HIVE], [EJ-PREDIVE] |
| Deck handling | Winches keep **4 tag lines** taut. Surface control officer (David Wotherspoon) wears blue coveralls and a headset; crew in hard hats. | [C] [EJ-JERVIS], [EJ-SUBTAMER] |
| Divers and boats | 2–4 divers dropped from small **black Zodiacs** or the RHIB. They release tag lines and lift bags, film the descent and attach float bags and the crane hook. One underwater cameraman worked at ~30 m depth. | [C] [EJ-FIRSTDIVE], [EJ-DEEPSUB], [EJ-RECORD] |
| *Prime RHIB* | 9–10 m (30–32 ft), 500 hp, steering console and comms console. It sat ~1.6 km ahead of the ship and drifted over the dive site as a quiet listening post, relaying voice to the ship by radio and data by wireless Ethernet. | [C] [DSC-SYS], [EJ-BARAKUDA], [EJ-IMPOSSIBLE], [AAS] |
| Acoustic comms | L-3 ELAC **UT 3000** underwater telephone (19-inch rack console) with a **WB 54** omnidirectional transducer, on both the ship and the RHIB. Also a winch-deployed **directional "dunking" transducer** lowered ~100 m to get away from the ship's DP thruster noise. A PC runs MASQ (email-style data client). A **Hypack** navigation PC plots range rings. Voice takes ~7 s one way from 11 km, ~15 s round-trip echo. *Octopus* listened in on a UT 2200. On the sub: 2 GPM 300 modems (primary voice/data; independent backup driving the strobe and emergency weight release). Range of one system: 30 km. | [C] [AAS], [DSC-SYS] |
| Comms room | A small dark room on the ship's bridge with **five computer screens** and "a hefty black console". It showed dive clock, depth, speed, temperature, O₂ and CO₂. Staff: life support (John Garvin), comms (Paul Roberts, Tim Bulman); Suzy Amis Cameron also present. | [C] [EJ-IMPOSSIBLE], [AAS] |
| Other | ROV room with video screens. Ship's **2-ton yellow SMD Quasar ROV**. Two "phone-booth" landers ("Mike" and "Andrew"), ~3–4 m tall, standing on deck. Seven-person film crew editing room. | [C] [EJ-MASTERBUILDER], [EJ-DEEPSUB], [WP-MS], [DSC-EQUIP], [NG-PICS], [EJ-TEAM] |
| After surfacing | VHF marine radio to the crew | [C] [DSC-SYS] |

---

## 6. Wikimedia Commons ("Category:Deepsea Challenger") — titles and licences only, not downloaded

Real vehicle, photographed at **Woods Hole, 8 Aug 2014**, by User:Z22. All **CC BY-SA 4.0**:
- File:Deepsea Challenger Panorama.jpg: whole sub lying horizontal, top at left. Best side view.
- File:Deepsea 챌린저의 파노라마 사진입니다. 잠수함의 왼쪽 위 부분입니다.jpg: smaller copy of the panorama.
- File:Deepsea Challenger Top.jpg: top locator/lighting package.
- File:Deepsea Challenger Bottom.jpg: bottom section showing the black ballast-weight area.
- File:Deepsea Challenger Batteries.jpg: side battery array.
- File:Deepsea Challenger Thruster.jpg: one thruster.
- File:Deepsea Challenger Pilot Sphere.jpg, ...Pilot Sphere Hatch.JPG, ...Pilot Sphere Interior.jpg: a **pilot-sphere model/simulator**, not the real sphere. Useful for the interior layout and seat.

Other photo:
- File:Deepsea Challenger - Cité de la Mer-7935.jpg: Raimond Spekking, CC BY-SA 4.0, Cherbourg, 27 Dec 2021. Whether this is the real sub or a replica is [U]; check before using it as evidence.

Drawings (CC BY-SA 3.0). The author says "there's no real side-view… width may be inaccurate", so do not treat these as measured:
- File:Deepsea challenger deep-diving submersible DVC1.svg (Zuckerberg)
- File:DVC1 Deepsea Challenger ger.svg (German)
- File:Deepsea challenger sub ZH.svg (Chinese)

Charts:
- File:Deepseachallenger descent chart.jpg and File:Deepseachallenger ascent chart.jpg: Gdogh, CC BY-SA 4.0. **Made from the sub's own CTD pressure data by the expedition's Science Coordinator.** The best source for the descent/ascent curve.
- File:DeepSea Challenger descent graph-2.svg / ascent graph-2.svg: DeepYogurt, CC BY-SA 3.0 (descent graph also GFDL). Based on Paul Allen's tweets.

---

## 7. Sources (fetched 25 Dec 2026)
deepseachallenge.com pages were read through the Wayback Machine (2012–2013 captures).

**NatGeo DEEPSEA CHALLENGE site**
- **DSC-SYS**: deepseachallenge.com/the-sub/systems-technology/
- **DSC-FACTS**: /the-sub/sub-facts/
- **DSC-SPHERE**: /the-sub/pilot-sphere/
- **DSC-EQUIP**: /the-sub/equipment/
- **DSC-SAFETY**: /the-sub/safety/
- **DSC-THEN**: /the-sub/then-and-now/
- **DSC-EXP**: /the-expedition/the-experience/
- **DSC-MT**: /the-expedition/mariana-trench/
- **DSC-NEXT**: /the-expedition/whats-next
- **DSC-NEWS24**: /latest-news/mariana-trench-mission-this-weekend/
- **CAM-EMAIL**: /latest-news/cameron-to-walsh-on-record-8k-dive-youd-have-loved-it/ (Cameron's own email of 7 Mar 2012)

**Expedition journal** (Dr Joe MacInnis), deepseachallenge.com/expedition-journal/…
- **EJ-IMPOSSIBLE**: we-just-did-the-impossible
- **EJ-RECORD**: record-breaking-dive
- **EJ-POSTDIVE**: post-dive-truths-revealed
- **EJ-PREDIVE**: pre-dive-check-list
- **EJ-SYD**: first-dive-in-sydney-naval-yard
- **EJ-FIRSTDIVE**: deep-challenger-makes-her-first-dive
- **EJ-DEEPSUB**: weve-got-a-deep-diving-sub
- **EJ-JERVIS**: launch-and-recovery-trials-in-jervis-bay
- **EJ-SUBTAMER**: sub-tamer
- **EJ-CHECKLIST**: the-checklist-guru
- **EJ-MASTERBUILDER** (also cited as **MB**): the-master-builder
- **EJ-OCEANSWELLS**: ocean-swells
- **EJ-VERTIGO**: an-adventure-in-vertigo
- **EJ-TOUR**: a-cautionary-tour-of-the-mermaid-sapphire
- **EJ-ROUTE**: on-route-to-challenger-deep
- **EJ-BARAKUDA**: on-board-the-ss-barakuda-steaming-to-ulithi-atoll
- **EJ-HIVE**: a-hive-of-work
- **EJ-TEAM**: team-genius
- **EJ-LAUNCHPHOTOS**: launch-photos

**NatGeo News**, news.nationalgeographic.com/news/2012/03/… (Wayback)
- **NG-DESC**: 120325-james-cameron-mariana-trench-dive-deepest-science-sub-descent
- **NG-BOTTOM**: 120325-…-challenger-deep-deepest-science-sub
- **NG-RET**: 120325-…-challenger-deepest-returns-science-sub
- **NG-LEAK**: 120326-…-fluid-leak-fish-science-sub
- **NG-LUNAR**: 120326-…-challenger-deepest-lunar-sub-science
- **NG-PICS**: pictures/120308-james-cameron-deepest-mariana-trench-challenger-science-sub

**Technical and scientific**
- **AAS**: Roberts, Andronis & Ghiotto (L-3 Nautronix), "Voices from the deep – Acoustic communication with a submarine at the bottom of the Mariana Trench", Proc. Acoustics 2012 Fremantle (peer reviewed). https://www.acoustics.asn.au/conference_proceedings/AAS2012/papers/p107.pdf
- **CFD**: Phil Durbin (Finite Elements, the sub's structural engineers), "The untold CFD story of James Cameron's Deepsea Challenger", LEAP CFD blog. computationalfluiddynamics.com.au (Wayback)
- **GALLO**: Gallo, Cameron, Hardy, Fryer, Bartlett & Levin 2015, *Deep-Sea Research I* 99:119–133, doi:10.1016/j.dsr.2014.12.012. Abstract only, via OpenAlex/Semantic Scholar; open access under CC BY-NC-ND but the full text was blocked to my fetcher.
- Not read: Hardy et al. 2013, "Hadal landers: the DEEPSEA CHALLENGE ocean trench free vehicles", OCEANS 2013, doi:10.23919/oceans.2013.6741368 (paywalled).

**Other**
- **WHOI**: WHOI news release, 26 Mar 2013 (Wayback)
- **AP**: NBC/AP, 25 Mar 2012, nbcnews.com/id/wbna46850002
- **RA-ISO**: ronallum.com Isofloat page (Wayback)
- **NOAA**: oceanservice.noaa.gov/facts/light_travel.html
- **WP-EN**: en.wikipedia "Deepsea Challenger"
- **WP-CD**: en.wikipedia "Challenger Deep"
- **WP-MS**: en.wikipedia "Mermaid Sapphire"
- **COM**: Wikimedia Commons file pages
- **COM-SVG**: description of File:DeepSea Challenger descent graph-2.svg
- Design + Industry portfolio page (design-industry.com.au): the interior designers; it adds fire-proofing, condensation management and "cockpit must shrink at depth".

## 8. Still to check by eye in the CC BY-SA Woods Hole photos
1. Body width and fore-aft depth (scale from the 7.3 m length or the 1.22 m sphere).
2. LED panel height, position and LED count.
3. Positions of the 12 thrusters.
4. Where the fins are.
5. Lettering and logos.
6. Boom hinge points.
7. The black weight carriages and slide rails.
8. How much of the sub stands above the waterline (needs a surface photo, e.g. NatGeo/Mark Thiessen; check rights).
