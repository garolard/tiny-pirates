# pirates: status

**Goal and Done condition**: DESIGN.md "Done for this version": an endless sloop-vs-fleet game on a living pixel-art sea.

**Done** (item, its files)
- Twelve crossing waves drive the sea and ship motion in game/waves.js and picture/sea.js. The swell view in shots.json frames open water.
- Archipelago (large, medium, small islands and an atoll) in game/archipelago.js and picture/islands.js; sea chart (M) in game/map.js.
- The camera streams island and harbor meshes and sizes the water grid. Check `engine.describe().perf.stream` for loaded and queued counts. The chart and collision data cover the whole world.
- Solid shores, harbor and coastal batteries in game/coast.js, game/cannons.js, picture/islands.js, picture/harbor.js and picture/batteries.js. The harbor and redoubt views in shots.json frame both types of fortification.
- Calendar, weather, cloud shadows, mist, rain, wind-driven waves and lightning in main.js, game/waves.js, picture/daylight.js, picture/lightning.js and picture/sea.js. The dusk, night, storm and mist views are in shots.json.
- Dusk lamps, rotating beacon, sea ambience, harbor wildlife, rolling thunder, timber creaks and combat audio in picture/beacon.js, picture/shipModel.js and game/sound.js
- Wind shifts independently of weather fronts. Sailing speed, sky trails and the HUD arrow share its direction in game/wind.js, picture/wind.js and game/hud.js. World-anchored rain in picture/rain.js.
- Voxel ships, lights, posterize: picture/
- Endless fleet (up to five, reinforced), random safe-port start and patrol loops in game/battle.js; pursuit, disengagement and saved orders in game/bots.js.
- Ships, cannons, player helm + aim, battle, fx, HUD: game/*.js, wired in main.js
- Floating loot (flotsam, wreck spills, jettison) in game/loot.js and picture/lootModel.js; the 20-ton hold, repairs and the I ship window in game/hold.js and content/items.js.
- Four safe ports with markets, shipwrights, buoyed anchorages and safe waters in game/ports.js and picture/ports.js; the port view is in shots.json.

**Live**: https://pirates.devs4fun.com (Cloudflare Worker `tiny-pirates`, static assets from dist/; `npm run deploy` builds and deploys). `/api/*` runs worker/index.js, reserved for online play.

**Verified** (command, result)
- `npx threedog check`: passed, 0 warnings.
- `npx threedog test` passed 140 checks, including mesh release, return trips and water coverage after resizing (tests/specs/map.mjs).
- At 1280×720 in local Chromium, the title loaded 7 of 57 islands. Island geometry buffers fell from 121.6 MiB to 6.9 MiB.
- Aim preview, wakes and splashes checked visually.

**Open problems**
- The reported blank world in Windows Chrome and Android Opera still needs verification on those devices. Local Chromium rendered with both WebGPU and WebGL2.
- Sinking tests use direct damage. No scripted sinking via mouse aiming yet.

**Decisions not to overturn**
- One wave function for ships and shader (game/waves.js): changing one side alone desyncs ships from the water.
- Enemy balls pass over allies; allies bump without ram damage (bots otherwise sank each other).

**Next**
0. Online shared sea with full PvP: DESIGN.md "Next version", phases in docs/design/online.md (start with the phase 0 Durable Object spike). 1. Jetty colliders (ships pass through it now). 2. Something to spend gold on beyond repairs (upgrades, crew). 3. Bots that use the wind. 4. Ammo types (chain, grape).
