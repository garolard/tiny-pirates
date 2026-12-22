# Tiny Pirates: design

<!-- Keep under 12 KB. Put details in docs/design/<system>.md.
     Update with gameplay and run npm run map. -->

**Pitch**: captain one sloop on a living pixel-art sea and fight a never-ending enemy fleet with broadsides, timing shots against the swell (inspired by the sea battles of classic pirate games, all original art and code).

**For whom**: anyone who wants a short, readable naval duel: steer, line up a broadside, watch it land.

**Not doing**: tacking limits or no-go zones (wind only trims top speed) · boarding / melee · port management, stock that runs out, discovery or fog on the chart · ammo types.

**Done for this version**: one sloop against up to five enemy ships on an open archipelago 880 m across, with no victory or fixed ending; Start asks the captain's name and wakes at a safe port; WASD helm, E anchor, M sea chart, I ship window (ship state and hold), hold/release mouse broadsides with a preview; floating loot to haul aboard; four safe ports to trade and repair at; waves move every hull and shot; sunk means respawn, no game over; shot-checked in landscape.

**Core loop**: ride the wind to explore (hauling in flotsam) or intercept a patrol → turn to bring a side to bear → hold mouse to aim (arc + landing rings accounting for gun stagger and the moving surface) → release a staggered broadside → turn the other side toward the enemy or pull away to escape → sail through the wreck's cargo; patch the hull with planks → anchor at a safe port to sell cargo, buy goods to carry elsewhere and pay for repairs.

**Why this version**: the archipelago gives the captain room to choose when to fight.

**Pillars**
- The sea is alive: waves lift, tilt and push every ship and decide where balls splash.
- Controls stay simple: WASD, E, one mouse button.
- Pixel-art voxel look: low-res render, hard pixels, no AO/bloom smear.

## Next version: online shared sea (full PvP)
Plan, decisions and phases: docs/design/online.md.
- **Done when**: up to 25 captains sail one always-on sea at pirates.devs4fun.com and can sink enemy ships and each other; the server owns the world and every captain's gold and hold; a captain returns with the same state; nothing pauses the sea.
- **How**: one Cloudflare Durable Object runs a renderer-free `sim/` at 30 Hz, shared with the browser; the threedog engine stays client-only (its `net()` is browser-hosted co-op without prediction). Own sloop predicted, others interpolated, hits decided only on the server.
- **Online only (user's call, 2026-12-22)**: no solo mode, no Continue, no saves; the server keeps the captain, the browser the name. The dev server and test builds sail the server's room inside the page (game/local-sea.js).
- **PvP rules (picked, not asked)**: no firing or damage in safe waters; a 60 s spawn shield; a captain wakes at a port with no rival within 160 m, else the least watched one (user's call); a sunk captain spills the whole hold and half the gold; a disconnect leaves the sloop 30 s at sea; the fleet grows with captains online up to 8 (user's cap).
- **Budget**: Workers Free plan. One object awake all day uses ~85% of the free duration; inputs are sent only on change (≤1 per second per captain on average) to stay under the free requests, with a guard that refuses new joins near the daily cap.

## Loved / Not for this game
<!-- Add one line per user reaction to a shot. -->
- Loved: pseudo-3D voxel ships and pixel seas. Swell height and aim must remain readable over shoals and deep water.
- Visual pass (picked, not asked): navy and brass panels, outlined gold splash predictions and crosses for land impacts, teal wave faces and broken ridge foam.
- Wave volume (picked, not asked): steepen optical normals at crests, shade lee faces, reflect the sky and refract seabed detail while retaining the shared displacement. Wind ripples break the reflections into small glints over blue channels and mint shoals.
- Title (picked, not asked): original pixel lettering and crossed blades over a live view of a medium island's south beach. The sloop here is scenery.

## Picture and controls
<!-- Intent line terms:
     bright, dark, high-contrast, low-contrast, saturated, muted, strong-light,
     dark-nights, bright-nights, no-glare, no-pitch-black. -->
Picture intent (optional): saturated, dark-nights

| Item | Choice | Options (engine name) |
|---|---|---|
| Reference images | references/ (pixel-art top-down sea, turquoise shallows, voxel-ish ships) | 1-3 images or games whose picture to aim for (art/reference/) |
| Style | pixel art at pixelSize 2, canvas style nudge on iOS, tilted orthographic camera (pitch 0.85), posterize 20 levels (picked, not asked) | the game's own picture/ folder (neutral baseline in picture/index.js) |
| Ground shading | TSL sea with voxel islands (beach terraces, grass plateau, hills, palm groves, rocks); lagoon shallows follow every coast from a baked coast-distance field | smooth · texture (color map, clean color borders) · flat (one color per triangle, faceted) — `engine.gfx.terrain.material` · own three.js material / shader on the terrain mesh |
| Character body | voxel ships with curved yards, marked sails, lanterns and projecting cannon barrels (picked, not asked) in picture/shipModel.js | placeholder capsule (prototype only, not a finished picture) · procedural asset · own GLB from Blender — `{ model }` |
| Asset sources | all generated in code; no third-party assets | per kind (ground and terrain textures, vegetation, characters, props and buildings, effects, sounds): you make or specify · you provide (anything you choose, from anywhere) · generated (procedural code or tools, you confirm) · mix. The AI recommends with reasons; it does not pick an asset library or someone else's style on its own |
| Materials and palette | lambert, vertex-colored voxels; palette in picture/palette.js (picked, not asked) | colors per material, lambert (matte) · toon (banded) · standard (PBR) · unlit · own three.js material / shader (`new THREE.*Material`, a node material with TSL, recipe 22) — `picture/` |
| Sky and time of day | A 144-second day starts at 14:00. Stern lanterns, pier lights and harbor windows light up at dusk and fade after sunrise (picked, not asked). | fixed time or day/night cycle, sky colors, fog — `picture/` reading the signals (recipe 21), `scene.fog`, sky presets · own three.js sky (`engine.gfx.sky.replace(mySky)`) |
| Lighting and shadows | warm sun + sky/sea hemisphere fill, hard shadows on water and short inverse-square muzzle flashes cooling to ember orange. Waves reflect the shore guns and a lighthouse beam sweeps the harbor at night (picked, not asked). | sun strength and color, shadow type and softness — `picture/` (recipe 21), `engine.gfx.shadows`, `engine.gfx.sky.environment` · plain three.js lights |
| Post effects | posterize only (no AO, no bloom) | none · bloom · outline · ao · color grading — `engine.gfx.post.add` · own TSL effect (`engine.gfx.post.add({ name, slot, node })`, recipe 22) |
| Camera and controls | followRig, ortho pixelSnap 8 art px/m for a wider broadside view (picked, not asked), looks a little ahead of the bow; W/S sails, A/D rudder, E anchor, LMB hold aim / release fire. Touch: helm and fire sticks, three buttons | follow (pointer lock or drag) · first person · top-down / rts · fixed · own camera and controls (recipe 07, sections 6-7) |

## Systems
| System | One line | Detail |
|---|---|---|
| Weather | Clear skies, cloud, mist, rain and storms. Short, translucent rain streaks fall at fixed world points and leave faint rings on the moving sea, so they never slide with the camera. Weather is selected every 90–150 seconds, with a 30-second transition and at least a minute of steady conditions. Sheet lightning precedes thunder, with flashes disabled for reduced motion. The server picks the fronts; every captain sees the same sky. | main.js, picture/daylight.js |
| Whirlpool | A rare battle event (user's call: island-sized, ten seconds, no damage). It drags every hull, anchored too, round a ring 11 m from the eye so broadsides face each other; ramming does no harm inside. The server opens one by a random captain, between two ships when two are close, after 2-4 min of sailing and then every 4-7 min, never near a safe port or land (picked, not asked). Violent on purpose (user's call): the sea caves into a 6.5 m funnel with a heaped lip and spiral ridges that hulls, balls, loot and foam ride (`whirlHeight` and its TSL twin: change both), dark water, torn foam, spray, view shake (off for reduced motion), thunder and a roar, a chart mark and a HUD line (numbers picked, not asked). `?whirl` in-page opens them often. | sim/whirlpool.js, game/whirlpool.js, picture/sea.js |
| Wind | Even in steady weather the wind shifts every 25–40 seconds. Each shift turns 60–120° either way at 8° per second (picked, not asked). A new front also triggers a shift. Weather sets strength. Every ship gains or loses up to 20–41% top speed with or against the wind, with no change on a beam reach. White ribbons curl downwind, rain leans with the wind, cloud shadows follow it and the HUD arrow shows fair / abeam / head. The server's wind; the browser follows it. | sim/wind.js, game/wind.js, picture/wind.js, game/hud.js |
| Waves | Twelve crossing waves with different lengths and speeds build uneven crests that break up as they travel. Fine ripples bend the reflections. Typical height and slope stay near the original values, with up to 45% more height in storms (picked, not asked). Ships, cannon aim, impacts, rain and the visible surface share one wave sum. | sim/waves.js, picture/sea.js |
| Archipelago | The seed fixes 6 large islands (including a navigable atoll), 15 medium and 36 small, mostly grouped with channels at least 13 m wide. Their circles stay live for collisions, bots, guns and the chart. Past 440 m the water darkens and a current turns ships back (picked, not asked). | sim/archipelago.js, sim/coast.js, sim/land.js |
| Rendering | Cut to the sloop on start. Fit the sea grid to the view and stream nearby islands and harbor. Preload 16 m beyond the view on low graphics or ≤4 GB reported memory, 32 m otherwise (picked, not asked). | picture/islands.js, picture/sea.js |
| Loot | Barrels, crates and chests float on the shared wave sum, drift downwind and ring themselves with foam. 18 seeded pieces float in the channels on a new game (one dead ahead of the sloop); a sunk brig spills a pay chest (40–70 gold) and two crates, the galleon 160–240 gold and three. Sailing within 1.3 m of the hull runs op `loot.take`; what does not fit stays afloat. Server-owned; the browser sees pieces within 160 m. | sim/loot.js, game/loot.js, picture/lootModel.js |
| Hold | The player's bag (engine inventory) holds 20 tons; doubloons weigh nothing, every other piece one ton. Items: doubloons, timber planks (use: +20 hull, op `ship.repair`), rum, spices, silk, each with a doubloon value. I opens the ship window (the sea sails on): class, hull and condition, top speed lost to damage, sails, anchor, wind, both broadsides; the hold with Repair and Throw (op `hold.jettison`, astern, not re-taken until clear). HUD shows gold and tons; pickups toast (picked, not asked). | sim/hold.js, game/hold.js, content/items.js, game/hud.js |
| Ports | Four friendly trading posts on outer islands (Palmetto Landing W, Gull Rock S, Cinder Bay N, Driftwood Cove E), each a stilted hut in its flag color with a jetty and a ring of 10 buoys (14 m) on the waves. Dropping anchor inside the ring opens the commerce screen (T reopens it): sell any cargo at 0.8× and buy what the port stocks at 1.2× of base price × its factor (0.7–1.35), so goods carried from a cheap port sell dear at another; its shipwright patches hull for 1–3 doubloons a point. Within 42 m enemy captains break off and hold fire. Ops `port.sell`, `port.buy`, `port.repair`, `port.fit`, `port.ship`. Unlimited stock, fixed prices; ships pass through the jetty (picked, not asked). | sim/ports.js, game/ports.js, picture/ports.js, game/hud.js, game/map.js |
| Sea chart | M toggles a pixel chart over the view: every island, the harbor, shore batteries, the safe ports by name, the sea's edge and the sloop live as a gold arrow. It does not pause and shows no enemies (picked, not asked). | game/map.js |
| Coast | A lighthouse, warehouses and twin piers mark the eastern harbor (picked, not asked). Hulls slide on the shore. Grounding stops forward motion without damage (picked, not asked). | sim/coast.js, picture/harbor.js |
| Shore guns | Two red-flagged bastions at the harbor entrance, and eight more on two large and four medium islands, facing open water; most islands are unarmed. Fixed hazards fire at the sloop within 38 m, with a six-second reload. | picture/batteries.js, sim/coast.js, sim/cannons.js |
| Ships | Sail/rudder/anchor motion, buoyancy springs, slope drift, collisions, sinking | sim/ships.js, sim/hulls.js, game/ships.js |
| Cannons | Broadside solution (`plan`), op `ship.fire`, staggered guns, roll changes elevation, balls hit/splash | sim/cannons.js, game/cannons.js |
| Player | Helm keys, op `ship.anchor`, mouse aim preview | game/player.js |
| Ship classes | A port's shipwright sells the next bigger ship: Sloop, Brigantine (500), Galleon (2000), one more gun a side each; sunk, back to the sloop (user's call). Numbers picked, not asked: docs/design/classes.md. | sim/hulls.js, sim/ports.js |
| Weapons | A port's armory sells two weapons (user's call: bought with gold, replaces the cannons, lost when the ship sinks). The Cluckerbuss fires hens. The Hellmouth spits fire: closest range, slowest reload, deadliest, burns over time (user's call). Names, numbers and price picked, not asked: docs/design/weapons.md. | sim/weapons.js, sim/ports.js, picture/henModel.js |
| Bots | Enemies sail one of eight patrol loops round the archipelago at one-third sail. Each captain gives chase within 58 m, closes at 85% sail and resumes the interrupted route beyond 76 m (picked, not asked). In combat they circle at preferred range, avoid shooting through land and lead with errors from distance and roll. | sim/bots.js, sim/routes.js |
| Battle | No victory: up to five enemies (brigs, one galleon). A sunk one leaves the sea once under, and 30 s later another puts to sea on a random loop, at least 150 m from the sloop and outside safe waters. A new game moors the sloop, anchored, in a random safe port. A sunk sloop (7 s going under) wakes moored at a random safe port: half hull, no gold, empty hold. Describe `battle` (picked, not asked: delay, distance). | sim/battle.js, game/sea.js |
| Sound | Synthesized wind, rain, water, harbor birds by day and crickets at night, timber creaks and speed-dependent bow wash through the ambience mixer, anchor chain, positional broadside and impact effects, ship bell and a short musical ending when sunk (picked, not asked) | game/sound.js |
| FX / HUD | Voxel foam, splashes, smoke, splinters; DOM HUD with pixel weather icons, ship clock, exact sail trim and key hints, with offscreen ranges (picked, not asked) | game/fx.js, game/hud.js |

