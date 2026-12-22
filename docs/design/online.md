# Online: one shared sea, full PvP

<!-- Detail for DESIGN.md "Next version: online". Update both when a decision changes. -->

**Goal**: every visitor of pirates.devs4fun.com sails the same always-on sea. Up to 25 captains at once fight the enemy fleet and each other.
The server owns the world (ships, enemies, loot, wind, weather, clock, every captain's gold and hold); the browser draws it, predicts its own
sloop and asks for changes.

## Decisions
| Topic | Choice | Why |
|---|---|---|
| Hosting | One SQLite-backed Cloudflare Durable Object (`Sea`, `idFromName('main')`) behind the existing Worker `tiny-pirates`, on the Workers Free plan; clients join over WebSocket at `/api/sea` | Already deployed there (wrangler.jsonc, `/api/*` reserved). 25 players fit one object, no server to run, it sleeps when the sea is empty. Fits the free plan if we keep to the budget below. A VPS only wins if we run the whole engine headless or need heavy physics. |
| Server code | A renderer-free simulation in `sim/`, shared by the Durable Object and the browser; the threedog engine stays client-only | The engine's `net()` is browser-hosted co-op with no client prediction (recipe 30), and the sim is small, plain JS |
| Authority | The server alone moves ships, rolls every random number, simulates cannonballs, decides hits, damage, sinking, loot and trades | A hacked client may only send inputs and op requests |
| PvP | Every captain is a target: other players and the enemy fleet. No teams, no friendly fire flag (picked, not asked) | User request: full PvP |
| Safe waters | Inside a port's 42 m safe waters nobody can fire (`ship.fire` refused `safeWaters`) and no ball does damage; bots and players alike (picked, not asked) | Ports stay a place to trade and repair |
| Spawn shield | A respawned or newly joined sloop takes no damage until it leaves safe waters or fires, at most 60 s (picked, not asked) | Stops port camping |
| Sinking a player | Respawn at a random safe port with half hull, no gold, empty hold, as now. The wreck spills its whole hold as crates and half its gold as a chest; the rest is lost (picked, not asked) | PvP needs a prize; losing half the gold limits farming between friends |
| Credit | The captain whose ball hit last within 30 s gets the sink: a toast to both, a `sinks` count on the captain (picked, not asked) | Minimal feedback, no scoreboard yet |
| Enemy fleet | 3 + 1 per 3 captains online, at most 8 (reached at 15 captains), one galleon among them. Bots chase the nearest captain outside safe waters | User: 8 is enough pressure on an 880 m sea, with other captains as the rest of the threat |
| Disconnect | A sloop outside safe waters stays 30 s, anchored and vulnerable, then leaves; inside safe waters it leaves at once. The captain's state is saved either way (picked, not asked) | Closing the tab must not escape a fight |
| Identity | A random secret token in localStorage, created at the first "Set sail"; the captain's name is asked then, as now. No passwords (picked, not asked) | Accounts can come later |
| Full sea | The 26th captain gets "The sea is full" with a retry (picked, not asked) | 25-player cap |
| Time | One world clock on the server: the 144 s day, weather, wind and waves follow it. Nothing pauses the sea (picked, not asked) | Shared world |
| Offline | No solo mode at all (user's call, 2026-12-22). The dev server, tests, shots and the dev bridge sail worker/room.js inside the page (game/local-sea.js); a build always joins the real sea | One code path to keep correct |
| Chart | Other captains' sloops are not drawn on the chart, like enemies today (picked, not asked) | Keeps hunting by sight |
| Names | Captain names float over player sloops (picked, not asked) | Know who you fight |

## Not doing (this version)
Passwords or accounts · several seas or shards · chat · crews, guilds or alliances · lag rewind for hits (balls are slow, see Netcode) · anti-cheat
beyond server authority and rate limits · spectators.

## Architecture
```
browser (threedog engine: picture, sound, HUD, input)          Worker tiny-pirates           Durable Object Sea (one)
  game/net.js  -- WebSocket /api/sea?token=… ------------------> routes /api/sea ---------->  sim/ at 30 Hz fixed step
  sim/ (own sloop prediction, ball flights, waves, wind)                                      SQLite: world snapshot, captains
```
- **sim/**: pure data, no three.js, no engine: `waves.js` (moved as is), `wind.js`, `ships.js` (motion, buoyancy, collisions, sinking),
  `cannons.js` (plan, guns, balls, hits), `bots.js`, `battle.js` (fleet, respawn), `routes.js`, `loot.js`, `ports.js` (prices, safe waters, trades),
  `hold.js` (20-ton rules, ops), `bag.js` (a captain's hold off the engine), `archipelago.js` + `coast.js` (islands, harbor, `COLLIDERS`, coast
  field), `land.js` (overlap / lineClear / sweep over `COLLIDERS`), `hulls.js` (kinds, hull sizes, gun positions), `rand.js` (seeded PRNG).
  `sim/index.js` `createSea(env)` wires them; `env` supplies random, clock, weather, wind, land, bags and events (game/sea.js fills it from the
  engine).
  Gun positions come from a per-kind table in `sim/ships.js`, not from the mesh; picture/shipModel.js reads the same table.
- **game/** becomes the view and input layer: it draws what the sim says, keeps fx, sound, HUD, chart, touch, aim preview, and sends inputs and op
  requests through `game/net.js`. `game/clock.js` is the sea's clock (engine world time plus the server offset): waves, floats and the sea shader read it.
- **worker/room.js**: the server's logic without Cloudflare (joins, inputs, ops, snapshots, the guard), so Node tests drive it with fake links
  and a fake clock (tests/sim/room.test.mjs). `sim/weather.js` holds the weather table and the server's weather cycle.
- **worker/sea.js**: the Durable Object around the room. Accepts sockets, runs the tick with `setInterval` while anyone is connected, stops it and
  saves when the last captain leaves (the object may then sleep), and on wake fast-forwards the clock, wind, weather and bot patrols by the time slept.

## Netcode
- **Tick**: server fixed step 30 Hz. Snapshots 15 Hz per client.
- **Client to server** (JSON, only when the helm changes, at most 10 per second, aim ≤1 per second on average; see Free plan budget):
  `{ t: 'in', seq, throttle, turn }`. Keys send on press and release; touch sticks are quantized to 5 steps per axis so small wobbles send
  nothing. No heartbeat pings from the client: the 15 Hz snapshots tell it the link is alive (3 s without one = reconnect). A client that has
  sent nothing for 60 s sends one `{ t: 'idle' }`, which keeps the object's CPU budget fresh (see Free plan budget) and lets the server
  drop a socket silent for 3 minutes. Ops are sent as `{ t: 'op', seq, name, args }` for
  `ship.fire`, `ship.anchor`, `port.sell`, `port.buy`, `port.repair`, `port.fit`, `port.ship`, `ship.repair`, `hold.jettison`, `captain.name`. `loot.take` is no
  longer a request: the server runs it when a hull touches a piece. Each op keeps its `args` shape and `can` check, now run on the server; the client still runs `can` for instant
  refusals.
- **Server to client**:
  - `welcome`: your ship id, captain record, server clock, wind, weather, the static seed.
  - `snap` (15 Hz): server time, last input seq you sent that it applied, the echo of your last `ct` timestamp (for the round trip), and ships
    within 160 m of you as arrays `[id, x, z, h, speed, sail, rudder, hp, anchored, alive, sinkT, vx, vz, shield, hens, weapon, level, fires]` (weapon: 0 for iron cannons; level: a captain's ship, 0 to 2; fires: how many burn on board); `add` names a ship the first time
    (`kind, team, captain, name`), `gone` lists those that left your view. Heave, pitch and roll are not sent: each client computes them from the shared wave function.
  - `fire` events: ship, side, each gun's start and velocity, server time. Clients fly the balls themselves for the picture; only the server's
    flight decides hits.
  - `hit`, `sunk`, `loot` (spawned / taken, within range), `bag` (your gold and hold after a change), `result` (op answers), `env` (wind target,
    weather change).
- **Own sloop**: predicted with `sim/ships.js` from local inputs, rewound to the server state on each `snap` and replayed with unacknowledged
  inputs; a small error is blended over 150 ms, a large one snaps.
- **Others**: drawn 100 ms in the past, interpolated between snapshots.
- **Hits without rewind**: a ball flies 1-2 s and ships turn slowly (9 m/s top speed, 1.4 m/s² acceleration), so the 100 ms view delay moves a
  target well under a hull length. Shots land where the server says. Revisit only if players report misses that looked like hits.
- **Bandwidth**: about 35 ships × ~120 B × 15 Hz ≈ 60 KB/s per client in JSON before interest culling; culling to 160 m cuts most of it. Switch to
  a binary layout only if measured traffic or cost needs it.
- **Limits**: server rate limit 10 messages/s per socket (excess dropped, except helm inputs, whose newest value always applies; repeat offenders closed); op args checked against their shape; inputs clamped to [-1, 1].

## Persistence
- DO SQLite tables: `captains(token, name, gold, hold_json, hp, sinks, last_seen)`, `world(key, json)` for ships, bots, loot, wind, weather and
  clock.
- Write the world (one row) every 30 s and on the last disconnect; write a changed captain at most once a minute, and at once on a sink, a
  trade and leave. Worst case with 25 captains all day: ~2,900 world + ~36,000 captain rows a day, under the free 100,000.
- A deploy restarts the object: clients see `net:close`, show "Reconnecting…", reconnect with their token and get a fresh `welcome`.
- Local autosave keeps only settings (graphics, audio, controls, language). The title's Continue / Start become one "Set sail".

## Client changes outside game/
- Esc, the ship window (I) and the commerce screen no longer freeze the world: `settings({ freezeWorld: true })` and
  `inventory({ pauseGame: true })` in main.js go, and game/ports.js stops calling `engine.time.freeze('commerce')`. They become overlays; the
  sloop keeps its last input (sails stay set).
- `engine.random`, `engine.saves.define('ships' | 'bots' | 'loot' | 'wind')` and the weather's auto cycle move to the server; the client only
  mirrors them.

## Free plan budget
From developers.cloudflare.com/durable-objects/platform/pricing and /limits (read 2026-12-21). Free plan, per day, reset 00:00 UTC; past any
of them "further operations on your Durable Objects may fail with an error", so the sea would be down until the reset.
| Limit (free, per day) | Our use | Fits? |
|---|---|---|
| Duration 13,000 GB-s. Billed at 128 MB whenever the object is active and cannot hibernate (a 30 Hz loop or an accepted socket keeps it active) | One object awake 24 h: 0.128 GB × 86,400 s ≈ 11,060 GB-s (85%). Less when the sea is empty and the object sleeps | Yes, with one object only. No second always-on object; spikes and tests run on `wrangler dev` |
| Requests 100,000. Each connection is one; incoming WebSocket messages count 20 to 1; outgoing messages and protocol pings are free | 2,000,000 incoming messages a day ≈ 23 per second across everyone. 25 captains all day at 15 Hz would spend it in ~1.5 h; at ≤1 message per second each they fit (~2.2 M, just over at a full sea all day, so the guard below matters) | Only with the input budget above |
| SQLite rows written 100,000, read 5,000,000, 5 GB stored | ~39,000 writes worst case (Persistence) | Yes |
| CPU 30 s per incoming message (reset by each); past it the object may be evicted | Tick ≈ 0.3 ms × 30 Hz ≈ 9 ms per second, so ~55 min of silence would reach it; the 60 s `idle` message resets it | Yes |
| Soft 1,000 requests per second per object; 32 MiB per received message | ≤250 per second at 10 per socket | Yes |
- **Guard**: the object counts incoming messages per UTC day in SQLite. At 80% of 2 M it halves the client input cap (sent in `welcome` /
  `env`); at 95% it refuses new joins with "The sea is calm until 00:00 UTC" and keeps captains already sailing.
- **If it outgrows free**: Workers Paid ($5/month) includes 1 M requests and 400,000 GB-s a month; one object awake all month is ~331,800
  GB-s, and 25 captains at a full 15 Hz all month are ~49 M requests ≈ $7, so ~$12/month worst case. No code changes.

## Phases (each ends with what proves it)
0. **Spike**: a Durable Object with a 30 Hz `setInterval` loop and 25 fake sockets on `wrangler dev`, then deployed. Proves: tick jitter,
   CPU per tick, memory, the message billing for our rates, a deploy reconnect. Go / no-go for the Durable Object (fallback: the same
   `sim/` on a Node VPS behind Cloudflare).
1. **Split the sim**: move logic into `sim/` with no imports from three.js, threedog or picture/. The single-player game keeps working on top of it.
   Proves: `npx threedog test` still passes 140 checks; a Node test runs `sim/` alone for 10 simulated minutes with bots fighting.
2. **Join and sail**: worker/sea.js runs the sim; clients join, send inputs, see each other with names. Proves: two browser tabs sail the same sea,
   each sees the other move smoothly at 150 ms added latency.
3. **Fight**: `ship.fire` on the server, ball events, hits, sinking, PvP credit, safe waters, spawn shield, bots targeting the nearest captain,
   fleet scaled by player count. Proves: scenario tests (in-process transport) for a PvP sink, a sink refused in safe waters, a shield expiring.
4. **Trade and loot**: loot, hold, ports and repairs as server ops; the wreck spill. Proves: two clients race for one crate and exactly one gets it.
5. **Persist and wake**: SQLite, reconnect with token, sleep when empty and fast-forward on wake, disconnect grace. Proves: a captain leaves
   and returns with the same gold; a deploy mid-fight reconnects everyone.
6. **Polish**: "Reconnecting…", "The sea is full", ping in the HUD, shot views with several captains in shots.json.

**State (local only, 2026-12-22): phases 2 to 6 done.** `npm run dev` sails the in-page sea; `npm run sea` (wrangler dev on 8787) plus
`npm run dev` and `/?online` joins the wrangler sea through the dev server's /api proxy (from a phone, the dev server's Network address). Each tab of a browser is its own captain
(a slot claimed in localStorage); `&lag=150` adds round trip, `&as=2` forces a slot.
- Fight (phase 3): the PvP rules are `createSea(env, { pvp: true })`, so single-player keeps its own. Firing drops your spawn shield early
  (picked, not asked: a shielded captain cannot shoot first). Shore guns and bots skip spared captains. Combat events ride in the snapshot's
  `ev` list to the captains in view; the browser flies the balls in `cannons.mirror` and re-emits the events for picture and sound. A broadside's
  reload and recoil are predicted; its balls appear when the server launches them (one round trip). Sinks show in the HUD feed.
- A captain berths, on a free spot of 7 per port, at a random port with no other captain within 160 m (a captain's view); with every port
  watched, at the one with the fewest near, then the one whose nearest captain is farthest (user's call, 2026-12-21: PvP, so nobody wakes beside
  a rival; this replaced berthing where the others are).
- Trade and loot (phase 4): `ship.repair`, `hold.jettison`, `port.sell`, `port.buy` and `port.repair` are online ops; `loot.take` stays the
  sea's own (the server runs it for every hull that touches a piece, one step at a time, so two captains never both get one crate). A plank
  repair takes its plank inside `ship.repair` (single-player too), so the server takes it. The snapshot carries the loot in view (`lootAdd`
  whole, `lootAt` positions once a second, `lootGone`) and the captain's bag whenever it changed (`bag`); the browser drifts loot on its own wind
  between, and game/net.js is the one writer of the engine's player bag online (`engine.inventory.setContents`), so the HUD, ship window and
  market read it unchanged. A browser sea is `createSea(env, { mirror: true })`: nothing spills there. A sunk captain spills every piece of cargo
  in crates of up to 5 (rum in barrels) and half the doubloons in a chest; the wreck's respawn empties the rest. Flotsam is scattered once, when
  the first captain of a room comes aboard (none is added later yet).
- Persist and wake (phase 5): SQLite `captains(id, name, gold, hold_json, hp, sinks, last_seen, weapon, ship)` keyed by `captainIdOf(token)` and
  `world(key, json)`. A changed captain is written at most once a minute, and at once on a sink, a respawn, a trade, a repair, a jettison and
  leaving; the world every 30 s and when the timer stops. The world row carries the bags of captains whose sloops it holds, so a haul since the
  captain's last row survives a restart (the newer of the two wins). A sinking captain is written as it will wake: half a hull, empty hold.
  A closed link outside safe waters (or while sinking) leaves the sloop 30 s, anchored, helm let go; a reconnect takes it back; inside safe
  waters it leaves at once. A new object builds the sea from the world row; if it was down under 60 s (a deploy) the captains' sloops wait 30 s
  for them, else they leave. Waking fast-forwards clock, sky and wind by the time slept (one step each); after 2 minutes asleep the old fleet
  is gone and a fresh one puts out at the next join (picked, not asked: bots are not simulated through the sleep). Loot stays put.
- Polish and online only (phase 6): the solo game is gone (no Continue, no saves; Start asks the name, remembered on this machine, and joins;
  a session started by tools joins as that name). A build joins this site's /api/sea; the dev server and test builds (`import.meta.env.DEV`
  or `THREEDOG_TEST`) run worker/room.js in the page on the engine's fixed step (game/local-sea.js: a socket of the WebSocket's shape, the
  room's clock in steps, so `engine.dev.step` drives the server too). Tests reach the server's side through `server` (`server.sea`,
  `server.me`, `server.bag()`); a tool's `?weather=` or `--time` sets the room's sky. The HUD shows "Reconnecting…", the refusal with Try again
  ("The sea is full", the day's calm, or Sail here for a captain taken by another tab) and the round trip. `?captains=3` sails three more
  captains around the page's (the `rivals` point in shots.json). The welcome carries a first snapshot, so the own sloop is there at once.

## Risks
- Durable Object CPU limits and eviction with a constant interval: checked in phase 0.
- The free daily caps: a busy day can stop the sea until 00:00 UTC. The guard and the per-captain input budget keep it below; the dashboard
  shows the real numbers after phase 2, and moving to Workers Paid fixes it without code changes.
- Prediction drift if client and server sims differ: both import the same `sim/` files; no `Math.random` or engine time inside `sim/`.
- The coast field (sim/coast.js `coastField()`) is computed on first use from the seeded islands, on the server too: ~260k cells once per object
  start; ship it as a built asset if it shows in cold-start time.
