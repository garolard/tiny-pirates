# Online shared sea: handoff (2026-12-21)

<!-- For whoever picks up the online work. The plan and its decisions live in docs/design/online.md; this page says where the code stands and
what is left. Delete it when phase 6 is done. -->

Branch `feat/online-sea`. Phases 0-3 are committed (`cef600e` spike + sim split, `0a7bd88` join and sail, `27ea0b8` fight). Nothing of the
shared sea is deployed: pirates.devs4fun.com still runs the single-player game. **Do not deploy until the user says so.**

## Run it
- `npm run sea` (wrangler dev on 8787) and `npm run dev` in two terminals; open `/?online`. The title reads "TINY PIRATES · SHARED SEA".
- Each browser tab is its own captain (a slot claimed in localStorage, `game/net.js` `tabSlot`). `&as=2` forces slot 2, `&lag=150` adds round
  trip, `&sea=<ws url>` points at another server. A phone joins through the dev server's Network address (vite proxies `/api` with `ws: true`).
- `GET /api/sea/stats` returns the room report (captains, enemies, sinks, today's message count).
- Checks: `npm run test:sim` (19 Node tests: sim and room), `npx threedog test` (149), `npx threedog check` (one known warning: DESIGN.md over
  12 KB). `node tests/online/load.mjs` drives 25 fake captains against wrangler.

## Where things are
| Piece | File | Notes |
|---|---|---|
| Rules of the sea | `sim/` | Shared by server and browser. `createSea(env, { fleet, shoreGuns, pvp })`; `pvp` turns on safe waters, spawn shield (`SHIELD` 60 s) and sink credit (`CREDIT` 30 s) in sim/ships.js |
| Online ops | `sim/index.js` `ONLINE_OPS` | Only `ship.anchor` and `ship.fire`. Anything else answers `notOnline` on both sides |
| Server logic | `worker/room.js` | Joins, inputs, ops, 30 Hz step, 15 Hz snapshots culled to 160 m, event forwarding (`ev` in the snapshot), free-plan guard, fleet size `fleetFor`. Pure JS, tested with fake links in tests/sim/room.test.mjs |
| Durable Object | `worker/sea.js` | Sockets, the 60 Hz timer while anyone is aboard, SQLite `usage` table for the guard. No world or captain persistence yet |
| Client | `game/net.js` | Socket, tab slots, own-ship prediction + reconciliation, interpolation of others, clock offset, ball mirroring (`sea.cannons.mirror`), kill feed, fire prediction |
| Online switch | `main.js` (`?online`), `game/sea.js` (`createSeaInEngine(engine, { online })`, `sea.connect`) | Online: no saves, no setup, no world freeze, weather auto off |
| Sea clock | `game/clock.js` `seaClock` | Waves, floats, sky and fx read it so every client sees the server's time |

## What is left

### Phase 4: trade and loot (next)
Proves: two clients race for one crate and exactly one gets it.
- **Ops to put online**: add `port.sell`, `port.buy`, `port.repair`, `ship.repair`, `hold.jettison` to `ONLINE_OPS`. Their `can`/`run` already
  take an actor and use `env.bag(actor)`; the server's bags are `sim/bag.js` in `worker/room.js` (`bags` map, dropped on leave).
- **Send the bag**: the server must send `{ t: 'bag', gold, hold }` after any change (trade, repair, loot taken, sink). The client has to show
  it in the HUD gold, the I window and the commerce screen. Today those read `engine.inventory`, which nobody fills online. Pick one owner: either
  net.js writes the server bag into the engine inventory (silent changes), or the UI reads a net-owned bag.
- **Loot to clients**: the server already runs `sim/loot.js` (enemy spills, auto `loot.take` into server bags), but no loot reaches the
  browser. Add loot to the snapshot (spawned / taken within VIEW, like `add` / `gone` for ships) and draw it with game/loot.js from that list
  instead of a local `setup()`. Start-of-sea flotsam: call `sea.loot.setup()` on the server when the sea is fresh (where the fleet is put out
  in `join`).
- **Wreck spill for captains**: sim/battle.js respawn empties a sunk captain's hold. With `pvp`, spill the whole hold as crates and half the
  gold as a chest at the wreck before emptying (docs/design/online.md "Sinking a player"). `sim/loot.js` `spill` handles only enemies now.
- **Commerce online**: the screen already stays an overlay online (main.js passes `freeze: !online` to game/ports.js). Check its buttons go
  through `engine.ops`, so they forward via `sea.connect`, and that it reads prices and gold from the server's bag.
- **Test**: in tests/sim/room.test.mjs, two captains touching one crate in the same step: exactly one bag changes. Also sell/buy/repair round
  trips through `room.message` and a refusal (`noGold`, `holdFull`).

### Phase 5: persist and wake
Proves: a captain leaves and returns with the same gold; a deploy mid-fight reconnects everyone.
- SQLite tables per docs/design/online.md "Persistence": `captains(token_hash, name, gold, hold_json, hp, sinks, last_seen)` and
  `world(key, json)`. Key captains by `captainIdOf(token)`, never the raw token. Write rates: world every 30 s and on the last leave; a captain at
  most once a minute, at once on sink, trade and leave. Keep the daily writes under 100,000.
- On join: load the captain's bag, hp and sinks. On wake: load the world, then fast-forward clock, wind, weather and bot patrols by the time
  slept (`room.resume` is where the step clock restarts now).
- Disconnect grace: `worker/room.js` `leave` (marked `// shortcut:`) removes the sloop at once. Outside safe waters keep it 30 s, anchored and
  vulnerable; inside, remove it at once. A reconnect with the same token inside the grace takes the sloop back.
- Sinks counted in `tally` live only for the room's life; store them on the captain.
- The client already reconnects after a drop (a server restart was tested). Check it after a real deploy.

### Phase 6: polish
- HUD: "Reconnecting…", "The sea is full" with a retry, ping. net.js already has `status` and `notice`; hud.js shows the notice line.
- Shot views with several captains in shots.json.
- Title: online already hides Continue and uses the save key `pirates-online`. The plan says local saves keep only settings online; check
  nothing else lands in that save.
- docs/design/online.md says tests, shots and the dev bridge should run `sim/` through an in-process transport, with no solo mode in menus.
  Not started: single-player is still the default without `?online`. Ask the user whether to drop single-player before doing this.

### Deploy (only when the user asks)
- `npm run deploy` builds and deploys the Worker with the `Sea` binding and migration `v1` (wrangler.jsonc). The page then needs `?online`
  unless the default flips. Decide with the user whether online becomes the default.
- After deploying: run the phase 0 checks on production (tick jitter, CPU per tick, message billing on the dashboard), and watch
  `/api/sea/stats` `day` against the 2 M message budget.

## Known issues
- Own-ship prediction corrections at sea average 0.1-0.23 m (5 mm in port). Likely cause: the client's wind or weather blend differs from the
  server's (`sim/wind.js` `follow`, `sim/weather.js` blend). Compare the `env` the client applies with the server's per step before tuning the
  blend.
- `npx threedog check` scans `.wrangler/tmp` while wrangler runs; stop wrangler before checking.
- In a browser test, a key pressed and released inside one fixed step never reaches the server. Hold keys for at least a step in scripted tests.
- DESIGN.md is over its 12 KB cap (warning only). Trim it if the user agrees.
