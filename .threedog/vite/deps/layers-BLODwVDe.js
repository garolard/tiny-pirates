// node_modules/threedog/core/base/errorCodes.js
/**
* Errors the engine raises by name (the message ends with "[code]"): code -> { fix, docs }. Codes are stable: tools and tests may match on them.
* brief: a hint that stays one line on the console, because its message already says where the rest is; err.fix and errorInfo still give it.
* @type {Record<string, { fix: string, docs: string[], brief?: boolean }>}
*/
var ERROR_CODES = {
	"hash-value": {
		docs: ["recipes/16-world.md §7"],
		fix: "Only plain data can be hashed (plain objects, arrays, typed arrays, strings, numbers, booleans, null). Turn a Map, a class instance or a three.js object into plain data first; a procedural generator returns plain objects and typed arrays and builds three.js objects on the main thread."
	},
	"save-part-threw": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "A save part's save() threw or returned what a save cannot hold, so nothing was written and the previous save is kept. Fix the save() named in the message (it must return plain data; NaN and Infinity at any depth count, and the message gives the path)."
	},
	"save-load-threw": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "A save part's load() threw, so the game was rolled back to how it was before the load. Fix the load() named in the message."
	},
	"save-refused": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "The save is unreadable, from a newer build, or a migrate step is missing; nothing changed. Add the migrate step, or run the newer build."
	},
	"save-version": {
		docs: ["recipes/04-content-save.md §\"Save format\"", "api/saves.md"],
		fix: "saves.define(key, { version, migrate }): version is a whole number >= 1; migrate keys are older versions, each a function data => newData."
	},
	"save-import": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "Import only text or files made by saves.export / exportFile; attachments must be data: URLs. Nothing was fetched or changed."
	},
	"save-key-taken": {
		docs: ["recipes/04-content-save.md §\"Save format\"", "api/saves.md"],
		fix: "One owner per save key: pick another key, or call remove() on the handle of the first saves.define before defining it again."
	},
	"save-busy": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "Wait for the load to end (await it) before collecting. engine.saves.save waits by itself."
	},
	"save-nested": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "Something waits behind a state replacement that has not ended; with no sign of life for loading.timeoutMs it fails with this code. If a save part's load() or a module's afterLoad awaits it, it waits for itself: pass the turn they are given to level.load / content.load ({ turn }). A new saves.apply / load / save or session.newGame / load / quit starts after the running one: do not await it there, or ask from a save:loaded or session:start listener."
	},
	"save-autosave": {
		docs: ["recipes/04-content-save.md §3", "api/saves.md"],
		fix: "saves.autosave(minutes) takes a positive number of minutes of play."
	},
	"session-early": {
		docs: ["recipes/04-content-save.md §5", "api/engine.md"],
		fix: "engine.session needs the new-game state that start() captures: call it from a button or after `await engine.start()`."
	},
	"session-start-missed": {
		docs: ["recipes/04-content-save.md §5", "api/engine.md"],
		fix: "The first playthrough began inside engine.start() (?play, or newGame / load during start), so a session:start listener added after `await engine.start()` missed it. Add the listener before start(), or read the state after it: engine.session.playing, engine.events.recent('session:start')."
	},
	"render-three-store": {
		docs: ["recipes/23-lighting.md §1"],
		fix: "three.js no longer keeps its texture store where render/threeCompat.js reads it (renderer._textures.has), so the engine cannot tell a drawn shadow map from a freed one. Adjust drawnShadowMap in render/threeCompat.js to the new three; the tests that guard it name the same place."
	},
	"time-interval": {
		docs: ["recipes/02-time-events.md", "api/time.md"],
		fix: "time.after / every take a finite number of calendar seconds (every needs > 0). For every fixed step use engine.onFixed."
	},
	"data-world": {
		docs: ["recipes/15-combat.md"],
		fix: "The data world (core/data/world.js) was called with a name it does not have (component, field) or with an option it cannot honour (a rows system asked for a target other than js). Define the component first with world.define.component(name, schema); the message names the call and the value."
	},
	"data-world-gpu": {
		docs: ["recipes/15-combat.md §\"Pure picture: GPU compute\""],
		fix: "The GPU target of the data world is not usable here: no GPU context (call world.setGpu({ renderer, tsl }) once the renderer exists), a column type or construct the TSL compiler has no form for, or data that is newest on the GPU (await world.sync(name) before reading or spawning)."
	},
	"data-compile": {
		docs: ["recipes/15-combat.md"],
		fix: "world.system() was given something the compiler cannot read as a function (a restricted-subset system must be an arrow or function expression). Pass the function itself; use rows: true for a closure."
	},
	"system-conflict": {
		docs: ["recipes/15-combat.md"],
		fix: "world.system() added a system whose reads and writes form a cycle with others, so no run order satisfies them all. Break the cycle: remove the mutual read/write between these systems, split one system, or merge them into one."
	},
	"compile-missing": {
		docs: ["recipes/15-combat.md"],
		fix: "This world has no compiler, so only rows: true systems can be registered. Pass createWorld({ compile }) with compileSystem from core/data/compile.js (it brings acorn), or register the system with rows: true."
	},
	"world-full": {
		docs: ["recipes/15-combat.md §\"Time, saves, limits\""],
		fix: "spawn() was called with every slot in use. Create the world with a larger createWorld({ capacity }), or despawn entities sooner."
	},
	"storage-bindings": {
		docs: ["recipes/15-combat.md §\"Time, saves, limits\""],
		fix: "A data-world system on the gpu binds one storage buffer per column its code touches plus one per mask word it tests (word 0 holds the first 30 components defined, each later word 32 more); the device allows fewer. Split the system, merge fields into fewer components, or define the components it needs among the first 30."
	},
	"schema-changed": {
		docs: ["recipes/15-combat.md"],
		fix: "world.define.component() was called again for an existing name with different fields. Keep the schema, or reset() the world and define it again (a hot-swapped schema goes through save, reset, load)."
	},
	"threads-option": {
		docs: ["recipes/27-perf.md §7", "api/engine.md"],
		fix: "createEngine({ threads }) takes 'auto', a worker count (0 = none) or false."
	},
	"threads-transfer": {
		docs: ["recipes/27-perf.md §7", "api/engine.md"],
		fix: "The worker died after the task moved its buffers away (transfer), so the task cannot rerun on the main thread. Resend it, or send it without transfer."
	},
	"pure-function": {
		docs: ["recipes/16-world.md", "recipes/27-perf.md §7"],
		fix: "A worker function sees only its parameters and worker-safe globals (Math, JSON, Number...): no closure variables, engine, window or document. Pass values in, or store them on the record."
	},
	"asset-name-clash": {
		docs: ["recipes/20-models-assets.md", "api/assets.md"],
		fix: "One name was registered as two asset types (models / textures / sounds). Give each its own name, e.g. grass and grass_tex."
	},
	"audio-synth-gone": {
		docs: ["recipes/12-audio.md §1", "api/audio.md"],
		fix: "A synthesized sound is an asset: register the function in assets.manifest({ sounds: { ding: fn } }); audio.sounds entries only say how it plays (src: the sound name, volume, variants, bus)."
	},
	"audio-name-clash": {
		docs: ["recipes/12-audio.md §8", "api/audio.md"],
		fix: "One audio name is defined twice: a sound / footstep in both createEngine({ audio }) and a content pack, or a rule key that is both a condition and a measure. Keep each name in one place."
	},
	"audio-option": {
		docs: ["recipes/12-audio.md §9", "api/audio.md"],
		fix: "An audio call got an invalid argument (e.g. audio.addFilter cutoff outside 80-20000 Hz, negative fade, or unknown bus). Fix the value named in the message."
	},
	"engine-disposed": {
		docs: ["api/engine.md"],
		fix: "engine.dispose() ran, so start() stopped or refused to run. Create a new engine instead of starting a disposed one."
	},
	"skip-amount": {
		docs: ["recipes/02-time-events.md §3", "api/engine.md"],
		fix: "engine.time.skip takes { to: '06:00' } (needs the calendar module) or { seconds: 600 } (calendar seconds, > 0)."
	},
	"skip-busy": {
		docs: ["recipes/02-time-events.md §3", "api/engine.md"],
		fix: "Await the skip that is running (engine.time.skip returns its Promise), then call engine.time.skip again."
	},
	"stream-timeout": {
		docs: ["recipes/16-world.md", "api/stream.md"],
		fix: "The teleport destination did not finish loading in time (terrain, colliders, nearby models). Read describe().loading or `threedog status`; raise { timeout } or check the place exists."
	},
	"stream-removed": {
		docs: ["recipes/16-world.md §7", "api/stream.md"],
		fix: "A stream source was removed (remove(), its until, or engine.dispose) before it was ready, so its whenReady rejects. Await whenReady only on a source you keep. stream.teleport also rejects with it when a new game or a load replaced the state during the trip: start the trip again from the new state if it is still wanted."
	},
	"stream-option": {
		docs: ["recipes/16-world.md", "api/stream.md"],
		fix: "stream.addSource(position, { detail }) takes 'full' or 'simple'; stream.radius takes a finite number of meters or null."
	},
	"op-misuse": {
		docs: ["recipes/03-shared-ops.md §2", "api/engine.md"],
		fix: "Ops are defined with ops.define(name, { can, run }) and run with ops.run(name, args); args are plain data and can() only reads. The message says which rule was broken."
	},
	"halt-owner": {
		docs: ["recipes/03-shared-ops.md §11", "api/engine.md"],
		fix: "const h = engine.dev.halt(owner); ... h.remove() ends that owner's halt; the loop restarts only when every owner has removed theirs."
	},
	"mod-owner": {
		docs: ["recipes/03-shared-ops.md §\"The rules in full\"", "api/engine.md"],
		fix: "engine.mod(point, { owner, set | add | mul | clamp, layer?, for?, clock?, id? }): owner is a non-empty string, exactly one of set / add / mul / clamp for a number (set for a value point); in a module ctx.mod(point, { mul }) names the module itself. haltLoop / freeze / view.take / debug.view name their owner the same way. Only that owner ends it, with the handle's remove()."
	},
	"shared-conflict": {
		docs: ["recipes/03-shared-ops.md §\"The rules in full\""],
		fix: "Two owners set one shared value on the same layer, so nothing says which one decides (every build throws; the first value stays). Copy one fix from the message: contribute instead (mul / add), decide on another layer ({ layer }), or take it over on purpose (manual, or a set on the system layer)."
	},
	"shared-taken": {
		docs: ["recipes/03-shared-ops.md §\"Replacing a module\"", "recipes/29-modules.md §2"],
		fix: "Two modules provide the same exclusive slot (provides: ['inventory']; terrain and level both hold 'ground'). Install only one, or swap: engine.use(mine(), { replaces: 'inventory' }) unloads the holder and its changes. Terrain and level together: give both { part: true } and add compositeGround({ parts })."
	},
	"shared-settings": {
		docs: ["recipes/03-shared-ops.md §\"Picture points follow\""],
		fix: "The settings layer only restricts what the scene chose: clamp or mul on a number, set: false on a value point. It cannot switch something on or raise it; leave the setting out to allow the scene's value."
	},
	"shared-value": {
		docs: ["recipes/03-shared-ops.md §\"The rules in full\""],
		fix: "A number shared value got a value it cannot combine: set / add / mul take a finite number; clamp takes { min?, max? } with each given bound a finite number and min <= max. The same check runs on engine.mod and on handle.change, so a NaN never reaches the value."
	},
	"shared-layer": {
		docs: ["recipes/03-shared-ops.md §\"The rules in full\""],
		fix: "layer is one of engine < game < effect < system < settings < debug (default game); most code never passes it."
	},
	"pose-define": {
		docs: ["recipes/19-level-blender.md §\"The same shot\"", "api/engine.md"],
		fix: "engine.dev.pose({ position: [x, y, z], target?: [x, y, z], fov? }): position and target are 3-number arrays, fov is degrees above 0 and below 180."
	},
	"ops-guard": {
		docs: ["recipes/03-shared-ops.md §6"],
		fix: "Gameplay state (world, containers, vars, quests) was changed outside a fixed step and outside an op. Do it inside engine.ops.run(...) or an onFixed / module fixed hook."
	},
	"quest-step": {
		docs: ["recipes/10-items-quests.md §11", "api/quests.md"],
		fix: "A quest step is wrong. In a definition: each step has done (a function) or all: [parts] with at least one part not optional, and step ids are unique. In a save: a step id the definition no longer has restarts the quest from its first step; keep step ids stable, or add a migrate step to the quests save part."
	},
	"save-write": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "The browser refused to store the save (storage full, private mode, blocked IndexedDB); the previous save is kept. Free space or export the save as a file."
	},
	"save-bad-record": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "A core field of saved data is malformed (a position that is not three finite numbers, a record without kind, a swarm without its columns); the load was refused and rolled back. The save was edited by hand or damaged: fix the field the message names, or load another save."
	},
	"save-value": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "A saved number was not finite or out of range (a negative clock, a count beyond any stack), or a saved shared value broke a rule engine.mod checks; it was clamped or dropped and the rest of the part loaded. The save was edited by hand or damaged; save again to write the fixed values."
	},
	"save-stale": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "Another tab or window of this game saved into this slot after this one last loaded or saved it, so it was not overwritten (that would lose the newer progress). Load the slot to continue from it, save into another slot, or close the other tab."
	},
	"budget-over": {
		docs: ["recipes/27-perf.md §4", "api/budget.md"],
		fix: "A performance budget set with createEngine({ budget }) was exceeded; the message names the biggest costs. Measure with describe().perf or npm run perf."
	},
	"budget-option": {
		docs: ["recipes/27-perf.md §4", "api/budget.md"],
		fix: "A budget limit was set that this renderer cannot measure (gpuMemoryMB is counted by three only on WebGPURenderer), so it is not checked. Use createEngine({ renderer: \"webgpu\" }) to check it, or watch engine.dev.counts() (geometries, textures) instead."
	},
	"webgpu-records-unread": {
		docs: ["recipes/22-shaders.md"],
		fix: "three.js changed the private list of draw records the WebGPU sweep reads (usually a three upgrade), so the sweep is off and the game runs on. Until the engine is updated, send the event yourself when a mesh is gone for good: mesh.dispatchEvent({ type: 'dispose' })."
	},
	"compile-items-unread": {
		docs: ["recipes/27-perf.md §7"],
		fix: "three.js changed the private compileAsync work-item methods the engine reads (usually a three upgrade), so content prepared after start compiles for the canvas, not for the post chain scene pass, and its first draw builds its shaders. The game runs on; until the engine is updated, add new content behind a loading screen."
	},
	"gpu-cull-webgpu": {
		docs: ["recipes/15-combat.md §\"Pure picture: GPU compute\""],
		fix: "gpuCull (threedog/tsl) needs the WebGPU backend: it uses storage atomics and indirect draw, which WebGL2 does not have. On a WebGL2 page leave the InstancedMesh alone; three.js frustum-culls it as a whole as usual."
	},
	"gpu-cull-shadow-lights": {
		docs: ["recipes/15-combat.md §\"Pure picture: GPU compute\""],
		fix: "gpuCull keeps the instances whose shadow can fall into the view, so a castShadow InstancedMesh needs the lights that draw its shadows: gpuCull(mesh, camera, { shadowLights: [engine.gfx.lights.sun] }); each one a DirectionalLight, PointLight or SpotLight. Pass [] when no light casts on it."
	},
	"renderer-webgl-removed": {
		docs: ["recipes/22-shaders.md §\"WebGPU and WebGL2\""],
		fix: "去掉 renderer:'webgl'，WebGPURenderer 没有 WebGPU 时自动用 WebGL2；画面代码改用 TSL / 节点材质，见 recipe 22"
	},
	"geometry-undisposed": {
		docs: ["recipes/22-shaders.md §\"Dropping a mesh\""],
		fix: "Meshes are leaving the scene with their geometry never disposed, so the renderer keeps counting it. Call mesh.geometry.dispose() when a mesh is gone for good, or engine.remove(mesh). Geometry parked for reuse is fine; this warns only about a steady climb."
	},
	"static-moved": {
		docs: ["recipes/16-world.md §5"],
		fix: "Static content (stream builds, gen cells, level files) keeps its matrices, so a position / rotation / scale written directly does not move it. Change it at its source (the build, the generator, the level file), or mark the object userData.static = false before it is added so it composes its matrix every frame."
	},
	"jobs-slow": {
		docs: ["recipes/27-perf.md §7", "api/jobs.md"],
		fix: "A job step ran too long or a job queued too many steps. Yield more often inside the generator (engine.jobs.add(function* () { ...; yield; }))."
	},
	"jobs-endless": {
		docs: ["api/jobs.md"],
		fix: "A job with apply reached its due tick and the step cap of one run was not enough to finish it, so its promise rejected and apply did not run. A generator that loops forever needs an end; one that is only long needs a later lag, or more work between its yields."
	},
	"threads-crash": {
		docs: ["recipes/27-perf.md §7", "api/engine.md"],
		fix: "A worker failed or sent no reply and no heartbeat past the lane timeout (the reason is printed with it). Only that worker is restarted and its tasks sent again; after 3 failures in a row the lane runs on the main thread with the same results, only slower. Fix the worker file or its imports; a task that blocks synchronously longer than the timeout should yield (await) between slices, or the lane gets a bigger lane({ timeout })."
	},
	"input-bound-twice": {
		docs: ["recipes/06-control-input.md §5", "api/input.md"],
		fix: "Two different owners bound the same action (createEngine({ bindings }) of the game and a module, or two modules). One owner binds an action: keep one of the two, or bind another action name. The same owner binding again just replaces its keys."
	},
	"input-action-context": {
		docs: ["recipes/06-control-input.md §5", "api/input.md"],
		fix: "Two owners declared one action in different input contexts. An action belongs to one context: rename one of them, or declare both in the same context (then they share the action)."
	},
	"input-seat": {
		docs: ["recipes/06-control-input.md §\"Local players on one\"", "api/input.md"],
		fix: "A seat owns its pad and keys alone. Give each seat its own pad index and keys, or remove() the seat that holds them; one seat drives one player."
	},
	"input-pad-mapping": {
		docs: ["recipes/06-control-input.md §6", "api/input.md"],
		fix: "A connected gamepad reports a mapping other than 'standard', so its buttons are not where PadA / PadB / ... expect them. The engine keeps reading it by index; let the player rebind its buttons (the settings menu's key page, or engine.input.bind(action, keys, { layer: 'settings' })). describe().input.nonStandardPads lists such pads; the event 'input:padMapping' says when one connects."
	},
	"input-unbound": {
		docs: ["recipes/06-control-input.md §5", "api/input.md"],
		fix: "An action a module needs is read but no key is bound, so it never fires. Modules bind no keys: bind it with engine.input.bind('action', ['KeyX']), createEngine({ bindings }) or a presets.bindings.* map."
	},
	"interaction-no-key": {
		docs: [
			"recipes/01-start.md §10",
			"recipes/06-control-input.md §5",
			"api/interactions.md"
		],
		fix: "Records carry an interact part but its action has no key, so no key press reaches them; the game keeps running. Bind it in createEngine({ bindings }) or with engine.input.bind; any key works, and bind it to [] if the game reaches them another way (a click, a touch, its own button): that ends this warning."
	},
	"signal-overwritten": {
		docs: ["recipes/21-picture-code.md §3"],
		fix: "This signal has one writer that rewrites it every frame, so a direct write lasts at most a frame. The message names the entry that changes it."
	},
	"asset-cache": {
		docs: ["recipes/20-models-assets.md", "api/assets.md"],
		fix: "The dev model cache could not be used, so code-generated models are built from code. Run the game through its vite config (threedog gameConfig); npm run bake once a model is final."
	},
	"webgl-lost": {
		docs: ["api/engine.md"],
		fix: "The browser dropped the WebGL context (GPU reset, too many tabs); gameplay waits until it is restored. Nothing to fix unless it repeats: then lower quality or texture sizes."
	},
	"gpu-readback-layout": {
		docs: ["recipes/23-lighting.md §\"GI volumes (indoor bounce light)\""],
		fix: "A GPU readback came back in a row layout the engine does not know (neither unpadded nor whole 256-byte rows), so the engine refused to guess which texel is which. This follows a three.js or native backend update that changed how readbacks are padded: update render/heightField.js read() to the new layout."
	},
	"gpu-out-of-memory": {
		docs: ["recipes/27-perf.md §7"],
		fix: "The browser reported GPUOutOfMemoryError: a texture, buffer or render target did not fit in graphics memory, so textures may draw black. Lower texture sizes, render scale or shadow map sizes; the message names what three had allocated. Said once per device."
	},
	"module-params": {
		docs: ["recipes/28-dev-tools.md §23"],
		fix: "A module option or call argument does not fit (unknown key, wrong type, out of range or not one of the allowed values). The message names it and what it should be; engine.dev.catalog(name).params lists every option with its default."
	},
	"module-dispose": {
		docs: ["recipes/29-modules.md §2"],
		fix: "A module's dispose(e) threw; the other modules and core were still cleaned up. Fix that module's dispose."
	},
	"module-order": {
		docs: ["recipes/29-modules.md §2", "api/engine.md"],
		fix: "A module's before / after contradicts the stage order (stages always run in order; before / after only order modules inside one stage). Give both modules the same stage, or remove the before / after."
	},
	"module-critical": {
		docs: ["recipes/29-modules.md §2", "api/engine.md"],
		fix: "A module declared critical: true failed in init(), or a provider it requires failed, so start() stopped instead of starting a broken game. The message names the module and the reason: fix that init(), or drop critical if the game can run without it."
	},
	"module-contract": {
		docs: ["recipes/29-modules.md §2", "recipes/29-modules.md §\"The five contracts\""],
		fix: "A module provides (or another module requires) a capability the engine has a contract for, and its API lacks methods or fields that contract lists. Add them, or accept the risk if your game calls none of them: the module still runs. The behavior half of the contract is checked by runContract from @threedog/tools/contract."
	},
	"module-not-ready": {
		docs: ["recipes/29-modules.md §2", "api/engine.md"],
		fix: "start() waited longer than engine.loading.timeoutMs for modules whose isReady(e) stays false. Fix what that module waits for, or raise engine.loading.timeoutMs if the load is only slow. engine.loading.view().waiting names the current item."
	},
	"step-during-load": {
		docs: ["api/engine.md"],
		fix: "engine.dev.step() ran during a load nobody awaited. Await engine.start(), or the session.newGame / load / quit that is running, then step."
	},
	"step-seconds": {
		docs: ["api/engine.md"],
		fix: "engine.dev.step(seconds) takes a finite number >= 0 in real seconds: 0 advances nothing, 0.5 is half a second, 1 / 60 is one fixed step."
	},
	"player-add": {
		docs: ["api/players.md", "recipes/01-start.md §4"],
		fix: "players.add({ id, input, body, drive }): id is a string, body is required (an object makes a character, a world record id, or null for no body), drive is (body, input, dt) => intent. player.possess(body, { drive }) takes the same body and drive."
	},
	"player-body": {
		docs: ["api/players.md"],
		fix: "A player's body is a world record id that exists (a character, a boat from characters.addVehicle with a record, a unit) or null. Add the record first (engine.world.add), or pass an object to players.add to make a character."
	},
	"possess-gone": {
		docs: ["api/players.md"],
		fix: "The save has this player in a body that does not exist now, so it went back to its home body. A body the game builds after the load: build it before the load, or possess it again from the game's own start code."
	},
	"control-conflict": {
		docs: ["recipes/06-control-input.md §\"Who takes what\""],
		fix: "Two owners want the same character on the same control layer, so nothing says which one steers, and the first keeps it (every build). End the old one first (its handle.remove()), or take another layer: base < script < cutscene (higher pauses lower)."
	},
	"control-net": {
		docs: ["recipes/06-control-input.md §\"Who takes what\"", "recipes/30-net.md §4"],
		fix: "That character is driven by another machine (net holds its control for good). Change it where it is driven: run an op the host runs (engine.ops.run), or steer the character that is yours (engine.players.local.character)."
	},
	"control-bypass": {
		docs: ["recipes/06-control-input.md §\"Moved by script\""],
		fix: "character.move() was called on a character someone controls, from outside that owner. Take control and move through it: const h = engine.control.take(ch, { owner, layer: 'script', step }) (or h.move(x, z, run, dt)), then h.remove() to hand it back."
	},
	"control-layer": {
		docs: ["recipes/06-control-input.md §\"Who takes what\""],
		fix: "engine.control.take(character, { owner, layer?, step? }): a character (or its id), a non-empty owner name, layer 'base' | 'script' | 'cutscene' (physics and net are the engine's own), step a function (dt, ch) => ({ x, z, run }) or left out."
	},
	"interaction-setup": {
		docs: ["recipes/09-npc-dialogue.md", "api/interactions.md"],
		fix: "interactions() has no default pick: use interactions({ ...presets.interactions.nearest }) or interactions({ pick }); the game binds the 'interact' keys (createEngine({ bindings: presets.bindings.interact }))."
	},
	"camera-save-name": {
		docs: ["recipes/07-camera.md §3", "api/cameras.md"],
		fix: "The save holds a view for a camera name that no camera in this game has (it was renamed, or its add() no longer runs before the load), so that saved view is ignored. Add the camera with the same name before loading, or accept the saved view being dropped."
	},
	"camera-rig-failed": {
		docs: ["recipes/07-camera.md §10", "api/cameras.md"],
		fix: "A camera's update threw, so the engine removed that camera instead of breaking every frame. The message has the camera name and the original error: fix the error in its update, then add() the camera again."
	},
	"open-world-camera": {
		docs: ["recipes/07-camera.md", "api/openWorld.md"],
		fix: "openWorld() installs no camera on its own: pass camera: 'follow' | 'firstPerson' | 'rts' | 'fixed' | a camera module | false."
	},
	"units-kelvin": {
		docs: ["api/lightPool.md"],
		fix: "units.kelvin(K) fits the black-body colour only from 1667 to 25000 K (a flame is 1850-2000 K, a bulb 2700 K, daylight 6500 K): pass a temperature in that range."
	},
	"lightpool-dusk": {
		docs: ["api/lightPool.md", "recipes/23-lighting.md §\"Night glow: emissive\""],
		fix: "A lightPool source has a wrong dusk value, or follows daylight while nothing tells day from night: install sky() or calendar(), or register the daylight measure."
	},
	"engine-terms": {
		docs: ["recipes/21-picture-code.md §\"Surfaces: ground, plants\""],
		fix: "engine.gfx.terms was given a spec it cannot draw: a term is { tsl, uniforms?, slot? }, or false for none."
	},
	"engine-two-copies": {
		docs: ["THREE.md"],
		fix: "vite.config.js: resolve: { dedupe: ['threedog', 'three'] }. Two copies of threedog are loaded (the message names both paths); each hooks THREE.Mesh.prototype for shadows, so keep one: `npm ls threedog`, and packs / tools list threedog as a peerDependency."
	},
	"debug-override": {
		docs: ["recipes/28-dev-tools.md §28"],
		fix: "engine.dev.override(owner, target, patch): owner names who sets it (engine.dev.clear(owner) removes all of them), target is a thing id or Object3D, patch is { visible?, material?: 'flat' | 'wire', apply? }; a three.js value: override(owner, object, key, value). Overrides change only what the screen shows and are never saved."
	},
	"thing-id": {
		docs: ["recipes/04-content-save.md §18"],
		fix: "Ids given to engine.add(obj, { id }) are non-empty strings without '#', unique across engine.add objects and world records. engine.thing(id) takes such an id, a world record id, an object name or an Object3D; the message suggests the closest id."
	},
	"thing-owned": {
		docs: ["recipes/04-content-save.md §19", "recipes/16-world.md §5"],
		fix: "Two systems manage one object: a world model is placed by world every frame. Change the record (ops.run('thing.set', { id, position }), world.set / world.move) instead of the model, and never engine.add a model world built."
	},
	"thing-unsaved": {
		docs: ["recipes/04-content-save.md §17"],
		fix: "An object you expect to keep cannot be saved: it has no stable id or was added during play. Give it an id at setup (engine.add(obj, { id })), or make it a template and create it inside an op with engine.content.spawn(name, at)."
	},
	"thing-orphan": {
		docs: ["recipes/04-content-save.md §20"],
		fix: "The 'scene' save part names an id no engine.add object has: the code that added it changed its id or no longer runs. The data is kept in the save; restore the id, or ignore it if the object was deleted on purpose."
	},
	"engine-misuse": {
		docs: ["api/engine.md"],
		fix: "An engine call got an argument it cannot use; the message names the call and the accepted forms."
	},
	"pixel-conflict": {
		docs: ["recipes/21-picture-code.md §11", "api/engine.md"],
		fix: "pixelSize decides the render resolution, and a camera's pixelSnap its view height, while they are on; something else asked for it too. The message names both: keep one, or turn it off first (engine.view.setPixelSize(null), or drop pixelSnap)."
	},
	"many-lights": {
		docs: ["recipes/23-lighting.md §2", "api/lightPool.md"],
		fix: "Too many real-time lights are in the scene (the message has the count). Ordinary lights: ClusteredLighting; shadow-casting lights, dusk / glow / flicker sources or a hard cap: lightPool (recipes/23-lighting.md §2)."
	},
	"light-recompile": {
		docs: ["recipes/23-lighting.md §2", "api/lightPool.md"],
		fix: "The number of lights changed during play, so three.js compiled new shader programs (a long frame). Ordinary lights: ClusteredLighting adds without recompiling. Otherwise keep the light count fixed: lightPool before engine.start(), or create your own lights before start and fade them with intensity instead of adding, removing or hiding them."
	},
	"preset-option": {
		docs: ["api/openWorld.md", "api/engine.md"],
		fix: "An openWorld() / preset option has a wrong value or a part name it does not know. The message lists the accepted values; use one of them, or leave the key out for the default."
	},
	"asset-misuse": {
		docs: ["api/assets.md", "recipes/20-models-assets.md"],
		fix: "An engine.assets call got a model it does not know, an object that is not an assets.model() copy, or setParams on a model with no params schema. Register the model (engine.assets.manifest) and pass its name, or the object assets.model() returned."
	},
	"batching-option": {
		docs: ["recipes/27-perf.md"],
		fix: "createEngine({ batching }) takes false or an object with the keys named in the message."
	},
	"debug-view": {
		docs: ["recipes/27-perf.md §1", "api/engine.md"],
		fix: "engine.dev.defineViewMode(name, { what, apply }): the name must be new (not a built-in view mode) and apply(scene) returns what to restore. Pick another name or fix the definition."
	},
	"gi-option": {
		docs: ["recipes/23-lighting.md §\"GI volumes (indoor bounce light)\"", "api/engine.md"],
		fix: "engine.gfx.gi.add got a wrong option: kind is 'volume'; give fit (the room's Object3D, with visible meshes) or box { min, max } with min < max; spacing is metres (more than 0), bounce a factor of 0 or more, priority a number. npx threedog inspect gi suggests a box for a room in view."
	},
	"probes-option": {
		docs: ["recipes/23-lighting.md §\"Light probes (baked indirect light)\"", "api/engine.md"],
		fix: "engine.gfx.probes.bake / loadProbes got a wrong option: bounds must be a Box3 or { min, max }, spacing a positive number of meters (raise it when the grid has too many probes). On a device that cannot render to float textures, bake elsewhere and ship the file."
	},
	"probes-check": {
		docs: ["recipes/23-lighting.md §\"Light probes (baked indirect light)\""],
		fix: "A probe grid is live and something around it will look wrong: lit objects reach outside it (widen bounds or light them another way) or other light adds to what the bake saw (lower it where the probes take over). The details are in describe().render.probes."
	},
	"probes-data": {
		docs: ["recipes/23-lighting.md §\"Light probes (baked indirect light)\"", "api/engine.md"],
		fix: "engine.gfx.probes.load(json) was given data that is not a probe file (or a damaged one), so nothing was added. Pass what handle.toJSON() returned, or bake again with engine.gfx.probes.bake."
	},
	"gfx-prepare-arg": {
		docs: ["recipes/27-perf.md §7", "api/engine.md"],
		fix: "engine.gfx.prepare(obj) takes the three.js Object3D (mesh or group) you are about to add, and nothing was readied. Build the object first, then `await engine.gfx.prepare(obj)` and add it."
	},
	"inspect-hdr-no-renderer": {
		docs: ["recipes/27-perf.md §7", "api/engine.md"],
		fix: "engine.dev.inspect.hdr() reads the frame back from the GPU, and this engine has no renderer (headless without a canvas). Run it on a page with a canvas (threedog shot --hdr does)."
	},
	"inspect-gi-window-stale": {
		docs: ["recipes/28-dev-tools.md §21", "api/engine.md"],
		fix: "The GI window follows the camera inside the frame hook, and the camera moved since the last frame: a reading now would use the old ring indices of the GI index. Step one frame (engine.dev.step(1 / 60), then wait for the next animation frame) and measure again."
	},
	"inspect-loading": {
		docs: ["recipes/28-dev-tools.md §21", "api/engine.md"],
		fix: "engine.dev.inspect.scene / seen / materials / perf / gi / hdr and engine.dev.catalog live in a lazy chunk in a production build. `await engine.dev.loadTools()` once, then call again (dev and tests load it before start() resolves)."
	},
	"read-pixels-canvas": {
		docs: ["recipes/26-judge-picture.md §\"How to judge\"", "api/engine.md"],
		fix: "engine.dev.pixels() with no target copies the canvas through its document, and this canvas has none (a host without a DOM canvas). Draw into a render target with engine.gfx.renderOnce(target, camera) and read that: engine.dev.pixels(target)."
	},
	"lightmap-data": {
		docs: ["recipes/23-lighting.md §\"Lightmaps (baked light on what never moves)\"", "api/engine.md"],
		fix: "engine.gfx.lightmap.load(dir) was given a directory that is not a lightmap bake in the layout of render/lightmapFormat.js (manifest.json, page .ktx2 files, uv1/*.bin), or a damaged one, so nothing was changed. Bake it again with threedog bake lightmap."
	},
	"lightmap-check": {
		docs: ["recipes/23-lighting.md §\"Lightmaps (baked light on what never moves)\""],
		fix: "A lightmap is on and something around it will look wrong: a baked mesh moved or is missing, a page file could not be read, a baked material is shared with an unbaked mesh, or a map holds direct light that stays realtime too. The details are in describe().render.lightmap."
	},
	"grid-data": {
		docs: ["recipes/16-world.md", "api/grids.md"],
		fix: "sampleGrid / gridFromImage / decodePng got data it cannot read: wrong width * height, an unknown interp or channel, or a PNG kind it does not decode (interlaced, palette). Fix the numbers, or re-save the image as plain 8 / 16-bit gray or RGB."
	},
	"ground-missing": {
		docs: ["api/ground.md"],
		fix: "Nothing provides ground height at that spot: install terrain() or a level with a heightfield, or place the object at an explicit y instead of snapping it."
	},
	"input-owner": {
		docs: ["api/input.md"],
		fix: "input.push(name, { owner }) needs a non-empty owner string (who pushed the context), so pop / describe can tell owners apart."
	},
	"owned-misuse": {
		docs: ["recipes/21-picture-code.md §\"Who writes it\"", "THREE.md"],
		fix: "defineOwned / engine.view.manual(key) was called wrongly: a module definition misses id / part / read / levels.manual, or manual() named a key the part does not write. Use a key listed in the message."
	},
	"shadow-cascades": {
		docs: ["recipes/23-lighting.md"],
		fix: "engine.gfx.shadows (cascades, box, budget, enabled) was called wrongly: the message names what to change. An engine draws one set of cascades, and a light takes a box or cascades, not both."
	},
	"wrap-misuse": {
		docs: ["recipes/03-shared-ops.md §\"Wrapping a module\""],
		fix: "engine.wrap(target, method, fn): target is an object, fn a function, and method the name of a method that exists on it (the message lists the public ones). A name with a leading _ is the object's inside: it can be wrapped, a dev warning says so once, and an engine update may change it without notice."
	},
	"native-quality-option": {
		docs: [],
		fix: "createEngine({ quality }) takes 'auto', a tier name (low | medium | high | ultra) or an options object; a game that draws its own picture passes draw: (scene, camera) => { ... } and no quality. The draw option is read once: give it to createEngine."
	},
	"native-quality-switch": {
		docs: [],
		fix: "A settings change asked for a render path (ray tracing on / off) or an upscaler that could not be built while the game ran; the engine stayed on, or went back to, the previous one (or the raster path without an upscaler) and keeps running. The message names what was asked and why it failed: an upscaler the card lacks is refused before anything changes; a build error names the first failing step. Pick a method the card supports (engine.describe().render names it), or leave the setting on auto."
	},
	"native-raytracing-second-renderer": {
		docs: [],
		fix: "Only one NativeRenderer per process may have ray tracing on: the ray uniforms are shared by every material. Dispose the first renderer (or set its renderer.raytracing = null) before turning ray tracing on in another."
	},
	"native-view-swap": {
		docs: [],
		fix: "engine.scene takes a THREE.Scene and engine.camera a THREE.Camera; assigning them is how a game swaps what is drawn (the quality pipeline follows)."
	},
	"native-unimplemented": {
		docs: [],
		fix: "A three.js feature or engine member that 3dog.native has not implemented yet was called; the message names it. Use the 3.x (WebGPU) backend for that feature, or leave the call out: docs/plans/native/status.md lists what native has and what it lacks."
	},
	"native-outside-pass": {
		docs: [],
		fix: "A draw, setViewport or setScissor reached the backend outside a render pass: it came from code that bypassed renderer.render. Draw through renderer.render / the quality pipeline, which opens the pass."
	},
	"native-texture-data": {
		docs: [],
		fix: "A texture upload had no pixels or a zero width / height. Give the texture an image (data with width and height, or a loaded image) before it is first drawn; cube maps need all six faces at every level."
	},
	"native-resource-not-ready": {
		docs: [],
		fix: "A copy or read named a texture or buffer the GPU has not got yet. Render (or upload) it once first: a texture is created on its first use in a render, an attribute on its first draw."
	},
	"native-before-first-render": {
		docs: [],
		fix: "present / readFramebuffer / copyFramebufferToTexture ran before any frame was rendered, so there is no framebuffer. Call renderer.render(scene, camera) at least once first."
	},
	"native-ui-misuse": {
		docs: [],
		fix: "engine.ui.open(name) needs the name of a window. Pass a non-empty string."
	},
	"native-ui-timeout": {
		docs: [],
		fix: "The WebView2 overlay did not finish navigating within the timeout of engine.ui.wait(timeoutMs). Check that the UI page loads (a wrong path or a script error stops it) or pass a longer timeout; headless runs have no overlay and return at once."
	},
	"native-ui-fn": {
		docs: ["recipes/11-ui.md §\"On native (WebView2): a part is a browser module\""],
		fix: "On native, UI parts and templates run inside WebView2 and cannot share closures with Node. Move the part/template into a browser-side ES module and pass { module: './ui/myPart.js' }."
	},
	"native-devbridge-op": {
		docs: [],
		fix: "The dev bridge received an op it does not know. The ops native supports are listed in packages/native/src/devBridge.js; use one of them."
	},
	"native-hot-module": {
		docs: [],
		fix: "A hot-reloaded module must export install(engine) (a material module createMaterial(engine)). Add the missing export to the file named in the message."
	},
	"native-three-internals": {
		docs: [],
		fix: "The native renderer hooks three's drawing pipeline (StandardDrawingPipeline, RenderList) and the installed three no longer has an internal it relies on. packages/native pins three 0.187.0: reinstall that version, or adapt packages/native/src/scene/NativeDrawingPipeline.js to the new three and rerun examples/scene-cull-check.mjs."
	},
	"native-scene-cull-mismatch": {
		docs: [],
		fix: "Verify mode of the native drawing pipeline found a render list that differs from three's own. This is an engine bug: report the scene and the item named in the message; until fixed, a renderer whose drawingPipeline is three's StandardDrawingPipeline draws correctly."
	},
	"native-raytracing-unsupported": {
		docs: [],
		fix: "Ray tracing needs DXR 1.1 (RayQuery) on the GPU; this adapter has none. Turn ray tracing off (quality 'low' / 'medium' draw without it) or run on a DXR 1.1 GPU."
	},
	"native-camera-not-finite": {
		docs: [],
		fix: "The camera's position or world matrix has NaN or Infinity, so nothing can be drawn. Find the game code that writes it (a division by zero, a missing target, a lookAt on the same point, a parent object with a NaN scale) and keep camera.position finite; engine.describe() shows the camera."
	},
	"native-mesh-no-geometry": {
		docs: [],
		fix: "A Mesh in the scene has geometry null or undefined. Usual cause: BufferGeometryUtils.mergeGeometries returned null (inputs with different attributes or a mix of indexed and non-indexed geometry). Give the mesh a geometry or take it out of the scene; the message names the mesh."
	},
	"sky-no-sun": {
		docs: ["recipes/18-sky-weather-water.md §3", "recipes/23-lighting.md §\"Lights: the placeholders, and your own\""],
		fix: "createEngine({ lights: false }) keeps the engine sun out of the scene, so there is no engine sun shadow (the engine's cascades go on that sun). Use createEngine({ lights: true }), or scene.add(engine.gfx.lights.sun, engine.gfx.lights.sun.target) yourself; with your own lights call engine.gfx.sky.environment() too."
	},
	"native-upscale-mode": {
		docs: [],
		fix: "upscale(pass, { mode }) takes 'fsr3', 'dlss' or 'dlss-rr'. Fix the mode string."
	},
	"native-upscale-quality": {
		docs: [],
		fix: "upscale quality is 'quality', 'balanced' or 'performance'. Fix the string."
	},
	"native-upscale-exposure": {
		docs: [],
		fix: "upscale(pass, { exposure }) takes the exposure the picture is multiplied by after the upscaler: a 1x1 texture node (first channel, e.g. exposureNode(...).texture from engine/render/exposureCore.js) or a number > 0. Pass one of those, or leave it out for 1."
	},
	"native-upscale-mrt": {
		docs: [],
		fix: "The scene pass feeding upscale() lacks the MRT outputs the upscaler needs (velocity for every mode, the guide buffers for dlss-rr). Build the pass MRT with upscaleMRT(mode, extra) from upscale/UpscaleNode.js and set it on the scene pass before upscale()."
	},
	"native-upscale-backend": {
		docs: [],
		fix: "UpscaleNode only works on the 3dog.native renderer (NativeRenderer): it needs the addon's FSR 3 / DLSS entry points. Remove the upscale pass on the WebGPU backend."
	},
	"native-dlss-unsupported": {
		docs: [],
		fix: "DLSS Super Resolution needs an NVIDIA RTX GPU with a current driver and the Streamline DLLs beside the addon; the message gives the reason. Use mode 'fsr3' (any DX12 GPU) instead."
	},
	"native-dlss-rr-unsupported": {
		docs: [],
		fix: "DLSS Ray Reconstruction needs an NVIDIA RTX GPU with a current driver and the Streamline DLLs; the message gives the reason. Use mode 'dlss' or 'fsr3', or quality below ultra."
	},
	"native-fsr3-unsupported": {
		docs: [],
		fix: "FSR 3 upscaling could not start on this adapter (the message gives the reason: missing FidelityFX DLL or a feature the GPU lacks). Check that the FidelityFX DLLs are beside the addon, or drop the upscale pass."
	},
	"native-frame-gate": {
		docs: [],
		fix: "frame.gate(node, ...) needs a node that renders in updateBefore (PassNode, RTTNode, GTAONode ...) and, for outputs, a render target; the message names which is missing. Pass such a node, or give { outputs } the textures it writes."
	},
	"native-framegen-input": {
		docs: [],
		fix: "frameGen.enable needs the scene pass of the picture: with the quality pipeline it finds it itself, but a game that draws its own picture (the createEngine draw option) must pass it, frameGen.enable({ scenePass }). That pass also needs a velocity MRT output: frame generation needs motion vectors."
	},
	"native-lightpool-option": {
		docs: [],
		fix: "A lightPool.add / set option is wrong: unknown key, a position that is neither an Object3D nor {x,y,z}, dusk not true / false / 0..1, or a type other than 'point' | 'spot'. The message lists the accepted values."
	},
	"native-rt-builder": {
		docs: [],
		fix: "A ray tracing node (rtNodes, bakedProbes) was built by a node builder that is not HLSLNodeBuilder: these nodes only compile on the 3dog.native renderer. Use them with NativeRenderer, not WebGPURenderer."
	},
	"native-rtgi-option": {
		docs: [],
		fix: "rtGI({ bounces }) takes 1 or 2 bounces. Pass one of them."
	},
	"native-hlsl-binding": {
		docs: [],
		fix: "HLSLNodeBuilder found a binding it has no slot for: a node uses a uniform / texture group the builder did not lay out. This is an internal inconsistency; run the shader with the same builder instance that analysed it, or report the node named in the message."
	},
	"native-quality-camera-type": {
		docs: [],
		fix: "Quality was prepared with one camera projection (perspective or orthographic) and the game camera is the other. A pipeline built for one projection cannot take the other: create the engine with the camera type it will keep."
	},
	"native-quality-scene": {
		docs: [],
		fix: "Quality.render was given a scene other than the one the pipeline was prepared for. When the game swaps its scene, call quality.contentChanged(scene); assigning engine.scene = s does it for you."
	},
	"native-quality-clock": {
		docs: [],
		fix: "Auto exposure adapts on the picture's clock: pass new Quality(renderer, { clock }) where clock is any object whose numeric `time` (seconds) advances with the drawn frames (the native engine passes its own picture clock { time, dt }; a tool may pass { get time() { return performance.now() / 1000; } }), or turn adaptation off with exposure: { fixed: multiplier }."
	},
	"native-quality-unsupported": {
		docs: [],
		fix: "The requested Quality tier or restir mode is not available on this adapter (the message gives the reason, e.g. no DLSS Ray Reconstruction). Use quality 'auto' or a lower tier, or restir 'auto'."
	},
	"native-addon-failed": {
		docs: [],
		fix: "A call into the native addon was refused; the message after 'NativeBackend:' says why (a bad handle, argument out of range, a D3D12 / NVRHI error). The caller passed something the addon cannot use, or a GPU resource was already released."
	},
	"native-readback-disposed": {
		docs: [],
		fix: "The renderer was disposed while a GPU readback (readRenderTargetPixelsAsync, an exposure or GI read) was still in flight, so that readback was rejected. Expected while closing a window or shutting down; otherwise await the readback before calling renderer.dispose()."
	},
	"native-device-removed": {
		docs: [],
		fix: "The GPU device was removed (driver reset or crash, a GPU hang, the card unplugged or its driver updated). The game cannot draw any more: it tells the player, saves and exits. Update the graphics driver; run with THREEDOG_NATIVE_DRED=1 (DRED only, normal timing) or THREEDOG_NATIVE_DEBUG=1 (with the debug layer) for the DRED dump of the pass that hung."
	},
	"native-audio-unavailable": {
		docs: [],
		fix: "No usable sound device (no sound card, it was unplugged, or another program holds it exclusively). The game runs on a silent output (time, music rules and onended go on) and the fault exit logs this once. A headless start never asks the device. Plug in or enable a playback device and restart the game."
	},
	"native-webview-init-failed": {
		docs: [],
		fix: "The offscreen WebView2 for the UI could not start; the message names the step and the HRESULT. A user data folder that cannot be created or written (THREEDOG_WEBVIEW_DATA_DIR, or %LOCALAPPDATA%/threedog-native/webview2/<pid>-<start>) fails at once; a browser process that cannot start shows up as CO_E_SERVER_EXEC_FAILURE (0x80080005) from the controller step about a minute later. Check the folder is writable and the WebView2 Runtime is installed (winget install Microsoft.EdgeWebView2Runtime), then call ui.load again."
	},
	"native-webview-process-failed": {
		docs: [],
		fix: "The WebView2 browser process or the UI page's render process exited after the page had started (killed, crashed, or out of memory), so the UI page is gone. Load the page again (ui.load); if it keeps happening, the WebView2 Runtime or the page itself is crashing."
	},
	"native-vram-unreadable": {
		docs: [],
		fix: "DXGI would not say how much video memory is left (QueryVideoMemoryInfo needs Windows 10 and a driver that supports it). Texture streaming uses half of the adapter's dedicated memory instead (at least 256 MB); describe().vram.source says 'default'. Nothing to fix unless the budget is wrong for this machine."
	},
	"native-shader-failed": {
		docs: [],
		fix: "The DXC shader compiler or the D3D12 pipeline refused the program of a material (the message names the material, the mesh and the compiler's lines). The engine draws that material as a plain stand-in and keeps going: fix the material's nodes, or the TSL it uses, that the HLSL builder cannot express."
	},
	"native-frame-failing": {
		docs: [],
		fix: "Every frame for the last second threw the same kind of error and nothing was drawn, so the game stops instead of showing a frozen picture. The message has the last error and the log file (errors.log in the save folder) has the first."
	},
	"native-framegen-unsupported": {
		docs: [],
		fix: "DLSS frame generation needs an NVIDIA GPU that supports it, a window with foreground focus and the Streamline DLLs; the message gives the reason. Headless runs cannot use it. Leave frameGen off there."
	},
	"native-framegen-reflex-failed": {
		docs: [],
		fix: "NVIDIA Reflex could not be switched on through Streamline (the message has the Streamline result). Update the NVIDIA driver and check the sl.reflex DLL is beside the addon."
	},
	"native-framegen-set-constants-failed": {
		docs: [],
		fix: "Streamline rejected the per-frame camera constants for frame generation. The camera matrices must be finite and the near / far planes valid; the message has the Streamline result."
	},
	"native-framegen-set-tag-failed": {
		docs: [],
		fix: "Streamline rejected a resource tag (depth, motion vectors or color) for frame generation: the texture is missing or in the wrong format. Check the scene pass depth and velocity outputs; the message has the Streamline result."
	},
	"native-dlss-frame-token-failed": {
		docs: [],
		fix: "Streamline would not give a frame token for DLSS. Streamline is not initialised for this device: call DLSS after the renderer is created and before it is disposed."
	},
	"native-dlss-get-function-failed": {
		docs: [],
		fix: "Streamline did not return the DLSS entry point; the DLSS feature is not loaded. Check the NVIDIA driver version and that the Streamline DLLs are beside the addon."
	},
	"native-dlss-set-options-failed": {
		docs: [],
		fix: "Streamline rejected the DLSS options (mode, output size or quality). Use a render size DLSS supports for that quality; the message has the Streamline result."
	},
	"native-dlss-set-constants-failed": {
		docs: [],
		fix: "Streamline rejected the DLSS per-frame constants (jitter, camera matrices, reset). Pass finite camera matrices and the jitter the upscale node computes; the message has the Streamline result."
	},
	"native-dlss-set-tag-failed": {
		docs: [],
		fix: "Streamline rejected a DLSS input tag (color, depth, motion vectors, guides): the texture is missing or in the wrong format. Check the scene pass MRT outputs; the message has the Streamline result."
	},
	"native-dlss-evaluate-failed": {
		docs: [],
		fix: "DLSS evaluation failed on the GPU; the message has the Streamline result. Usually an input texture has the wrong size or state, or the device was lost; look for a device-removed message before this one."
	},
	"native-fsr3-create-failed": {
		docs: [],
		fix: "FidelityFX could not create the FSR 3 context (message has the ffx return code). Check the render and output sizes are non-zero and the FidelityFX DLLs beside the addon match the addon build."
	},
	"native-fsr3-dispatch-failed": {
		docs: [],
		fix: "The FSR 3 upscale dispatch failed (message has the ffx return code). An input texture (color, depth, motion vectors) is missing or has the wrong size or state."
	},
	"native-fsr3-context-released": {
		docs: [],
		fix: "An FSR 3 dispatch ran after its owner's context was released: the UpscaleNode (or its Quality) was disposed while a frame that uses it was still queued. Dispose the Quality between frames, not inside a frame callback, and stop drawing with it before disposing."
	},
	"asset-not-found": {
		docs: [],
		fix: "engine.assets was asked for a model name that is neither in the manifest nor a file under the game's assets/ folder; the message lists the names it does know. Check the spelling or register the file in the manifest."
	},
	"asset-load-failed": {
		docs: [],
		fix: "A model or baked texture could not be read: the file is missing, corrupt, or a KTX2 the bake did not write. The message names the file and the reason; the model already on screen stays. Fix or re-export the file; for a baked texture bake the model again."
	},
	"asset-bake-failed": {
		docs: [],
		fix: "The background bake of a model failed (a BC encoder plugin that is not built, a texture that cannot be decoded, a geometry optimize error). The raw model keeps showing. The message names the model and the stage; run npm run build in packages/native if the BC encoder plugin is missing."
	},
	"asset-format-unsupported": {
		docs: [],
		fix: "Baking takes .glb, .gltf, .fbx and .obj. Convert the model to one of them."
	},
	"asset-convert-failed": {
		docs: [],
		fix: "An .fbx / .obj could not be converted to glb on the way to the bake (GLTFExporter refused it). The message names the file; re-export it from the modelling tool, or give a .glb."
	},
	"asset-baked-missing": {
		docs: [],
		fix: "A packed game lists this model in its bake index but the baked folder or files are gone, so the pack is damaged. Pack the game again."
	},
	"asset-basis-failed": {
		docs: [],
		fix: "A Basis / KTX2 texture inside the model could not be transcoded to PNG for the bake (invalid, HDR or unsupported). Re-export that texture as PNG or JPEG."
	},
	"native-data-addon-missing": {
		docs: [],
		fix: "The data-world native addon (data_core_native.node) is not built. Run npm run build in packages/native."
	},
	"native-artifact-missing": {
		docs: [],
		fix: "A packed game has no precompiled dll for one of its native data systems (missing, or the system code changed after packing); the player's machine never compiles. Pack the game again with tools/pack.mjs."
	},
	"native-msvc-compile-failed": {
		docs: [],
		fix: "MSVC could not compile a native data system. The message ends with the compiler output: fix the generated C++ error it names (usually an expression the system uses that the native target cannot express), and check MSVC is installed."
	},
	"native-post-conflict": {
		docs: [],
		fix: "On native, Quality owns the scene pass, its MRT targets and upscaling. Add post effects in the 'hdr', 'tone', 'ldr' or 'final' slots without needsBuffers, or pass createEngine({ draw }) to own the whole render pipeline."
	},
	"ambience-rule": {
		docs: ["api/ambience.md", "api/audio.md"],
		fix: "An ambience rule names no sound: give sound: a name registered in audio.sounds, or use a reverb / filter acoustic zone rule without sound."
	},
	"camera-clamped": {
		docs: ["recipes/07-camera.md", "api/cameras.md"],
		fix: "A camera value the game asked for is outside the range of the rig, so the rig kept it inside, as documented. Widen the range the message names: followRig({ minDistance, maxDistance, minPitch, maxPitch }), or set it on the rig of the handle (handle.rig.maxDistance = 60)."
	},
	"camera-option": {
		docs: ["recipes/07-camera.md §8", "api/cameras.md"],
		fix: "A camera option is wrong: projection is 'perspective' or 'orthographic' (orthographic needs size > 0 and an EngineCamera or a real OrthographicCamera), engine.camera takes a THREE.PerspectiveCamera or THREE.OrthographicCamera, ground / shots use the values the message lists."
	},
	"character-option": {
		docs: [
			"api/characters.md",
			"recipes/08-animation.md",
			"recipes/09-npc-dialogue.md"
		],
		fix: "A character / NPC option or model name is wrong: the message names the option and the accepted forms, and an unknown model lists the registered ones. An NPC's interact is { op: 'name', args?, ... } or null; characters.support(object, { carry, id }) takes an Object3D with meshes, a listed carry mode and a unique id."
	},
	"collision-misuse": {
		docs: ["api/colliders.md"],
		fix: "A collision call got a wrong argument, e.g. colliders.add needs fn(x, z) => boolean."
	},
	"content-id": {
		docs: ["recipes/04-content-save.md §\"Save format\"", "api/content.md"],
		fix: "A content id is invalid (contains # or /) or defined twice across content files, or a rename table is malformed. Ids are unique per kind across files; saves match on them, so rename through the rename table."
	},
	"content-misuse": {
		docs: ["recipes/04-content-save.md", "api/content.md"],
		fix: "content.load / content files hold something the loader cannot use (an unknown key, a rule needing a module that is not installed, a malformed field table). Install the module named in the message or fix the entry it points at."
	},
	"content-pack": {
		docs: ["recipes/04-content-save.md §2", "api/content.md"],
		fix: "A content pack is not a plain object, carries code where data is expected, or defines a key another pack already has. Give each pack its own ids."
	},
	"content-template": {
		docs: ["recipes/04-content-save.md", "api/content.md"],
		fix: "A content template definition or instance is invalid (missing model, an onUse without op, a key that is not a template field, a module it needs not installed). The message names the template and the field to fix."
	},
	"inventory-misuse": {
		docs: ["recipes/10-items-quests.md", "api/inventory.md"],
		fix: "inventory.define(id): an item id may not contain '#', which marks entry keys (sword#3). Pick an id without it."
	},
	"grids-misuse": {
		docs: ["recipes/16-world.md", "api/grids.md"],
		fix: "grids(): a grid or item name is unknown or defined twice, a mapping lacks toCell / center, a layer / preview material is not a three.js material or has nothing to draw on, a tile set is incomplete, or a Tiled file could not be read (XML instead of JSON, missing file, unsupported setting: the message says the Tiled menu that fixes it). Use a listed name, or the form in the message."
	},
	"content-layer-ignored": {
		docs: ["recipes/20-models-assets.md"],
		fix: "collide.layer works on an upright prop only (a tilted one is held by Rapier, which has no layers): stand the model up, or drop the layer; until then it stops every mover."
	},
	"level-layer-ignored": {
		docs: ["recipes/19-level-blender.md §1", "api/level.md"],
		fix: "The custom property layer on a col_ mesh must be one non-empty text (the name a character lists in passes). Fix it in Blender; until then the wall stops every mover."
	},
	"level-node": {
		docs: ["recipes/19-level-blender.md", "api/level.md"],
		fix: "A level node points at content that is not defined, clashes with another record, or is used before the level loaded. Define the content id, or wait for level:loaded."
	},
	"light-type": {
		docs: ["api/lightPool.md"],
		fix: "lights / lightPool got a light type it does not pool. Use one of the listed types and reserve slots for it."
	},
	"music-track": {
		docs: ["api/music.md"],
		fix: "A music track is defined twice or has neither url nor stems. Define each track once with { url } or { stems }."
	},
	"music-rules-override": {
		docs: ["api/music.md"],
		fix: "music.play() or stop() was called while track rules are on: it acts as music.override(name) and the rules stay paused until the override handle is removed (music.override(name).remove() hands them back). Call override() directly to say so, or turn the rules off."
	},
	"net-option": {
		docs: ["recipes/30-net.md", "api/net.md"],
		fix: "net() needs role 'host' or 'client' and a transport; reconnect() is for clients only."
	},
	"rigid-misuse": {
		docs: ["recipes/13-physics.md §3", "api/rigid.md"],
		fix: "The message says which: an id already used by another body or vehicle (give each its own id); a mesh that another body or a character already owns (one object, one physics owner: remove the first, or give the second its own object); joints lost when newGame / a load rebuilt the physics world (re-create them in a rigid:rebuilt listener, recipe 13 section 3 \"Joints\"); rigid.ragdoll() got something it cannot drive (a skinned character out of its vehicle, with the bones named when they cannot be read); or a moving body left the terrain colliders and froze (raise rigid({ terrainRing }) if it must keep moving there, recipe 13 section 3)."
	},
	"settings-row": {
		docs: ["api/settings.md"],
		fix: "A settings row nobody owns or nobody draws. settings.set() with a key no row owns: use a listed key, add the tab that has the row (settings({ sections })) or define it: settings.define(key, default, apply). A defined row the menu cannot draw, in a missing tab, or drawn twice: give it min/max or options, a tab that exists, or menu: false when your own tab draws it."
	},
	"settings-tab": {
		docs: ["api/settings.md"],
		fix: "settings({ sections }) contains a built-in section that does not exist. Use a listed name, or register one with engine.settings.defineSection(id, { title, render })."
	},
	"time-owner-conflict": {
		docs: ["recipes/02-time-events.md §\"The time table: read the current game time\"", "api/calendar.md"],
		fix: "calendar() and sky({ time }) both set the time of day. calendar owns time while it is installed: move the starting time to calendar({ time }) and remove sky({ time })."
	},
	"save-provider-changed": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "The module of a save part was unloaded or replaced while an earlier part of the same load was still loading, so the data read for it has nobody to take it. The load failed and rolled back (the data stays in the save). Do not unload or replace modules while a load is in flight; retry the load."
	},
	"rollback-incomplete": {
		docs: ["recipes/04-content-save.md §\"Save failures and versions\"", "api/saves.md"],
		fix: "A rollback could not restore one save part: its save() gave nothing or threw before and it has no new-game state to go back to (a save() that threw is never replaced by the new-game state: its real state is unknown), so it keeps what the failed load or op wrote. Make that part's save() return restorable data (or give it a new-game state), then reload the page before retrying."
	},
	"clock-time": {
		docs: ["recipes/02-time-events.md", "api/calendar.md"],
		fix: "A clock time (?time= in the URL, calendar({ time }), sky({ time }), a schedule's at, calendar.add, skip({ to })) is 'HH:MM' such as '18:30' or a fraction of the day 0-1 such as 0.75; words like 'night' are not times."
	},
	"calendar-option": {
		docs: ["recipes/02-time-events.md", "api/calendar.md"],
		fix: "A calendar option, season name or scenario season is wrong (day length not > 0, a season list entry without name / days, a season the calendar does not have). Day, time, seasons and hours per day are calendar({...}) options; sky({ time }) is only the fixed time drawn without a calendar."
	},
	"sky-option": {
		docs: ["recipes/18-sky-weather-water.md", "api/sky.md"],
		fix: "A sky or clouds option has a wrong value (day length, days and seasons are calendar() options). Your own tsl goes through engine.gfx.sky.clouds() and engine.gfx.sky.layer(), not an option key. The message lists the accepted values."
	},
	"terrain-chunk-failed": {
		docs: ["recipes/17-terrain-plants.md §9", "api/terrain.md"],
		fix: "A terrain chunk failed on every try and stays empty (no ground, no collision there). Usually the height / groundType / placement rule throws at that spot: fix what it reads, then engine.terrain.retry() sends the failed chunks again (terrain:chunkFailed names each one)."
	},
	"gen-kind": {
		docs: ["recipes/16-world.md §7", "api/gen.md"],
		fix: "A procedural generator kind is wrong or missing: add it with engine.gen.add (a module { name, run, cell?, inputs?, params? }, usually the default export of virtual:threedog-gen), give a celled kind its cell, keep inputs free of circles, and return plain data from run."
	},
	"terrain-option": {
		docs: ["recipes/17-terrain-plants.md", "api/terrain.md"],
		fix: "A terrain option or terrain edit is wrong (shape mask missing, a brush number not a number, an unknown paint). Use the form in the message."
	},
	"vegetation-option": {
		docs: ["api/vegetation.md", "recipes/17-terrain-plants.md §\"Plants and wind\""],
		fix: "A vegetation option is wrong: positions entries, densityMap form, fade range or a model with several materials. Fix the entry the message points at."
	},
	"vegetation-ignored": {
		docs: ["api/vegetation.md", "recipes/17-terrain-plants.md §\"Plants and wind\""],
		fix: "A model given to vegetation.define has an attribute (uv, color ...) on only some meshes; one instanced geometry keeps only what every mesh has, so its material draws without it. Give every mesh the attribute (a plain uv / white color on the parts that need none), or define the parts as separate species."
	},
	"water-option": {
		docs: ["api/water.md", "recipes/18-sky-weather-water.md"],
		fix: "A water option is wrong; the look goes through engine.gfx.water.setShader({ wave, depthColor, foam, uniforms }). The message lists the accepted values."
	},
	"weather-option": {
		docs: ["api/weather.md", "recipes/18-sky-weather-water.md"],
		fix: "A weather type, field, pool, particle definition or weather.set argument is wrong. The message lists the defined types and the accepted forms."
	},
	"world-option": {
		docs: ["recipes/16-world.md", "api/world.md"],
		fix: "A world option is wrong (an anchor shape, a simulate channel that is not a time channel). Use the form in the message."
	},
	"material-option": {
		docs: ["recipes/20-models-assets.md §15", "recipes/22-shaders.md §\"Ready-made effects: `detail`\""],
		fix: "A material / surface / detail / lighting spec is wrong: an unknown type, texture slot or setting, or a tsl that is not a function. The message names the key and the accepted values."
	},
	"post-effect": {
		docs: ["api/post.md", "recipes/24-post.md §\"Post effect chain\""],
		fix: "A post effect is malformed or clashes: engine.gfx.post.add takes a node function or { name, node } (a three.js Pass is not drawn), with a unique name and a known slot. Change an existing effect with its handle (engine.gfx.post.get(name).set(params), .enabled); add one with engine.gfx.post.add (the one way)."
	},
	"areas-option": {
		docs: ["recipes/23-lighting.md §\"Exposure and the tone curve\"", "api/post.md"],
		fix: "An exposure area (engine.gfx.areas.add) is malformed: box is { min: [x, y, z], max: [x, y, z] } with min <= max, blend is metres >= 0, exposure.min / max are multipliers above 0 with min <= max, ambient is a factor >= 0. The message names the key."
	},
	"post-effect-failed": {
		docs: ["recipes/24-post.md §\"Post effect chain\""],
		fix: "The device could not build the shader of a post effect's own pass (a driver compiler error, or a device limit), so the engine holds that effect off and the frame draws without it. The message ends with what the device said. Same picture on other devices: nothing to do. To run it here: change the option the error points at, then remove the effect and add it again."
	},
	"own-frame": {
		docs: ["THREE.md", "recipes/24-post.md §\"Post effect chain\""],
		fix: "The game draws the canvas itself (its own composer.render() / renderer.render outside engine.onRender), so the engine yielded the frame. Intended: nothing to do. To get the engine frame back delete your render call; to add a pass to it use engine.gfx.post.add(pass)."
	},
	"shader-patch": {
		docs: ["recipes/22-shaders.md §\"Patch a slot\""],
		fix: "A shader patch is malformed: provide a tsl function with a valid slot name, and the material must provide what the patch needs. The message lists the slot names."
	},
	"renderer-backend": {
		docs: ["recipes/21-picture-code.md"],
		fix: "The renderer could not start as asked: WebGPU is unavailable with fallback: 'error', a WebGL-only material (ShaderMaterial or onBeforeCompile) entered the scene. The message names which. The check reads a material as it enters the scene (or is swapped onto a mesh): an onBeforeCompile assigned afterwards is not seen, and never runs."
	},
	"ui-misuse": {
		docs: ["recipes/11-ui.md", "api/hud.md"],
		fix: "A UI part, theme or toast call is wrong (an unknown part or verb, a value of the wrong type, the engine not passed first). The message lists the defined parts and the accepted forms."
	},
	"module-missing": {
		docs: ["recipes/29-modules.md", "api/engine.md"],
		fix: "An engine.gfx.<x> or engine.audio.<x> entry (sky, water, weather, terrain, vegetation, particles, decals, lightPool, hlod, music, ambience) was read while its module is not installed. Add the module with engine.use(...) as the message says; for an optional one ask engine.has('<module name>') first."
	},
	"module-needs": {
		docs: [
			"recipes/29-modules.md",
			"recipes/16-world.md",
			"api/engine.md"
		],
		fix: "A call needs a module that is not installed or not ready yet (the data of NPCs, props and pickups lives in world(), pickups need interactions(), timeline say needs dialogue(), rigid bodies need engine.start() first). Install the module named in the message before the one that needs it (openWorld() already includes world()), or call after engine:ready."
	},
	"tween-property": {
		docs: ["api/timeline.md"],
		fix: "A tween names a property path that does not exist or is not a number / color / vector. Check the path (a.b.c) against the object."
	},
	"level-size": {
		docs: ["api/level.md"],
		fix: "The level is larger than the heightfield resolution allows, so the cell was enlarged (coarser ground). Pass a larger cellSize on purpose, or split the level."
	},
	"nav-build": {
		docs: ["recipes/14-nav.md", "api/nav.md"],
		fix: "The navmesh could not be built from this geometry; paths fall back. The message has the builder's reason (usually too few walkable triangles or wrong cell sizes)."
	},
	"fog-fallback": {
		docs: ["recipes/22-shaders.md §\"Sky and fog hooks\"", "recipes/23-lighting.md §\"Fog: the fog module\""],
		fix: "On WebGPU the engine reads the color of scene.fogNode = fog(color, factor) only when color is a THREE.Color, color(..) or uniform(Color) (new THREE.Color(0xaabbcc), color(0xaabbcc)). With a computed color the sky dome's fog band, the water's grazing reflection and the horizon check cannot follow your fog. Give fog() a color(..) or uniform(Color), or set scene.fog too."
	},
	"nav-fallback": {
		docs: ["recipes/14-nav.md §5", "api/nav.md"],
		fix: "nav() cuts its mesh from a level or from engine.terrain. With neither (or a level still loading) paths use collision A*: they work but ignore nav links, crowds and floor changes."
	},
	"nav-link": {
		docs: ["recipes/14-nav.md §6", "api/nav.md"],
		fix: "A nav link needs both ends within its radius of the mesh (which stops about the agent radius short of every edge) and within maxClimb of its height, and the places where they meet the mesh in the same tile or neighbouring tiles (a tile is tileSize x cellSize meters). Move the end onto walkable ground, raise radius, split a long link in two, or raise tileSize."
	},
	"nav-pending": {
		docs: ["recipes/14-nav.md §5", "api/nav.md"],
		fix: "The navmesh of this body size is still being cut in the build worker, so a sync nav.findPath has no answer yet (status notReady). Ask again in a few frames, use engine.characters.findPath (it waits), or declare the size at load: nav({ sizes: [{ radius }] }), or a character with that radius."
	},
	"nav-height": {
		docs: ["recipes/14-nav.md §5", "api/nav.md"],
		fix: "A height given to a path or a stop is more than a body height from every walkable surface at that spot, so the nearest surface was used. Leave y out to mean the ground, or give the height of the floor you mean."
	},
	"grid-overlap": {
		docs: ["recipes/16-world.md §14", "api/grids.md"],
		fix: "Two grid items claim the same cell; the second is skipped. Move one, or remove the other first."
	},
	"grid-tiled": {
		docs: ["recipes/16-world.md §13", "api/grids.md"],
		fix: "The Tiled map has a part the engine does not read (image layer, layer offset or parallax, collision shapes on tiles). The rest loaded; remove the part in Tiled or ignore this."
	},
	"grid-orphan": {
		docs: ["recipes/16-world.md §14", "api/grids.md"],
		fix: "A placed record names an item the content no longer defines, so it has no size and takes no cells; the record is kept. Define the item again, or remove the record with grid.remove."
	},
	"module-requires": {
		docs: ["recipes/29-modules.md §2", "api/engine.md"],
		fix: "A module requires a capability ('world', 'inventory') no installed module provides yet. Install the engine's part of that name first (engine.use(world(), mine())), or your own module with provides: ['<name>'] (a typo is suggested in the message)."
	},
	"module-provides": {
		docs: ["recipes/29-modules.md §2"],
		fix: "provides is a list of exclusive slot names (provides: ['inventory']); a slot name must not be a shared value's name."
	},
	"module-replaces": {
		docs: ["recipes/29-modules.md §2"],
		fix: "engine.use(mine(), { replaces: 'slot' }): an installed module must hold the slot, a module in the same call must provide it, and no other module may require the old one by its module name (require the slot). The world holds every record, so it is never replaced under modules that use it or after start(): install your world before the modules that need it."
	},
	"module-cycle": {
		docs: ["recipes/29-modules.md §2"],
		fix: "before / after constraints of two or more modules point at each other. Remove one of them or give a module a different stage."
	},
	"module-type": {
		docs: ["recipes/29-modules.md §\"Type: what the module\""],
		fix: "A module's type names what it owns: 'rules' (game logic, the default), 'world' | 'picture' | 'actor' | 'ui' | 'net' | 'tool' (core/engine/moduleTypes.js). This one is not a type: a typo?"
	},
	"module-type-rule": {
		docs: ["recipes/29-modules.md §\"Type: what the module\""],
		fix: "A warning, the call went through: a module did something its type does not usually own (a picture module defining an op or writing world records, a ui module binding keys or registering a save part). Move that part into a module of the right type, or change the type, as the message says, or leave it if the game means it."
	},
	"module-stage": {
		docs: ["recipes/29-modules.md §2"],
		fix: "Modules sort by stage (+ before / after), not by number. Use one of the listed stage names."
	},
	"module-name": {
		docs: ["recipes/29-modules.md"],
		fix: "The module name becomes engine.<name>; it must not be an existing engine property, another module name or a capability another module provides (requires and engine.<name> would reach different modules)."
	},
	"module-handle": {
		docs: ["recipes/29-modules.md §2", "api/engine.md"],
		fix: "ctx.track(handle) (the ctx install / init receive) and engine.session.track(handle) take something with remove(), such as the result of events.on / onFixed / time.after; ctx.borrow(obj, values) takes two objects, and one property has one holder at a time: end the first borrow, or use a shared point (engine.mod) when several parties want the value. A handle tracked after its module was unloaded (an async init resuming after replaces / unload) is removed at once: check what the init does after its await."
	},
	"module-called": {
		docs: ["recipes/01-start.md", "api/engine.md"],
		fix: "engine.use() takes the module object: write engine.use(sky()), not engine.use(sky)."
	},
	"describe-name": {
		docs: ["recipes/28-dev-tools.md", "api/engine.md"],
		fix: "describe.add names share one namespace with the standard fields and module names. Pick a unique name."
	},
	"input-keys": {
		docs: ["recipes/01-start.md", "api/input.md"],
		fix: "Keys are names like 'KeyE', 'Space', 'PadA', 'Mouse0'. The engine binds no gameplay key on its own and modules take no keys option: bind the action the module declares, createEngine({ bindings: { ...presets.bindings.<name> } }) or engine.input.bind('<action>', ['KeyX']); [] = deliberately no key."
	},
	"interaction-option": {
		docs: ["api/interactions.md", "recipes/10-items-quests.md"],
		fix: "The interact part of a world record: radius is meters > 0 or 'any' (from anywhere), hold is seconds the key stays down (a number >= 0), action is an input action name, and label in the record is text (a function goes in the kind: world.define(kind, { parts: { interact: { label } } })). Fix the option the message names."
	},
	"hud-option": {
		docs: ["api/hud.md", "recipes/11-ui.md"],
		fix: "A hud element option is wrong: anchor is one of the listed corners / edges, a counter value is a number or text, a hint needs an action, a button needs run, and kind is counter | bar | button | hint. Fix the option the message names."
	},
	"hud-duplicate": {
		docs: ["api/hud.md", "recipes/10-items-quests.md §12"],
		fix: "hud.add({ kind, id }) with an id that is already on the HUD: one id is one element. Change the one on screen with its handle's set(patch), remove() it first, or give the new one another id. An element added during play ends with the playthrough, so add it again on 'session:start'."
	},
	"describe-threw": {
		docs: ["recipes/29-modules.md §2", "api/engine.md"],
		fix: "A module's describe(e, ctx) hook threw; describe() put { error, code } under that module's name and kept the rest. Fix the hook named in the message (it must return plain data or nothing)."
	},
	"world-plain": {
		docs: ["recipes/16-world.md §10", "api/world.md"],
		fix: "A saved record holds a three.js object, function or class instance. World data must be JSON-like (it is saved and may go to a worker): write { x, y, z } for a vector. A model: world.define('crate', { present: { build: rec => mesh } }), then world.view(id) gets it. Nothing to save: world.add(rec, { save: false }) may hold anything."
	},
	"pickup-misuse": {
		docs: ["recipes/10-items-quests.md", "api/inventory.md"],
		fix: "A pickup part (world.add({ kind: 'pickup', pickup: { ... } })) got a wrong value (give is an item id, which needs inventory(), or omitted with a give function on the kind: world.define(kind, { parts: { pickup: { give } } }); radius is a positive number, count is 1 or more), or engine.pickups.material got something that is not a three.js material."
	},
	"world-id": {
		docs: [
			"recipes/16-world.md",
			"api/world.md",
			"recipes/10-items-quests.md"
		],
		fix: "Two things claim one id: every world record (props, pickups, NPCs, template instances) shares one id space. Omit id to auto-number, give each its own id, or use world.set(id, patch) to update the existing record."
	},
	"world-record": {
		docs: ["recipes/16-world.md", "api/world.md"],
		fix: "The id was never added, was removed, or is misspelled. world.query({ kind }) lists what exists."
	},
	"world-add": {
		docs: ["recipes/16-world.md", "api/world.md"],
		fix: "world.add({ kind, position, ... }) needs a kind; initial records need a stable id; id and kind of an existing record cannot be changed by set()."
	},
	"world-part": {
		docs: ["recipes/16-world.md §20", "api/world.md"],
		fix: "definePart(name, { check, attach, detach }) needs a check or an attach function and one owner per part name: the module that owns the part registers it once; remove its handle before registering another."
	},
	"world-present": {
		docs: ["recipes/16-world.md", "api/world.md"],
		fix: "world.define(kind, { present: { build } }) must return a three.js object (or use show: rec => false to hide). Errors inside build also land here."
	},
	"bad-position": {
		docs: ["CONVENTIONS.md", "api/world.md"],
		fix: "A position was NaN, out of range or the wrong shape: a Vector3 used like an array (v[0]), a missing field, a division by zero upstream, or the old (x, z) number form. A position is one argument: a Vector3, [x, y, z] or { x, z }; a 2-element [x, z] array does not work."
	},
	"state-value": {
		docs: ["recipes/28-dev-tools.md"],
		fix: "applyState got a value it cannot use: the message names the key and the accepted forms. Nothing was applied."
	},
	"content-place": {
		docs: ["recipes/04-content-save.md §2", "api/content.md"],
		fix: "content.load references a place that has no coordinates, or needs world() for props / pickups. Give the place in content.load({ places }) or add the marker to the level."
	},
	"container": {
		docs: ["recipes/10-items-quests.md §\"Chests: open a chest in the level\"", "api/inventory.md"],
		fix: "Container id / capacity / count was invalid, or a container used in transfer was never created. Create it first with inventory.of(id, { capacity })."
	},
	"npc-behavior": {
		docs: ["recipes/09-npc-dialogue.md §\"Changing behavior / custom\"", "api/characters.md"],
		fix: "The schedule / behavior name is unknown. Register it with engine.characters.npcs.behavior(name, { near, far }) before npcs.add, or use a listed built-in."
	},
	"unknown-option": {
		docs: ["api/engine.md", "CONVENTIONS.md"],
		fix: "An options key is misspelled or does not exist for this call (ignored, so the feature silently does nothing). Use the suggested key or one of the listed options."
	},
	"unknown-name": {
		docs: ["CONVENTIONS.md", "api/engine.md"],
		fix: "A name (action, item, asset, weather, text key, ...) was never registered or has a typo. The message lists the registered names."
	},
	"event-typo": {
		docs: ["api/events.md"],
		fix: "This event name is one letter or so from an engine event, and nothing emits it. Use the suggested name; if this really is a new event of your own, ignore the warning."
	},
	"owned-prop": {
		docs: ["recipes/21-picture-code.md §\"Who writes it\"", "THREE.md"],
		fix: "The engine wrote this value on its own (sky, camera, fog distance ...); your direct write took it over, so the engine no longer changes it. Intended: say so with the manual() call in the message. Not intended: give it back with manual(key, false) and adjust it with set(...)."
	},
	"picture-held": {
		docs: ["recipes/21-picture-code.md §9"],
		fix: "A picture value is held by a part (provides) and other code wrote it, so one of the two never reaches the screen. Delete the stray write; or swap the holder with engine.use(mine(), { replaces: slot }); or, when both need a say, make it a shared value the holder reads (recipes/21-picture-code.md §9)."
	},
	"picture-leftover": {
		docs: ["recipes/21-picture-code.md §9"],
		fix: "A picture part was removed and what it added stayed. In its install, hand each thing to ctx.track({ remove() { ... } }) (or undo it in dispose), so it goes with the part (recipes/21-picture-code.md §9)."
	},
	"module-unuse": {
		docs: ["recipes/29-modules.md §2"],
		fix: "engine.unuse(name): the module must be installed, and no other module may still require it or a slot only it provides. Unload the dependent first, or swap the provider with engine.use(mine(), { replaces: 'slot' })."
	},
	"picture-conflict": {
		brief: true,
		docs: ["recipes/21-picture-code.md §8"],
		fix: "Two places write this value, so one write never shows. Pick the one that owns the value and delete the other, or turn the second into a signal the owner reads (recipes/21-picture-code.md §6). Both lines are in the message."
	},
	"movement": {
		docs: ["api/characters.md", "api/engine.md"],
		fix: "createEngine({ movement }): every movement value is a number > 0. A typo in a name gives undefined; the message names the key."
	},
	"commit-fallback": {
		docs: ["api/jobs.md"],
		fix: "commits.request() needs fallback: () => result. Async results apply at fixed steps; when a result is late, the fallback computes it on the main thread, so the outcome never depends on machine speed."
	},
	"asset-critical": {
		docs: ["recipes/20-models-assets.md §9", "api/assets.md"],
		fix: "An asset marked critical: true in the manifest (or an engine.loading.track step) failed, so start() stopped instead of starting a broken game. The line names the file, HTTP status and manifest. Fix the path or the file; if the game can run without it, drop critical so it falls back. engine.loading.list({ phase: \"failed\" }) or threedog status shows every failure."
	},
	"asset-missing-ref": {
		docs: ["recipes/20-models-assets.md", "api/assets.md"],
		fix: "The model file loaded, but a file it references (texture image or .bin) is missing, usually after moving the .gltf without its folder or a case mismatch in the referenced name. Export as .glb (everything in one file) or copy the referenced files next to it."
	},
	"asset-needs": {
		docs: ["recipes/20-models-assets.md §8", "api/assets.md"],
		fix: "A model file lacks a node or animation clip its manifest entry declares in needs: { nodes, clips }, usually a re-export that dropped or renamed it. The line names each missing part and the closest name in the file. Restore it in the model (Blender: keep the name, check the action is not unused and has a fake user or is in an NLA track), or change needs. `threedog assets check` reads the same declaration from the glb without running the game."
	},
	"asset-not-loaded": {
		docs: ["api/assets.md", "recipes/20-models-assets.md"],
		fix: "assets.modelNow only hands out a model something already loaded; it never starts a load. A code-built model loads too (built, or read from the bake cache). Write `modelNow(name) ?? await model(name)`, or mark it preload: true and await assets.preload() before the code that must not wait."
	},
	"asset-lod": {
		docs: ["recipes/27-perf.md §8", "api/assets.md"],
		fix: "assets.lod and a prop's lod need level files from `threedog assets optimize --lod` (skipped models say why in its report), distances as rising meters, and levels made from the same version of the model. A LOD object is never batched, so for many copies of a light model drop lod and let engine.gfx.batching draw them."
	},
	"asset-fallback-cycle": {
		docs: ["api/assets.md"],
		fix: "Entries name each other as fallback (A falls back to B, B back to A), so a failed load would wait on itself forever. The line lists the chain. Give one of them no fallback, or point it at a file that loads."
	},
	"asset-load": {
		docs: ["api/assets.md", "recipes/20-models-assets.md"],
		fix: "Read the reason in the message first. \"called before the backend is initialized\" means the load ran before engine.start() finished: await engine.start() first, or register the file in a manifest. Otherwise the file was not found (404) or is not valid. Check the path (files under public/ are served from /), the extension, and the case of the name. A file that is not critical falls back (a registered fallback, a stand-in texture, silence) and the game runs on; engine.loading.get(name) has the details."
	},
	"audio-unsupported": {
		docs: ["api/audio.md"],
		fix: "No AudioContext in this browser / test environment. Guard calls with typeof AudioContext, or skip audio in headless tests."
	},
	"indexeddb": {
		docs: ["api/saves.md", "recipes/04-content-save.md §\"Save failures and versions\""],
		fix: "Saves use IndexedDB, which is blocked in private windows and some embedded browsers. Test in a normal window, or export / import the save as a file."
	},
	"gameplay-frozen": {
		docs: ["recipes/28-dev-tools.md §15", "recipes/29-modules.md §2"],
		fix: "In dev / tests a gameplay error freezes the game on purpose, so half-applied state is not mistaken for normal. Read the error printed with it (engine.dev.error has where + message), fix it, reload."
	},
	"canvas-released": {
		docs: ["api/engine.md"],
		fix: "engine.dispose() gave the WebGL context back to the browser, so that canvas cannot draw again. Create the new engine on a new canvas, or dispose the old one with engine.dispose({ keepContext: true })."
	},
	"dispose-options": {
		docs: ["api/engine.md"],
		fix: "engine.dispose() takes nothing or { keepContext: true }."
	},
	"tsl-misuse": {
		docs: ["recipes/22-shaders.md"],
		fix: "A threedog/tsl function cannot work here; the message says why. Usually: pass the engine, draw with the engine renderer, on a Mesh or InstancedMesh."
	},
	"vertex-inputs": {
		docs: ["recipes/22-shaders.md §\"The engine's shader\""],
		fix: "One program needs more vertex inputs than the device has (16 on most; WebGPU also 8 vertex buffers). The message counts what stacked up: geometry attributes the material reads, the instance matrix (4) and color (1), last frame's matrix for temporalAA's velocity buffer (4), engine patches, your own attribute nodes. Drop what is not read, pack per-instance values into one vec4, or move them to a storage buffer (instancedArray from three/tsl); temporalAA off frees 4."
	},
	"texture-bindings": {
		docs: ["recipes/22-shaders.md §\"The engine's shader\""],
		fix: "One shader stage binds more sampled textures or samplers than the device allows (16 each on most). The message names the material and counts them, with the shadow maps and environment / cube maps among them. Use fewer texture layers, pack maps into one texture's channels, or cast shadows from fewer lights."
	},
	"patch-needs-tsl": {
		docs: ["recipes/22-shaders.md §\"Turning it on\""],
		fix: "The engine draws with WebGPURenderer and node materials (TSL). A patch of this material has no tsl function: give it one (a patch: { name, slot, tsl }). The message names the patch."
	},
	"swarm-full": {
		docs: ["recipes/15-combat.md §\"Time, saves, limits\""],
		fix: "The swarm holds capacity objects and spawn returned -1, so that object does not exist. Raise capacity in engine.swarm({ capacity }), or remove objects sooner; describe().swarm.<name>.dropped counts the refused spawns."
	},
	"swarm-handle": {
		docs: ["recipes/15-combat.md §\"The id rule\""],
		fix: "free takes a handle, not a row: rows move when objects are removed. Inside onStep or near pass d.id[i]; to remove the object onStep is on, return false."
	},
	"swarm-step": {
		docs: ["recipes/15-combat.md"],
		fix: "swarm.onStep(fn) sets the one function that runs every fixed step: pass a function, once at setup, not from onFixed. Do several jobs in one function, or h.remove() the old one first."
	},
	"swarm-field": {
		docs: ["recipes/15-combat.md"],
		fix: "spawn() was given a name that is no column. Columns are x, y, z, the names in engine.swarm({ fields }), and with { color: true } r, g, b and the spawn key color."
	},
	"swarm-name": {
		docs: ["recipes/15-combat.md §\"Time, saves, limits\""],
		fix: "Swarm names are unique: they are the keys in describe() and in saves. Pick another name, or dispose() the old swarm first."
	},
	"swarm-disposed": {
		docs: ["recipes/15-combat.md §\"Time, saves, limits\""],
		fix: "This swarm was disposed. Make a new one with engine.swarm(options), or keep it and call clear() to empty it."
	},
	"module-disabled": {
		docs: ["recipes/29-modules.md §2"],
		fix: "A picture or ui module (particles, sky, music, a panel...) threw and was switched off; the game keeps running without it. The error printed with it is the real cause."
	},
	"decal-option": {
		docs: ["recipes/25-particles-decals.md §\"Surface decals\"", "api/decals.md"],
		fix: "engine.gfx.decals (define, add, material) got a wrong argument: define takes a non-empty name first, add takes a position or raycast hit and an optional defined kind."
	}
};
// node_modules/threedog/core/base/docRef.js
/** GitHub-style heading anchor: "4b. Third-person action" -> "4b-third-person-action" (letters of any script kept) @param {string} h */
var docSlug = (h) => h.trim().toLowerCase().replace(/[`*]/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
var REF = /^\s*([^\s#§"]+\.md)\s*(?:§(\d+[a-z]?)|§"((?:\\.|[^"\\])+)"|#([\p{L}\p{N}_-]+)|"((?:\\.|[^"\\])+)")?\s*$/u;
var unescape = (s) => s.replace(/\\(.)/g, "$1");
/** One pointer read back: { file, sec?: number, title?: start of the heading, anchor?: #anchor }, or null when any part of it does not parse. @param {string} ref */
function parseDocRef(ref) {
	const m = REF.exec(String(ref));
	if (!m) return null;
	const title = m[3] ?? m[5];
	return {
		file: m[1],
		...m[2] ? { sec: m[2] } : {},
		...title ? { title: unescape(title) } : {},
		...m[4] ? { anchor: m[4] } : {}
	};
}
/**
* The shell command that prints a section in full, safe to paste in bash and PowerShell: the #anchor form, no quotes. A section number becomes `#3b`
* and a heading its anchor (`#light-you-can-see-in-the-air`); --read takes an anchor that starts the heading's anchor, so a heading start is enough.
* @param {string} ref any pointer parseDocRef reads; '' when it does not parse
*/
function docReadCommand(ref) {
	const r = parseDocRef(ref);
	if (!r) return "";
	const a = r.sec ?? (r.title ? docSlug(r.title) : r.anchor);
	return `threedog how --read ${r.file}${a ? "#" + a : ""} --full`;
}
/** Pointers printed as one line, with the command that prints the first one: the AI need not open a whole page to find the section. @param {string[]} refs */
function docRefsLine(refs) {
	if (!refs?.length) return "";
	const cmd = docReadCommand(refs[0]);
	return `${refs.join(", ")}${cmd ? ` (${cmd})` : ""}`;
}
// node_modules/threedog/core/base/util.js
/** A plain data object: { } or Object.create(null); not an array, class instance, three.js object or function */
var isPlainObject = (v) => isObject(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
/** Is v an object at all (class instances count; not null, not an array)? isPlainObject is the strict answer, for data that must stay plain */
var isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** Is o an options object a game passed (not a number, string, array, Three.js object, vector or color)? Data checks use it where a field may also be a name or a list */
var isOptions = (o) => isObject(o) && !o.isObject3D && !o.isVector3 && !o.isColor;
/**
* f() or null when it throws. For read-only reports (thing.explain and its module parts) that join several sources: one source that cannot
* answer (an unknown template, a disposed part) leaves its field null instead of failing the whole report. Never for gameplay paths.
*/
var orNull = (f) => {
	try {
		return f();
	} catch {
		return null;
	}
};
/** One value or a list, as a list @template T @param {T | T[]} v @returns {T[]} */
var list = (v) => Array.isArray(v) ? v : [v];
/** A model name in model / lod position: 'pine' or ['flower', 0xff0000] (content data and vegetation.define take the same form) @param {any} m */
var isModelName = (m) => typeof m === "string" || Array.isArray(m) && typeof m[0] === "string";
/** Is o root, or does it hang under root? @param {any} o @param {any} root */
function isUnder(o, root) {
	for (let p = o; p; p = p.parent) if (p === root) return true;
	return false;
}
/** Is o visible, itself and every parent (what traverseVisible checks)? @param {any} o */
function isShown(o) {
	for (let p = o; p; p = p.parent) if (!p.visible) return false;
	return true;
}
/** Does a visible light pass test (shadows on: l => l.castShadow)? @param {any} scene @param {(l: any) => boolean} test */
function someLight(scene, test) {
	let hit = false;
	scene.traverseVisible((o) => {
		if (o.isLight && test(o)) hit = true;
	});
	return hit;
}
/** Read a dotted path ('a.b.c'); undefined as soon as a step is missing @param {any} obj @param {string} path */
function getPath(obj, path) {
	let v = obj;
	for (const k of path.split(".")) v = v?.[k];
	return v;
}
/** Run a generator to its end and return its value: the one-go form of a sliced job (an A* or portal search, a skip's segments) where nothing waits between slices */
var runToEnd = (g) => {
	let s;
	while (!(s = g.next()).done);
	return s.value;
};
/** Bytes as base64 text. btoa takes a string and String.fromCharCode takes its arguments on the stack, so the bytes go through in chunks (one spread over a big array overflows the stack) @param {ArrayBuffer | ArrayBufferView} data */
function bytesToBase64(data) {
	const bytes = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
	let s = "";
	for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
	return btoa(s);
}
// node_modules/threedog/core/base/spelling.js
/** Edit distance (case-insensitive; swapping two adjacent letters counts as 1, e.g. jupm -> jump) */
function distance(a, b) {
	a = a.toLowerCase();
	b = b.toLowerCase();
	const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
	for (let j = 1; j <= b.length; j++) d[0][j] = j;
	for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
		d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
	}
	return d[a.length][b.length];
}
/**
* The entry of list closest to name; null if too far. Without maxDist the limit scales with length (longer names tolerate more errors).
* Too far by spelling, a name of 4+ letters that is part of exactly one entry still matches ('forward' -> 'moveForward'): AIs often drop a prefix.
*/
function closest(name, list, maxDist) {
	name = String(name);
	const limit = maxDist ?? (name.length <= 4 ? 1 : name.length <= 8 ? 2 : 3);
	let best = null, bd = 1e400;
	for (const c of list) {
		if (c === name) continue;
		const d = distance(name, String(c));
		if (d < bd) {
			bd = d;
			best = c;
		}
	}
	if (bd <= limit) return best;
	if (maxDist != null || name.length < 4) return null;
	const low = name.toLowerCase(), part = [...list].filter((c) => String(c).toLowerCase().includes(low));
	return part.length === 1 ? part[0] : null;
}
/** three's PropertyBinding.sanitizeNodeName: the name the engine sees ("door.001" -> "door001", spaces -> "_") */
var sanitize = (n) => String(n ?? "").replace(/\s/g, "_").replace(/[[\].:/]/g, "");
// node_modules/threedog/core/base/validate.js
var STRINGS = {
	unknownKey: "{where}: unknown option \"{key}\", {hint}",
	didYouMean: "did you mean `{name}`?",
	available: "available options: {list}",
	missing: "{what} \"{name}\" does not exist, {hint} (available: {list})",
	missingFar: "{what} \"{name}\" does not exist (available: {list})",
	none: "none yet",
	more: ", ... {n} total",
	eventTypo: "event \"{name}\" was never emitted or listened to; did you mean `{hint}`? (shown only because the names are similar; ignore it if this really is a new event)",
	kinds: {
		action: "action",
		bus: "audio bus",
		synth: "synth",
		event: "event",
		particle: "particle effect",
		asset: "asset",
		text: "text key",
		module: "module",
		weather: "weather",
		dialogue: "dialogue",
		node: "dialogue node",
		shot: "camera shot",
		track: "music track",
		entityType: "entity type",
		quest: "quest",
		ease: "easing",
		step: "timeline step",
		animState: "animation state",
		clip: "animation clip",
		item: "item",
		vegetation: "vegetation",
		state: "scenario",
		condition: "condition word",
		effect: "effect word",
		flowState: "flow state",
		material: "material"
	}
};
/**
* Fill {name} placeholders from p (an unknown or null one stays as written). The one copy core shares (threadPure.js keeps its own: it must stay import-free).
*/
var fmt = (s, p) => s.replace(/\{(\w+)\}/g, (m, k) => p[k] ?? m);
var live = 0;
var quiet = 0;
var enabled = () => live === 0 || quiet < live;
/** Dev mode: npm run dev, or the test bundle built by npm test / npm run shot (vite.config defines import.meta.env.THREEDOG_TEST when THREEDOG_TEST is set). */
var DEV = import.meta.env ? !!(import.meta.env.DEV || import.meta.env.THREEDOG_TEST) : false;
/** A production build of a game (not the dev server, not a test, not plain Node): the one place the heavy inspect tools load lazily instead of at start (core/inspect/dev.js). Same literal-read rule as DEV */
var PROD = import.meta.env ? !import.meta.env.DEV && !import.meta.env.THREEDOG_TEST : false;
/** Whether error hints (fix text + doc pages) exist: dev, the test bundle and plain Node (the tools read them); a release build drops them @internal */
var HINTS_ON = import.meta.env ? DEV : true;
/** Positions and speeds beyond this are damage, not a big world: float32 models are already centimetres off at 1e5 and useless far before 1e7 @internal */
var SAVE_MAX = 1e7;
/** A number the running game can take. Past SAVE_MAX the ground loops around it never end, or a step later a position goes out of range @internal */
var saveNumberOk = (v) => Number.isFinite(v) && Math.abs(v) <= 1e7;
/** Whether a position can be written: [x, y, z], or { x, z } with y left out or a number, each one a save can hold (a save with a bigger one never loads). The one answer; thing.set asks it in can, world's putPos before it writes @param {any} p @returns {boolean} @internal */
var goodPos = (p) => Array.isArray(p) ? p.length === 3 && p.every(saveNumberOk) : saveNumberOk(p?.x) && saveNumberOk(p?.z) && (p.y === void 0 || saveNumberOk(p.y));
/** The Vite dev server itself (npm run dev, not the test bundle): only it serves /__threedog endpoints and the dev bridge. The other spelling of "dev", named so nothing reads import.meta.env.DEV on its own. */
var DEV_SERVER = import.meta.env ? !!import.meta.env.DEV : false;
/** The build saw a baked lightmap directory (gameConfig defines THREEDOG_LIGHTMAP); undefined outside a vite build (native), where the host is asked instead @internal */
var LIGHTMAP_BAKED = import.meta.env ? !!import.meta.env.THREEDOG_LIGHTMAP : void 0;
/** Vite's base URL ('/' outside Vite) */
var BASE_URL = import.meta.env ? import.meta.env.BASE_URL ?? "/" : "/";
var warned = /* @__PURE__ */ new Set();
var WARNED_MAX = 2e3;
/** True the first time a key is seen (and remembers it); false for a repeat, or when the set is full @param {string} key */
function firstTime(key) {
	if (warned.has(key) || warned.size >= WARNED_MAX) return false;
	warned.add(key);
	return true;
}
var said = [];
var SAID_MAX = 20;
var saidCount = 0;
/**
* The one check behind every `.material = m` setter a module hands out.
* @param {string} code  the module's error code
* @param {string} what  what is being set, e.g. 'engine.gfx.water.material'
* @param {any} m  the value
* @param {string} [next]  what to write instead, appended to the message
* @internal
*/
function needMaterial(code, what, m, next = "") {
	if (!m?.isMaterial) throw codedError(code, `${what} takes a three.js Material, got ${m}${next}`);
}
/**
* Count one engine's createEngine({ validate }) for the page-wide warnings; returns the release for dispose().
* @param {boolean | undefined} on
* @returns {() => void}
* @internal
*/
function trackValidate(on) {
	const off = on === false;
	live++;
	if (off) quiet++;
	let done = false;
	return () => {
		if (done) return;
		done = true;
		live--;
		if (off) quiet--;
	};
}
/**
* Warn only once (no warning when checks are off). The one dedupe for engine warnings: modules do not keep private "already warned" sets.
* @param {string | (() => string)} msg  the text, usually coded(code, text) so it carries its fix; a function (with a key) builds it only when it is said,
*   for a call on a hot path whose text is costly to build (a value read every frame)
* @param {string} [key]  what counts as "the same warning" when the text has changing parts (a measured value each second, a stack line); default the text
*/
/** Whether v is a Promise or any thenable. The one test the engine's sync contracts use (syncOnly below). @param {unknown} v */
var isThenable = (v) => typeof v?.then === "function";
/**
* Guard a callback whose contract is synchronous (op run, frame / fixed / render hooks, install, dispose, a listener inside a load): the engine does not await what it
* returns, so a Promise would count as done while its writes and its failure happen outside the op's rollback, the frame's error tiers or the save's transaction.
* That is a programming error: dev (and strict, always) throws a coded error naming the callback; release warns once. It never awaits the thenable.
* Callbacks that DO accept async (module init, a save part's load / afterLoad, flow.transition) must not call this.
* @param {unknown} r  what the callback returned
* @param {string} what  who it was: "ops.run('shop.buy')", "hook frame of module fishing"
* @param {boolean} [strict]  throw in release too (an op: its failure must reach the caller)
*/
function syncOnly(r, what, strict = false) {
	if (!isThenable(r)) return;
	const text = `${what} returned a Promise, but it must be synchronous: the engine does not wait for it, so what it does after its first await escapes the rollback, error handling or save transaction around it. Do the async work outside (await it first, then call this with the result) and keep this callback plain`;
	if (DEV || strict) throw codedError("engine-misuse", text);
	warnOnce(coded("engine-misuse", text), what);
}
function warnOnce(msg, key = msg) {
	if (typeof msg === "function" && key === msg) throw new Error("warnOnce(textFactory, key): a text factory needs a key, or every call is a new function and nothing dedupes");
	if (!enabled() || !firstTime(key)) return;
	if (typeof msg === "function") msg = msg();
	if (DEV) {
		saidCount++;
		if (said.length < SAID_MAX) {
			const h = hintFor(msg);
			said.push({
				code: h?.id ?? null,
				text: msg.replace(/ \[[a-z][a-z0-9-]*\]$/, ""),
				fix: h?.cause ?? null
			});
		}
	}
	console.warn(DEV ? msg + hintText(msg) : msg);
}
/** Dev: the warnings said so far on this page, { count, list: [{ code, text, fix }] } (list capped at the first 20), or null when there were none @internal */
var warningsSaid = () => saidCount ? {
	count: saidCount,
	list: said.map((w) => ({ ...w }))
} : null;
/**
* A dev note that is not a problem (a hot swap happened, why a shared value shows another number): console.info with the '[threedog] ' prefix,
* silenced like warnings by validate: false. Why here and not console.info at the call: one prefix, one switch, one dedupe (R45 flags a bare call).
* @param {string} msg
* @param {string} [key]  print once per page for this key; without a key every call prints
*/
function note(msg, key) {
	if (!enabled() || key !== void 0 && !firstTime(key)) return;
	console.info("[threedog] " + msg);
}
var listText = (list) => {
	const a = [...list];
	return a.length ? a.slice(0, 15).join(", ") + (a.length > 15 ? fmt(STRINGS.more, { n: a.length }) : "") : STRINGS.none;
};
/** Text like 'xxx "name" does not exist, did you mean `yyy`? (available: a, b, c)', shared by errors and warnings. */
function missingText(kind, name, list) {
	const c = closest(name, list), p = {
		what: STRINGS.kinds[kind] || kind,
		name,
		list: listText(list)
	};
	return c ? fmt(STRINGS.missing, {
		...p,
		hint: fmt(STRINGS.didYouMean, { name: c })
	}) : fmt(STRINGS.missingFar, p);
}
/** A name does not exist: warn once */
function warnMissing(kind, name, list) {
	if (!enabled() || warned.has(kind + "\0" + name)) return;
	warnOnce(coded("unknown-name", missingText(kind, name, list)), kind + "\0" + name);
}
/**
* The one unknown-option rule, shared by readParams (options: strict) and checkOptions (extensible data): text for a key not in known, or null when it is fine.
* Why one function: the "did you mean" search and the wording must not drift between the two readers.
* soft: a key with no close match is not reported (data like items and template state, where games add their own fields).
*/
function unknownOptionText(where, key, known, { soft = false } = {}) {
	if (known.includes(key)) return null;
	const c = closest(key, known);
	if (!c && soft) return null;
	return fmt(STRINGS.unknownKey, {
		where,
		key,
		hint: c ? fmt(STRINGS.didYouMean, { name: c }) : fmt(STRINGS.available, { list: known.join(", ") })
	});
}
/**
* Unknown keys in extensible data (item definitions, template instance state, material specs: objects where games add their own fields): warn once.
* Options bags of public calls do not come here: they go through readParams (core/base/params.js), where an unknown key throws in dev with the
* did-you-mean and warns once in a release build. Why two kinds: a misspelled option is always a bug and should stop on the spot; extra fields in extensible data may be the game's own, so only near-spellings are hinted (loose).
* where is the origin (such as 'inventory.define()'), known are the keys the code reads. loose: report only near-misses.
*/
function checkOptions(where, opts, known, { loose = false } = {}) {
	if (!enabled() || !isOptions(opts)) return;
	for (const k of Object.keys(opts)) {
		const msg = unknownOptionText(where, k, known, { soft: loose });
		if (!msg) continue;
		warnOnce(coded("unknown-option", msg));
	}
}
/**
* Event name very close to another known event (dev only): warn only when 1 letter differs (2 for long names), to avoid false positives on the game's own
* events.
*/
function checkEventName(name, known) {
	const c = closest(name, known, name.length >= 12 ? 2 : 1), digits = (s) => s.replace(/\d+/g, "#");
	if (c && digits(c) !== digits(name)) warnOnce(coded("event-typo", fmt(STRINGS.eventTypo, {
		name,
		hint: c
	})));
}
/**
* Freeze a shared definition (content template, item, entity type) and every plain object / array inside it, in place; returns it.
* Every instance reads the same definition, so a write would silently change all of them: frozen, the write throws instead
* (error hint 'frozen-definition' says to keep per-instance state on the world record). Functions and class instances are left alone.
* @example const def = freezeDef({ state: { opened: false } }); def.state.opened = true;   // TypeError: Cannot assign to read only property 'opened'
* @template T
* @param {T} v
* @returns {T}
*/
function freezeDef(v) {
	if (!v || typeof v !== "object" || Object.isFrozen(v)) return v;
	const proto = Object.getPrototypeOf(v);
	if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) return v;
	Object.freeze(v);
	for (const k of Object.keys(v)) freezeDef(v[k]);
	return v;
}
// node_modules/threedog/core/base/errorHints.js
/** @typedef {{ id: string, match: RegExp, cause: string, docs: string[] }} ErrorHint */
/** @type {ErrorHint[]} */
var ERROR_HINTS = [
	{
		id: "frozen-definition",
		match: /Cannot (assign to read only property '[^']*' of object '(#<Object>|\[object Array\])'|add property [^,]*, object is not extensible|delete property '[^']*' of (#<Object>|\[object Array\]))/,
		cause: "Definitions (content templates, items, entity types) are shared by every instance and frozen. Keep per-instance state on the world record (engine.world.set(id, { opened: true })) or in its container; define another template for a different kind of thing.",
		docs: ["recipes/04-content-save.md §10", "recipes/16-world.md §2"]
	},
	{
		id: "not-installed",
		match: /Cannot read properties of undefined \(reading '[\w$]+'\)|engine\.[\w$]+(\.[\w$]+)* is undefined/,
		cause: "A plain TypeError: something was undefined where code read a property, and the message does not say which. If the stack line reads engine.<module>, that module is not installed (engine.use(...)) or the code ran before engine.start() finished; otherwise it is a missing object, array item or misspelled field in the game own code. Check the stack for the line.",
		docs: ["recipes/01-start.md", "api/engine.md"]
	},
	{
		id: "tsl-stack",
		match: /No stack defined for assign|Cannot read properties of null \(reading '(?:If|Switch|Loop|assign|addAssign|subAssign|mulAssign|divAssign)'\)/,
		cause: "TSL control flow (If, Switch, Loop) and .assign() require an active shader function stack: wrap them inside Fn(() => { ...; return result; })(). If they are already inside Fn(), two copies of three/tsl were bundled so currentStack is split across modules (run threedog doctor and use gameConfig from @threedog/tools/vite).",
		docs: ["recipes/22-shaders.md §\"Mistakes, each with the fix\""]
	},
	{
		id: "null-value",
		match: /Cannot read properties of null \(reading '[\w$]+'\)|[\w$.]+ is null/,
		cause: "A value was null where code read a property: a lookup or helper returned null (document.querySelector found nothing; three.js BufferGeometryUtils.mergeGeometries returns null when the geometries have different attributes and logs which one in the console just before). Check the stack for the line and what produced the value.",
		docs: ["THREE.md", "recipes/28-dev-tools.md"]
	},
	{
		id: "fall-prevent",
		match: /\bpreventDefault is not a function/,
		cause: "The character:fall event can no longer be cancelled: falling is the rule 'fall'. To leave a fall to the game: engine.mod('fall', { owner: 'game', id: 'player', set: false }).",
		docs: ["recipes/03-shared-ops.md §\"The rules in full\""]
	},
	{
		id: "thing-explain",
		match: /\.explain is not a function/,
		cause: "engine.explain is the one way to ask why: what engine.thing(id).explain() gave is engine.explain({ thing: id }).detail.",
		docs: ["recipes/28-dev-tools.md §28"]
	},
	{
		id: "pause-guess",
		match: /\b(?:time\.(?:pause|stop|resume)|engine\.(?:pause|resume|stop)) is not a function/,
		cause: "The engine has no pause method of that name. To pause the world call engine.time.freeze(owner): it returns the handle that releases it (handle.remove()); settings({ freezeWorld: true }) does it for a menu.",
		docs: ["recipes/05-flow.md §1", "api/engine.md"]
	},
	{
		id: "not-function",
		match: /[\w$.]+ is not a function/,
		cause: "The method name is wrong, or the module is not installed (the property is then undefined). Check spelling against api/<module>.md.",
		docs: ["api/engine.md", "CODEMAP.md"]
	},
	{
		id: "resource-load",
		match: /Failed to load <(img|script|link|audio)/,
		cause: "The browser could not load a file the page references (404 or wrong type). Check the path (files under public/ are served from /), the extension and the case of the name.",
		docs: ["api/assets.md", "recipes/20-models-assets.md §6"]
	}
];
var TAGS = /\[([a-z][a-z0-9-]*)\]/g;
/**
* The code a message is tagged with: the last "[word]" that is a known code or hint id, else null.
* Why known-only and last: messages also hold other brackets ("[engine] ... threw", "[threedog] patch ..."), and single-word codes
* (container, movement) look like them; the code is appended at the end.
* @param {string} s
*/
function tagOf(s) {
	let tag = null;
	for (const m of s.matchAll(TAGS)) if (Object.hasOwn(ERROR_CODES, m[1]) || ERROR_HINTS.some((h) => h.id === m[1])) tag = m[1];
	return tag;
}
/** The hint for a message: its "[code]" tag first (ERROR_CODES or a hint id), else the first pattern that matches; null if none. @param {unknown} message */
function hintFor(message) {
	if (!HINTS_ON) return null;
	const s = String(message ?? ""), tag = tagOf(s), c = tag && Object.hasOwn(ERROR_CODES, tag) && ERROR_CODES[tag];
	return (c ? {
		id: tag,
		cause: c.fix,
		docs: c.docs
	} : tag && ERROR_HINTS.find((h) => h.id === tag)) || ERROR_HINTS.find((h) => h.match.test(s)) || null;
}
/**
* Machine-readable view of any error: its code, the fix and the pages to read (err.code first, else the hint for its message; nulls when unknown).
* @param {any} err
* @returns {{ code: string | null, fix: string | null, docs: string[] }}
*/
function errorInfo(err) {
	const h = hintFor(err?.code ? `[${err.code}]` : err?.message ?? err);
	return {
		code: err?.code ?? h?.id ?? null,
		fix: err?.fix ?? h?.cause ?? null,
		docs: err?.docs ?? h?.docs ?? []
	};
}
/**
* An Error with a stable code: err.code, err.fix (what to do), err.docs (pages to read); the message ends with "[code]".
* @param {string} code  a key of ERROR_CODES or an ERROR_HINTS id
* @param {string} message  English: what is wrong and how to fix it
* @param {ErrorConstructor} [Type]  Error by default (TypeError for a wrong argument type)
* @returns {Error & { code: string, fix: string | null, docs: string[] }}
* @example throw codedError('time-interval', 'clock.every(0): seconds must be > 0');
*/
function codedError(code, message, Type = Error) {
	const err = new Type(coded(code, message));
	return Object.assign(err, errorInfo({ code }));
}
/** A message tagged with its code, for warnings: warnOnce(coded('save-refused', text)). @param {string} code @param {string} message */
function coded(code, message) {
	return `${message} [${code}]`;
}
/** Indented lines "Code" (when the message has no [code] tag) + "Possible cause" + "Read"; '' if no hint matches. @param {unknown} message */
function hintText(message) {
	if (!HINTS_ON) return "";
	const h = hintFor(message);
	if (!h || ERROR_CODES[h.id]?.brief) return "";
	return (tagOf(String(message)) ? "" : `\n  Code: ${h.id}`) + `\n  Possible cause: ${h.cause}\n  Read: ${docRefsLine(h.docs)}`;
}
// node_modules/threedog/render/layers.js
var RESERVED_LAYERS = Object.freeze({
	/** occlusion culling's query boxes: only the view camera sees them, so voxel GI, probes and shadows never take them for geometry */
	occlusionBox: 27,
	/** nothing sits here: occlusion culling sets it on shadow cameras so three reads their own layers, not the view camera's, and what it hides still casts */
	occlusionHidden: 28,
	/** objects outline({ offLayer }) leaves without lines */
	outlineOff: 29,
	/** originals drawn through engine.gfx.batching, standing behind a far hlod proxy, or the full model of a far assets.lod: not drawn, not in shadows, still hit by engine.rays */
	batched: 31
});
export { bytesToBase64 as A, runToEnd as B, trackValidate as C, warningsSaid as D, warnOnce as E, isPlainObject as F, isShown as I, isUnder as L, isModelName as M, isObject as N, closest as O, isOptions as P, list as R, syncOnly as S, warnMissing as T, someLight as V, isThenable as _, hintText as a, note as b, DEV_SERVER as c, SAVE_MAX as d, checkEventName as f, goodPos as g, freezeDef as h, errorInfo as i, getPath as j, sanitize as k, LIGHTMAP_BAKED as l, fmt as m, coded as n, BASE_URL as o, checkOptions as p, codedError as r, DEV as s, RESERVED_LAYERS as t, PROD as u, missingText as v, unknownOptionText as w, saveNumberOk as x, needMaterial as y, orNull as z };
