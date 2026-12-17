# pirates: status

**Goal and Done condition**: DESIGN.md "Done for this version": a playable sloop-vs-squadron battle on a living pixel-art sea.

**Done** (item, its files)
- Sea with shared wave function: game/waves.js, picture/sea.js
- Voxel ships, lights, posterize: picture/
- Ships, cannons, player helm + aim, bots, battle, fx, HUD: game/*.js, wired in main.js

**Verified** (command, result)
- `npx threedog check`: passed, 0 warnings.
- `npx threedog verify anchor`: PASS (E stops the ship; E again releases).
- `npx threedog verify lose`: PASS (a passive player is sunk; battle.over = lost).
- Victory banner, aim preview, wakes, splashes: seen in live screenshots (not scripted).

**Open problems**
- No scripted win scenario (scenario files cannot aim the mouse; needs a `js --file` test running `ship.fire`).

**Decisions not to overturn**
- One wave function for ships and shader (game/waves.js): changing one side alone desyncs ships from the water.
- Enemy balls pass over allies; allies bump without ram damage (bots otherwise sank each other).

**Next**
1. Wind direction and points of sail. 2. Islands/reefs with collision. 3. Sound (cannons, sea ambience). 4. Ammo types (chain, grape).
