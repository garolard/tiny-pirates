# Online shared sea: handoff (2026-12-21)

<!-- For whoever picks up the online work. The plan and its decisions live in docs/design/online.md; this page says where the code stands and
what is left. Delete it after the deploy. -->

Branch `feat/online-sea`. Phases 0-6 are done (`cef600e` spike + sim split, `0a7bd88` join and sail, `27ea0b8` fight, `60e5fa5` spawn away
from rivals, `dc1ecab` trade and loot, `7b1b1e0` persist and wake, then polish and online only: the solo game is gone). Nothing of the shared sea is deployed: pirates.devs4fun.com still runs the single-player game. **Do not deploy until the user says so.**

## Run it
- `npm run dev` alone sails a sea inside the page (game/local-sea.js runs worker/room.js; tests, shots and `threedog play` do the same).
- `npm run sea` (wrangler dev on 8787) and `npm run dev` in two terminals, then `/?online`, joins the wrangler sea (a build always joins /api/sea).
- Each browser tab is its own captain (a slot claimed in localStorage, `game/net.js` `tabSlot`). `&as=2` forces slot 2, `&lag=150` adds round
  trip, `&sea=<ws url>` points at another server. A phone joins through the dev server's Network address (vite proxies `/api` with `ws: true`).
- `GET /api/sea/stats` returns the room report (captains, sloops waiting for theirs, enemies, sinks, row writes, today's message count).
- wrangler dev keeps the object's SQLite in `.wrangler/state`: captains and the world survive restarts. Delete that folder for a fresh sea.
- Checks: `npm run test:sim` (32 Node tests: sim, room, trade, persist; helpers in tests/sim/rooms.mjs), `npx threedog test` (153, against the
  in-page sea: specs read the server's side through `server.sea`, `server.me`, `server.bag()`), `npx threedog check` (one known warning:
  DESIGN.md over 12 KB). `?captains=3` (in-page) sails three more captains around yours; shots.json point `rivals`. `node tests/online/load.mjs` drives 25 fake captains against wrangler.

## Where things are
| Piece | File | Notes |
|---|---|---|
| Rules of the sea | `sim/` | Shared by server and browser. `createSea(env, { fleet, shoreGuns, pvp })`; `pvp` turns on safe waters, spawn shield (`SHIELD` 60 s) and sink credit (`CREDIT` 30 s) in sim/ships.js |
| Online ops | `sim/index.js` `ONLINE_OPS` | Anchor, fire, repair, jettison, sell, buy, shipwright. Anything else (`loot.take` included) answers `notOnline` |
| Server logic | `worker/room.js` | Joins, inputs, ops, 30 Hz step, 15 Hz snapshots culled to 160 m, event forwarding (`ev` in the snapshot), free-plan guard, fleet size `fleetFor`, captain rows, the world row, disconnect grace, fast-forward on wake. Pure JS, tested with fake links (tests/sim/rooms.mjs) |
| What is kept | `worker/store.js` | The row shapes, `cleanRow` (a row read back is data), in-memory stores for tests |
| Durable Object | `worker/sea.js` | Sockets, the 60 Hz timer while anyone is aboard or a sloop waits, SQLite tables `usage`, `captains`, `world` |
| Client | `game/net.js` | Socket, tab slots, own-ship prediction + reconciliation, interpolation of others, clock offset, ball mirroring (`sea.cannons.mirror`), kill feed, fire prediction, loot mirror, the player bag (`inventory.setContents`) |
| Which sea | `main.js` (`inPage`: dev server or test build, unless `?online` / `?sea=`), `game/local-sea.js` | No saves, no setup, no world freeze, weather auto off: the page only mirrors |
| In-page sea | `game/local-sea.js` | worker/room.js on the engine's fixed step, a WebSocket-shaped socket for game/net.js, tool sky changes passed to the room, extra captains, describe `server` |
| Sea clock | `game/clock.js` `seaClock` | Waves, floats, sky and fx read it so every client sees the server's time |

## What is left

### Phases 4 and 5 (done)
What they changed is in docs/design/online.md "State". Left over:
- Flotsam is scattered once per room (the first join). A sea that runs for days empties; a slow trickle of new pieces would need a rule.
- Loot positions are re-sent once a second (`LOOT_EVERY`); pieces drift on the client's wind between. If corrections show, send them more often.
- A deploy gives sloops back where the last world row had them, up to 30 s old: a sloop under sail jumps back. Saving the world on a deploy
  signal is not possible (no shutdown hook); saving it more often costs writes (2,880 a day now).
- A sea that slept keeps its loot where it was (no drift for the time asleep).
- Check the reconnect after a real deploy (only wrangler restarts were tested).

### Phase 6 (done)
- No Playwright run against wrangler yet for the new HUD notices (Try again, Sail here, ping): they are checked on the in-page sea
  (tests/specs/online.mjs).
- The rivals view places the extra captains by fixed offsets; one can land on a jetty (no collider there yet).

### Deploy (only when the user asks)
- `npm run deploy` builds and deploys the Worker with the `Sea` binding and migration `v1` (wrangler.jsonc). The built page joins /api/sea
  with no flag: deploying replaces the single-player game for everyone. Old single-player saves (`pirates` key) are not read.
- After deploying: run the phase 0 checks on production (tick jitter, CPU per tick, message billing on the dashboard), and watch
  `/api/sea/stats` `day` against the 2 M message budget.

## Verified on local wrangler (Playwright captains)
- Phase 3: 25 fake captains, 15 snaps/s, ~7.7 KB/s each; two tabs at +150 ms smooth; a tab duel, hits landed.
- Phase 4: two captains woke at different ports; one hauled the start barrel (the server's bag reached the HUD), moored, the market opened;
  selling 2 rum at Gull Rock paid 24.
- Phase 5: a captain hauled cargo and anchored at sea; wrangler was killed (no save) and restarted; the tab reconnected to the same sloop at the
  same spot with the same hold. Closing the tab left the sloop waiting; reopening within 30 s took it back; after the grace the captain woke
  moored in port with the same hold.

## Known issues
- Own-ship prediction corrections at sea average 0.1-0.23 m (5 mm in port). Likely cause: the client's wind or weather blend differs from the
  server's (`sim/wind.js` `follow`, `sim/weather.js` blend). Compare the `env` the client applies with the server's per step before tuning the
  blend.
- `npx threedog check` scans `.wrangler/tmp` while wrangler runs; stop wrangler before checking.
- In a browser test, a key pressed and released inside one fixed step never reaches the server. Hold keys for at least a step in scripted tests.
- DESIGN.md is over its 12 KB cap (warning only). Trim it if the user agrees.
