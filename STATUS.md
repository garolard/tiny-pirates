# pirates: status

**Goal and Done condition**: DESIGN.md "Done for this version": a playable sloop-vs-squadron battle on a living pixel-art sea.

**Done** (item, its files)
- Twelve crossing waves drive the sea and ship motion in game/waves.js and picture/sea.js. The swell view in shots.json frames open water.
- Archipelago (large, medium, small islands and an atoll) in game/archipelago.js and picture/islands.js; sea chart (M) in game/map.js.
- Solid shores, harbor and coastal batteries in game/coast.js, game/cannons.js, picture/islands.js, picture/harbor.js and picture/batteries.js. The harbor and redoubt views in shots.json frame both types of fortification.
- Calendar, weather, cloud shadows, mist, rain, wind-driven waves and lightning in main.js, game/waves.js, picture/daylight.js, picture/lightning.js and picture/sea.js. The dusk, night, storm and mist views are in shots.json.
- Dusk lamps, rotating beacon, sea ambience, harbor wildlife, rolling thunder, timber creaks and combat audio in picture/beacon.js, picture/shipModel.js and game/sound.js
- Wind shifts independently of weather fronts. Sailing speed, sky trails and the HUD arrow share its direction in game/wind.js, picture/wind.js and game/hud.js. World-anchored rain in picture/rain.js.
- Voxel ships, lights, posterize: picture/
- Patrol routes in game/battle.js and pursuit, disengagement and saved orders in game/bots.js.
- Ships, cannons, player helm + aim, battle, fx, HUD: game/*.js, wired in main.js
- Floating loot (flotsam, wreck spills, jettison) in game/loot.js and picture/lootModel.js; the 20-ton hold, repairs and the I ship window in game/hold.js and content/items.js.
- Four safe ports with markets, shipwrights, buoyed anchorages and safe waters in game/ports.js and picture/ports.js; the port view is in shots.json.

**Live**: https://pirates.devs4fun.com (Cloudflare Worker `tiny-pirates`, static assets from dist/; `npm run deploy` builds and deploys). `/api/*` runs worker/index.js, reserved for online play.

**Verified** (command, result)
- `npx threedog check`: passed, 0 warnings.
- `npx threedog verify anchor`: PASS (E stops the ship; E again releases).
- `npx threedog verify escape` passed. The sloop draws the galleon alone, escapes east and the galleon resumes its patrol.
- `npx threedog verify lose` passed. Anchoring within the galleon's reach leads to defeat.
- `npx threedog test` passed 134 checks (tests/specs/hold.mjs: flotsam pickup, wreck spill, full hold, ship window repair / throw / Esc, save; tests/specs/ports.mjs: mooring, sell / buy / repair prices and refusals, safe waters) including wave repetition, typical height and slope, patrol speed, saved pursuit, wind shifts in steady weather, chart and archipelago, weather and calendar saves, storm aim, reduced motion, thunder timing, grounding, approach to the piers, older ship positions, cover, shore gun fire, light decay and production startup.
- Battle results and replay: scripted in tests/specs/results.mjs. Aim preview, wakes and splashes checked visually.

**Open problems**
- Victory and defeat UI tests use direct damage. No scripted win via mouse aiming yet.

**Decisions not to overturn**
- One wave function for ships and shader (game/waves.js): changing one side alone desyncs ships from the water.
- Enemy balls pass over allies; allies bump without ram damage (bots otherwise sank each other).

**Next**
1. Jetty colliders (ships pass through it now). 2. Something to spend gold on beyond repairs (upgrades, crew). 3. Bots that use the wind. 4. Ammo types (chain, grape).
