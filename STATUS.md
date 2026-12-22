# pirates: status

**Goal and Done condition**: DESIGN.md "Done for this version": an endless sloop-vs-fleet game on a living pixel-art sea.

**Done** (item, its files)
- Twelve crossing waves drive the sea and ship motion in sim/waves.js and picture/sea.js. The swell view in shots.json frames open water.
- Archipelago (large, medium, small islands and an atoll) in sim/archipelago.js and picture/islands.js; sea chart (M) in game/map.js.
- The camera streams island and harbor meshes and sizes the water grid. Check `engine.describe().perf.stream` for loaded and queued counts. The chart and collision data cover the whole world.
- Solid shores, harbor and coastal batteries in sim/coast.js, sim/cannons.js, picture/islands.js, picture/harbor.js and picture/batteries.js. The harbor and redoubt views in shots.json frame both types of fortification.
- Calendar, weather, cloud shadows, mist, rain, wind-driven waves and lightning in main.js, sim/waves.js, picture/daylight.js, picture/lightning.js and picture/sea.js. The dusk, night, storm and mist views are in shots.json.
- Dusk lamps, rotating beacon, sea ambience, harbor wildlife, rolling thunder, timber creaks and combat audio in picture/beacon.js, picture/shipModel.js and game/sound.js
- Wind shifts independently of weather fronts. Sailing speed, sky trails and the HUD arrow share its direction in sim/wind.js, game/wind.js, picture/wind.js and game/hud.js. World-anchored rain in picture/rain.js.
- Voxel ships, lights, posterize: picture/
- Endless fleet (up to five, reinforced), random safe-port start and patrol loops in sim/battle.js; pursuit, disengagement and saved orders in sim/bots.js.
- Ships, cannons, player helm + aim, battle, fx, HUD: the sea's rules in sim/ (no engine, no drawing; game/sea.js runs it on the engine), the picture, sound and input in game/*.js, wired in main.js
- Floating loot (flotsam, wreck spills, jettison) in sim/loot.js, game/loot.js and picture/lootModel.js; the 20-ton hold, repairs and the I ship window in sim/hold.js, game/hold.js and content/items.js.
- Three ship classes sold by the shipwrights (docs/design/classes.md): sim/hulls.js CLASSES, sim/ports.js.
- The Cluckerbuss and the Hellmouth, weapons the ports' armories sell (docs/design/weapons.md): sim/weapons.js, sim/cannons.js, game/cannons.js, picture/henModel.js.
- Four safe ports with markets, shipwrights, buoyed anchorages and safe waters in sim/ports.js, game/ports.js and picture/ports.js; the port view is in shots.json.

**Live**: https://pirates.devs4fun.com (Cloudflare Worker `tiny-pirates`, static assets from dist/; `npm run deploy` builds and deploys). `/api/*` runs worker/index.js; `/api/sea` (worker/sea.js + worker/room.js) is the shared sea; the live game is online only.

**Verified** (command, result)
- `npx threedog check`: passed; one warning (DESIGN.md over 12 KB).
- `npx threedog test` passed 166 checks against the in-page sea (game/local-sea.js), including mesh release, return trips and water coverage after resizing (tests/specs/map.mjs); sim/land.js matches the engine colliders (tests/specs/land.mjs).
- `npm run test:sim` (Node): 50 pass (sim, room, trade, persist, weapons, classes). An older captains table upgrades itself (local wrangler). Local wrangler checks of the shared sea (load, duel, trade, deploy restart, grace): docs/design/online-handoff.md "Verified".
- Aim preview, wakes, splashes checked visually.
- Sea shader cost (picture/sea.js, M5, 1600x900): 5.2 to 1.23 ms per frame; smooth on iPhone 15 Pro (user). Intel laptops not checked.

**Open problems**
- The reported blank world in Windows Chrome and Android Opera still needs verification on those devices. Local Chromium rendered with both WebGPU and WebGL2.
- Sinking tests use direct damage. No scripted sinking via mouse aiming yet.

**Decisions not to overturn**
- One wave function for ships and shader (sim/waves.js): changing one side alone desyncs ships from the water.
- Enemy balls pass over allies; allies bump without ram damage (bots otherwise sank each other).

**Next**
0. Online shared sea with full PvP: DESIGN.md "Next version", phases in docs/design/online.md. Phases 0-6 done and deployed; production checks: docs/design/online-handoff.md. 1. Jetty colliders (ships pass through it now). 2. More to buy: three ships and two weapons so far (sails, crew next). 3. Bots that use the wind. 4. Ammo types (chain, grape).
