import { At as NodeMaterial, Ca as dFdx, Es as length, Gc as mix, Gf as stack, If as smoothstep, Ja as dot, Ks as mat3, Ld as reference, Lr as atan, Mf as sin, Mm as vec3$2, Mo as getShIrradianceAt, Mp as texture, Nm as vec4, Np as texture3D, Nr as array, Pt as NodeUpdateType, Su as normalize, Tm as uv$1, Wc as min, Wo as hash, Wp as three_tsl_exports, Z as Fn$1, Zd as renderGroup, Zi as clamp, _r as abs, _t as LightsNode, aa as color, af as round, ba as cross, bu as normalWorld, cc as materialEnvIntensity, cm as uniform, cs as interleavedGradientNoise, dh as __exportAll, do as float, gt as LightingNode, ha as cos, it as If, jf as sign, jm as vec2, kl as mx_noise_float, lc as materialEnvRotation, ld as pmremTexture, lm as uniformArray, lt as IrradianceNode, mc as materialLightMap, mf as screenCoordinate, mo as floor, n as AnalyticLightNode, nh as vogelDiskSample, nl as modelWorldMatrix, os as int, pn as ReferenceAttributeNode, rt as INFINITY, tp as subBuild, un as QuadMesh, v as Break, vd as positionWorld, vf as select, vt as Loop, wa as dFdy, wc as materialReference, wo as getCurrentStack, xd as pow, xs as ivec2, yf as setCurrentStack, zc as max, zd as referenceAttribute } from "./three.tsl-DaFyz3MU.js";
import { $r as MeshDepthMaterial, Dr as LinearFilter, Ds as UnsignedByteType, Fo as Sphere, Ft as DataUtils, I as Box3, Io as SphereGeometry, Is as Vector2, Jr as Matrix3, Kr as MathUtils, Ls as Vector3, Mn as HalfFloatType, Nt as DataTexture, Pi as Object3D, Qr as MeshBasicMaterial, Ro as SphericalHarmonics3, Rs as Vector4, Ut as DirectionalLight, Wn as InstancedMesh, Xn as InterleavedBufferAttribute, Yi as PerspectiveCamera, Yr as Matrix4, Zr as Mesh, ba as RGBAFormat, do as RenderTarget3D, ei as MeshDistanceMaterial, et as Color, gr as Light, jt as Data3DTexture, os as Texture, pi as NearestFilter, pn as FloatType, uo as RenderTarget, vn as Frustum, y as ArrayCamera } from "./three.core-o2tAhsiZ.js";
import { A as bytesToBase64, E as warnOnce, F as isPlainObject, I as isShown, N as isObject, O as closest, P as isOptions, m as fmt, n as coded, r as codedError, s as DEV, u as PROD, w as unknownOptionText } from "./layers-BLODwVDe.js";
import "./three.module-D9zDLc4q.js";
// node_modules/threedog/core/base/math.js
var POS_ERR = { position: "A position must be passed as one argument: Vector3 / object / [x, y, z] / { x, z } (see the API conventions); got " }.position;
/**
* The one bad-position error. It carries the value: an op tells a bad argument (refused) from a bad value of its own making (a bug, reported) by it.
* @param {string} message @param {any} value @param {ErrorConstructor} [Type] @internal
*/
var badPosition = (message, value, Type) => Object.assign(codedError("bad-position", message, Type), { value });
var MAX_COORD = 1e9;
var XZ_ERR = "A horizontal position needs finite x and z: pass [x, y, z] (a 2-element [x, z] array does not work) or { x, z }; got ";
/** Round to one decimal (describe, budget reports) @param {number} v @returns {number} */
var r1 = (v) => Math.round(v * 10) / 10;
var _vp = new Matrix4();
/**
* The camera's view frustum for culling math, read with the camera's own depth convention. Why: THREE.Frustum defaults to WebGL clip depth (-1..1);
* a WebGPU camera (or one with reversed depth) has a different near plane, so a default frustum calls things drawn that the near plane cuts.
* The three inspect checks and the chunk stream share this one, so they agree with what the renderer culls.
* @param {any} cam @param {THREE.Frustum} [out] @returns {THREE.Frustum}
*/
function cameraFrustum(cam, out = new Frustum()) {
	cam.updateMatrixWorld();
	return out.setFromProjectionMatrix(_vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
}
/** Value at share q of the sorted samples (0.5 = median, 0.95 = p95; linear between neighbours), 0 for none. The one helper for "typical frame"
* readings (module timing, frame time): one long frame (a GC pause, a chunk build) moves a mean, not this @param {ArrayLike<number>} a @param {number} q */
function quantile(a, q) {
	const s = Array.from(a).sort((x, y) => x - y), n = s.length;
	if (!n) return 0;
	const i = (n - 1) * q, lo = Math.floor(i);
	return s[lo] + (s[Math.min(n - 1, lo + 1)] - s[lo]) * (i - lo);
}
/** @param {ArrayLike<number>} a */
var median = (a) => quantile(a, .5);
/**
* Show a value someone set (style post params, exposure, light intensity) without changing it: 4 significant digits, never fewer than
* the integer part. r1 is for measurements (positions, ms); a set value rounded to one decimal misreports it (bloom 0.25 read as 0.3,
* contrast 1.12 as 1.1, R5), and a reader then "fixes" a value that was already right. 4 digits only drops float noise (0.30000000000000004).
* @param {number} v @returns {number}
*/
var rv = (v) => Number.isFinite(v) && v !== 0 ? Number(v.toPrecision(Math.max(4, Math.floor(Math.log10(Math.abs(v))) + 1))) : v;
/** An angle in radians as the same turn in -PI..PI; of a difference, the short way round @param {number} a @returns {number} */
var wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** rot / scale of a world record as [x, y, z]: a number is the facing about Y and a uniform scale; an array sets each axis (Euler order XYZ). The one reading,
*  shared by content models and the editor, so a record turns the same wherever it is read @param {{ rot?: number | number[] }} rec */
var rotOf = (rec) => Array.isArray(rec.rot) ? rec.rot : [
	0,
	rec.rot ?? 0,
	0
];
/** @param {{ scale?: number | number[] }} rec @param {number} [mul] */
var scaleOf = (rec, mul = 1) => (Array.isArray(rec.scale) ? rec.scale : [
	rec.scale ?? 1,
	rec.scale ?? 1,
	rec.scale ?? 1
]).map((v) => v * mul);
var _world = new Vector3();
/** Where an Object3D stands: a position argument is a place in the world, and a child's .position is one in its parent's space */
var placeOf$1 = (o) => o.parent && !o.parent.isScene ? o.getWorldPosition(_world) : o.position;
/** Normalize a Vector3 / Object3D / [x, y, z] / { x, y, z } into a Vector3. Every part must be a finite number: a NaN let in here reaches the solver, the picture and the save far from the call that made it */
function vec3$1(v, out = new Vector3()) {
	if (v == null || v === false || v === "") return out;
	if (typeof v !== "object") throw badPosition(POS_ERR + JSON.stringify(v), v, TypeError);
	if (v.isVector3) out.copy(v);
	else if (v.isObject3D) out.copy(placeOf$1(v));
	else if (Array.isArray(v)) out.set(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
	else out.set(v.x ?? 0, v.y ?? 0, v.z ?? 0);
	if (!Number.isFinite(out.x) || !Number.isFinite(out.y) || !Number.isFinite(out.z)) throw badPosition(`A position or vector needs finite numbers in every part; got [${out.x}, ${out.y}, ${out.z}]`, v, TypeError);
	return out;
}
/** The height a position names, or undefined when it names none ({ x, z }) */
function yOf(v) {
	if (v?.isObject3D) v = placeOf$1(v);
	const y = Array.isArray(v) ? v[1] : v?.y;
	return Number.isFinite(y) ? y : void 0;
}
/** Get the horizontal coordinates [x, z] from a Vector3 / Object3D / [x, y, z] / { x, z } */
function xzOf(v) {
	if (!v || typeof v !== "object") throw badPosition(POS_ERR + JSON.stringify(v), v, TypeError);
	if (v.isObject3D) v = placeOf$1(v);
	const x = Array.isArray(v) ? v[0] : v.x, z = Array.isArray(v) ? v[2] : v.z;
	if (!Number.isFinite(x) || !Number.isFinite(z)) throw badPosition(XZ_ERR + JSON.stringify(v), v, TypeError);
	if (Math.abs(x) > MAX_COORD || Math.abs(z) > MAX_COORD) throw badPosition(`A horizontal position must lie within ±${MAX_COORD} (far past that nothing renders or streams correctly, and chunk loops stop advancing); got ` + JSON.stringify(v), v, RangeError);
	return [x, z];
}
// node_modules/threedog/core/scene/threePatches.js
var KEY$2 = Symbol.for("threedog.threePatches");
/** @typedef {{ id: string, what: string, scope: string, on: boolean, offable: boolean, lost: string, off: (() => void) | null }} PatchEntry */
/** @type {Map<string, PatchEntry>} */
var reg = globalThis[KEY$2] ??= /* @__PURE__ */ new Map();
/**
* Record one change to three.js (engine code calls this where it makes the change).
* @param {string} id  short stable name ('shadow-accessors')
* @param {string} what  one line: which member of what, and why
* @param {(() => void) | null} off  puts three's original back; null when it cannot be undone (say why in opts.lost)
* @param {{ scope?: string, lost?: string }} [opts]  scope: what it reaches ('page' default: a three.js class or shared table;
*   'objects in the scene', 'engine renderer'); lost: what stops working when it is off (or, with off null, why it stays)
* @internal
*/
function notePatch(id, what, off, { scope = "page", lost = "" } = {}) {
	reg.set(id, {
		id,
		what,
		scope,
		on: true,
		offable: !!off,
		lost,
		off
	});
}
/**
* Whether a change is still on: the switch of a change that is applied object by object as they appear (its off() then only flips this,
* and the code that applies it asks here). Page-wide like the list. @param {string} id @returns {boolean} @internal
*/
var patchOn = (id) => reg.get(id)?.on !== false;
var threePatches = {
	/** Every change the engine made to three.js: [{ id, what, scope, on, offable, lost }] @returns {{ id: string, what: string, scope: string, on: boolean, offable: boolean, lost: string }[]} */
	list: () => [...reg.values()].map(({ id, what, scope, on, offable, lost }) => ({
		id,
		what,
		scope,
		on,
		offable,
		lost
	})),
	/**
	* Undo one change page-wide (three's original member again). Call it before creating the objects that should not see it.
	* @param {string} id
	* @returns {void}
	*/
	off(id) {
		const p = reg.get(id);
		if (!p) throw codedError("unknown-name", `threePatches.off('${id}'): no such change; the changes are ${[...reg.keys()].join(", ") || "none"}`);
		if (!p.off) throw codedError("engine-misuse", `threePatches.off('${id}'): this change cannot be undone (${p.lost}); it is listed so it can be seen`);
		if (p.on) {
			p.off();
			p.on = false;
		}
	}
};
// node_modules/threedog/core/ops/stackFrames.js
var FRAME = /\(?((?:[a-z]+:\/\/[^/\s]+)?[^\s()]+?\.[cm]?[jt]sx?)(?:\?[^:\s)]*)?:(\d+):\d+\)?\s*$/i;
var FUNC = /^[^@\s/]*@(?=[a-z]+:\/\/)/i;
var NAME = /^\s*(?:at\s+(?:async\s+)?([^\s(]+(?: \[as [^\]]+\])?)\s+\(|([^@\s/]+)@)/;
/**
* The frames of a stack text that name a source file, outermost call last: [{ file, line, fn }]. fn: the function name, '' when anonymous. file keeps its URL host (so a caller can tell engine
* files from game files by path) with Windows backslashes turned into slashes.
* @param {string} stack @returns {{ file: string, line: number, fn: string }[]}
*/
function stackFrames(stack) {
	const out = [];
	for (const l of String(stack ?? "").split("\n")) {
		const f = FRAME.exec(l);
		if (f) {
			const n = NAME.exec(l);
			out.push({
				file: f[1].replace(FUNC, "").replace(/\\/g, "/"),
				line: +f[2],
				fn: n?.[1] ?? n?.[2] ?? ""
			});
		}
	}
	return out;
}
/** 'src/main.js:50' for a frame: the URL host and leading slashes dropped, so the text matches the repository path @param {{ file: string, line: number }} f */
var frameText = (f) => `${f.file.replace(/^[a-z]+:\/\/[^/]+\//i, "").replace(/^\/+/, "")}:${f.line}`;
var ENGINE_FRAME = /(?:engine|threedog)\/(?:core|modules|render|ui)\//;
var ENGINE_PARTS = /^(?:core|modules|render|ui)\//;
var engineDir = () => import.meta.url.replace(/\?.*$/, "").replace(/(?:[^/]*\/){2}[^/]*$/, "");
/** Is this frame file the engine's own code? @param {string} file a frame's file */
function engineFile(file) {
	const dir = engineDir();
	return ENGINE_FRAME.test(file) || file.startsWith(dir) && ENGINE_PARTS.test(file.slice(dir.length));
}
/** 'main.js:50' of the first caller outside the engine (dev only: release builds keep no stacks) */
function callerAt() {
	if (!DEV) return null;
	const E = Error;
	const lim = E.stackTraceLimit;
	E.stackTraceLimit = 14;
	const stack = String((/* @__PURE__ */ new Error()).stack ?? "");
	E.stackTraceLimit = lim;
	const f = stackFrames(stack).find((x) => !engineFile(x.file));
	return f ? frameText(f) : null;
}
// node_modules/threedog/core/base/saveValues.js
var STRINGS$3 = { warn: "[saves] save part '{part}' had {n} bad value(s), fixed while loading: {list}. The save was edited by hand or damaged; the next save writes the fixed values" };
/** Clock seconds beyond this are damage: 30000 years of play, and much further a fixed step no longer moves the number, so time stops for good */
var SAVE_MAX_SECONDS = 1e12;
/**
* Refuse a damaged save: throw save-bad-record, and saves.apply rolls the whole load back and reports this message. For shapes with no safe value.
* @param {string} part  'world', 'scene'...
* @param {string} path  where in the part
* @param {string} why  'must be ...'
* @param {any} got
* @returns {never}
* @internal
*/
function refuseSave(part, path, why, got) {
	throw codedError("save-bad-record", `${part} save: ${path} ${why} (got ${String(JSON.stringify(got)).slice(0, 120)}); the save was refused and the game was rolled back. The save was edited by hand or damaged: fix that field, or load another save`);
}
/** Would a loader stay on this page's origin, inside the game's folders, with this text? new URL reads it as the browser's fetch does; a backslash or control character (read as a slash or dropped) has no place in a game's path */
var staysHome = (name, href) => {
	if (/^[a-z][a-z\d+.-]*:|[\0-\x1f\\]|(^|\/)(\.|%2e){2}(\/|[?#]|$)/i.test(name)) return false;
	try {
		const here = new URL(href), u = new URL(name, here);
		return u.protocol === here.protocol && u.host === here.host;
	} catch {
		return false;
	}
};
/**
* A file name in a save, before anything loads it. A save is outside data (a shared file, a hand edit), so it names what the game knows and never decides where the game
* connects to: an asset entry the game made passes, whatever its URL; anything else must be a relative path on this origin. A reload forgets the paths a
* playthrough used, so "the game used it" can only be read as "it is one of the game's own paths". Refuses like refuseSave.
* @param {any} assets  engine.assets
* @param {string} part
* @param {string} path  where in the part
* @param {string} name
* @internal
*/
function checkSaveFile(assets, part, path, name) {
	if (!assets.entries.has(name) && !staysHome(name, assets.engine.host.href())) refuseSave(part, path, "must be a registered asset name or a relative path on this site", name);
}
/**
* A checker for one part's load: num() clamps / replaces, done() warns once when anything was fixed.
* @param {string} part
* @internal
*/
function saveValues(part) {
	const fixed = [];
	return {
		/**
		* @param {any} v  the saved value
		* @param {string} path  for the warning
		* @param {{ min?: number, max?: number, int?: boolean, fallback: number }} o
		* @returns {number}
		*/
		num(v, path, { min = -1e400, max = 1e400, int = false, fallback }) {
			if (typeof v !== "number" || !Number.isFinite(v)) {
				fixed.push(`${path} ${JSON.stringify(v) ?? "undefined"} -> ${fallback}`);
				return fallback;
			}
			let n = int ? Math.round(v) : v;
			n = Math.min(max, Math.max(min, n));
			if (n !== v) fixed.push(`${path} ${v} -> ${n}`);
			return n;
		},
		/** Note a value dropped by the caller (a timer without a due time) */
		drop(path, v) {
			fixed.push(`${path} ${String(JSON.stringify(v)).slice(0, 60)} dropped`);
		},
		/** One warning for the part when anything was fixed; returns how many */
		done() {
			if (fixed.length) warnOnce(coded("save-value", fmt(STRINGS$3.warn, {
				part,
				n: fixed.length,
				list: fixed.slice(0, 6).join("; ") + (fixed.length > 6 ? "; …" : "")
			})));
			return fixed.length;
		}
	};
}
// node_modules/threedog/core/scene/things.js
/** Throw save-bad-record when the 'scene' part is not { set: { id: { prop: value } }, removed: [id] } (same refusal as the world part, world/persist.js) */
function checkSceneSave(d) {
	const bad = (path, want, got) => refuseSave("scene", path, `must be ${want}`, got);
	if (d == null) return;
	if (!isPlainObject(d)) bad("the scene part", "a plain object", d);
	if (d.set !== void 0 && !isPlainObject(d.set)) bad("set", "a plain object of id -> properties", d.set);
	for (const [id, p] of Object.entries(d.set ?? {})) if (!isPlainObject(p)) bad(`set.${id}`, "a plain object of properties", p);
	if (d.removed !== void 0 && !(Array.isArray(d.removed) && d.removed.every((id) => typeof id === "string"))) bad("removed", "an array of ids", d.removed);
}
/** Stacks taken per session in dev: bullets or debris added every frame must not slow dev builds down for a file:line nobody reads */
var STACK_CAP = 2e3;
var KEYS = [
	"position",
	"rotation",
	"scale",
	"visible"
];
/** 'main.js:50' from a captured Error: frame 0 is captureStack, 1 engine.add (or the scene.add hook), 2 its caller; the host part of a URL is dropped */
function stackAt(err) {
	const f = stackFrames(err?.stack)[2];
	return f ? frameText(f) : null;
}
/**
* Objects an engine module puts in the scene itself (sky dome, terrain chunks, default lights): owner name per object. A plain scene.add is
* adopted as a game object, so a module that adds with scene.add (often before engine.add exists, at construction) marks its objects here
* and they are registered under their module instead of showing up as the game's. A WeakMap: nothing is held after the object is dropped.
*/
var MODULE_OWNER = /* @__PURE__ */ new WeakMap();
/**
* Mark objects as an engine module's before scene.add (returns the first, so it fits in the call). For module code; a game never needs it.
* @example scene.add(engineOwned('sky', this.dome));
* @template {import('three/webgpu').Object3D} T @param {string} module @param {[T, ...import('three/webgpu').Object3D[]]} objs @returns {T}
*/
function engineOwned(module, ...objs) {
	for (const o of objs) MODULE_OWNER.set(o, `engine:${module}`);
	return objs[0];
}
/** The module owner engineOwned gave obj, else undefined @param {any} obj */
var moduleOwnerOf = (obj) => MODULE_OWNER.get(obj);
/** One registered root. `at` parses the stack the first time it is read (V8 formats a stack only when .stack is read) */
var Entry = class {
	constructor(id, stable, owner, phase, op, tick, save, stack) {
		this.id = id;
		this.stable = stable;
		this.owner = owner;
		this.phase = phase;
		this.op = op;
		this.tick = tick;
		this.save = save;
		this._stack = stack;
		/** @type {{ remove(): void } | null} the playthrough's hold on this object (session scope), while it has one */ this.scope = null;
		this._at = stack ? void 0 : null;
	}
	get at() {
		if (this._at === void 0) {
			this._at = stackAt(this._stack);
			this._stack = null;
		}
		return this._at;
	}
};
/** Plain-data transform of an object, in the shape the 'scene' part stores */
var snap = (o) => ({
	position: o.position.toArray(),
	rotation: [
		o.rotation.x,
		o.rotation.y,
		o.rotation.z
	],
	scale: o.scale.toArray(),
	visible: o.visible
});
/** Write a (normalised) patch onto an object */
function write(o, p) {
	if (p.position) o.position.fromArray(p.position);
	if (p.rotation) o.rotation.set(p.rotation[0], p.rotation[1], p.rotation[2]);
	if (p.scale) o.scale.fromArray(p.scale);
	if (!o.matrixAutoUpdate && (p.position || p.rotation || p.scale)) o.updateMatrix();
	if (p.visible !== void 0) o.visible = p.visible;
}
/** Why a game root cannot be saved, and the fix for that cause: the dev warnings and describe().scene.unsaved share them, so each states the true cause @internal */
var unsavedWhy = (en) => en.phase === "play" ? "made during play" : "no stable id";
var UNSAVED_FIX = {
	"made during play": "make it a template and create it inside an op with engine.content.spawn(name, at)",
	"no stable id": "give it an id at setup: engine.add(obj, { id: 'name' })"
};
var pick$1 = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));
/**
* Ids are one space shared by engine.add objects and world records, checked from both sides. obj = the object engine.add is registering; null when
* world.add asks (record ids such as 'crate#3' may hold '#', and the world does not know the object). Only an explicit { id } is a stable id: obj.name is
* never one (GLB roots are all called 'Scene' / 'Cube', so a save would follow creation order). @internal
*/
function claimId(e, id, obj = null) {
	const T = e._things, who = obj ? `engine.add(obj, { id: '${id}' })` : `world.add({ id: '${id}' })`;
	if (obj && (typeof id !== "string" || !id || id.includes("#"))) throw codedError("thing-id", `engine.add(obj, { id: ${JSON.stringify(id)} }): an id is a non-empty string without '#' ('#' marks runtime ids such as obj#3), e.g. { id: 'windmill' }`);
	if (obj && T.source(id)) throw codedError("thing-id", `${who}: '${id}' is a world record id (engine.thing('${id}') shows it). Ids are shared with world records: pick another`);
	const other = T.live(id);
	if (other && other !== obj && T.byObj.get(other).owner !== "world") {
		const at = T.byObj.get(other).at;
		throw codedError("thing-id", `${who}: '${id}' is already the id of ${obj ? "another object" : "an object added with engine.add"}${at ? ` (added at ${at})` : ""}. Ids are unique across engine.add and world records: pick another`);
	}
}
/** engine._things (internal): the registry. The public face is engine.thing (thingOps.js) and engine.add / remove (sceneMethods.js) @internal */
var Things = class {
	constructor(e) {
		this.e = e;
		this.sources = [];
		this.byObj = /* @__PURE__ */ new WeakMap();
		this.byId = /* @__PURE__ */ new Map();
		this.n = 0;
		this.stacks = 0;
		this.setup = false;
		this.over = /* @__PURE__ */ new Map();
		this.removed = /* @__PURE__ */ new Set();
		this.gone = /* @__PURE__ */ new Map();
		this.pending = {
			set: {},
			removed: /* @__PURE__ */ new Set()
		};
		this.unsaved = /* @__PURE__ */ new Set();
		this.conflicts = [];
	}
	/** @internal step 4 of the session reset (session.js), before the modules' sessionStart hooks and the 'session:start' listeners: what they add is setup */
	setupTurn() {
		this.setup = true;
		queueMicrotask(() => {
			this.setup = false;
		});
	}
	/**
	* A store of records that share the id space with engine.add objects (the world module registers itself at install). The shape core uses:
	* { has(id), get(id) -> { position, ... }, ids(), idOf(obj) -> id | null (model -> record), view(id) -> Object3D | null,
	*   explain(id) -> the record as a thing, set(id, patch) -> undo values, remove(id) -> restore token, restore(token) }
	* @param {any} src @returns {{ remove(): void }}
	*/
	addSource(src) {
		this.sources.push(src);
		return { remove: () => {
			this.sources = this.sources.filter((s) => s !== src);
		} };
	}
	/** The source that has a record under id, else null */
	source(id) {
		return this.sources.find((s) => s.has(id)) ?? null;
	}
	/** The record id whose model is obj, else null */
	idOf(obj) {
		for (const s of this.sources) {
			const id = s.idOf?.(obj);
			if (id) return id;
		}
		return null;
	}
	/** Every record id (for "did you mean") */
	recordIds() {
		return this.sources.flatMap((s) => s.ids?.() ?? []);
	}
	/** Whether a dev stack should be taken for this add (cap reached = no) */
	wantStack() {
		return this.stacks < STACK_CAP && ++this.stacks > 0;
	}
	get atCapped() {
		return this.stacks >= STACK_CAP;
	}
	/** The live root registered under id, else null (a dead WeakRef or a re-registered object is cleaned up on the way) */
	live(id) {
		const ref = this.byId.get(id);
		if (!ref) return null;
		const o = ref.deref();
		if (o && this.byObj.get(o)?.id === id) return o;
		this.byId.delete(id);
		return null;
	}
	/** [entry, root] for obj or its nearest registered ancestor */
	entryOf(obj) {
		for (let o = obj; o; o = o.parent) {
			const en = this.byObj.get(o);
			if (en) return [en, o];
		}
		return null;
	}
	/** Save tier, judged in order (recipe 04) */
	tier(en) {
		return en.owner === "world" ? "record" : en.owner !== "game" ? "engine" : en.stable && en.phase === "setup" ? "code" : "session";
	}
	/**
	* Register one root (engine.add). owner: 'game' (default) | 'world' | 'level' | 'stream' | 'engine:<module>'. Re-adding a detached object keeps its entry (one with a stable id; one without is forgotten once it leaves the scene, thingOps.js).
	* @param {any} obj @param {{ id?: string, owner?: string, save?: boolean } | null} opts @param {Error | null} stack
	*/
	add(obj, opts, stack) {
		const owner = opts?.owner ?? "game", old = this.byObj.get(obj);
		if (old && (opts?.id == null || opts.id === old.id)) return old;
		let id = opts?.id ?? null, stable = id != null;
		if (stable && owner !== "world") claimId(this.e, id, obj);
		if (!stable) id = `obj#${++this.n}`;
		const e = this.e, play = e.session._phase() === "play";
		const en = new Entry(id, stable, owner, play ? "play" : "setup", play ? e.ops.running : null, play ? e.time.tick : null, opts?.save, stack);
		this.byObj.set(obj, en);
		this.byId.set(id, new WeakRef(obj));
		if (owner === "game") {
			this.adopt(obj, en);
			const h = { remove: () => {
				obj.removeFromParent();
				e.assets.dropCopy(obj, { scoped: true });
				this.forget(obj);
			} };
			if (e.session.adopt(h)) en.scope = h;
		}
		return en;
	}
	/** engine.remove, or a root without a stable id that left the scene (thingOps.js): forget the entry */
	forget(obj) {
		const en = this.byObj.get(obj);
		if (!en) return;
		if (en.scope) this.e.session.release(en.scope);
		this.byObj.delete(obj);
		if (this.byId.get(en.id)?.deref() === obj) this.byId.delete(en.id);
		if (this.gone.get(en.id)?.obj === obj) this.gone.delete(en.id);
	}
	/** A game root just registered: dev warnings, and the loaded save's override / removal for its id */
	adopt(obj, en) {
		const tier = this.tier(en);
		if (tier === "session" && (en.save === true || en.op)) {
			if (DEV) this.unsaved.add(new WeakRef(obj));
			if (DEV && en.save === true) warnOnce(coded("thing-unsaved", `engine.add(obj, { save: true })${en.at ? ` at ${en.at}` : ""}: this object cannot be saved (${unsavedWhy(en)}), so it will not come back after a load. To keep it, ${UNSAVED_FIX[unsavedWhy(en)]}`));
		}
		if (tier === "code") this.applySaved(obj, en.id);
	}
	/** The loaded save's override / removal for a code-tier id, now that its object exists */
	applySaved(obj, id) {
		const p = this.pending;
		if (id in p.set) {
			this.override(id, obj, p.set[id]);
			delete p.set[id];
		}
		if (p.removed.has(id)) {
			p.removed.delete(id);
			this.hide(id, obj);
		}
	}
	/** Write a normalised patch as an override; returns the values it replaced (undo puts them back) */
	override(id, obj, patch) {
		const keys = KEYS.filter((k) => k in patch), now = snap(obj), before = {
			patch: pick$1(now, keys),
			had: this.over.has(id)
		};
		let o = this.over.get(id);
		if (!o) this.over.set(id, o = {
			orig: now,
			cur: {}
		});
		write(obj, patch);
		Object.assign(o.cur, pick$1(snap(obj), keys));
		return before;
	}
	/** thing.remove on a game object: detach, hold for undo / load; a stable id is remembered by the save */
	hide(id, obj, saved = true) {
		this.gone.set(id, {
			obj,
			parent: obj.parent ?? this.e.scene
		});
		obj.removeFromParent();
		if (saved) this.removed.add(id);
	}
	/** Put a held object back (undo of thing.remove, or a load that does not remove it) */
	unhide(id) {
		this.removed.delete(id);
		const g = this.gone.get(id);
		if (!g) return;
		this.gone.delete(id);
		g.parent.add(g.obj);
	}
	save() {
		const set = {}, removed = [...this.removed];
		for (const [id, o] of this.over) set[id] = o.cur;
		for (const id in this.pending.set) set[id] ??= this.pending.set[id];
		for (const id of this.pending.removed) if (!this.removed.has(id)) removed.push(id);
		if (DEV) this.warnLost("saves.save()");
		return {
			set,
			removed
		};
	}
	/** Replace overrides with the save's: undo the current ones first (newGame applies an empty part), then apply to live objects, keep the rest pending */
	load(d) {
		checkSceneSave(d);
		for (const [id, o] of this.over) {
			const obj = this.live(id);
			if (obj) write(obj, pick$1(o.orig, Object.keys(o.cur)));
		}
		this.over.clear();
		for (const id of [...this.removed]) this.unhide(id);
		this.pending = {
			set: { ...d?.set },
			removed: new Set(d?.removed ?? [])
		};
		for (const id of Object.keys(this.pending.set).concat([...this.pending.removed])) {
			const obj = this.live(id);
			if (obj && this.tier(this.byObj.get(obj)) === "code") this.applySaved(obj, id);
		}
		if (this.e.ready) this.warnOrphans();
	}
	/** Saved ids no object claimed: kept in the save (the code may bring them back), said once */
	orphans() {
		return [.../* @__PURE__ */ new Set([...Object.keys(this.pending.set), ...this.pending.removed])];
	}
	warnOrphans() {
		const ids = this.orphans();
		if (DEV && ids.length) warnOnce(coded("thing-orphan", `scene save part: no object has id ${ids.slice(0, 8).map((i) => `'${i}'`).join(", ")}${ids.length > 8 ? ", …" : ""} (the code that added it with engine.add(obj, { id }) changed or no longer runs). The saved changes are kept; rename the id back, or ignore if it was deleted on purpose`));
	}
	/** Session-tier objects someone expected to keep, still alive: [{ id, at, op }] */
	lost() {
		const out = [];
		for (const ref of this.unsaved) {
			const o = ref.deref(), en = o && this.byObj.get(o);
			if (!en || !o.parent) {
				this.unsaved.delete(ref);
				continue;
			}
			out.push(en);
		}
		return out;
	}
	warnLost(where) {
		const l = this.lost();
		if (!l.length) return;
		const by = /* @__PURE__ */ new Map();
		for (const en of l) {
			const w = unsavedWhy(en);
			by.set(w, [...by.get(w) ?? [], en]);
		}
		const parts = [...by].map(([why, ens]) => `${ens.length} ${why} (${ens.slice(0, 5).map((en) => `${en.id}${en.at ? ` at ${en.at}` : ""}${en.op ? ` in op ${en.op}` : ""}`).join(", ")}): ${UNSAVED_FIX[why]}`);
		warnOnce(coded("thing-unsaved", `${where}: ${l.length} object(s) added with engine.add will not come back after a load. ${parts.join(". ")}`));
	}
	/** Dev finding: two systems manage one object (kept for describe().scene.conflicts, warned once per text) */
	conflict(text) {
		if (!this.conflicts.includes(text)) {
			this.conflicts.push(text);
			if (this.conflicts.length > 20) this.conflicts.shift();
		}
		warnOnce(coded("thing-owned", text));
	}
};
// node_modules/threedog/render/vertexInputs.js
var LIMITS = /* @__PURE__ */ new WeakMap();
/** @param {any} r @returns {{ inputs: number, buffers: number }} buffers: Infinity where the backend has no such limit (WebGL2) */
function vertexLimits(r) {
	let l = LIMITS.get(r);
	if (!l) {
		const b = r.backend, gl = b?.gl;
		l = b?.device ? {
			inputs: b.device.limits.maxVertexAttributes,
			buffers: b.device.limits.maxVertexBuffers
		} : {
			inputs: gl?.getParameter(gl.MAX_VERTEX_ATTRIBS) ?? 16,
			buffers: 1e400
		};
		LIMITS.set(r, l);
	}
	return l;
}
var PREVIOUS = "last frame's instance matrix (the velocity buffer: temporalAA, motion blur)";
/** What one vertex input of a program is for, and the buffer it reads @param {any} a a NodeAttribute of the builder @param {any} o the drawn object */
function inputOf(a, o) {
	const n = a.node;
	if (!n) {
		const g = o?.geometry?.getAttribute?.(a.name);
		return {
			label: "geometry attributes the material reads",
			name: a.name,
			buffer: g?.data ?? g ?? a.name
		};
	}
	const ref = n.referenceNode, at = n.getObjectAttribute?.(o) ?? n.attribute, buffer = at?.isInterleavedBufferAttribute ? at.data : at;
	return {
		label: ref?.threedogLabel ?? n.threedogLabel ?? (ref?.property === "previousInstanceMatrix" ? PREVIOUS : buffer && buffer === o?.instanceMatrix ? "the instance matrix (InstancedMesh)" : buffer && buffer === o?.instanceColor ? "the instance color" : buffer?.isInstancedBufferAttribute && buffer.itemSize === 16 ? PREVIOUS : "the material's own attribute nodes (attribute(), instancedBufferAttribute() ...)"),
		buffer: buffer ?? n
	};
}
var SLOTS$1 = {
	mat2: 2,
	mat3: 3,
	mat4: 4
};
/**
* @internal render/backend.js watchNodePrograms, for every node program before its code is written.
* Throws, naming what stacked up, when the program being built needs more vertex inputs (or buffers) than the device has @param {any} builder @param {any} r
*/
function checkVertexInputs(builder, r) {
	const all = [...builder.attributes, ...builder.bufferAttributes], max = vertexLimits(r);
	const n = all.reduce((s, a) => s + (SLOTS$1[a.type] ?? 1), 0);
	const parts = all.map((a) => ({
		...inputOf(a, builder.object),
		slots: SLOTS$1[a.type] ?? 1
	})), buffers = new Set(parts.map((p) => p.buffer)).size;
	if (n <= max.inputs && buffers <= max.buffers) return;
	const groups = /* @__PURE__ */ new Map();
	for (const p of parts) {
		const g = groups.get(p.label) ?? {
			slots: 0,
			names: []
		};
		g.slots += p.slots;
		if (p.name) g.names.push(p.name);
		groups.set(p.label, g);
	}
	const list = [...groups].map(([label, g]) => `${label}${g.names.length ? ` ${g.names.join(", ")}` : ""}: ${g.slots}`).join("; ");
	const m = builder.material, o = builder.object;
	throw codedError("vertex-inputs", `[threedog] ${m?.type}${m?.name ? ` '${m.name}'` : ""} on ${o?.type ?? "object"} '${o?.name || "(unnamed)"}' needs ${n} vertex inputs` + (max.buffers < 1e400 ? ` in ${buffers} vertex buffers` : "") + `, this device takes ${max.inputs}` + (max.buffers < 1e400 ? ` in ${max.buffers}` : "") + ` (${list}). To fit: drop what the shader does not need (an attribute the material never reads is free; geometry.deleteAttribute, instanceColor = null), pack several per-instance values into one vec4, or keep per-instance data in a storage buffer (instancedArray / storage from three/tsl, read with instanceIndex: no vertex input); last frame's instance matrix is only there for the velocity buffer (temporalAA off: antialias draws with MSAA)`);
}
// node_modules/threedog/render/bindingLimits.js
var STAGES = ["vertex", "fragment"];
/** @param {any} t a texture @returns {'shadow maps' | 'environment / cube maps' | 'other maps'} three has no flag for "this is the environment": a depth texture is a shadow
*  map, a texture not mapped as plain UVs (cube, equirect, the PMREM of scene.environment) is an environment */
var kindOf = (t) => t?.isDepthTexture ? "shadow maps" : t?.isCubeTexture || (t?.mapping ?? 300) !== 300 ? "environment / cube maps" : "other maps";
/**
* Per shader stage: the sampled textures and the samplers three bound for the program being built, and which textures are shadow maps / environment.
* three keeps them in builder.bindings[stage][group] (WGSLNodeBuilder.getUniformFromNode): a NodeSampledTexture (isSampledTexture; it extends Sampler, so
* isSampler is true for it too) and, beside each filterable one, a NodeSampler. Storage textures are no sampled textures (their own limit).
* @internal render/backend.js watchNodePrograms and tests/vertex-inputs @param {any} builder
* @returns {Record<string, { textures: number, samplers: number, kinds: Record<string, number> }>}
*/
function bindingCounts(builder) {
	/** @type {Record<string, { textures: number, samplers: number, kinds: Record<string, number> }>} */
	const out = {};
	for (const stage of STAGES) {
		const c = out[stage] = {
			textures: 0,
			samplers: 0,
			kinds: {}
		};
		for (const group of Object.values(builder.bindings?.[stage] ?? {})) for (const b of group) if (b.isSampledTexture) {
			if (b.store) continue;
			c.textures++;
			const k = kindOf(b.texture ?? b.textureNode?.value);
			c.kinds[k] = (c.kinds[k] ?? 0) + 1;
		} else if (b.isSampler) c.samplers++;
	}
	return out;
}
/**
* @internal render/backend.js watchNodePrograms, for every node program before its code is written.
* Throws, naming the material and what stacked up, when a stage binds more textures or samplers than the device allows (real WebGPU only) @param {any} builder @param {any} r
*/
function checkBindingLimits(builder, r) {
	const l = r.backend?.device?.limits;
	if (!l) return;
	const counts = bindingCounts(builder), over = [];
	for (const stage of STAGES) {
		const c = counts[stage];
		for (const [what, n, max] of [[
			"sampled textures",
			c.textures,
			l.maxSampledTexturesPerShaderStage
		], [
			"samplers",
			c.samplers,
			l.maxSamplersPerShaderStage
		]]) {
			if (n <= max) continue;
			const kinds = Object.entries(c.kinds).map(([k, v]) => `${v} ${k}`).join(", ");
			over.push(`the ${stage} stage binds ${n} ${what}, this device takes ${max}${kinds ? ` (${kinds})` : ""}`);
		}
	}
	if (!over.length) return;
	const m = builder.material, o = builder.object;
	throw codedError("texture-bindings", `[threedog] ${m?.type}${m?.name ? ` '${m.name}'` : ""} (#${m?.id}) on ${o?.type ?? "object"} '${o?.name || "(unnamed)"}': ${over.join("; ")}. To fit: fewer texture layers, pack maps into one texture's channels (roughness / ao / metalness in one ARM texture), fewer shadow-casting lights (castShadow = false), or drop the environment map on this material.`);
}
/**
* Storage buffers of one data-world GPU system (core/data/world.js): each column its code touches, and one per mask word it tests (word 0 always, plus each
* higher word its components sit in). A compute stage binds at most maxStorageBuffersPerShaderStage of them (8 on low-end devices); past that three's only
* word is an invalid pipeline layout that names no system, so this throws first and names it. Without a device's limits (the WebGL2 backend, a host
* renderer without them) nothing is checked.
* @param {string} name the system @param {{ columns: number, maskWords: number }} counts @param {any} renderer
*/
function checkComputeStorage(name, { columns, maskWords }, renderer) {
	const max = renderer?.backend?.device?.limits?.maxStorageBuffersPerShaderStage;
	const n = columns + maskWords;
	if (!max || n <= max) return;
	throw codedError("storage-bindings", `[threedog] data system '${name}' on the gpu binds ${n} storage buffers (${columns} columns, ${maskWords} mask word${maskWords > 1 ? "s" : ""}); this device takes ${max}. To fit: split the system in two, merge fields it uses into fewer components, or keep the components it needs among the first 30 defined (they share mask word 0).`);
}
// node_modules/threedog/render/threeCompat.js
/**
* @internal Enable or disable automatic shadow-map redraw for a single three.js light.
* When re-enabling (or when `redraw: true`), also flags `needsUpdate = true` so the next frame redraws immediately.
* @param {any} light
* @param {boolean} enabled
* @param {{ redraw?: boolean }} [opts]
*/
function setLightShadowAutoUpdate(light, enabled, { redraw = enabled } = {}) {
	const s = light?.shadow;
	if (!s) return;
	s.autoUpdate = !!enabled;
	if (redraw) s.needsUpdate = true;
}
/**
* @internal WebGPURenderer internal node frame (available after init()).
* @param {any} renderer
*/
function nodeFrameOf(renderer) {
	return renderer?._nodes?.nodeFrame ?? null;
}
/**
* @internal Start WebGPURenderer's internal animation tick so frameId advances before the first manual draw.
* @param {any} renderer
*/
function startRendererAnimation(renderer) {
	renderer?._animation?.start?.();
}
/**
* @internal WebGPURenderer canvas target internal viewport (holds minDepth / maxDepth not copied by getViewport()).
* @param {any} renderer
*/
function canvasViewportOf(renderer) {
	return renderer?.getCanvasTarget?.()?._viewport ?? null;
}
/**
* @internal Initialize a three.js CSMShadowNode with an explicit camera and renderer before its first setup.
* @param {any} node @param {any} camera @param {any} renderer
*/
function initCascadeShadowNode(node, camera, renderer) {
	node._init({
		camera,
		renderer
	});
}
/**
* @internal Put a camera's projection in the renderer's clip space (coordinate system, reversed depth), as render() does to the camera it draws with.
* Why: a camera this renderer has not drawn yet still has three's WebGL default, and a node that reads its projectionMatrix in the renderer's clip space
* (the cascades' split) gets another frustum.
* @param {any} renderer @param {any} camera
*/
function prepareCamera(renderer, camera) {
	renderer._updateCamera(camera, false);
}
/**
* @internal Per-cascade child shadow nodes owned by a CSMShadowNode (empty before first build).
* @param {any} node @returns {any[]}
*/
function cascadeShadowNodesOf(node) {
	return node?._shadowNodes ?? [];
}
/**
* @internal A light's shadow map, only once it has been drawn and while it is not disposed; else null.
* Why: three's ShadowNode frees its map when the node is reset (castShadow off, a resize through a new node, light.dispose) but leaves light.shadow.map
* pointing at the freed target. A pass that binds that texture afterwards makes three upload it again, and nothing ever frees it a second time (one
* leaked map per size change). The renderer's texture data is there from the map's first draw to its disposal, so that is the test.
* @param {any} renderer @param {any} shadow a LightShadow @returns {any}
*/
function drawnShadowMap(renderer, shadow) {
	const map = shadow?.map;
	if (!renderer || !map?.depthTexture) return null;
	const data = renderer._textures;
	if (typeof data?.has !== "function") {
		if (renderer._initialized === false) return null;
		throw codedError("render-three-store", "threeCompat.drawnShadowMap: the renderer has no _textures.has(texture) (three.js changed its texture store); adjust this function in render/threeCompat.js");
	}
	return data.has(map.depthTexture) ? map : null;
}
/**
* @internal Already-built NodeBuilderState of a three.js RenderObject without triggering a new build.
* @param {any} renderObject
*/
function nodeBuilderStateOf(renderObject) {
	return renderObject?._nodeBuilderState ?? null;
}
/**
* @internal First raw input of a TSL fog(color, factor) node.
* @param {any} fogNode
*/
function fogNodeColorInput(fogNode) {
	return fogNode?.rawInputs?.[0] ?? null;
}
/**
* @internal Wrap a WebGPU backend's resolveOccludedAsync to ignore errors accepted by `shouldIgnore`.
* @param {any} backend @param {(err: any) => boolean} shouldIgnore @returns {boolean}
*/
function wrapOcclusionReadback(backend, shouldIgnore) {
	const read = backend?.resolveOccludedAsync;
	if (typeof read !== "function") return false;
	backend.resolveOccludedAsync = function(context) {
		return read.call(this, context).catch((err) => {
			if (shouldIgnore(err)) return;
			throw err;
		});
	};
	return true;
}
// node_modules/threedog/render/backendCheck.js
var CHECK_STATE = { deviceFrom: null };
var ADAPTER_LIMITS = [
	"maxColorAttachmentBytesPerSample",
	"maxColorAttachments",
	"maxSampledTexturesPerShaderStage",
	"maxSamplersPerShaderStage",
	"maxBufferSize",
	"maxStorageBufferBindingSize"
];
/**
* Why this browser cannot give WebGPU, or null when it can. Asks the same two questions three's init() asks (an adapter, then a device),
* because three answers "no" only with a console warning and a silent switch to its WebGL2 backend, and the reason is lost there.
* The probe device is destroyed at once; three's init() requests its own. A yes is kept per navigator.gpu, so only the page's first engine pays for a probe device;
* the adapter is still asked each time, it costs no device. If the GPU goes bad later, three's own fallback still lands and _startRenderer says so.
* @param {Record<string, number>} [limits] three's requiredLimits of a renderer the engine made: filled before its init() requests the device @param {string} [powerPreference] @param {any} [gpu]
* @returns {Promise<string | null>}
*/
async function whyNoWebGPU(limits, powerPreference, gpu) {
	if (!gpu) return "navigator.gpu is missing";
	let adapter;
	try {
		adapter = await gpu.requestAdapter({
			featureLevel: "compatibility",
			powerPreference
		});
	} catch (err) {
		return `requestAdapter() failed: ${err?.message ?? err}`;
	}
	if (!adapter) return "requestAdapter() returned no adapter";
	if (limits) for (const k of ADAPTER_LIMITS) limits[k] ??= adapter.limits[k];
	if (CHECK_STATE.deviceFrom === gpu) return null;
	try {
		(await adapter.requestDevice()).destroy?.();
	} catch (err) {
		return `requestDevice() failed: ${err?.message ?? err}`;
	}
	CHECK_STATE.deviceFrom = gpu;
	return null;
}
/**
* The game's own onBeforeCompile on a material, or null.
* three's default is the empty method on the farthest prototype that defines it (Material.prototype; read this way so this file imports nothing from three).
* @param {any} m @returns {Function | null}
*/
function gameCompileHook(m) {
	const f = m.onBeforeCompile;
	if (typeof f !== "function") return null;
	let base = null;
	for (let p = Object.getPrototypeOf(m); p; p = Object.getPrototypeOf(p)) if (Object.hasOwn(p, "onBeforeCompile")) base = p.onBeforeCompile;
	return f === base ? null : f;
}
/**
* What WebGPURenderer does not run, material by material; WebGPURenderer skips these without a word, so the engine names them.
* Covered: ShaderMaterial / RawShaderMaterial, a game's onBeforeCompile, and (a rule render/patches.js adds) a patched classic material whose
* patches cannot all run as nodes.
*/
var WEBGL_ONLY = [{
	test: (m) => m.isShaderMaterial,
	what: (m) => m.isRawShaderMaterial ? "RawShaderMaterial" : "ShaderMaterial",
	fix: "write it as a NodeMaterial with TSL (three/tsl, the engine functions in threedog/tsl; see recipes/22-shaders.md)"
}, {
	test: (m) => !!gameCompileHook(m),
	what: (m) => `${m.type} with onBeforeCompile`,
	fix: "onBeforeCompile edits GLSL, which WebGPURenderer never compiles: set the material's nodes instead (a NodeMaterial's positionNode / colorNode with three/tsl), or a patch with a tsl version through applyEffects (recipes/22-shaders.md)"
}];
/** @type {((m: any) => string | null)[]} rules added by other files, each returning its own message (or null) */
var MORE_RULES = [];
/**
* @internal render/patches.js: one more "does not run on WebGPURenderer" check (it knows the patch lists; this file imports nothing of it)
* @param {(m: any) => string | null} rule
*/
function addWebGPURule(rule) {
	MORE_RULES.push(rule);
}
/** The message for one material on object o that WebGPURenderer will not run, or null */
function webglOnlyMaterial(m, o) {
	const rule = WEBGL_ONLY.find((w) => w.test(m));
	if (rule) return `${rule.what(m)}${m.name ? ` '${m.name}'` : ""} on ${o.type} '${o.name || "(unnamed)"}' does not run on WebGPURenderer: ${rule.fix}`;
	for (const more of MORE_RULES) {
		const msg = more(m);
		if (msg) return `${msg.replace(/^\[threedog\] /, "")} (on ${o.type} '${o.name || "(unnamed)"}')`;
	}
	return null;
}
/** What WebGPURenderer will not run on one object's own materials (not its children), as a message naming it and the fix, or null @param {any} o */
function webglOnlyOn(o) {
	for (const m of [o.material].flat()) {
		const msg = m && webglOnlyMaterial(m, o);
		if (msg) return msg;
	}
	return null;
}
// node_modules/threedog/render/backend.js
/**
* The backend actually drawing: 'webgpu' or 'webgl2' (WebGPURenderer on its WebGL2 backend). Read after init().
* @param {any} r @returns {'webgpu' | 'webgl2'}
*/
var backendName = (r) => r?.backend?.isWebGPUBackend ? "webgpu" : "webgl2";
/** The device's largest 2D texture side: WebGPU maxTextureDimension2D, WebGL2 MAX_TEXTURE_SIZE (spec minimum 2048, commonly 4096-16384); the WebGPU default 8192 when it cannot be read
* @param {any} r @returns {number} */
var maxTextureSize = (r) => r?.backend?.device?.limits?.maxTextureDimension2D ?? r?.backend?.gl?.getParameter(r.backend.gl.MAX_TEXTURE_SIZE) ?? 8192;
/** The largest 3D texture side (WebGPU default 2048; WebGL2 spec minimum 256): the GI pool lays out its SH atlas by it */
var max3DTextureSize = (r) => r?.backend?.device?.limits?.maxTextureDimension3D ?? r?.backend?.gl?.getParameter(r.backend.gl.MAX_3D_TEXTURE_SIZE) ?? 2048;
/**
* This frame's counters. drawCalls: WebGPURenderer counts draws in info.render.drawCalls (its render.calls counts render() calls since start).
* @param {any} r @returns {{ drawCalls: number, triangles: number, programs: number | null, geometries: number, textures: number }}
*/
function stats(r) {
	const i = r.info;
	return {
		drawCalls: i.render.drawCalls,
		triangles: i.render.triangles,
		programs: programCount(r),
		geometries: i.memory.geometries,
		textures: i.memory.textures
	};
}
/**
* Whether r has drawn at least once (WebGPURenderer counts render() calls since start in info.render.calls).
* @param {any} r @returns {boolean}
*/
var drawnAFrame = (r) => r.info.render.calls > 0;
/** Id of the frame the renderer last started (renderer.info.frame, three's own counter); unchanged while nothing renders, so a stepped or headless engine keeps one id @param {any} r @returns {number | undefined} */
var frameId = (r) => r?.info?.frame;
/**
* Which frame each object was last drawn in (any pass, shadow included): WeakMap object -> frameId, kept by the native renderer; null on three's
* WebGPURenderer, which keeps no such record (a caller that needs it wraps object.onBeforeRender there).
* @param {any} r @returns {WeakMap<object, number> | null}
*/
var drawStamps = (r) => r?.drawnAt ?? null;
/** Compiled node shader builds on WebGPURenderer (counted via onNodeBuilderCreated; used for compile-stall and light-recompile detection) @param {any} r @returns {number | null} */
var programCount = (r) => BUILD_COUNT.get(r) ?? null;
var NODE_PROGRAMS = /* @__PURE__ */ new WeakMap();
var BUILD_COUNT = /* @__PURE__ */ new WeakMap();
var RECENT = [];
var RECENT_MAX = 256;
notePatch("node-builder-hook", "renderer.debug.onNodeBuilderCreated of a WebGPURenderer: remembers the render object built per material and counts each program's vertex inputs, sampled textures and samplers before its code is written (that builder's buildCode), a game's own hook still runs (render/backend.js)", () => {}, {
	scope: "engine renderer",
	lost: "on WebGPU: shader errors no longer name the material, shaderCost and the program costs in inspect.perf stay empty, and a program over the device's vertex inputs or texture bindings fails with three's raw pipeline error"
});
/** @internal core/engine/Engine.js: on WebGPURenderer, remember the render object three builds per material (a game's own hook still runs) @param {any} r */
function watchNodePrograms(r) {
	const d = r?.debug;
	if (!d || d._threedogPrograms) return;
	const prev = d.onNodeBuilderCreated;
	BUILD_COUNT.set(r, 0);
	d.onNodeBuilderCreated = (builder, ro) => {
		BUILD_COUNT.set(r, (BUILD_COUNT.get(r) ?? 0) + 1);
		if (!PROD) noteLightKey(r, ro);
		if (ro?.material && patchOn("node-builder-hook")) {
			NODE_PROGRAMS.set(ro.material, ro);
			RECENT.push(new WeakRef(ro));
			if (RECENT.length > RECENT_MAX) RECENT.shift();
			const code = builder.buildCode;
			builder.buildCode = function() {
				if (this.material === ro.material) {
					checkVertexInputs(this, r);
					checkBindingLimits(this, r);
				}
				return code.call(this);
			};
		}
		prev?.(builder, ro);
	};
	d._threedogPrograms = true;
}
var LIGHT_KEYS$1 = /* @__PURE__ */ new WeakMap();
var LIGHT_KEYS_KEPT = 64;
/** A light's name and the module holding it: the first ancestor a module registered (core/scene/things.js), else the game's own @param {any} l */
function lightWho(l) {
	let owner = null;
	for (let o = l; o && !owner; o = o.parent) owner = moduleOwnerOf(o) ?? null;
	return {
		name: l.name || l.type,
		type: l.type,
		owner: owner ?? "game"
	};
}
/** @param {any} r @param {any} ro the render object three builds the program for (a compute node has no lightsNode: skipped) */
function noteLightKey(r, ro) {
	const ln = ro?.lightsNode;
	if (typeof ln?.customCacheKey !== "function") return;
	let w = LIGHT_KEYS$1.get(r);
	if (!w) LIGHT_KEYS$1.set(r, w = {
		changes: [],
		last: /* @__PURE__ */ new WeakMap()
	});
	const at = Math.round(performance.now()) / 1e3, key = ln.customCacheKey(), prev = w.last.get(ln);
	if (prev?.key === key) {
		prev.rec.programs++;
		prev.rec.lastAt = at;
		return;
	}
	const now = /* @__PURE__ */ new Map();
	for (const l of ln.getLights?.() ?? []) now.set(l.id, {
		cast: !!l.castShadow,
		who: lightWho(l)
	});
	const was = prev?.lights ?? /* @__PURE__ */ new Map(), added = [], removed = [], changed = [];
	for (const [id, x] of now) {
		const p = was.get(id);
		if (!p) added.push(x.who);
		else if (p.cast !== x.cast) changed.push({
			...x.who,
			castShadow: x.cast
		});
	}
	for (const [id, p] of was) if (!now.has(id)) removed.push(p.who);
	const sc = ro.scene, rec = {
		at,
		lastAt: at,
		scene: sc?.name || sc?.type || null,
		sceneId: sc?.uuid ?? null,
		lights: now.size,
		added,
		removed,
		changed,
		programs: 1,
		first: !prev
	};
	w.changes.push(rec);
	if (w.changes.length > LIGHT_KEYS_KEPT) w.changes.shift();
	w.last.set(ln, {
		key,
		lights: now,
		rec
	});
}
/**
* Every change of a scene's light-set key seen when three built a program (oldest first, the last 64): at / lastAt (seconds since the page opened: the first
* and last program built under it), scene / sceneId (each scene has its own light set: a PMREM or probe scene shows up beside the game's), lights (how many), added / removed / changed (castShadow) lights by name, type and owning module, programs built under it,
* first: the first key of that scene. A change with nothing added, removed or changed is a shadow node that was rebuilt (its version is in the key).
* @param {any} r @returns {any[]}
*/
var lightKeyChanges = (r) => (LIGHT_KEYS$1.get(r)?.changes ?? []).map((c) => ({ ...c }));
/**
* @internal render/shaderErrors.js: the newest render object three built that passes test(renderObject), or null
* @param {(ro: any) => boolean} test @returns {any}
*/
function findNodeBuild(test) {
	for (let i = RECENT.length - 1; i >= 0; i--) {
		const ro = RECENT[i].deref();
		try {
			if (ro && test(ro)) return ro;
		} catch {}
	}
	return null;
}
/**
* The code WebGPURenderer generated for a material (WGSL, or GLSL on its WebGL2 backend), or null until it was drawn once / off WebGPU.
* samplers: texture bindings of the program.
* @param {any} material @returns {{ vertexShader: string, fragmentShader: string, samplers: number } | null}
*/
function nodeProgram(material) {
	const ro = NODE_PROGRAMS.get(material);
	if (!ro) return null;
	try {
		const s = ro.getNodeBuilderState();
		let samplers = 0;
		for (const g of s.bindings ?? []) for (const b of g.bindings ?? []) if (b.isSampledTexture) samplers++;
		return {
			vertexShader: s.vertexShader ?? "",
			fragmentShader: s.fragmentShader ?? "",
			samplers
		};
	} catch {
		return null;
	}
}
/**
* GPU memory counters: { geometries, textures }.
* @param {any} r
*/
function memory(r) {
	const m = r.info.memory;
	return {
		geometries: m.geometries,
		textures: m.textures
	};
}
/** GPU memory in MB as three.js counts it (WebGPURenderer's info.memory.total: textures, buffers, programs it made; an estimate, not driver VRAM). @param {any} r @returns {number | null} */
var GPU_MEMORY = "estimate: three's own count, not driver VRAM";
var gpuMemoryMB = (r) => Math.round(r.info.memory.total / 104857.6) / 10;
/** Texture bytes as three.js counts them: WebGPURenderer's info.memory.texturesSize, every texture it uploaded. @param {any} r @returns {number | null} */
var countedTextureBytes = (r) => r.info.memory.texturesSize ?? null;
/** Start this frame's counters from zero (the engine renders with info.autoReset off: onRender targets count too) @param {any} r */
function resetStats(r) {
	r.info.reset();
}
/** Shadows on in the picture right now (the renderer's switch: what a game wrote directly counts too) @param {any} e */
var shadowsOn = (e) => !!e.renderer?.shadowMap?.enabled;
/** Every material builds again: a shadow switch (the renderer's or a light's castShadow) changes the shader's light and shadow code @param {any} e */
function rebuildMaterials(e) {
	e.scene.traverse((o) => {
		if (o.material) [].concat(o.material).forEach((m) => {
			m.needsUpdate = true;
		});
	});
}
/**
* Shadow-map refresh. auto: redraw every frame (true) or only when asked (false); now: redraw on the next render.
* WebGPURenderer has the switch per light (light.shadow), so every shadow-casting light in the scene gets it.
* @param {any} scene @param {{ auto?: boolean, now?: boolean }} o
*/
function setShadowUpdate(scene, { auto, now } = {}) {
	for (const o of sceneLights(scene)) {
		if (!o.shadow) continue;
		for (const s of [o.shadow, ...cascadeShadows(o)]) {
			if (auto !== void 0) s.autoUpdate = auto;
			if (now) s.needsUpdate = true;
		}
	}
}
/**
* Every light in a scene (hidden and engine-owned ones too), kept up to date on add / remove (core/scene/sceneDelta.js) instead of walking the scene.
* Why: these are asked for every frame (the cascades' early update, the budget's shadow pass count, the GI bake's light signature); a full
* scene walk each time costs more than the frame's game code in a large, streaming world. A reader that needs the shadow-casting ones checks `.shadow` itself.
* @param {any} scene @returns {Set<any>}
*/
function sceneLights(scene) {
	let w = LIGHTS.get(scene);
	if (!w) {
		if (!VISITOR.fn) throw codedError("engine-misuse", "[threedog] render/backend.js sceneLights: core/scene/sceneDelta.js is not loaded (the engine core registers it)");
		const set = /* @__PURE__ */ new Set();
		w = {
			set,
			view: VISITOR.fn(scene, {
				enter: (o) => {
					if (o.isLight) set.add(o);
				},
				leave: (o) => {
					set.delete(o);
				}
			})
		};
		LIGHTS.set(scene, w);
	}
	w.view.sync();
	return w.set;
}
var LIGHTS = /* @__PURE__ */ new WeakMap();
var VISITOR = { fn: null };
/** @internal core/scene/sceneDelta.js at load @param {Function} fn */
function useSceneVisitor(fn) {
	VISITOR.fn = fn;
}
/**
* Request a shadow redraw on the next render for one light (and any extra / cascade lights) without waking other throttled shadow lights.
* @internal
* @param {any} light @param {any[]} [extra]
*/
function redrawLightShadow(light, extra = []) {
	for (const s of [
		light.shadow,
		...cascadeShadows(light),
		...extra.map((l) => l.shadow)
	]) if (s) s.needsUpdate = true;
}
/**
* Whether a shadow redraw is already pending for one light (or its cascade lights).
* @internal
* @param {any} light @returns {boolean}
*/
function lightShadowPending(light) {
	const c = cascadeShadows(light);
	return (c.length ? c : [light.shadow]).some((s) => s?.needsUpdate);
}
/**
* Whether `to` moved farther than one quarter of `radius` from `from` (early redraw trigger for shadow boxes and cascades).
* @internal
* @param {{ x: number, y: number, z: number }} from @param {{ x: number, y: number, z: number }} to @param {number} radius @returns {boolean}
*/
function leftQuarter(from, to, radius) {
	const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
	return dx * dx + dy * dy + dz * dz > (radius / 4) ** 2;
}
/**
* The per-cascade LightShadow objects of a light whose shadow is a cascade shadow node (three's CSMShadowNode: render/cascades.tsl.js),
* else []. Its cascade lights are plain Object3Ds, not lights, so a scene walk for lights never reaches their flags.
* @param {any} light @returns {any[]}
*/
var cascadeShadows = (light) => light.shadow.shadowNode?.lights?.map((l) => l.shadow) ?? [];
/**
* The shadow maps the next render draws, as [{ shadow, faces }] (faces: 6 for a point light's cube map, else 1). A cascade shadow node
* draws one map per cascade for a single light (its cascade lights are not in the scene and the light's own map is never drawn);
* counting lights would count the cascades once. Before the node's first build its cascades do not exist yet: the light's shadow stands in for each, since
* the node clones it per cascade.
* @param {any} r @param {any} scene @returns {{ shadow: any, faces: number }[]}
*/
function shadowMaps(r, scene) {
	/** @type {{ shadow: any, faces: number }[]} */ const out = [];
	if (!r.shadowMap?.enabled) return out;
	for (const o of sceneLights(scene)) {
		if (!o.shadow || !o.castShadow || !isShown(o)) continue;
		const node = o.shadow.shadowNode;
		if (node?.cascades > 0 && Array.isArray(node.lights)) {
			const c = cascadeShadows(o);
			for (let i = 0; i < node.cascades; i++) out.push({
				shadow: c[i] ?? o.shadow,
				faces: 1
			});
			continue;
		}
		out.push({
			shadow: o.shadow,
			faces: o.isPointLight ? 6 : 1
		});
	}
	return out;
}
/**
* The GPU's name as the browser reports it, or '' when it hides it. WebGL: WEBGL_debug_renderer_info. WebGPU: the device's adapterInfo
* (known only after init(); '' before). WebGPURenderer on its WebGL2 backend: that backend's context, read like WebGL.
* @param {any} r @returns {string}
*/
function gpuName(r) {
	if (r.backend?.isWebGPUBackend) {
		const a = r.backend.device?.adapterInfo;
		return a ? [
			a.vendor,
			a.architecture,
			a.device,
			a.description
		].filter(Boolean).join(" ") : "";
	}
	return glName(r.backend?.gl);
}
/**
* What the renderer in use can run, for describe().renderer: an AI reads here what a game may rely on, instead of learning it from a shader that fails.
* compute: 'compute-shaders' on WebGPU; 'transform-feedback' on WebGPURenderer's WebGL2 backend.
* @param {any} r @returns {{ gpu: string | null, tsl: boolean, compute: 'compute-shaders' | 'transform-feedback' }}
*/
function backendFacts(r) {
	const name = backendName(r);
	return {
		gpu: gpuName(r) || null,
		tsl: true,
		compute: name === "webgpu" ? "compute-shaders" : "transform-feedback"
	};
}
/** @param {any} gl @returns {string} */
function glName(gl) {
	if (!gl) return "";
	const ext = gl.getExtension("WEBGL_debug_renderer_info");
	return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "";
}
/** Whether a software rasterizer draws (SwiftShader, Mesa llvmpipe: test pages, CI, machines without a GPU): orders of magnitude slower per triangle than any GPU,
* so it counts as the low tier. False until the GPU name is known (after init()) @param {any} r */
var softwareGpu = (r) => /swiftshader|llvmpipe|software/i.test(gpuName(r));
/** Roughly the device tier: phones and integrated / software GPUs count as low. Only sets defaults; settings can change them. The GPU name is known after init() only. @param {any} r @param {any} [host] @returns {'low' | 'high'} */
function tier(r, host) {
	try {
		if (host?.surface.matches("(pointer: coarse)")) return "low";
		if (softwareGpu(r) || /intel|uhd|iris|mali|adreno|powervr/i.test(gpuName(r))) return "low";
	} catch (e) {
		warnOnce(`[backend] the device tier could not be detected (${e?.message ?? e}); assuming a high-end device`);
	}
	return "high";
}
/** Whether a renderer the game built draws to its canvas with MSAA of its own (renderer.samples, fixed at creation; the engine's own has none) @param {any} r */
var ownMsaa = (r) => r.samples > 0;
/** Highest texture anisotropy the GPU allows @param {any} r @returns {number} */
var maxAnisotropy = (r) => r.getMaxAnisotropy?.() ?? 1;
/** Release the GPU context of a renderer the engine built (on the WebGL2 backend, loseContext frees the context slot immediately). @param {any} r */
function releaseContext(r) {
	r?.backend?.gl?.getExtension?.("WEBGL_lose_context")?.loseContext();
}
/** @type {WeakMap<any, number>} per WebGPURenderer: the node frame id the engine last drew in (freshFrame) */
var drawnIn = /* @__PURE__ */ new WeakMap();
/**
* Start a new node frame when the current one was already drawn in, without claiming it: what the engine's frame (core/engine/loop.js _render) does first, so
* everything in that frame (a before hook's own draw, nodes that update once per frame) shares one id.
* @param {any} r @returns {any} the node frame (null before init())
*/
function advanceFrame(r) {
	const f = nodeFrameOf(r);
	if (!f) return null;
	startRendererAnimation(r);
	if (drawnIn.get(r) === f.frameId) {
		f.update();
		r.info.frame = f.frameId;
	}
	return f;
}
/**
* Make the next render of r a frame of its own: advanceFrame, then claim the frame for that render.
* @param {any} r
*/
function freshFrame(r) {
	const f = advanceFrame(r);
	if (f) drawnIn.set(r, f.frameId);
}
/**
* Draw scene with camera once into target (null = the canvas), outside the frame loop, and put the previous target back. It starts a fresh node frame
* first (freshFrame), so two calls in one task give two pictures.
* No post chain here (this is the renderer-level draw): engine.gfx.renderOnce() is the one that goes through engine.gfx.post.
* Plain three.js equivalent: renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(prev).
* @param {any} r @param {any} scene @param {any} camera @param {any} [target]
*/
function renderOnce(r, scene, camera, target = null) {
	freshFrame(r);
	borrowRenderer(r, () => {
		r.setRenderTarget(target);
		r.render(scene, camera);
	});
}
/** Make three's light node drop the shadow it cached (AnalyticLightNode listens for the light's 'dispose'; its version bump recompiles) @param {any} light */
function rebuildShadow(light) {
	light.dispatchEvent({ type: "dispose" });
}
/**
* Zero-allocation numeric check for whether `cam`'s projection changed since the last call that wrote into `cache`.
* @param {any} cam @param {any} cache @returns {boolean}
*/
function syncProjection(cam, cache) {
	if (cam.isPerspectiveCamera) {
		if (cache.p === true && cache.lens === cam.fov && cache.aspect === cam.aspect && cache.near === cam.near && cache.far === cam.far && cache.zoom === cam.zoom) return false;
		cache.p = true;
		cache.lens = cam.fov;
		cache.aspect = cam.aspect;
		cache.near = cam.near;
		cache.far = cam.far;
		cache.zoom = cam.zoom;
		return true;
	}
	if (cache.p === false && cache.left === cam.left && cache.right === cam.right && cache.top === cam.top && cache.bottom === cam.bottom && cache.near === cam.near && cache.far === cam.far && cache.zoom === cam.zoom) return false;
	cache.p = false;
	cache.left = cam.left;
	cache.right = cam.right;
	cache.top = cam.top;
	cache.bottom = cam.bottom;
	cache.near = cam.near;
	cache.far = cam.far;
	cache.zoom = cam.zoom;
	return true;
}
var BORROW = { depth: 0 };
/** One saved state per nesting depth, reused: borrows run every frame (auto exposure, soft particles, onRender hooks), so the saved vectors are not made anew each time */
var held = [];
/**
* Save the renderer state a borrow may change. Pair it with releaseRenderer(s, putBack) in a finally (borrowRenderer does both).
* @param {any} r @param {{ scene?: any, camera?: any, clean?: boolean }} [o] @returns {any}
*/
function holdRenderer(r, { scene = null, camera = null, clean = false } = {}) {
	const s = held[BORROW.depth] ??= {
		viewport: new Vector4(),
		scissor: new Vector4(),
		color: new Color()
	};
	s.depth = BORROW.depth++;
	s.r = r;
	s.scene = scene;
	s.camera = camera;
	s.target = r.getRenderTarget();
	s.face = r.getActiveCubeFace();
	s.mip = r.getActiveMipmapLevel();
	r.getViewport(s.viewport);
	r.getScissor(s.scissor);
	s.scissorTest = r.getScissorTest();
	r.getClearColor(s.color);
	s.alpha = r.getClearAlpha();
	s.autoClear = r.autoClear;
	s.autoColor = r.autoClearColor;
	s.autoDepth = r.autoClearDepth;
	s.autoStencil = r.autoClearStencil;
	s.toneMapping = r.toneMapping;
	s.exposure = r.toneMappingExposure;
	s.shadowAuto = r.shadowMap.autoUpdate;
	s.lighting = r.lighting?.enabled;
	s.mrt = r.getMRT();
	s.objectFn = r.getRenderObjectFunction();
	s.opaque = r.opaque;
	s.transparent = r.transparent;
	const v = canvasViewportOf(r);
	s.minDepth = v?.minDepth ?? 0;
	s.maxDepth = v?.maxDepth ?? 1;
	if (scene) {
		s.override = scene.overrideMaterial;
		s.background = scene.background;
		s.bgNode = scene.backgroundNode;
		s.fog = scene.fog;
		s.fogNode = scene.fogNode;
	}
	if (camera) s.layers = camera.layers.mask;
	if (clean) {
		r.setMRT(null);
		r.setRenderObjectFunction(null);
		r.opaque = r.transparent = true;
		r.setClearColor(0, 1);
		r.autoClear = r.autoClearColor = r.autoClearDepth = r.autoClearStencil = true;
	}
	return s;
}
/**
* End a hold: putBack writes every saved field back; false only lets the slot go (an onRender hook that returned keeps what it left).
* @param {any} s @param {boolean} [putBack]
*/
function releaseRenderer(s, putBack = true) {
	BORROW.depth = s.depth;
	const { r, scene, camera } = s;
	if (putBack) putBackState(s, r, scene, camera);
	s.r = s.scene = s.camera = s.target = s.mrt = s.objectFn = s.override = s.background = s.bgNode = s.fog = s.fogNode = null;
}
/**
* Run draw() with the renderer borrowed: whatever draw changes of the fields holdRenderer lists is put back afterwards, also when it throws.
* Returns what draw returns. Plain three.js equivalent: save each field, try { draw } finally { set each one back }.
* @template T @param {any} r @param {() => T} draw @param {{ scene?: any, camera?: any, clean?: boolean }} [o] @returns {T}
*/
function borrowRenderer(r, draw, o) {
	const s = holdRenderer(r, o);
	try {
		return draw();
	} finally {
		releaseRenderer(s);
	}
}
/** @param {any} s @param {any} r @param {any} scene @param {any} camera */
function putBackState(s, r, scene, camera) {
	if (scene) {
		scene.overrideMaterial = s.override;
		scene.background = s.background;
		scene.fog = s.fog;
		if (scene.backgroundNode !== s.bgNode) scene.backgroundNode = s.bgNode;
		if (scene.fogNode !== s.fogNode) scene.fogNode = s.fogNode;
	}
	if (camera) camera.layers.mask = s.layers;
	r.toneMapping = s.toneMapping;
	r.toneMappingExposure = s.exposure;
	r.shadowMap.autoUpdate = s.shadowAuto;
	if (r.lighting) r.lighting.enabled = s.lighting;
	r.setClearColor(s.color, s.alpha);
	r.autoClear = s.autoClear;
	r.autoClearColor = s.autoColor;
	r.autoClearDepth = s.autoDepth;
	r.autoClearStencil = s.autoStencil;
	r.setMRT(s.mrt);
	r.setRenderObjectFunction(s.objectFn);
	r.opaque = s.opaque;
	r.transparent = s.transparent;
	const v = s.viewport;
	r.setViewport(v.x, v.y, v.z, v.w, s.minDepth, s.maxDepth);
	r.setScissor(s.scissor);
	r.setScissorTest(s.scissorTest);
	r.setRenderTarget(s.target, s.face, s.mip);
}
/** On WebGPURenderer's WebGL2 backend a render target's rows are stored bottom-up (three flips y when a node shader reads one); on WebGPU (and native) top-down */
var rowsBottomUp = (r) => backendName(r) !== "webgpu";
/**
* The stored row of a data texture (height h) that copyRegion puts at shader row `row` of a render target: the one place that knows a data texture goes in upside down
* on WebGL2 (its rows are stored as given, a render target's bottom-up). Every CPU staging texture (GI offsets, SH, cover strips) writes row `stagedRow(r, row, h)`.
* @param {any} r @param {number} row @param {number} h
*/
var stagedRow = (r, row, h) => rowsBottomUp(r) ? h - 1 - row : row;
/**
* The pixels of one layer of a render target (a 2D target: layer 0), RGBA, row 0 first as the target's writer meant it; x, y, w, h a region in those rows;
* attachment = which color texture of a multiple-render-target target (rt.textures index).
* Why the flip: WebGPURenderer's node shaders count rows from the top, and on its WebGL2 backend readPixels counts from the bottom.
* @param {any} r @param {any} rt @param {number} w @param {number} h @param {number} layer @param {number} [x] @param {number} [y] @param {number} [attachment] @returns {Promise<any>}
*/
async function readLayer(r, rt, w, h, layer, x = 0, y = 0, attachment = 0) {
	if (!rowsBottomUp(r)) return r.readRenderTargetPixelsAsync(rt, x, y, w, h, attachment, layer);
	const px = await r.readRenderTargetPixelsAsync(rt, x, rt.height - y - h, w, h, attachment, layer);
	const out = new px.constructor(px.length), row = px.length / h;
	for (let k = 0; k < h; k++) out.set(px.subarray(k * row, (k + 1) * row), (h - 1 - k) * row);
	return out;
}
/**
* The pixels of a render target, or of the canvas when target is null, RGBA, top row first and rows packed (width * 4 values) on every backend.
* Why one reader: a raw readback is bottom row first on WebGL2 and top row first with rows padded to 256 bytes on WebGPU, and a WebGPU canvas has no
* gl.readPixels, so a reader written for one backend read mirrored or garbled rows on the other.
* The canvas is copied before the first await: call it in the same task as the draw (right after engine.dev.step()), before the browser presents the frame.
* A target comes back in its own type (Uint8Array, Uint16Array of half floats, Float32Array); the canvas as 8-bit values.
* @param {any} r renderer @param {any} target RenderTarget, or null for the canvas
* @param {{ x?: number, y?: number, width?: number, height?: number, layer?: number }} [region] x, y from the top left; default the whole target
* @returns {Promise<{ width: number, height: number, data: any }>}
*/
async function readPixels(r, target, { x = 0, y = 0, width, height, layer = 0 } = {}) {
	if (!target) {
		const c = r.domElement, w = width ?? c.width - x, h = height ?? c.height - y;
		const doc = c.ownerDocument;
		if (!doc) throw codedError("read-pixels-canvas", "readPixels(): this canvas has no document to copy it through; read a render target instead (gfx.renderOnce(target, camera))");
		const g = Object.assign(doc.createElement("canvas"), {
			width: w,
			height: h
		}).getContext("2d", { willReadFrequently: true });
		g.drawImage(c, x, y, w, h, 0, 0, w, h);
		return {
			width: w,
			height: h,
			data: g.getImageData(0, 0, w, h).data
		};
	}
	const w = width ?? target.width - x, h = height ?? target.height - y;
	const px = await readLayer(r, target, w, h, layer, x, y), row = px.length / h, packed = w * 4;
	if (row === packed) return {
		width: w,
		height: h,
		data: px
	};
	const data = new px.constructor(packed * h);
	for (let k = 0; k < h; k++) data.set(px.subarray(k * row, k * row + packed), k * packed);
	return {
		width: w,
		height: h,
		data
	};
}
/**
* copyTextureToTexture of a region (Box2, or Box3 for 3D textures) to a position, rows counted as node shaders count them (top row 0) on every backend.
* Why: copyTextureToTexture copies stored rows as they are, and on WebGL2 a render target stores them bottom-up, so a region copied between render targets of
* different heights lands on other rows than on WebGPU (a shader reading the destination then reads another slot). Here y turns into stored rows for every
* render target. A data texture's rows are stored as given, so a staging data texture is written with stagedRow and its region counted the same way.
* @param {any} r @param {any} src texture @param {any} dst texture @param {any} region THREE.Box2, or Box3 for 3D @param {any} at THREE.Vector2 or Vector3
*/
function copyRegion(r, src, dst, region, at) {
	if (rowsBottomUp(r)) {
		const h = region.max.y - region.min.y, H = src.image.height, y0 = region.min.y;
		region = region.clone();
		region.min.y = H - y0 - h;
		region.max.y = H - y0;
		if (dst.isRenderTargetTexture) {
			at = at.clone();
			at.y = dst.image.height - at.y - h;
		}
	}
	r.copyTextureToTexture(src, dst, region, at);
}
// node_modules/threedog/core/engine/moduleTypes.js
/** type -> what it may own (shown in the unknown type error and in recipes/29) */
var MODULE_TYPES = {
	world: "game state: save parts, world records, ops, ground / collision / navigation data (draws nothing)",
	picture: "what is seen and heard: picture values, three.js objects, particles, sounds (changes no game state)",
	actor: "characters: their control slots and movement values (other state only through ops)",
	rules: "game logic: save parts, ops, events; may take input, control or the camera for a while (a cutscene)",
	ui: "DOM panels and menus: declares input actions, runs ops (binds no keys, writes no game save)",
	net: "multiplayer: remote characters and the transport (other modules only through ops and their public API)",
	tool: "a one-shot job (a photo, a bake) that undoes itself when it ends or fails"
};
/** How engine.time.skip advances a module (the skipKind field): what each word means is on ModuleDefinition in types/core.d.ts */
var SKIP_KINDS = [
	"exact",
	"approx",
	"step",
	"none"
];
/** The time hooks a module definition may carry (engine.dev.catalog and the generated metadata list the ones a module has) */
var TIME_HOOKS = [
	"fixed",
	"frame",
	"afterRender",
	"skip",
	"sessionEnd",
	"worldLoad",
	"afterLoad",
	"sessionStart"
];
var STRINGS$2 = {
	badMount: "module {name} has mount '{mount}'. Fix: use 'gfx.<x>', 'audio.<x>' or 'dev.<x>' (or leave mount out: the module is engine.{name})",
	badSkip: "module {name} has skipKind '{kind}'. Fix: use one of {list}",
	unknown: "module {name} has type '{type}', which is not a module type. Fix: use one of {list}",
	broke: "module {name} (type '{type}') {did}: {why}. Fix: {fix}"
};
var RULES = {
	"ops.define": [
		["picture"],
		"a picture module only shows the game, it never adds actions that change it",
		"define the op in a rules (or world) module and let the picture module read the state; or give {name} type: 'rules' if it really is game logic"
	],
	"world.write": [
		["picture", "ui"],
		"world records are game state; a {type} module only reads them",
		"run an op that writes it (engine.ops.run('<noun.verb>', args)) or move the write into a rules / world module"
	],
	"input.bind": [
		["ui"],
		"a ui module declares actions; which key does what is the game's choice",
		"declare the action (ctx.input.define(name, { context })) and bind keys in the game: engine.input.bind(name, ['KeyE']) or createEngine({ bindings })"
	],
	"saves.define": [
		["ui"],
		"a ui module keeps menus and preferences out of the game save (a load must not change the volume)",
		"keep preferences in browser storage (engine.settings does), and game state in a rules / world module"
	]
};
/** _planUse: no type is 'rules'; any other must be one of MODULE_TYPES (unknown = error naming the fix) */
function checkType(m) {
	m.type ??= "rules";
	if (!Object.hasOwn(MODULE_TYPES, m.type)) throw codedError("module-type", fmt(STRINGS$2.unknown, {
		name: m.name,
		type: String(m.type),
		list: Object.keys(MODULE_TYPES).map((t) => `'${t}'`).join(" | ")
	}));
	if (m.mount !== void 0 && !/^(gfx|audio|dev)\.[a-z]\w*$/i.test(m.mount)) throw codedError("module-type", fmt(STRINGS$2.badMount, {
		name: m.name,
		mount: String(m.mount)
	}));
	if (m.skipKind !== void 0 && !SKIP_KINDS.includes(m.skipKind)) throw codedError("module-type", fmt(STRINGS$2.badSkip, {
		name: m.name,
		kind: String(m.skipKind),
		list: SKIP_KINDS.map((k) => `'${k}'`).join(" | ")
	}));
}
/**
* @internal dev check at a write point: warns once when the module installing or running a hook now does `what` and its type does not usually own it.
* what: 'ops.define' | 'world.write' | 'input.bind' | 'saves.define'; did: what it did, for the message ("defined op shop.buy").
*/
function checkTypeRule(e, what, did) {
	const m = DEV ? e?._curModule : null;
	if (!m) return;
	const [types, why, fix] = RULES[what];
	if (!types.includes(m.type)) return;
	const v = {
		name: m.name,
		type: m.type
	};
	warnOnce(coded("module-type-rule", fmt(STRINGS$2.broke, {
		...v,
		did,
		why: fmt(why, v),
		fix: fmt(fix, v)
	})), `module-type-rule:${what}:${m.name}`);
}
/**
* @internal where the module's api lands: [host, key]. No mount: engine.<name>. mount 'gfx.sky': engine.gfx.sky (the picture wheels sit under engine.gfx, sound under
* engine.audio). The module keeps its name in the registry (replaces, slots, save keys); only the place it is reached changes.
*/
function mountPoint(e, m) {
	if (!m.mount) return [e, m.name];
	const i = m.mount.indexOf(".");
	return [e[m.mount.slice(0, i)], m.mount.slice(i + 1)];
}
/**
* Every mounted module's place -> [module name, how to install it]. Reading one of these on engine.gfx / engine.audio while the module is not installed is a
* named dev error, not a silent undefined: a game that wants "if there is a sky" asks engine.has('sky')
*/
var MOUNTED = {
	gfx: {
		sky: ["sky", "sky()"],
		fog: ["fog", "fog({ density: 0.02 })"],
		water: ["water", "water()"],
		weather: ["weatherDraw", "weather()"],
		terrain: ["terrainDraw", "terrain()"],
		vegetation: ["vegetationDraw", "vegetation()"],
		particles: ["particles", "particles()"],
		decals: ["decals", "decals()"],
		lightPool: ["lightPool", "lightPool({ point: 8 })"],
		hlod: ["hlod", "hlod()"]
	},
	audio: {
		music: ["music", "music({ ... })"],
		ambience: ["ambience", "ambience({ ... })"]
	}
};
var GUARD = {
	gfx: /* @__PURE__ */ new WeakSet(),
	audio: /* @__PURE__ */ new WeakSet()
};
function guard(host, kind, key) {
	const [mod, how] = MOUNTED[kind][key];
	const get = () => {
		throw codedError("module-missing", `engine.${kind}.${key} is read but no '${mod}' module is installed. Fix: engine.use(${how}) before it is read, or check engine.has('${mod}') first when the module is optional`);
	};
	get._guard = true;
	Object.defineProperty(host, key, {
		configurable: true,
		enumerable: false,
		get,
		set(v) {
			Object.defineProperty(host, key, {
				value: v,
				writable: true,
				configurable: true,
				enumerable: true
			});
		}
	});
}
/** @internal dev only: put the missing-module getters on engine.gfx and engine.audio (the Engine constructor, after both exist) */
function guardMounts(e) {
	if (!DEV) return;
	for (const kind of Object.keys(MOUNTED)) {
		GUARD[kind].add(e[kind]);
		for (const key of Object.keys(MOUNTED[kind])) guard(e[kind], kind, key);
	}
}
/** @internal the value mounted at host[key], undefined when nothing is (a guard getter is "nothing"; reading it would throw) */
function mountedValue(host, key) {
	return Object.getOwnPropertyDescriptor(host, key)?.get?._guard ? void 0 : host[key];
}
/** @internal whether host has its own property key that is not a guard getter */
function hasMounted(host, key) {
	const d = Object.getOwnPropertyDescriptor(host, key);
	return !!d && !d.get?._guard;
}
/** @internal take a module off its mount: the previous value back, or the guard (dev) / nothing (prod) when there was none */
function unmount(host, key, had, prev) {
	if (had) {
		host[key] = prev;
		return;
	}
	delete host[key];
	for (const kind of Object.keys(GUARD)) if (GUARD[kind].has(host) && MOUNTED[kind][key]) guard(host, kind, key);
}
/** @internal run fn with m as the current module (install, init's synchronous part, a hook); restores the previous one */
function asModule(e, m, fn) {
	const was = e._curModule;
	e._curModule = m;
	try {
		return fn();
	} finally {
		e._curModule = was;
	}
}
/**
* @internal For a shared service a module calls without its ctx (engine.settings.define): the handle goes on the running module's ctx.track, the one list its things leave by.
* Nothing when no module is running. The engine knows the module only during its synchronous code, so what an async callback makes counts as the game's.
*/
function trackForModule(e, h) {
	if (e._curModule) e._modCtx(e._curModule).track(h);
}
/**
* @internal dev: a frame hook registered while a module installs stays that module's: it runs as the module, so the picture writers tool can tell two parts in one
* file apart (a stack cannot) and the type checks reach it. part / at let the leftovers check find a hook that outlived its module. Outside dev fn stays as it is.
*/
function ownHook(e, fn) {
	const m = DEV ? e._curModule : null;
	if (!m) return fn;
	const f = (...a) => asModule(e, m, () => fn(...a));
	f.part = m.name;
	f.at = callerAt();
	return f;
}
/** @internal describe().modules row: name, type, and provides / requires when there are any */
function moduleRow(m) {
	return {
		name: m.name,
		type: m.type,
		...m.provides?.length ? { provides: [...m.provides] } : {},
		...m.requires?.length ? { requires: [...m.requires] } : {}
	};
}
// node_modules/threedog/core/base/params.js
/** Types an op arg may use: plain data only. Two meanings of 'id' on purpose: as a module param it is any string; as an op arg it must also be a world record id (checked in dev by opsCheck) */
var OP_TYPES = [
	"string",
	"number",
	"int",
	"bool",
	"position",
	"id",
	"any"
];
var TYPES = [
	"string",
	"number",
	"int",
	"bool",
	"position",
	"id",
	"any",
	"object",
	"array",
	"function",
	"color"
];
var SPEC_KEYS = [
	"type",
	"default",
	"min",
	"max",
	"values",
	"desc",
	"optional",
	"label",
	"rare"
];
var isPos = (v) => Array.isArray(v) && (v.length === 2 || v.length === 3) && v.every(Number.isFinite);
/** type name -> value check (op args use the first seven: plain data only) */
var CHECK = {
	string: (v) => typeof v === "string",
	number: (v) => Number.isFinite(v),
	int: (v) => Number.isInteger(v),
	bool: (v) => typeof v === "boolean",
	position: isPos,
	id: (v) => typeof v === "string",
	any: () => true,
	object: isObject,
	array: Array.isArray,
	function: (v) => typeof v === "function",
	color: (v) => Number.isInteger(v) && v >= 0 && v <= 0xffffff || typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)
};
var unions = /* @__PURE__ */ new Map();
/** The value check of a type name or a 'a|b' union (one cached function per union) */
var checkOf = (type) => CHECK[type] ?? unions.get(type) ?? (unions.set(type, ((fs) => (v) => fs.some((f) => f(v)))(type.split("|").map((t) => CHECK[t]))), unions.get(type));
var STRINGS$1 = {
	badType: "{where}: {key} has type '{type}'; use one of {list} (add ? for optional, e.g. 'int?', or { type: 'int', default: 1 })",
	badSpec: "{where}: {key} has unknown schema field {field}{hint}; schema fields: " + SPEC_KEYS.join(", "),
	badDefault: "{where}: the default of {key} ({got}) does not fit its own schema: {why}",
	wrong: "{where}: {key} {why}",
	notOptions: "{where}: the options argument must be an object { … }, got {got}. API convention: a position is one argument, and size and the like go in the options object"
};
var parsed = /* @__PURE__ */ new WeakMap();
var keyCache = /* @__PURE__ */ new WeakMap();
var parsedOf = (where, schema) => {
	let s = parsed.get(schema);
	if (!s) {
		s = parseSchema(where, schema);
		parsed.set(schema, s);
	}
	return s;
};
/** Parse one field spec ('int?' or { type, default, ... }) into { type, optional, default?, min?, max?, values?, desc? }; throws on a bad spec */
function parseSpec(where, key, spec, err = codedError.bind(null, "engine-misuse")) {
	const s = typeof spec === "string" ? {
		type: spec.replace(/\?$/, ""),
		optional: spec.endsWith("?")
	} : { ...spec };
	if (typeof spec !== "string") {
		for (const f of Object.keys(s)) if (!SPEC_KEYS.includes(f)) {
			const c = closest(f, SPEC_KEYS);
			throw err(fmt(STRINGS$1.badSpec, {
				where,
				key,
				field: f,
				hint: c ? ` (did you mean ${c}?)` : ""
			}));
		}
		s.optional = !!s.optional || "default" in s;
	}
	if (typeof s.type !== "string" || !s.type.split("|").every((t) => TYPES.includes(t))) throw err(fmt(STRINGS$1.badType, {
		where,
		key,
		type: String(s.type ?? spec),
		list: TYPES.join(" ")
	}));
	if ("default" in s) {
		const why = whyBad(s, s.default);
		if (why) throw err(fmt(STRINGS$1.badDefault, {
			where,
			key,
			got: JSON.stringify(s.default),
			why
		}));
	}
	return s;
}
/** Parse a whole schema ({ key: spec }) -> { key: parsed } (null when there is none) */
function parseSchema(where, schema, err) {
	if (!schema) return null;
	const out = {};
	for (const key in schema) out[key] = parseSpec(where, key, schema[key], err);
	return out;
}
/** Why v does not fit the parsed spec s (type, range, allowed values), or null when it does */
function whyBad(s, v) {
	if (!checkOf(s.type)(v)) return `should be ${s.type === "position" ? "[x, y, z]" : s.type.replaceAll("|", " or ")}, got ${JSON.stringify(v) ?? typeof v}`;
	if (s.min != null && v < s.min) return `must be >= ${s.min}, got ${v}`;
	if (s.max != null && v > s.max) return `must be <= ${s.max}, got ${v}`;
	if (s.values && !s.values.includes(v)) return `must be one of ${s.values.map((x) => JSON.stringify(x)).join(", ")}, got ${JSON.stringify(v)}`;
	return null;
}
/** { key: default } of the fields that declare one, or null when none do (so callers skip the copy) */
function defaultsOf(shape) {
	let out = null;
	for (const key in shape || {}) if ("default" in shape[key]) (out ??= {})[key] = shape[key].default;
	return out;
}
/** args with the missing fields filled from defaults (a new object; args itself may be frozen) */
function withDefaults(defaults, args) {
	if (!defaults) return args;
	const out = { ...args };
	for (const k in defaults) if (out[k] === void 0) out[k] = defaults[k];
	return out;
}
/** Shape as plain data for engine.dev.catalog() and the dev bridge: functions and undefined fields left out */
function schemaInfo(shape) {
	if (!shape) return null;
	const out = {};
	for (const key in shape) {
		const s = shape[key], o = { type: s.type };
		if (s.optional) o.optional = true;
		for (const f of [
			"default",
			"min",
			"max",
			"values",
			"desc",
			"label",
			"rare"
		]) if (s[f] !== void 0 && typeof s[f] !== "function") o[f] = s[f];
		out[key] = o;
	}
	return out;
}
/**
* Module options read through a params schema, defaults filled in. A wrong type, a value out of range or a missing required option throws (with the fix) in every build, a release one too; an unknown key throws in dev only and warns once in a release build.
* Put the schema on the module definition too (`params`, `options`), so engine.dev.catalog(name) shows every option, its default and the value in use.
* @param {string} where who reads them, for the error text (the module name)
* @param {Record<string, string | { type: string, default?: any, min?: number, max?: number, values?: any[], desc?: string, optional?: boolean }>} schema
* @param {object} [opts] what the game passed
* @returns {object} opts with defaults filled in
* @example
* const PARAMS = { radius: { type: 'number', default: 2, min: 0, desc: 'pickup reach in m' }, sound: 'string?' };
* export const magnet = (opts) => {
*   const o = readParams('magnet', PARAMS, opts);
*   return { name: 'magnet', type: 'rules', params: PARAMS, options: o, install(e) { return { radius: o.radius }; } };
* };
*/
function readParams(where, schema, opts = {}) {
	const shape = parsedOf(where, schema), err = (msg) => codedError("module-params", msg);
	if (opts != null && !isOptions(opts)) {
		const msg = fmt(STRINGS$1.notOptions, {
			where,
			got: JSON.stringify(opts) ?? typeof opts
		});
		if (DEV) throw err(msg);
		warnOnce(coded("module-params", msg));
		opts = {};
	}
	const out = withDefaults(defaultsOf(shape), opts ?? {});
	const keys = Object.keys(shape);
	for (const key of Object.keys(out)) if (!Object.hasOwn(shape, key)) {
		const msg = unknownOptionText(where, key, keys);
		if (DEV) throw err(msg);
		warnOnce(coded("module-params", msg));
	}
	for (const key of keys) {
		const v = out[key];
		if (v === void 0) {
			if (!shape[key].optional) throw err(fmt(STRINGS$1.wrong, {
				where,
				key,
				why: "is required"
			}));
			continue;
		}
		const why = whyBad(shape[key], v);
		if (why) throw err(fmt(STRINGS$1.wrong, {
			where,
			key,
			why
		}));
	}
	return out;
}
/**
* Schema for a module whose options are a key list (and maybe a defaults object): every key is `any` (nothing about the value is checked
* beyond the spelling of the key), and a key present in `defaults` shows that default in engine.dev.catalog(). Why `any`: these modules' options
* accept several shapes (number | [x, z], preset name | object), and their own code already checks the values; the schema is for the key
* list, the catalog and R06. Pass `specs` ({ key: 'int?' | { type, ... } }) to give a key a real type; it wins over the generic one.
* @param {string[]} keys
* @param {Record<string, any>} [defaults] defaults shown in the catalog (not applied: the module's own code still does that)
* @param {Record<string, any>} [specs]
*/
function keysSchema(keys, defaults, specs) {
	if (!defaults && !specs) {
		let s = keyCache.get(keys);
		if (!s) keyCache.set(keys, s = keysSchema(keys, {}, {}));
		return s;
	}
	defaults ??= {};
	specs ??= {};
	const out = {};
	for (const k of keys) out[k] = specs[k] ?? (defaults[k] !== void 0 ? {
		type: "any",
		default: defaults[k]
	} : "any?");
	return out;
}
// node_modules/threedog/render/passCompile.js
var broken = false;
var FRAME_PASS = /* @__PURE__ */ new WeakMap();
var PATCHED = /* @__PURE__ */ new WeakSet();
var SWITCH = "compile-item-state";
notePatch(SWITCH, "_createObjectPipeline / _beginPreCompile / _finishPreCompile / render / compute of engine.renderer (that one instance): each compileAsync work item builds under the renderer.contextNode, the render context attachments (textures, depth texture) and the scene state (fog, fogNode, environment, environmentNode, background, backgroundNode, the light set of its LightsNode) of the call that queued it and puts back the renderer and scene state it found, not the one of that call; render / compute called by other code while an item is mid-build take the item state off around the draw, keeping what their caller set since the item began (render/passCompile.js)", () => {}, {
	scope: "engine renderer",
	lost: "content compiled after start compiles for the canvas, not for the post chain scene pass: its first draw with a post chain builds its shaders; a GI probe capture is not compiled ahead, its first bake builds its shaders"
});
/**
* Name the pass the frame draws the scene through (null: the canvas). One owner per renderer: the post chain, or native's Quality.
* @param {any} renderer @param {any} passNode a PassNode, or null
*/
function setFramePass(renderer, passNode) {
	if (passNode) FRAME_PASS.set(renderer, passNode);
	else FRAME_PASS.delete(renderer);
}
/** The pass named by setFramePass, or null @param {any} renderer */
var framePassOf = (renderer) => FRAME_PASS.get(renderer) ?? null;
/**
* renderer.compileAsync(obj, camera, scene) for what the frame draws through: under the frame pass's target, MRT and merged context when there is
* one (and the item patch holds), else for the canvas. The pass state is set only while three collects the work items (synchronously); each item
* then carries it. Not wrapped in borrowRenderer, and the caller must not touch renderer state right after the call: when it returns, the first
* work item has begun and is halfway through its node build (it reads target, MRT and context node until its first yield), so a synchronous put-back
* there would build that item for the caller's target and cache it under the pass's key.
* @param {any} r @param {any} obj @param {any} camera @param {any} scene @returns {Promise<void>}
*/
function compileForFrame(r, obj, camera, scene) {
	startAnimation(r);
	const pass = FRAME_PASS.get(r);
	if (!pass || !patchOn(SWITCH) || !patchItems(r)) return r.compileAsync(obj, camera, scene);
	return compileUnder(r, obj, pass.camera, scene, () => {
		r.setRenderTarget(pass.renderTarget);
		r.setMRT(pass.getMRT());
		if (pass.contextNode !== null) r.contextNode = pass._getContextNode(r);
	}, null, "the post chain scene pass", "this content compiled for the canvas");
}
/**
* renderer.compileAsync(scene, camera) for a draw into target (the renderer's MRT and context node as they are) under a scene state the draw sets up
* around itself: enter() sets it and exit() puts it back, both synchronously, enter() before three collects the work items and exit() as soon as the
* collection ended (before the first item builds). Each item keeps the scene state of its queueing (patchItems), so it builds the draw's programs while
* the scene is back as the frame draws it. Without the item patch nothing is compiled (resolves at once): the draw's first run builds its programs.
* The caller must not start another compileAsync on r until this one settles (render/prepare.js chains them).
* @param {any} r @param {any} scene @param {any} camera @param {any} target @param {{ enter(): void, exit(): void }} state @returns {Promise<void>}
*/
function compileForTarget(r, scene, camera, target, state) {
	startAnimation(r);
	if (!patchOn(SWITCH) || !patchItems(r)) return Promise.resolve();
	return compileUnder(r, scene, camera, scene, () => {
		state.enter();
		r.setRenderTarget(target);
	}, () => state.exit(), "a capture target", "nothing was compiled for it");
}
/**
* three's first render() starts its animation tick, and starting it runs one tick at once (nodeFrame.frameId + 1). Left to the first render, that tick lands inside
* the first item's tail: an AO map (a FRAME-update node) already updated in this frame id by the scene object is updated again by its own prepass's draw, its quad
* rendered inside its own render (backend.js advanceFrame starts it the same way before a draw) @param {any} r
*/
function startAnimation(r) {
	if (nodeFrameOf(r)) startRendererAnimation(r);
}
/**
* compileAsync under a state set only while three collects the work items: set() changes the renderer (and leave() undoes what set() did outside the
* renderer fields stateOf keeps). The collection's end puts both back (patchItems), so when compileAsync returns, the first item is mid-build under its own
* state and the caller must not touch renderer or scene state right after the call.
* @param {any} r @param {any} obj @param {any} camera @param {any} scene @param {() => void} set @param {(() => void) | null} leave
* @param {string} what @param {string} lost @returns {Promise<void>}
*/
function compileUnder(r, obj, camera, scene, set, leave, what, lost) {
	r[CALLER] = {
		state: stateOf(r),
		leave
	};
	try {
		set();
		return r.compileAsync(obj, camera, scene);
	} finally {
		if (r[CALLER]) {
			endCollection(r);
			if (!r._isDeviceLost) warnOnce(coded("compile-items-unread", `compiling for ${what}: renderer.compileAsync awaited before collecting its work items, so ${lost}`));
		}
	}
}
var CALLER = Symbol("threedog.compileCaller");
var ITEM_OUTER = Symbol("threedog.itemOuter");
var ITEM_SET = Symbol("threedog.itemSet");
var IN_TAIL = Symbol("threedog.itemTail");
var ITEM_TARGET = Symbol("threedog.itemTarget");
var TARGET_OUTER = Symbol("threedog.targetOuter");
var ITEM_SCENE = Symbol("threedog.itemScene");
var SCENE_OUTER = Symbol("threedog.sceneOuter");
/** what a pipeline is built from (formats, sample count, depth / stencil state); three writes them into the render context on every render @param {any} c */
var targetOf = (c) => ({
	textures: c.textures,
	depthTexture: c.depthTexture,
	depth: c.depth,
	stencil: c.stencil
});
/** @param {any} r */
var endCollection = (r) => {
	const c = r[CALLER];
	r[CALLER] = null;
	putBack(r, c.state);
	c.leave?.();
};
/**
* Every scene field three 0.187 reads while it builds a work item's nodes and keys (NodeManager getEnvironmentNode / getFogNode / getCacheKey), plus the
* background pair, which only the collection reads (Background.update) and is kept so an item never sees a half-restored scene. Read at draw time as
* uniforms, so not kept: environmentIntensity / environmentRotation, backgroundIntensity / backgroundRotation / backgroundBlurriness. Not kept either:
* overrideMaterial (override passes are not compiled ahead, the shortcut at the top).
*/
var SCENE_KEYS = [
	"fog",
	"fogNode",
	"environment",
	"environmentNode",
	"background",
	"backgroundNode"
];
/**
* The scene state an item builds under. The light set is in it because three 0.187 keeps one LightsNode per scene (Lighting.getNode), shared by every
* camera, and each render or collection writes its own light list into it: a capture's stand-in sun and the main picture's sun take turns there.
* @param {any} scene @param {any} lightsNode
*/
function sceneOf(scene, lightsNode) {
	/** @type {any} */ const s = {
		scene,
		lightsNode,
		lights: lightsNode?.getLights?.() ?? null
	};
	for (const k of SCENE_KEYS) s[k] = scene[k];
	return s;
}
/**
* Write state s into its scene (only the fields that differ: a WebGL scene gets no node fields it lacked) and return the state it replaced, or null when
* nothing differed. three caches the scene's environment / fog / light key per (scene, LightsNode) and render call (NodeManager.callHashCache), and only
* render / compute start a new call: the entry may hold another state's key computed in the same call (a collection writes its own light list into the
* LightsNode and leaves it there, so the next item sees no difference against a key from the main compile), so it is dropped on every write.
* @param {any} r @param {any} s @returns {any}
*/
function applyScene(r, s) {
	const { scene, lightsNode, lights } = s;
	let outer = null;
	for (const k of SCENE_KEYS) if (scene[k] !== s[k]) {
		outer ??= sceneOf(scene, lightsNode);
		scene[k] = s[k];
	}
	const now = lightsNode?.getLights?.();
	if (lights && now && (now.length !== lights.length || now.some((l, i) => l !== lights[i]))) {
		outer ??= sceneOf(scene, lightsNode);
		lightsNode.setLights(lights);
	}
	r._nodes.callHashCache.delete([scene, lightsNode]);
	return outer;
}
/** @param {any} r */
var stateOf = (r) => ({
	target: r.getRenderTarget(),
	face: r.getActiveCubeFace(),
	mip: r.getActiveMipmapLevel(),
	mrt: r.getMRT(),
	ctx: r.contextNode
});
/** @param {any} r @param {any} s */
var putBack = (r, s) => {
	r.setRenderTarget(s.target, s.face, s.mip);
	r.setMRT(s.mrt);
	r.contextNode = s.ctx;
};
/**
* The state of a draw that lands while an item is applied: what its caller changed since the item began (now against set: a setRenderTarget(t) right
* before render() in the task that started the compile, the first item mid-build) is the draw's own; the rest is the item's, so it is what the item found.
* shortcut: MRT and context node go back to the item's after the draw (the item builds under them), so a second draw with no new setMRT / contextNode
* draws under what the item found; upgrade if a game draws twice after one such set in a gap
* @param {any} outer @param {any} set @param {any} now
*/
var drawState = (outer, set, now) => {
	const t = now.target !== set.target || now.face !== set.face || now.mip !== set.mip ? now : outer;
	return {
		target: t.target,
		face: t.face,
		mip: t.mip,
		mrt: now.mrt !== set.mrt ? now.mrt : outer.mrt,
		ctx: now.ctx !== set.ctx ? now.ctx : outer.ctx
	};
};
/**
* three 0.187's compileAsync queues work items synchronously and builds them later, across awaits. An item keeps the target, MRT and render context
* it was queued under, but the node build reads renderer.contextNode then, long after the caller put it back; and the item's end puts back the
* target and MRT of the compileAsync call, which for a caller that set a pass's target around the call is the pass's (later frames would draw into it).
* Here an item also keeps the context node, and its end puts back what it found (renderer and scene). Checked against three's shape on first use: a change turns this off
* with one coded warning (compileForFrame then compiles for the canvas only).
* A draw that lands while an item is applied is not the item's: three builds an item's nodes across awaits (NodeBuilder.buildAsync awaits its yield
* function after each stage, a bare microtask hop when no yield is due), and three only takes the item state off around a real yield. Code another
* promise chain resumes in such a hop (a game's `await load(); renderer.render()`, a test step) would draw under the item's target, MRT and context:
* with the post chain that is the scene pass's own target, so the pipeline's last quad samples the texture it draws into (a WebGPU validation error,
* the frame dropped). render and compute here take the item state off around such a draw and put it back after, as three's own yield does; what the
* draw's caller set after the item began stays the draw's (drawState). The item's
* own draws (a node's updateBefore rendering a mirror, in the tail after the build) run under the item state, as in three.
* An item also keeps the attachments of its render context (color textures, depth texture, depth, stencil). three shares one RenderContext object between
* every target of the same attachment kind (format, type, samples, depth, stencil) at the same call depth, and each render writes that target's textures
* into it. A draw between an item's queueing and its build (a GI bake into a half-float target with depth, like the post chain's) left the item building
* its pipeline against that other target's depth texture, freed by then: "depthStencil format undefined" and no pipeline for the object.
* And an item keeps the scene state of its queueing (SCENE_KEYS and the light list of its LightsNode, sceneOf): a draw that sets the scene up around
* itself (a GI capture's stand-in sun, fog off) can be compiled ahead with that state set only during the collection (compileForTarget), and its items
* build those programs while the scene is back as the frame draws it. For an ordinary compile the state at the build equals the queued one: nothing is written, only the per-call key recomputed.
* @param {any} r @returns {boolean} whether the patch is on this renderer
*/
function patchItems(r) {
	if (broken) return false;
	if (PATCHED.has(r)) return true;
	const queue = r._createObjectPipeline, begin = r._beginPreCompile, finish = r._finishPreCompile;
	if (typeof queue !== "function" || typeof begin !== "function" || typeof finish !== "function" || typeof r.render !== "function" || typeof r.compute !== "function" || typeof r._nodes?.updateBefore !== "function" || !("_compilationPromises" in r) || !("_precompilationState" in r) || r.contextNode?.isContextNode !== true) return off("renderer compileAsync no longer queues items through _createObjectPipeline / _beginPreCompile / _finishPreCompile");
	if (typeof r._nodes.callHashCache?.delete !== "function") return off("the node manager's per-call key cache (callHashCache) changed shape");
	PATCHED.add(r);
	const nodes = r._nodes, updateBefore = nodes.updateBefore;
	nodes.updateBefore = function(...a) {
		if (r._precompilationState?.item) r[IN_TAIL] = true;
		return updateBefore.apply(this, a);
	};
	for (const name of ["render", "compute"]) {
		const draw = r[name];
		r[name] = function(...a) {
			const s = this._precompilationState;
			if (broken || !s?.item || this[IN_TAIL]) return draw.apply(this, a);
			const outer = s[ITEM_OUTER], set = s[ITEM_SET], now = stateOf(this);
			this._finishPreCompile();
			const own = drawState(outer, set, now);
			putBack(this, own);
			try {
				return draw.apply(this, a);
			} finally {
				putBack(this, outer);
				this._beginPreCompile(s);
				if (own.target !== outer.target || own.face !== outer.face || own.mip !== outer.mip) this.setRenderTarget(own.target, own.face, own.mip);
			}
		};
	}
	r._createObjectPipeline = function(...a) {
		const list = this._compilationPromises, n = list?.length ?? 0;
		queue.apply(this, a);
		if (!list || list.length === n) return;
		const s = list[n].precompilationState;
		if (!s || typeof s !== "object") {
			off("a compileAsync work item no longer has a precompilationState");
			return;
		}
		s.contextNode = this.contextNode;
		if (s.renderContext) s[ITEM_TARGET] = targetOf(s.renderContext);
		const scene = a[2], lightsNode = a[4];
		if (!scene?.isScene) return;
		if (typeof lightsNode?.getLights !== "function" || typeof lightsNode.setLights !== "function" || !Array.isArray(lightsNode.getLights())) {
			off("a work item's LightsNode no longer has a settable light list");
			return;
		}
		const st = sceneOf(scene, lightsNode);
		st.lights = st.lights.slice();
		s[ITEM_SCENE] = st;
	};
	r._beginPreCompile = function(state) {
		const outer = !broken && state.item ? stateOf(this) : null;
		begin.call(this, state);
		if (outer) {
			state[ITEM_OUTER] = outer;
			if (state.contextNode?.isContextNode) this.contextNode = state.contextNode;
		}
		const own = outer && state[ITEM_TARGET], c = state.renderContext;
		if (own && c) {
			state[TARGET_OUTER] = targetOf(c);
			Object.assign(c, own);
		}
		if (outer && state[ITEM_SCENE]) state[SCENE_OUTER] = applyScene(this, state[ITEM_SCENE]);
		if (outer) state[ITEM_SET] = stateOf(this);
	};
	r._finishPreCompile = function() {
		const s = this._precompilationState, outer = s?.[ITEM_OUTER], collected = s?.item === null && this[CALLER];
		if (s?.[TARGET_OUTER]) {
			Object.assign(s.renderContext, s[TARGET_OUTER]);
			s[TARGET_OUTER] = null;
		}
		if (s?.[SCENE_OUTER]) {
			applyScene(this, s[SCENE_OUTER]);
			s[SCENE_OUTER] = null;
		}
		finish.call(this);
		this[IN_TAIL] = false;
		if (outer) {
			s[ITEM_OUTER] = null;
			putBack(this, outer);
		} else if (collected) endCollection(this);
	};
	return true;
}
/** @param {string} why @returns {false} */
function off(why) {
	broken = true;
	warnOnce(coded("compile-items-unread", `compiling for the post chain scene pass turned off: ${why}. Content prepared after start compiles for the canvas, and its first draw with a post chain builds its shaders`));
	return false;
}
// node_modules/threedog/core/engine/copies.js
var VERSION$1 = "3.2.0";
var KEY$1 = Symbol.for("threedog.engine.copies");
/** Path of an engine file without the query / hash (?t=... from a hot reload) and without the file itself: the copy's root. @param {string} url */
function copyRoot(url) {
	return String(url).replace(/[?#].*$/, "").replace(/[^/]*$/, "").replace(/render\/$/, "");
}
/**
* Record this copy; returns the warning text when another copy (different root) is already on the page, else ''.
* Pure on the passed registry so the spec can feed it fake copies; the engine calls it with the global one.
* @param {{ version: string, url: string }} me
* @param {any} [registry]
*/
function noteCopy(me, registry = globalThis) {
	const list = registry[KEY$1] ??= [];
	const root = copyRoot(me.url);
	const other = list.find((c) => c.root !== root);
	if (!list.some((c) => c.root === root)) list.push({
		version: me.version,
		root
	});
	if (!other) return "";
	return coded("engine-two-copies", `[threedog] two copies of the engine on this page (${other.version} at ${other.root}, ${me.version} at ${root}): load one, e.g. vite.config.js: resolve: { dedupe: ['threedog', 'three'] }. Each copy hooks THREE.Mesh.prototype for shadows, so wind / cascaded-shadow materials of one copy cast wrong shadows. \`npm ls threedog\` shows who pulls the second; a pack or tool lists threedog under peerDependencies, not dependencies`);
}
// node_modules/threedog/render/engineUniforms.js
var ENGINE_UNIFORM = Symbol.for("threedog.engineUniform");
var BOUND = /* @__PURE__ */ new WeakMap();
/**
* The engine uniform `name` as a TSL uniform node in the render group (its type follows the value: float, vec2/3, color)
* @internal
* @param {string} name
* @param {any} value
* @returns {any}
*/
function engineUniform$1(name, value) {
	const n = uniform(value).setGroup(renderGroup);
	n[ENGINE_UNIFORM] = name;
	return n;
}
/**
* Programs this renderer compiles from now on read these engine uniforms (called once per engine)
* @internal
* @param {any} renderer
* @param {Record<string, any>} uniforms
* @returns {void}
*/
function bindUniforms(renderer, uniforms) {
	BOUND.set(renderer, uniforms);
}
/**
* The engine uniforms bound to this renderer, or undefined (threedog/tsl reads them at node-build time)
* @internal
* @param {any} renderer
* @returns {Record<string, any> | undefined}
*/
var boundUniforms = (renderer) => BOUND.get(renderer);
/** The engine uniform name a node stands for ('uTime' ...), or null for a patch's own uniform @internal @param {any} u @returns {string | null} */
var engineUniformName = (u) => u?.[ENGINE_UNIFORM] ?? null;
var sameUniform = (a, b) => a === b || !!a[ENGINE_UNIFORM] && a[ENGINE_UNIFORM] === b[ENGINE_UNIFORM];
// node_modules/threedog/render/fx/uniforms.tsl.js
/**
* A uniform node that reads `read()` again on every render and uploads it in the shared render group. The one way the engine's TSL files turn a
* { value } object (sky.uniforms, a patch's or a module's own) into a node.
* Why the render group and not three's default object group: three 0.187 (NodeMaterialObserver.needsRefresh) refreshes a draw's object-group
* buffer only while its material has a node property of its own (colorNode ...) or the object changed. A plain MeshBasicNodeMaterial /
* MeshStandardNodeMaterial with a 'color' / 'normal' / 'output' / 'lighting' patch (code inside three's setup methods, no property), or a
* scene.fogNode read by such materials, gets only its shared groups refreshed after the first draw: an object-group value then freezes at its
* first-frame value while the { value } object moves (tests/specs/uniform-refresh.mjs measured it: cloud cover, a patch's own number, the foliage tint).
* The render group is uploaded once per render for every draw, which is also the right granularity: these values are one per engine / patch,
* never per object. Vector / Color values are read back too, so a game that replaces the object (u.value = new Color()) is followed.
* @param {() => any} read  current value (number, Vector2/3/4, Color)
* @param {any} [initial]  value that fixes the uniform's type (default: read() now)
* @returns {any} the uniform node; its node type (float, vec2/3/4, color) follows the value at run time, so it is not typed statically
*/
function readBack(read, initial = read()) {
	return uniform(initial).setGroup(renderGroup).onRenderUpdate(read);
}
/** readBack over a { value } object: o.value every render @param {{ value: any }} o @returns {any} */
var valueNode = (o) => readBack(() => o.value);
/**
* Turn a table of uniforms into nodes, skipping textures and unsupported values: a node (an engine uniform such as engine.gfx.uniforms.uSunDir,
* shared into sky.uniforms) is used as it is, a { value } object becomes a read-back node.
* @param {Record<string, any>} u @returns {any}
*/
function uniformNodes(u) {
	const n = {};
	for (const [k, o] of Object.entries(u)) {
		if (o?.isNode) {
			n[k] = o;
			continue;
		}
		const v = o.value;
		if (typeof v !== "number" && !v?.isVector2 && !v?.isVector3 && !v?.isVector4 && !v?.isColor) continue;
		n[k] = valueNode(o);
	}
	return n;
}
/**
* The uniform nodes of the engine that owns the renderer building this shader (what wind / cloudShadow / season read).
* Why look up by renderer at build time: the Fn signatures take no engine, so the engine
* is found from the renderer compiling the node.
* @internal
* @param {any} builder
* @param {string} fn   name for the error message
* @returns {any} engine.gfx.uniforms of that engine (node types follow the values, so not typed statically)
*/
function engineNodes(builder, fn) {
	const U = boundUniforms(builder?.renderer);
	if (!U) throw codedError("tsl-misuse", `threedog/tsl ${fn}(): the renderer compiling this material belongs to no engine, so there is no uTime / uWind / uWeatherCloud to read`);
	return U;
}
// node_modules/threedog/render/fxNumbers.js
/** threedogWind: sway = sin(t * (speed + gust * uWind) + origin . phase) * weight + sin(t * speed2 + origin . phase2) * weight2; lean along x, side share on z */
var WIND = Object.freeze({
	speed: 1.2,
	gust: .6,
	phase: [.31, .23],
	weight: .6,
	speed2: 2.9,
	phase2: [.77, -.4],
	weight2: .4,
	lean: .4,
	side: .6
});
/** threedogCloudShadow: two noise octaves (weight, then weight2 at octave x the scale), cover edge width */
var CLOUD = Object.freeze({
	weight: .65,
	octave: 2.3,
	weight2: .35,
	edge: .25
});
/** threedogDetailNoise (render/detail.js): fbm octave step (p = p * lacunarity + offset), paper = fbm * paper[0] + stretched noise * paper[1]
* at (x * paperStretch[0], y * paperStretch[1]); stroke = smoothstep(stroke[0], stroke[1], fbm(x, y * strokeStretch)); dabs: first weight, then * dabFall per octave */
var DETAIL = Object.freeze({
	lacunarity: 2.03,
	offset: 17,
	paper: [.65, .35],
	paperStretch: [7, .9],
	stroke: [.15, .85],
	strokeStretch: 1.7,
	dabWeight: .85,
	dabFall: .6
});
/** The sky dome (modules/sky/shader.js, clouds.js): stars = three's hash() of the star cell g folded into one integer seed g.x + g.z * starZ + g.y * starZ^2 (no two cells of a
* star grid up to starZ / 2 per side share a seed); sun glow power; sun-below-horizon cut-off;
* stars fade in over dir.y 0..starFade; clouds dim to nightDim at night; plane tone smoothstep(tone); cumulus fbm step / normalizer,
* sun-ward probe step, cover share, core width, shading (rim boost, core darkening) */
var SKY = Object.freeze({
	starZ: 4096,
	starFade: .25,
	nightDim: .35,
	planeTone: [.3, .8],
	lacunarity: 2.03,
	offset: 3.7,
	norm: .9375,
	toSun: .12,
	cover: .9,
	core: .35,
	rim: .5,
	coreDark: .45
});
/** Luminance weights: Rec. 709 for light (render/lighting.js, the sky's own light), Rec. 601 for a detail texture's alpha. Two sets on purpose: moving either shifts pictures */
var LUMA = Object.freeze([
	.2126,
	.7152,
	.0722
]);
var LUMA_601 = Object.freeze([
	.299,
	.587,
	.114
]);
/** Rec.709 luminance of a linear RGB triple (the one copy: sky, native emitters) */
var luminance = (r, g, b) => LUMA[0] * r + LUMA[1] * g + LUMA[2] * b;
/** Rec.709 luminance of a {r, g, b} colour */
var lumaOf = (c) => luminance(c.r, c.g, c.b);
/** The built-in wave sum threedogWaterWave: sin(p.x * x[0] + t * x[1]) * x[2] + cos(p.z * z[0] + t * z[1]) * z[2] + sin((p.x + p.z) * xz[0] + t * xz[1]) * xz[2] */
var WAVE = Object.freeze({
	x: [
		.21,
		1.1,
		.12
	],
	z: [
		.17,
		.9,
		.12
	],
	xz: [
		.37,
		1.7,
		.05
	]
});
/** Wave time wraps here: the common period of the three t-rates above (1.1, 0.9, 1.7 = 11 : 9 : 17 tenths, so 20 pi); a game's own wave function with other rates pops once per wrap */
var WAVE_PERIOD = 20 * Math.PI;
/** Height the built-in wave sum reaches (the three heights added): depthColor.by 'wave' and foam divide by it */
var WAVE_MAX = +(WAVE.x[2] + WAVE.z[2] + WAVE.xz[2]).toFixed(4);
/** Fallbacks when a style gives depthColor / foam without some values (light / dark neutral grays: the blend shows, no water color is picked) */
var DEPTH = {
	shallow: 0xaaaaaa,
	deep: 5592405,
	curve: 1
};
var FOAM = {
	color: 0xffffff,
	start: .55,
	end: .85,
	opacity: 1
};
/** Interactive water ripples (modules/water/Water.js, surface.js, render/fx/water.tsl.js): slots, ring packet width (m), wave number (rad/m), vertex lift, crest sheen */
var RIPPLE = Object.freeze({
	slots: 8,
	width: 1.35,
	freq: 9.5,
	lift: .08,
	sheen: .28
});
// node_modules/threedog/render/fx/wind.tsl.js
/** @template {string} T @typedef {import('three/webgpu').Node<T>} Nd */
/** Object-space sway offset: higher vertices sway more, each object gets its phase from its own world origin */
var wind = Fn$1(
	/** @param {[Nd<'vec3'>, Nd<'vec3'>, Nd<'float'>]} a @param {any} builder */
	([position, origin, amplitude], builder) => {
		/** @type {{ uWindPhase: Nd<'vec2'>, uWind: Nd<'float'> }} */
		const u = engineNodes(builder, "wind");
		const sw = sin(u.uWindPhase.x.add(origin.x.mul(WIND.phase[0])).add(origin.z.mul(WIND.phase[1]))).mul(WIND.weight).add(sin(u.uWindPhase.y.add(origin.x.mul(WIND.phase2[0])).add(origin.z.mul(WIND.phase2[1]))).mul(WIND.weight2));
		const k = max(position.y, 0).mul(amplitude).mul(u.uWind);
		return vec3$2(sw.mul(k).add(k.mul(WIND.lean).mul(u.uWind.sub(1))), 0, sw.mul(k).mul(WIND.side));
	}
);
// node_modules/threedog/render/fx/cloudShadow.tsl.js
/** Light factor 0-1 under the engine's drifting clouds (uWeatherCloud cover, uCloudShadow darkest, uCloudShadowScale, uCloudShadowSpeed) */
var cloudShadow = Fn$1(([worldPos], builder) => {
	const u = engineNodes(builder, "cloudShadow");
	const p = worldPos.xz.mul(u.uCloudShadowScale).add(u.uCloudShadowPhase);
	const n = mx_noise_float(p, 1, .5).mul(CLOUD.weight).add(mx_noise_float(p.mul(CLOUD.octave), 1, .5).mul(CLOUD.weight2));
	const c = smoothstep(float(1).sub(u.uWeatherCloud), float(1).sub(u.uWeatherCloud).add(CLOUD.edge), n);
	return float(1).sub(c.mul(u.uCloudShadow));
});
// node_modules/threedog/render/fx/season.tsl.js
/** The surface color moved by the calendar's season tint (uFoliageTint / uGroundTint, mode by uFoliageMix / uGroundMix) */
var season = Fn$1(([color, kind], builder) => {
	const u = engineNodes(builder, "season");
	const c = vec3$2(color), ground = int(kind).equal(1);
	const t = select(ground, u.uGroundTint, u.uFoliageTint), m = select(ground, u.uGroundMix, u.uFoliageMix);
	return select(m.greaterThan(0), mix(c, t, m), c.mul(t));
});
// node_modules/threedog/render/fx/objectOrigin.tsl.js
var MAX_VERTEX_BUFFERS = 8;
/** what render/vertexInputs.js names these inputs in a vertex-input error */
var LABEL = "the instance origin of threedog/tsl objectOrigin() / instanceOffset() (engine wind, near fade)";
var VIEWS = /* @__PURE__ */ new WeakMap();
/** One column (vec4) of the drawn InstancedMesh's instanceMatrix, bound per object like three's referenceAttribute */
var InstanceColumn = class extends ReferenceAttributeNode {
	/** @param {number} column 0..3 */
	constructor(column) {
		super("instanceMatrix", "vec4");
		this.column = column;
		this.threedogLabel = LABEL;
	}
	/** @param {any} object */
	getValueFromReference(object) {
		const m = object?.instanceMatrix;
		if (!m) return m;
		let v = VIEWS.get(m);
		if (!v) VIEWS.set(m, v = []);
		return v[this.column] ??= new InterleavedBufferAttribute(m, 4, this.column * 4);
	}
};
var COLUMNS = [
	0,
	1,
	2,
	3
].map((i) => new InstanceColumn(i));
/**
* The columns of the object being built's instance matrix, null when it is not instanced (throws for what three binds privately).
* A storage matrix is read whole: storage reads cost no vertex input.
* @param {any} builder @returns {{ column: (i: number) => import('three/webgpu').Node<'vec4'> } | null}
*/
function instanceMatrixOf(builder) {
	const o = builder.object;
	if (o?.isBatchedMesh) throw codedError("tsl-misuse", "threedog/tsl objectOrigin(): BatchedMesh is not supported in TSL yet");
	if (!o?.isInstancedMesh) return null;
	const buffers = 1 + (o.instanceColor !== null ? 1 : 0) + (builder.needsPreviousData() ? 1 : 0);
	if (builder.renderer?.isRenderer !== true || Object.keys(o.geometry.attributes).length + buffers > MAX_VERTEX_BUFFERS) throw codedError("tsl-misuse", `threedog/tsl objectOrigin(): InstancedMesh '${o.name || o.uuid}' has too many vertex attributes for a shared instance matrix`);
	if (o.instanceMatrix.isStorageInstancedBufferAttribute) {
		const m = referenceAttribute("instanceMatrix", "mat4");
		return { column: (i) => m.element(i) };
	}
	return { column: (i) => COLUMNS[i] };
}
/** World position of the object's (or instance's) origin, vec3 */
var objectOrigin = Fn$1((_, builder) => {
	const m = instanceMatrixOf(builder);
	return modelWorldMatrix.mul(m ? m.column(3) : vec4(0, 0, 0, 1)).xyz;
});
/**
* An object-space offset carried through the instance's rotation / scale: an offset added to the vertex before instanceMatrix would be carried by it,
* a TSL positionNode runs after it, so wind()'s offset goes through this to land the same
*/
var instanceOffset = Fn$1(
	/** @param {[import('three/webgpu').Node<'vec3'>]} a @param {any} builder */
	([v], builder) => {
		const m = instanceMatrixOf(builder);
		return m ? mat3(m.column(0).xyz, m.column(1).xyz, m.column(2).xyz).mul(v) : v;
	}
);
// node_modules/threedog/render/fx/detail.tsl.js
/** @template {string} T @typedef {import('three/webgpu').Node<T>} N */
/** @type {(...args: [...{ start: number, end: number, condition?: string, name: string }[], (vars: Record<string, N<'int'>>) => void]) => void} */
var namedLoop = Loop;
/** threedogDFbm: up to 4 octaves of value noise, normalized to 0-1 */
var fbm = Fn$1(
	/** @param {[N<'vec2'>, N<'float'>]} a */
	([p0, octaves]) => {
		const s = float(0).toVar(), a = float(.5).toVar(), n = float(0).toVar(), p = vec2(p0).toVar();
		namedLoop({
			start: 0,
			end: 4,
			name: "tdFo"
		}, ({ tdFo }) => {
			If(float(tdFo).greaterThanEqual(octaves), () => {
				Break();
			});
			s.addAssign(a.mul(mx_noise_float(p, 1, .5)));
			n.addAssign(a);
			p.assign(p.mul(DETAIL.lacunarity).add(DETAIL.offset));
			a.mulAssign(.5);
		});
		return s.div(n);
	}
);
/** threedogDDabs: one soft oval dab per cell (random size, rotation, tone), 3x3 neighbor cells, up to 3 octaves */
/** Hash of an integer-valued 2D cell (negative cells too): three's PCG hash() takes one integer seed, so the two coordinates are folded into one */
var hash2 = (c) => hash(c.x.toInt().add(c.y.toInt().mul(4001)));
var dabs = Fn$1(
	/** @param {[N<'vec2'>, N<'float'>]} a */
	([p0, octaves]) => {
		const s = float(.5).toVar(), w = float(DETAIL.dabWeight).toVar(), p = vec2(p0).toVar();
		namedLoop({
			start: 0,
			end: 3,
			name: "tdDo"
		}, ({ tdDo }) => {
			const fo = float(tdDo);
			If(fo.greaterThanEqual(octaves), () => {
				Break();
			});
			const ip = floor(p).toVar();
			namedLoop({
				start: -1,
				end: 1,
				condition: "<=",
				name: "tdDj"
			}, {
				start: -1,
				end: 1,
				condition: "<=",
				name: "tdDi"
			}, ({ tdDj, tdDi }) => {
				const c = ip.add(vec2(float(tdDi), float(tdDj))), base = c.add(fo.mul(131));
				const salted = (sx, sy) => hash2(base.add(vec2(sx, sy)));
				const h = vec2(hash2(base), salted(57, 113));
				const ang = salted(211, 37).mul(6.2832), r = salted(89, 271).mul(.3).add(.35);
				const tone = salted(163, 199);
				const d0 = p.sub(c.add(.15).add(h.mul(.7))), ca = cos(ang), sa = sin(ang);
				const d = vec2(ca.mul(d0.x).add(sa.mul(d0.y)), sa.negate().mul(d0.x).add(ca.mul(d0.y))).div(vec2(r.mul(1.3), r.mul(.75)));
				s.assign(mix(s, tone, float(1).sub(smoothstep(.3, 1, length(d))).mul(w)));
			});
			p.assign(p.mul(DETAIL.lacunarity).add(DETAIL.offset));
			w.mulAssign(DETAIL.dabFall);
		});
		return s;
	}
);
/** vec4 detailNoise(vec2 p, int kind, float octaves): kind 0 grain, 1 paper, 2 stroke, 3 dabs; returns (gray rgb, height 0-1) */
var detailNoise = Fn$1(
	/** @param {[N<'vec2'>, N<'int'>, N<'float'>]} a */
	([p, kind, octaves]) => {
		const k = int(kind), o = float(octaves), s = float(0).toVar();
		If(k.equal(1), () => {
			s.assign(fbm(p, o).mul(DETAIL.paper[0]).add(mx_noise_float(vec2(p.x.mul(DETAIL.paperStretch[0]), p.y.mul(DETAIL.paperStretch[1])), 1, .5).mul(DETAIL.paper[1])));
		}).ElseIf(k.equal(2), () => {
			s.assign(smoothstep(DETAIL.stroke[0], DETAIL.stroke[1], fbm(vec2(p.x, p.y.mul(DETAIL.strokeStretch)), o)));
		}).ElseIf(k.equal(3), () => {
			s.assign(dabs(p, o));
		}).Else(() => {
			s.assign(fbm(p, o));
		});
		return vec4(vec3$2(s), s);
	}
);
/**
* vec3 detailBump(vec3 surfPos, vec3 surfNorm, float h, float k, float faceDir): screen-space bump (three's bump-map math).
* View space: pass positionView, normalView,
* faceDirection and assign the result to material.normalNode (three reads normalNode in view space; inside it normalView is the geometry normal).
*/
var detailBump = Fn$1(
	/** @param {[N<'vec3'>, N<'vec3'>, N<'float'>, N<'float'>, N<'float'>]} a */
	([surfPos, surfNorm, h, k, faceDir]) => {
		const sx = dFdx(surfPos), sy = dFdy(surfPos), r1 = cross(sy, surfNorm), r2 = cross(surfNorm, sx);
		const det = dot(sx, r1).mul(faceDir);
		return normalize(abs(det).mul(surfNorm).sub(float(k).mul(sign(det)).mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2)))));
	}
);
// node_modules/threedog/render/fx/lighting.tsl.js
/** @template {string} T @typedef {import('three/webgpu').Node<T>} N */
var LUM = vec3$2(...LUMA);
/**
* vec3 wrapDiffuse(float nl, float wrap, vec3 lightColor, float shadow, vec3 albedo): the half-lambert light beyond plain Lambert,
* to add to directDiffuse. In direct() lightColor already carries the shadow, so pass shadow = 1 with it (or the unshadowed color and the shadow).
*/
var wrapDiffuse = Fn$1(
	/** @param {[N<'float'>, N<'float'>, N<'vec3'>, N<'float'>, N<'vec3'>]} a */
	([nl, wrap, lightColor, shadow, albedo]) => max(nl.add(wrap).div(float(wrap).add(1)), 0).sub(max(nl, 0)).mul(lightColor).mul(shadow).mul(.3183098861837907).mul(albedo)
);
/** vec3 shadowTint(vec3 ambient, vec3 tint, float strength, float soft, float nl, float shadow): ambient with the shaded side's hue moved */
var shadowTint = Fn$1(
	/** @param {[N<'vec3'>, N<'vec3'>, N<'float'>, N<'float'>, N<'float'>, N<'float'>]} a */
	([ambient, tint, strength, soft, nl, shadow]) => {
		const k = float(1).sub(float(shadow).mul(smoothstep(0, soft, nl))).mul(strength);
		return mix(ambient, ambient.mul(tint.div(max(dot(tint, LUM), .001))), k);
	}
);
/** vec3 rim(vec3 normal, vec3 viewDir, vec3 color, float strength, float power, float shadowSide, float nl): edge light to add (viewDir: surface to eye) */
var rim = Fn$1(
	/** @param {[N<'vec3'>, N<'vec3'>, N<'vec3'>, N<'float'>, N<'float'>, N<'float'>, N<'float'>]} a */
	([normal, viewDir, color, strength, power, shadowSide, nl]) => color.mul(pow(float(1).sub(clamp(dot(normal, viewDir), 0, 1)), power).mul(mix(1, float(1).sub(clamp(nl, 0, 1)), shadowSide)).mul(strength))
);
/**
* vec3 translucency(vec3 normal, vec3 viewDir, vec3 sunDir, vec3 lightColor, float shadow, vec3 albedo, vec3 tint, float strength, float power):
* forward-scattered sun transmission when looking toward the sun through thin or translucent surfaces (viewDir: surface to eye).
*/
var translucency = Fn$1(([normal, viewDir, sunDir, lightColor, shadow, albedo, tint, strength, power]) => {
	const back = pow(clamp(dot(viewDir, sunDir.negate()), 0, 1), power);
	const edge = float(1).sub(clamp(dot(normal, sunDir), 0, 1).mul(.5));
	return albedo.mul(tint).mul(lightColor).mul(shadow).mul(back.mul(edge).mul(strength).mul(.3183098861837907));
});
// node_modules/threedog/render/fx/pcss.tsl.js
/** @typedef {import('three/webgpu').Node} N */
/**
* @param {{ lightSize?: number, samples?: number, maxDistance?: number }} [o]
*   lightSize: how wide the edge grows per world unit between caster and receiver (the sun is about 0.01, a hazy sky 0.05);
*   samples: taps of the final filter (the search takes half, at least 4); maxDistance: world units from caster to receiver beyond which the edge stops growing.
* @returns {any} a filter for light.shadow.filterNode
*/
function pcss({ lightSize = .04, samples = 16, maxDistance = 4 } = {}) {
	if (!(lightSize >= 0 && samples >= 1 && maxDistance > 0)) throw codedError("tsl-misuse", `threedog/tsl pcss(): lightSize >= 0, samples >= 1 and maxDistance > 0 (got ${lightSize}, ${samples}, ${maxDistance})`);
	const taps = Math.round(samples), search = Math.max(4, taps >> 1);
	const steps = [
		1,
		2,
		3,
		4
	].map((k) => maxDistance * (k / 4) ** 2);
	return Fn$1(
		/** @param {any} a @param {any} builder */
		({ depthTexture, shadowCoord, shadow, depthLayer }, builder) => {
			const cam = shadow.camera;
			if (!cam.isOrthographicCamera) throw codedError("tsl-misuse", "threedog/tsl pcss(): only for a DirectionalLight (an orthographic shadow camera); a spot or point light keeps three's filter");
			const lit = (uv, z) => {
				let d = texture(depthTexture, uv);
				if (depthTexture.isArrayTexture) d = d.depth(depthLayer);
				return d.compare(z);
			};
			const perUnit = float(builder.renderer.reversedDepthBuffer ? -1 : 1).div(reference("far", "float", cam).sub(reference("near", "float", cam)));
			const width = reference("right", "float", cam).sub(reference("left", "float", cam)).div(reference("zoom", "float", cam));
			const texel = float(1).div(reference("mapSize", "vec2", shadow).x);
			const ign = interleavedGradientNoise(screenCoordinate.xy), phi = ign.mul(6.283185307);
			const blocked = float(0).toVar(), gap = float(0).toVar();
			const reach = float(lightSize * maxDistance).div(width).max(texel);
			Loop(search, ({ i }) => {
				const uv = shadowCoord.xy.add(vogelDiskSample(i, float(search), phi).mul(reach));
				blocked.addAssign(lit(uv, shadowCoord.z).oneMinus());
				for (let k = 0; k < 4; k++) {
					const from = steps[k - 1] ?? 0, band = steps[k] - from, u = ign.add(float(i).mul(4).add(k).mul(.618034)).fract();
					gap.addAssign(lit(uv, shadowCoord.z.sub(perUnit.mul(u.mul(band).add(from)))).oneMinus().mul(band));
				}
			});
			const distance = gap.div(max(blocked, 1e-4));
			const radius = min(distance.mul(lightSize).div(width), reach).max(texel);
			const sum = float(0).toVar();
			Loop(taps, ({ i }) => {
				sum.addAssign(lit(shadowCoord.xy.add(vogelDiskSample(i, float(taps), phi).mul(radius)), shadowCoord.z));
			});
			return sum.div(taps);
		}
	);
}
// node_modules/threedog/render/fx/water.tsl.js
/** @template {string} T @typedef {import('three/webgpu').Node<T>} N */
/** float waterWave(vec3 p, float t): the built-in wave sum, height in metres before waveHeight (p = world position * waveScale, t = uWavePhase) */
var waterWave = Fn$1(
	/** @param {[N<'vec3'>, N<'float'>]} a */
	([p, t]) => sin(p.x.mul(WAVE.x[0]).add(t.mul(WAVE.x[1]))).mul(WAVE.x[2]).add(cos(p.z.mul(WAVE.z[0]).add(t.mul(WAVE.z[1]))).mul(WAVE.z[2])).add(sin(p.x.add(p.z).mul(WAVE.xz[0]).add(t.mul(WAVE.xz[1]))).mul(WAVE.xz[2]))
);
/**
* Concentric wave-packet sum over the 8 ripple slots; 0 when count <= 0.5
* @experimental
*/
function waterRipple(xz, count, slots) {
	return Fn$1(() => {
		const sum = float(0).toVar();
		If(count.greaterThan(.5), () => {
			const invW = 1 / RIPPLE.width;
			for (let i = 0; i < slots.length; i++) {
				const r = slots[i];
				If(r.w.greaterThan(.001), () => {
					const delta = length(xz.sub(r.xy)).sub(r.z);
					const env = clamp(float(1).sub(abs(delta).mul(invW)), 0, 1);
					sum.addAssign(sin(delta.mul(RIPPLE.freq)).mul(env).mul(env).mul(r.w));
				});
			}
		});
		return sum;
	})();
}
/** @param {any} v @returns {N<'float'>} */
var f1 = (v) => v?.isNode ? v : float(v);
/** @param {any} v @returns {N<'vec3'> | N<'color'>} */
var c3 = (v) => v?.isNode ? v : color(v);
/**
* The built-in surface function as TSL: the parts given exist, the rest is left out.
* Values may be numbers / colors (constants) or nodes (uniforms you change live); missing ones take the neutral fallbacks (fxNumbers.js DEPTH / FOAM).
* @param {{ depth?: { shallow?: any, deep?: any, curve?: any, by?: 'view' | 'wave' }, foam?: { color?: any, start?: any, end?: any, opacity?: any }, waveMax?: number }} [spec]
* @returns {(base: any, wave: any, facing: any, worldPos: any, time: any) => any} vec4 (rgb, opacity)
*/
function waterSurface({ depth, foam, waveMax = WAVE_MAX } = {}) {
	return Fn$1(
		/** @param {[any, N<'float'>, N<'float'>, ...any[]]} a */
		([base, wave, facing]) => {
			const b = vec4(base);
			/** @type {N<'vec3'> | N<'color'>} */ let c = b.rgb;
			/** @type {N<'float'>} */ let a = b.a;
			if (depth) {
				const sh = c3(depth.shallow ?? DEPTH.shallow), dp = c3(depth.deep ?? DEPTH.deep), cu = f1(depth.curve ?? DEPTH.curve);
				c = (depth.by ?? "view") === "view" ? mix(sh, dp, pow(float(1).sub(facing), cu)) : mix(dp, sh, pow(clamp(float(wave).div(waveMax).mul(.5).add(.5), 0, 1), cu));
			}
			if (foam) {
				const fo = smoothstep(f1(foam.start ?? FOAM.start), f1(foam.end ?? FOAM.end), float(wave).div(waveMax)).mul(f1(foam.opacity ?? FOAM.opacity));
				c = mix(c, c3(foam.color ?? FOAM.color), fo);
				a = mix(a, 1, fo);
			}
			return vec4(c, a);
		}
	);
}
/** The `fresnel` patch's blend: color mixed toward `towards` by pow(1 - |viewDir . normal|, 3) * strength (view space; viewDir's sign does not matter) */
var waterFresnel = Fn$1(
	/** @param {[N<'vec3'>, N<'vec3'>, N<'vec3'>, N<'float'>, N<'vec3'>]} a */
	([col, normal, viewDir, strength, towards]) => mix(col, towards, clamp(pow(float(1).sub(abs(dot(viewDir, normal))), 3).mul(strength), 0, 1))
);
// node_modules/threedog/render/fx/library.tsl.js
var library_tsl_exports = /* @__PURE__ */ __exportAll({
	cloudShadow: () => cloudShadow,
	detailBump: () => detailBump,
	detailNoise: () => detailNoise,
	instanceOffset: () => instanceOffset,
	objectOrigin: () => objectOrigin,
	pcss: () => pcss,
	rim: () => rim,
	season: () => season,
	shadowTint: () => shadowTint,
	translucency: () => translucency,
	waterFresnel: () => waterFresnel,
	waterRipple: () => waterRipple,
	waterSurface: () => waterSurface,
	waterWave: () => waterWave,
	wind: () => wind,
	wrapDiffuse: () => wrapDiffuse
});
// node_modules/threedog/render/lit.js
/** Every material of a mesh @param {any} o @returns {any[]} */
var mats = (o) => Array.isArray(o.material) ? o.material : [o.material];
/**
* A material that takes light. A classic material has no `lights` flag (that is a ShaderMaterial / NodeMaterial field): the lit classic types are the ones three's node twins light.
* @param {any} m @returns {boolean}
*/
var lit = (m) => m?.isNodeMaterial ? !!m.lights && !m.isMeshBasicNodeMaterial : !!(m?.isMeshLambertMaterial || m?.isMeshPhongMaterial || m?.isMeshStandardMaterial || m?.isMeshToonMaterial);
/** Is o a fill light? A lit one goes on the `doubled` list, since the bake saw it already @param {any} o @param {string[]} doubled @returns {boolean} */
function noteFillLight(o, doubled) {
	if (!(o.isAmbientLight || o.isHemisphereLight || o.isLightProbe)) return false;
	if (o.intensity > 0) doubled.push(`${o.type} ${o.name || o.id}`);
	return true;
}
/** The scene's environment light, the same way @param {any} scene @param {string[]} doubled */
function noteEnvironment(scene, doubled) {
	if (scene.environment && scene.environmentIntensity > 0) doubled.push("scene.environment");
}
/**
* Whether the renderer's rays give every pixel all of its indirect light (the native ray path: its host renderer sets `engineGI.perPixel`). There a light map, the
* stand-ins and the probes are not read at all, so the indirect-owner patch (render/fx/patchNodes.tsl.js) and describe().render.lightmap.onRayPath ask here.
* @param {any} renderer @returns {boolean}
*/
var raysOwnIndirect = (renderer) => !!renderer?.engineGI?.perPixel;
// node_modules/threedog/render/slots.js
/** @typedef {{ stage: 'vertex' | 'fragment', shadowOnly?: boolean, scope: string, meaning: string,
*   node: { prop?: string, setup?: string }, nodeMeaning?: string }} Slot */
/** @type {Record<string, Slot>} */
var SLOTS = {
	position: {
		stage: "vertex",
		node: { prop: "positionNode" },
		scope: "ctx.position (vec3, object space), positionGeometry, normalLocal, uv",
		meaning: "move vertices in object space, before skinning / instancing / the model matrix (a game's own positionNode still applies after it)"
	},
	shadowPosition: {
		stage: "vertex",
		shadowOnly: true,
		node: { prop: "castShadowPositionNode" },
		scope: "ctx.position (vec3, object space), positionGeometry",
		meaning: "vertex code for the shadow passes only (depth / point-light distance), replacing this patch's position code there"
	},
	clipPosition: {
		stage: "vertex",
		node: { prop: "vertexNode" },
		scope: "ctx.vertex (vec4, clip space)",
		meaning: "after projection: snap or offset on screen"
	},
	map: {
		stage: "fragment",
		node: { prop: "colorNode" },
		scope: "ctx.color (vec4; the map applied, vertex colors not yet)",
		meaning: "the base color / texture, before vertex colors and every color patch"
	},
	color: {
		stage: "fragment",
		node: { setup: "setupDiffuseColor" },
		scope: "ctx.color (vec4; map and vertex colors already applied)",
		meaning: "the surface (diffuse) color before lighting"
	},
	normal: {
		stage: "fragment",
		node: { setup: "setupNormal" },
		scope: "ctx.normal (vec3, view space), faceDirection, positionView",
		meaning: "the shading normal (bump, detail) after normal / bump maps"
	},
	roughness: {
		stage: "fragment",
		node: { prop: "roughnessNode" },
		scope: "ctx.roughness (float); MeshStandard / MeshPhysical only",
		meaning: "roughness after the roughness map"
	},
	emissive: {
		stage: "fragment",
		node: { prop: "emissiveNode" },
		scope: "ctx.emissive (vec3), diffuseColor",
		meaning: "emitted light after the emissive map"
	},
	lighting: {
		stage: "fragment",
		node: { setup: "setupLightingModel" },
		scope: "hooks { start, light, direct, after }: light(L, ctx) tints one light before shading, direct(L, ctx) runs per light, after(ctx) shapes summed light",
		meaning: "shape lighting: cloud shadows, wrap, shadow tint, rim, translucency"
	},
	output: {
		stage: "fragment",
		node: { setup: "setupOutput" },
		scope: "ctx.output (vec4, linear lit color, before fog and tone mapping)",
		meaning: "the final lit color, before fog and tone mapping"
	}
};
var SLOT_NAMES = Object.keys(SLOTS);
/** The lighting slot's hook names on the TSL side (render/fx/patchNodes.tsl.js) */
var LIGHT_HOOKS = [
	"start",
	"light",
	"direct",
	"after"
];
/**
* Normalize a patch's `tsl` field to { slot: fn | hooks } and drop top-level `slot`.
* Throws on an unknown slot.
* @internal patches.js
* @param {any} p
* @returns {any} a new patch object (p itself is not changed)
*/
function toAnchors(p) {
	if (!p || typeof p !== "object") return p;
	if (p.tsl == null) return p;
	const { slot, ...rest } = p;
	return {
		...rest,
		tsl: tslSlots(p)
	};
}
/**
* A patch's tsl field as { slot: code } (render/fx/patchNodes.tsl.js applies it): tsl: (ctx) => node goes to the patch's
* slot; tsl: { position: fn, color: fn } names several. Throws on an unknown slot.
* @param {any} p
* @returns {Record<string, any>}
*/
function tslSlots(p) {
	const hooks = isObject(p.tsl) && p.slot != null && Object.keys(p.tsl).length > 0 && Object.keys(p.tsl).every((k) => LIGHT_HOOKS.includes(k));
	const by = typeof p.tsl === "function" || hooks ? p.slot != null ? { [p.slot]: p.tsl } : null : isObject(p.tsl) ? p.tsl : void 0;
	if (by === null) throw codedError("shader-patch", `[threedog] patch '${p.name}' has a tsl function but no slot; add slot: ${SLOT_NAMES.join(" | ")}, or write tsl: { <slot>: (ctx) => node }`);
	if (by === void 0) throw codedError("shader-patch", `[threedog] patch '${p.name}': tsl is (ctx) => node with slot:, or { <slot>: (ctx) => node }; got ${typeof p.tsl}`);
	for (const name of Object.keys(by)) {
		if (name === "lightsPars") throw codedError("shader-patch", `[threedog] patch '${p.name}': slot 'lightsPars' does not exist in TSL; read the light's direction and shadow in the lighting slot's direct hook: tsl: { lighting: { direct(light, ctx) { ... }, after(ctx) { ... } } }`);
		if (!SLOTS[name]) throw codedError("shader-patch", `[threedog] patch '${p.name}': unknown tsl slot '${name}'; use ${SLOT_NAMES.join(" | ")}`);
	}
	return by;
}
// node_modules/threedog/render/lightmapPlace.js
/** Name of the per-instance attribute a batch carries (core/stream/batchGroups.js copies it like instanceColor) */
var ST_ATTRIBUTE = "instanceLightmapST";
/** mesh -> Float32Array(4) ST. A mesh that is not here is drawn as "page -1" @type {WeakMap<object, Float32Array>} */
var places = /* @__PURE__ */ new WeakMap();
/** pool textures the engine hangs as material.lightMap: a material whose lightMap is one of these takes its light through ST, not through uv1 alone @type {WeakSet<object>} */
var pools = /* @__PURE__ */ new WeakSet();
var NOT_THERE = Object.freeze([
	1,
	-1,
	0,
	0
]);
/** The mesh's ST (a shared "not there" value when it has none; do not write it) @param {object} mesh */
var placeOf = (mesh) => places.get(mesh) ?? NOT_THERE;
/** True when the mesh has been given a placement (hangs on a pool, whatever its page says) @param {object} mesh */
var isPlaced = (mesh) => places.has(mesh);
/** Give a mesh its ST; returns the stored array so a later page arrival only edits element 1 @param {object} mesh @param {number} s @param {number} ox @param {number} oy */
function place(mesh, s, ox, oy) {
	const st = new Float32Array([
		s,
		-1,
		ox,
		oy
	]);
	places.set(mesh, st);
	return st;
}
/** Take a mesh out of the table @param {object} mesh */
var unplace = (mesh) => places.delete(mesh);
/** Mark a texture as an engine lightmap pool @param {object} tex */
var markPool = (tex) => {
	pools.add(tex);
	return tex;
};
var unmarkPool = (tex) => pools.delete(tex);
/** True when this lightMap texture is an engine pool @param {any} tex */
var isPool = (tex) => !!tex && pools.has(tex);
// node_modules/threedog/render/fx/nodeErrors.tsl.js
var STATEMENTS = /* @__PURE__ */ new Set([
	"LoopNode",
	"AssignNode",
	"ConditionalNode",
	"ExpressionNode"
]);
var SHARED$1 = new Set(Object.values(three_tsl_exports).filter((x) => x?.isNode));
var LABELLED = /^\[threedog\] (patch|post effect) '/;
/**
* Label errors raised while three builds `node` (and everything under it) with `label`; returns the node. A node already labelled, one of
* three's shared nodes, or `same` (the value the code was handed, returned unchanged) is left alone.
* @internal render/fx/patchNodes.tsl.js, render/fx/postWebGPU.tsl.js
* @template T @param {T} node @param {string} label  "[threedog] patch 'x' (slot y)" @param {any} [same] @returns {T}
*/
function nameNodeBuild(node, label, same) {
	const n = node;
	if (!n?.isNode || n === same || Object.hasOwn(n, "build") || SHARED$1.has(n)) return node;
	for (const k of ["build", "getNodeType"]) {
		const own = n[k];
		Object.defineProperty(n, k, {
			configurable: true,
			writable: true,
			enumerable: false,
			value: function(...a) {
				try {
					return own.apply(this, a);
				} catch (e) {
					throw labelled(e, label);
				}
			}
		});
	}
	return node;
}
/** @param {any} e @param {string} label */
function labelled(e, label) {
	const msg = String(e?.message ?? e);
	if (LABELLED.test(msg)) return e;
	const err = Object.assign(codedError("shader-patch", `${label}: ${msg} (raised while three built the node it returned; often a node made for another material or slot, or a null input)`), { cause: e });
	if (e?.stackTrace) err.stackTrace = e.stackTrace;
	if (e?.stack) err.stack = `${err.name}: ${err.message}\n${String(e.stack).split("\n").slice(1).join("\n")}`;
	return err;
}
/**
* Run fn (the game's TSL code, called outside three's build); in dev, warn naming `label` when it issued statements no stack holds (three drops them).
* @internal render/fx/patchNodes.tsl.js, render/fx/postWebGPU.tsl.js
* @template T @param {string} label @param {() => T} fn @returns {T}
*/
function lostStatements(label, fn) {
	if (!DEV) return fn();
	const probe = stack(), prev = getCurrentStack();
	setCurrentStack(probe);
	try {
		return fn();
	} finally {
		setCurrentStack(prev);
		const kinds = [...new Set(probe.nodes.map((n) => n.type).filter((t) => STATEMENTS.has(t)))];
		if (kinds.length) warnOnce(coded("tsl-misuse", `${label}: TSL statements outside an Fn (${kinds.join(", ")}) are dropped by three with no error, so what they compute never reaches the picture. Put the code that uses Loop / If / assign inside Fn(() => { ...; return result; })() (recipe 22 "Mistakes")`));
	}
}
// node_modules/threedog/render/fx/patchNodes.tsl.js
var WRAPPED$1 = Symbol.for("threedog.patchWrapper");
var { Fn, positionLocal, modelViewProjection, materialColor, materialRoughness, materialEmissive, materialNormal, diffuseColor, vec3 } = three_tsl_exports;
/** One engine uniform as a node, looked up from the renderer compiling it (same as the Fn library) */
var engineUniform = (name) => Fn((_, builder) => {
	const n = engineNodes(builder, "patch")[name];
	if (!n) throw codedError("tsl-misuse", `threedog/tsl: engine.gfx.uniforms has no '${name}'`);
	return n;
})();
var OWN = /* @__PURE__ */ new WeakMap();
/** @param {any} o  a { value } object or a uniform node */
var patchUniform = (o) => {
	const eng = engineUniformName(o);
	if (eng) return engineUniform(eng);
	if (o?.isNode) return o;
	let n = OWN.get(o);
	if (!n) OWN.set(o, n = valueNode(o));
	return n;
};
/** Sample the texture held by a { value } object at uv; the node reads o.value, so a texture that finishes loading later (value swapped) is used */
var patchTexture = (o, uv) => {
	const n = texture(o.value, uv);
	Object.defineProperty(n, "value", {
		configurable: true,
		get: () => o.value,
		set(v) {
			o.value = v;
		}
	});
	return n;
};
/** What a patch's tsl code gets besides the slot value: the threedog/tsl functions and three/tsl itself (so engine files need no import) */
var FX = Object.freeze({
	...library_tsl_exports,
	uniform: engineUniform,
	patchUniform,
	patchTexture
});
var DEFAULTS = {
	positionNode: () => positionLocal,
	castShadowPositionNode: () => positionLocal,
	vertexNode: () => modelViewProjection,
	colorNode: () => materialColor,
	roughnessNode: () => materialRoughness,
	emissiveNode: () => materialEmissive
};
var PROPS = Object.fromEntries(Object.entries(SLOTS).filter(([, s]) => s.node?.prop).map(([n, s]) => {
	if (!DEFAULTS[s.node.prop]) throw codedError("shader-patch", `[threedog] render/slots.js names node property '${s.node.prop}' for slot '${n}', which patchNodes.tsl.js has no default for`);
	return [n, [s.node.prop, DEFAULTS[s.node.prop]]];
}));
var setupPosition = NodeMaterial.prototype.setupPosition;
/** @type {WeakMap<object, any>} */
var PRE = setupPosition._threedogPre ?? /* @__PURE__ */ new WeakMap();
/**
* The stand-in for a position chain: evaluates to the game's own value (or positionLocal, i.e. leaves three's result as it is) where three
* applies positionNode, while the chain itself runs at the start of setupPosition. Its cache key is the chain's, so a different chain is a
* different program. @param {any} chain @param {any} base
*/
function preMarker(chain, base) {
	const m = Fn(() => base ?? positionLocal)();
	m.customCacheKey = () => chain.getCacheKey();
	PRE.set(m, chain);
	return m;
}
if (!setupPosition._threedogPre) {
	NodeMaterial.prototype.setupPosition = Object.assign(function(builder) {
		const chain = PRE.get(this.positionNode);
		if (chain) positionLocal.assign(subBuild(chain, "POSITION", "vec3"));
		return setupPosition.call(this, builder);
	}, { _threedogPre: PRE });
	notePatch("node-setup-position", "NodeMaterial.prototype.setupPosition: runs the vertex-moving patch chain before three builds the position (WebGPU wind and its shadow)", () => {
		NodeMaterial.prototype.setupPosition = setupPosition;
	}, { lost: "on WebGPURenderer, wind and other vertex-moving patches no longer move vertices or their shadow" });
}
var BUILT$1 = Object.keys(SLOTS).filter((n) => SLOTS[n].node?.setup);
var LIGHT_KEYS = [
	"directDiffuse",
	"directSpecular",
	"indirectDiffuse",
	"indirectSpecular"
];
/** The patch's code for a slot as { start?, light?, direct?, after? } (lighting) or a function, or undefined */
var codeOf = (p, slot) => p.tsl?.[slot];
var prefix = (p, slot) => `[threedog] patch '${p.name}' (slot ${slot})`;
/**
* Run one patch's code with the try the error prefix needs; `want` checks the result. The nodes it returns carry the prefix into three's
* later build (nameNodeBuild), and statements it issues outside three's build are named in dev (lostStatements). probe: false inside the
* build (ctx.builder: a stack is there, so a Loop is fine) and for compute()'s stand-in runs of the build-time slots, whose real run is there.
*/
function run(p, slot, fn, ctx, want = "node", probe = !ctx.builder) {
	let v;
	try {
		v = probe ? lostStatements(prefix(p, slot), () => fn(ctx)) : fn(ctx);
	} catch (e) {
		const msg = String(e?.message ?? e);
		if (msg.startsWith(prefix(p, slot))) throw e;
		const err = Object.assign(codedError("shader-patch", `${prefix(p, slot)}: ${msg}`), { cause: e });
		const frames = String(e?.stack ?? "").split("\n").filter((l) => /^\s+at |@.+:\d+:\d+$/.test(l));
		if (frames.length) err.stack = `${err.name}: ${err.message}\n${frames.join("\n")}`;
		throw err;
	}
	if (want === "node" && !v?.isNode) throw codedError("shader-patch", `${prefix(p, slot)}: tsl must return a node (the new ${slot} value), got ${v === null ? "null" : typeof v}`);
	if (want === "light" && v != null) {
		const bad = typeof v !== "object" ? [String(v)] : Object.keys(v).filter((k) => !LIGHT_KEYS.includes(k) || !v[k]?.isNode);
		if (bad.length) throw codedError("shader-patch", `${prefix(p, slot)}: tsl returns nothing or { ${LIGHT_KEYS.join(", ")} } as nodes; got ${bad.join(", ")}`);
		for (const k in v || {}) nameNodeBuild(v[k], prefix(p, slot), ctx[k]);
	}
	return want === "node" ? nameNodeBuild(v, prefix(p, slot), ctx[slot]) : v;
}
/** Fold every patch's code for one value slot over `value` (the value so far), in list order */
var chain = (list, slot, value, extra) => list.reduce((v, p) => {
	const fn = codeOf(p, slot);
	return typeof fn === "function" ? run(p, slot, fn, {
		...extra,
		[slot]: v
	}) : v;
}, value);
/** lighting hooks of a patch, normalised: a function is the end-of-lighting code */
var hooksOf = (h) => typeof h === "function" ? { after: h } : h;
/**
* Why this material cannot take the patch on the TSL side ('' = fine). patches.js throws it (strict) or skips with a warning.
* m is a NodeMaterial, or a classic material whose node twin three builds (same lit / roughness facts).
* @param {any} m @param {any} p
*/
function gaps(m, p) {
	const out = [];
	for (const slot of Object.keys(p.tsl || {})) {
		if (!(slot in PROPS) && !BUILT$1.includes(slot)) out.push(`slot '${slot}' is WebGL only (render/slots.js has no NodeMaterial place for it)`);
		else if (slot === "lighting" && !lit(m)) out.push(`slot 'lighting' needs a lit material (${m.type} has no lights)`);
		else if (slot === "roughness" && m.roughness === void 0) out.push(`slot 'roughness' needs a standard / physical material`);
		const h = p.tsl[slot];
		if (slot === "lighting" ? !(typeof h === "function" || h && typeof h === "object" && LIGHT_HOOKS.some((k) => typeof h[k] === "function")) : typeof h !== "function") out.push(`slot '${slot}' code must be (ctx) => node` + (slot === "lighting" ? " or { start?, light?, direct?, after? }" : ""));
	}
	return out.length ? `patch '${p.name}': ${out.join("; ")}` : "";
}
var STATE = /* @__PURE__ */ new WeakMap();
var BASE = /* @__PURE__ */ new WeakMap();
var baseOf = (v) => v && BASE.has(v) ? BASE.get(v) : v ?? null;
var newState = () => ({
	list: [],
	own: {},
	out: {},
	color: null,
	key: "",
	fresh: false,
	error: null,
	listOf: null,
	src: null
});
/**
* Accessors for every PROPS property on target, reading st (the chain, else the game's own value). enumerable: a NodeMaterial's own
* properties (three keys its program by them); a classic material or a node twin gets hidden ones (three's program key for those is the
* classic material's customProgramCacheKey, render/patches.js).
*/
function accessors(target, st, enumerable) {
	for (const [prop] of Object.values(PROPS)) {
		if (enumerable) st.own[prop] = baseOf(target[prop]);
		Object.defineProperty(target, prop, {
			configurable: true,
			enumerable,
			get: () => {
				if (!st.fresh && st.listOf) classic(st.src, st.listOf());
				return st.out[prop] ?? st.own[prop] ?? null;
			},
			set(v) {
				st.own[prop] = v ?? null;
				st.fresh = false;
				if (enumerable) compute(target, st);
				target.needsUpdate = true;
			}
		});
	}
}
/** fn, marked as the engine's wrapper of inner (the game's own method or three's): cloneMaterial carries inner, never fn, which runs this material's st */
var wrapper = (fn, inner) => Object.assign(fn, { [WRAPPED$1]: () => inner });
/** Wrap three's setup methods of the NodeMaterial m (a patched one, or a classic material's node twin) to run st's color / normal / output / lighting code */
function wrapSetup(m, st, src) {
	const ctx = (extra) => ({
		fx: FX,
		tsl: three_tsl_exports,
		material: src,
		...extra
	});
	const diffuse = m.setupDiffuseColor, normal = m.setupNormal, output = m.setupOutput, model = m.setupLightingModel;
	m.setupDiffuseColor = wrapper(function(builder) {
		const r = diffuse.call(this, builder);
		if (st.color) diffuseColor.assign(st.color);
		return r;
	}, diffuse);
	m.setupNormal = wrapper(function(builder) {
		return chain(st.list, "normal", normal.call(this, builder), ctx({ builder }));
	}, normal);
	m.setupOutput = wrapper(function(builder, node) {
		return output.call(this, builder, chain(st.list, "output", node, ctx({ builder })));
	}, output);
	m.setupLightingModel = wrapper(function(builder) {
		const lm = model.call(this, builder);
		const hooks = st.list.filter((p) => codeOf(p, "lighting")).map((p) => [p, hooksOf(codeOf(p, "lighting"))]);
		if (!lm || !hooks.length) return lm;
		const { start, direct } = lm, states = hooks.map(() => ({}));
		let sums = [];
		const light = (rl, i, b) => ctx({
			builder: b,
			state: states[i],
			reflectedLight: rl,
			...Object.fromEntries(LIGHT_KEYS.map((k) => [k, rl[k]]))
		});
		lm.start = function(b) {
			const rl = b.context.reflectedLight;
			sums = hooks.map(([, h], i) => h.direct ? Object.fromEntries(LIGHT_KEYS.map((k) => [k, vec3(0).toVar(`tdLight${i}_${k}`)])) : null);
			hooks.forEach(([p, h], i) => h.start && run(p, "lighting", h.start, light(rl, i, b), "any"));
			start.call(this, b);
			hooks.forEach(([p, h], i) => {
				if (sums[i]) for (const k of LIGHT_KEYS) rl[k].addAssign(sums[i][k]);
				if (!h.after) return;
				const v = run(p, "lighting", h.after, light(rl, i, b), "light");
				for (const k in v || {}) rl[k].assign(v[k]);
			});
		};
		lm.direct = function(data, b) {
			const ln = data.lightNode;
			const hasShadow = !!(ln?.shadowNode && b.renderer?.shadowMap?.enabled && ln.light?.castShadow && b.object?.receiveShadow);
			const L = {
				direction: data.lightDirection,
				color: data.lightColor,
				shadow: hasShadow ? ln.shadowNode.x : null,
				directional: !!ln?.light?.isDirectionalLight,
				light: ln?.light ?? null
			};
			let color = data.lightColor;
			hooks.forEach(([p, h], i) => {
				if (!h.light) return;
				const v = run(p, "lighting", (c) => h.light({
					...L,
					color
				}, c), light(sums[i] ?? data.reflectedLight, i, b), "any");
				if (v == null) return;
				if (!v.isNode) throw codedError("shader-patch", `${prefix(p, "lighting")}: light() returns the light's new color as a node, or nothing; got ${typeof v}`);
				color = v;
			});
			const r = direct.call(this, color === data.lightColor ? data : {
				...data,
				lightColor: color
			}, b);
			hooks.forEach(([p, h], i) => h.direct && run(p, "lighting", (c) => h.direct(L, c), light(sums[i], i, b), "any"));
			return r;
		};
		return lm;
	}, model);
}
/** Install the accessors and method wrappers once on a NodeMaterial patched directly */
function install(m) {
	const st = newState();
	STATE.set(m, st);
	accessors(m, st, true);
	wrapSetup(m, st, m);
	const clone = m.clone, key = m.customProgramCacheKey;
	m.clone = wrapper(function() {
		const c = clone.call(this);
		for (const [prop] of Object.values(PROPS)) if (c[prop] === st.out[prop]) c[prop] = st.own[prop];
		return c;
	}, clone);
	m.customProgramCacheKey = wrapper(function() {
		return key.call(this) + (st.key ? "|threedog:" + st.key : "");
	}, key);
	return st;
}
/** Recompute everything the list decides (called on every change): chained properties, the color node, the cache key */
function compute(m, st) {
	const extra = {
		fx: FX,
		tsl: three_tsl_exports,
		material: m
	};
	const out = {};
	for (const [slot, [prop, dflt]] of Object.entries(PROPS)) if (slot === "shadowPosition") {
		if (!st.list.some((p) => codeOf(p, "shadowPosition") || codeOf(p, "position") && !p.shadow)) continue;
		out[prop] = preMarker(st.list.reduce((v, p) => {
			const s = !p.shadow ? null : codeOf(p, "shadowPosition") ? "shadowPosition" : codeOf(p, "position") ? "position" : null;
			return s ? run(p, s, codeOf(p, s), {
				...extra,
				position: v
			}) : v;
		}, positionLocal), st.own[prop] ?? st.own.positionNode);
	} else if (!st.list.some((p) => typeof codeOf(p, slot) === "function")) continue;
	else if (slot === "position") out[prop] = preMarker(chain(st.list, slot, positionLocal, extra), st.own[prop]);
	else out[prop] = chain(st.list, slot, st.own[prop] ?? dflt(), extra);
	const color = st.list.some((p) => codeOf(p, "color")) ? chain(st.list, "color", diffuseColor, extra) : null;
	const keys = [];
	for (const p of st.list) {
		const parts = [p.name + "=" + (p.cacheKey ?? "")];
		if (codeOf(p, "normal")) parts.push(run(p, "normal", codeOf(p, "normal"), {
			...extra,
			normal: materialNormal
		}, "node", false).getCacheKey(true));
		if (codeOf(p, "output")) parts.push(run(p, "output", codeOf(p, "output"), {
			...extra,
			output: vec4(0)
		}, "node", false).getCacheKey(true));
		const h = codeOf(p, "lighting");
		if (typeof h === "function") {
			const v = run(p, "lighting", h, {
				...extra,
				state: {},
				...Object.fromEntries(LIGHT_KEYS.map((k) => [k, vec3(0)]))
			}, "light", false);
			for (const k in v || {}) parts.push(k + v[k].getCacheKey(true));
		} else if (h) parts.push(Object.values(h).map(String).join());
		if (codeOf(p, "color")) parts.push("c");
		keys.push(parts.join(":"));
	}
	for (const prop in out) BASE.set(out[prop], st.own[prop]);
	st.out = out;
	st.color = color;
	st.key = (color ? color.getCacheKey(true) + "," : "") + keys.join(",");
	st.fresh = true;
}
/**
* Make the material's nodes follow its patch list (patchMaterial / unpatchMaterial / copyPatches call it after every change on a NodeMaterial)
* @param {any} m @param {any[]} list
*/
function apply(m, list) {
	const st = STATE.get(m) || install(m);
	const prev = st.list;
	st.list = list.slice();
	try {
		compute(m, st);
	} catch (e) {
		st.list = prev;
		compute(m, st);
		throw e;
	}
}
/** Why a patch on a classic material does nothing on WebGPURenderer, or '' @param {any} m @param {any} p */
function noNodeForm(m, p) {
	return gaps(m, p);
}
/** The state of a classic source material for its current list, computed when stale; a patch that cannot run is kept as st.error, not thrown */
function classic(src, list) {
	const st = classicState(src);
	if (st.fresh) return st;
	st.list = list.slice();
	st.error = null;
	try {
		const bad = list.map((p) => noNodeForm(src, p)).find(Boolean);
		if (bad) throw codedError("patch-needs-tsl", `[threedog] ${bad}`);
		compute(src, st);
	} catch (e) {
		st.error = e;
		st.list = [];
		st.out = {};
		st.color = null;
		st.key = "";
		st.fresh = true;
	}
	return st;
}
/**
* A classic material's patch list changed (patches.js): its nodes are rebuilt on the next read. The hidden accessors are installed on the
* first change, so the shadow pass finds positionNode even before the color pass converted the material.
* @param {any} src @param {() => any[]} listOf  the material's current list
*/
function invalidate(src, listOf) {
	const st = classicState(src);
	st.listOf = listOf;
	st.fresh = false;
}
/** A classic source's state, made (with its hidden accessors) on first use @param {any} src */
function classicState(src) {
	let st = STATE.get(src);
	if (!st) {
		STATE.set(src, st = newState());
		st.src = src;
		accessors(src, st, false);
	}
	return st;
}
/**
* Give the node twin three just made of a classic material (NodeLibrary.fromMaterial) the source's patch nodes; returns the twin
* @param {any} twin @param {any} src @param {any[]} list
*/
function dress(twin, src, list) {
	twin[TWIN] = true;
	if (!list.length) return twin;
	const st = classic(src, list);
	if (!st.list.length) return twin;
	accessors(twin, st, false);
	wrapSetup(twin, st, src);
	return twin;
}
var TWIN = Symbol("threedog.classicTwin");
var EnvironmentDiffuse = class extends LightingNode {
	/** @param {any} envNode builder.environmentNode (a texture node of scene.environment) */
	constructor(envNode) {
		super();
		this.envNode = envNode;
		this.pmrem = null;
		this.updateBeforeType = NodeUpdateType.RENDER;
	}
	/** @param {any} builder @returns {any} */
	setup(builder) {
		this.pmrem = pmremTexture(this.envNode.value, materialEnvRotation.mul(normalWorld), float(1));
		builder.context.irradiance.addAssign(this.pmrem.mul(Math.PI).mul(materialEnvIntensity).rgb);
	}
	/** @param {any} frame @returns {any} */
	updateBefore(frame) {
		const t = this.envNode.value;
		if (this.pmrem && t && this.pmrem.value !== t) {
			this.pmrem.value = t;
			this.pmrem.updateBefore(frame);
		}
	}
};
var setupMaterialLightings = NodeMaterial.prototype.setupMaterialLightings;
if (!setupMaterialLightings._threedogEnv) {
	NodeMaterial.prototype.setupMaterialLightings = Object.assign(function(builder) {
		const lights = setupMaterialLightings.call(this, builder);
		if ((this.isMeshToonNodeMaterial || this[TWIN] && (this.isMeshLambertNodeMaterial || this.isMeshPhongNodeMaterial)) && !this.envMap && !this.envNode && builder.environmentNode && patchOn("environment-diffuse")) lights.push(new EnvironmentDiffuse(builder.environmentNode));
		return lights;
	}, { _threedogEnv: true });
	notePatch("environment-diffuse", "NodeMaterial.prototype.setupMaterialLightings: a MeshToonNodeMaterial, and the node twin of a classic Lambert / Phong material, without an envMap also gets scene.environment's diffuse light (render/fx/patchNodes.tsl.js)", () => {}, {
		scope: "engine renderer",
		lost: "on WebGPU Lambert / Phong surfaces lose the fill from scene.environment that WebGLRenderer gives them (they draw darker than on WebGL) and Toon surfaces stop reading the sky ambient light; applies to materials built after it is off"
	});
}
var stUniform = uniform(new Vector4()).onObjectUpdate(({ object }, self) => self.value.fromArray(placeOf(object)));
/** The mesh's ST as a vec4 node, chosen by what is being built: the batch's instance attribute or the per-object uniform */
var lightmapST = Fn((_, builder) => {
	const o = builder.object;
	if (!(o?.isInstancedMesh && o["instanceLightmapST"])) return stUniform;
	return referenceAttribute(ST_ATTRIBUTE, "vec4");
});
/** The pool's irradiance at this pixel for a placement @param {any} builder @param {any} st */
var poolIrradiance = (builder, st) => {
	const layer = int(round(max(st.y, 0)));
	return texture(builder.material.lightMap, uv$1(1).mul(st.x).add(st.zw)).depth(layer).rgb.mul(materialReference("lightMapIntensity", "float"));
};
var setupLightMap = NodeMaterial.prototype.setupLightMap;
if (!setupLightMap._threedogPool) {
	NodeMaterial.prototype.setupLightMap = Object.assign(function(builder) {
		return isPool(builder.material.lightMap) ? new IrradianceNode(vec3$2(0)) : setupLightMap.call(this, builder);
	}, { _threedogPool: true });
	notePatch("lightmap-uv", "NodeMaterial.prototype.setupLightMap: the lightMap of an engine lightmap pool (a DataArrayTexture the engine hangs on baked meshes) is not sampled at uv1 alone; the indirect-owner patch reads layer `page` of the mesh's placement at uv1 * s + offset (render/fx/patchNodes.tsl.js)", () => {}, {
		scope: "engine renderer",
		lost: "a baked mesh samples the page pool without a layer: the program does not compile"
	});
}
var setupLights = LightsNode.prototype.setupLights;
if (!setupLights._threedogGi) {
	const lum = (v) => dot(v, vec3$2(.2126, .7152, .0722));
	LightsNode.prototype.setupLights = Object.assign(function(builder, lightNodes) {
		setupLights.call(this, builder, lightNodes);
		const c = builder.context;
		const mapped = !!builder.material?.lightMap, pool = mapped && isPool(builder.material.lightMap);
		if (!patchOn("indirect-owner") || !c.iblIrradiance && !pool) return;
		if (mapped && raysOwnIndirect(builder.renderer)) return;
		const volume = c.giKeep === void 0 || !c.iblIrradiance ? null : (() => {
			const probe = c.lightProbeIrradiance;
			return {
				irradiance: c.irradiance.sub(probe).mul(c.giKeep).add(probe),
				ibl: c.iblIrradiance.mul(c.giKeep),
				open: min(1, c.giKeep.add(lum(probe).div(max(lum(c.iblIrradiance), 1e-6)))).toConst("giSpecOpen")
			};
		})();
		const clearcoat = c.lightingModel?.clearcoatRadiance;
		const specular = (s) => {
			c.radiance.mulAssign(s);
			clearcoat?.mulAssign(s);
		};
		if (mapped) {
			const st = pool ? lightmapST() : null, ready = pool ? st.y.greaterThanEqual(0) : null;
			const map = (pool ? poolIrradiance(builder, st) : materialLightMap).toVar("lightMapLight");
			if (c.radiance && c.iblIrradiance) {
				const scale = min(1, lum(map).div(max(lum(c.iblIrradiance), 1e-6)));
				specular((pool ? select(ready, scale, volume ? volume.open : float(1)) : scale).toConst("giSpecScale"));
			}
			c.irradiance.assign(pool ? select(ready, map, volume ? volume.irradiance : c.irradiance) : map);
			c.iblIrradiance?.assign(pool ? select(ready, vec3$2(0), volume ? volume.ibl : c.iblIrradiance) : vec3$2(0));
			if (c.ambientOcclusion) c.ambientOcclusion.assign(pool ? select(ready, float(1), c.ambientOcclusion) : float(1));
			return;
		}
		if (!volume) return;
		c.irradiance.assign(volume.irradiance);
		if (c.radiance) specular(volume.open);
		c.iblIrradiance.assign(volume.ibl);
	}, { _threedogGi: true });
	notePatch("indirect-owner", "LightsNode.prototype.setupLights: one owner of a pixel's diffuse indirect light. A material with a lightMap takes only the map (hemisphere, ambient, LightProbe, probe grid, environment diffuse and GI dropped, environment specular and three's clearcoat reflection of it scaled by map / environment diffuse, ambient occlusion off) except on the native ray path, and an engine page that has not arrived yet takes the rule of a material without one; inside a GI volume scene.environment's diffuse and the hemisphere / ambient lights are scaled by 1 - the volume's confidence, the environment's specular (the base layer's and the clearcoat's) by the share of open sky the volume sees", () => {}, {
		scope: "engine renderer",
		lost: "a lightMap is added on top of the stand-ins and the probes (lit twice) and darkened by AO again; a room with a volume is lit by the volume and by the whole roof-blind environment on top (too bright, flat), and glossy floors and clearcoats mirror the open sky"
	});
}
/** Why the classic material's patches do not all draw on WebGPURenderer (the message), or null @param {any} src @param {any[]} list */
var problem = (src, list) => classic(src, list).error?.message ?? null;
/** A node material that stands in for a classic Lambert / Phong one (an impostor card) lights like its node twin: it too gets scene.environment's diffuse fill @param {any} m @returns {any} */
function markClassicTwin(m) {
	m[TWIN] = true;
	return m;
}
// node_modules/threedog/core/base/hash.js
var hashText = (t) => {
	let h = 0;
	for (let i = 0; i < t.length; i++) h = Math.imul(h, 31) + t.charCodeAt(i) | 0;
	return (h >>> 0).toString(36);
};
var F64 = /* @__PURE__ */ new Float64Array(1);
var F64B = new Uint8Array(F64.buffer);
function hashValue(v) {
	const s = {
		a: -0x7ee3623b,
		b: -0x68b84d74
	};
	feedValue(s, v);
	return (s.a >>> 0).toString(16).padStart(8, "0") + (s.b >>> 0).toString(16).padStart(8, "0");
}
var byte = (s, x) => {
	s.a = Math.imul(s.a ^ x, 16777619);
	s.b = Math.imul(s.b ^ x, 0x5bd1e995);
	s.b ^= s.b >>> 15;
};
var u32 = (s, n) => {
	byte(s, n & 255);
	byte(s, n >>> 8 & 255);
	byte(s, n >>> 16 & 255);
	byte(s, n >>> 24);
};
var str = (s, t) => {
	u32(s, t.length);
	for (let i = 0; i < t.length; i++) {
		const c = t.charCodeAt(i);
		byte(s, c & 255);
		byte(s, c >>> 8);
	}
};
function feedValue(s, v) {
	if (v === null || v === void 0) return byte(s, 0);
	if (v === false || v === true) return byte(s, v ? 2 : 1);
	if (typeof v === "number") {
		byte(s, 3);
		F64[0] = v;
		for (let i = 0; i < 8; i++) byte(s, F64B[i]);
		return;
	}
	if (typeof v === "string") {
		byte(s, 4);
		return str(s, v);
	}
	if (Array.isArray(v)) {
		byte(s, 5);
		u32(s, v.length);
		for (const x of v) feedValue(s, x);
		return;
	}
	if (ArrayBuffer.isView(v)) {
		byte(s, 7);
		str(s, v.constructor.name);
		const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
		u32(s, b.length);
		for (let i = 0; i < b.length; i++) byte(s, b[i]);
		return;
	}
	const proto = typeof v === "object" ? Object.getPrototypeOf(v) : void 0;
	if (proto !== Object.prototype && proto !== null) throw codedError("hash-value", `hashValue: only plain objects, arrays, typed arrays, strings, numbers and booleans can be hashed, got ${typeof v === "object" ? proto?.constructor?.name ?? "object" : typeof v}`);
	const keys = Object.keys(v).sort();
	byte(s, 6);
	u32(s, keys.length);
	for (const k of keys) {
		str(s, k);
		feedValue(s, v[k]);
	}
}
// node_modules/threedog/render/effects.js
var UNIFORM_DEFAULTS = {
	uTime: 0,
	uWindPhase: () => new Vector2(),
	uCloudShadowPhase: () => new Vector2(),
	uSkyCloudPhase: () => new Vector2(),
	uWavePhase: 0,
	uWind: 1,
	uWeatherCloud: .25,
	uWeatherLight: 1,
	uWeatherFog: 1,
	uViewDistance: 600,
	uRain: 0,
	uSnow: 0,
	uCloudShadow: 0,
	uCloudShadowScale: .006,
	uCloudShadowSpeed: () => new Vector2(.012, .006),
	uWindFreq: 1,
	uWindAmp: 1,
	uFoliageTint: () => new Color(1, 1, 1),
	uGroundTint: () => new Color(1, 1, 1),
	uFoliageMix: 0,
	uGroundMix: 0,
	uGroundCover: () => new Vector2(0, 0),
	uSunDir: () => new Vector3(0, 1, 0),
	uSunColor: () => new Color(1, 1, 1),
	uDaylight: 1,
	uNight: 0,
	uTimeOfDay: .5,
	uSkyTop: () => new Color(0, 0, 0),
	uSkyHorizon: () => new Color(.8, .8, .8)
};
/**
* A fresh set of engine uniforms (TSL uniform nodes) at their neutral defaults (each engine owns one: engine.gfx.uniforms; the game writes .value
* and reads the nodes in its own TSL directly)
* @internal
* @returns {import('../types/core').EngineUniforms}
*/
function createUniforms() {
	const u = {};
	for (const [k, v] of Object.entries(UNIFORM_DEFAULTS)) u[k] = engineUniform$1(k, typeof v === "function" ? v() : v);
	return u;
}
/**
* Give signals back to their neutral defaults: a module that wrote shared signals every frame calls this when it is removed, or the last value
* (a blizzard's uSnow, a winter ground tint) would stay for every reader. The one way to take a written signal back; the defaults are the table above
* @internal @param {any} e @param {string[]} names uniform names
*/
function resetSignals(e, names) {
	for (const n of names) {
		const d = UNIFORM_DEFAULTS[n], v = typeof d === "function" ? d() : d, u = e.gfx.uniforms[n];
		if (v?.isColor || v?.isVector2 || v?.isVector3) u.value.copy(v);
		else u.value = v;
	}
}
var TWO_PI = Math.PI * 2;
/** Cloud drift offsets wrap here: a noise lattice has no period, so the wrap is one pop, but only after ~1024 / speed seconds (a day or more at the defaults) */
var DRIFT_WRAP = 1024;
/** (v + d) wrapped into [0, period) @param {number} v @param {number} d @param {number} period */
var wrapAdd = (v, d, period) => {
	const x = (v + d) % period;
	return x < 0 ? x + period : x;
};
/**
* One engine's phase table. uWindPhase, uCloudShadowPhase are built in; the sky dome and the water register theirs (trackPhase) because their speeds are theirs.
* @internal @param {any} U engine.gfx.uniforms
*/
function createPhases(U) {
	const w = {
		x: 0,
		y: 0
	};
	return {
		last: 0,
		dt: 0,
		list: [{
			node: U.uWindPhase,
			period: TWO_PI,
			rate: () => {
				const f = U.uWindFreq.value;
				w.x = f * (U.uWind.value * WIND.gust + WIND.speed);
				w.y = f * WIND.speed2;
				return w;
			}
		}, {
			node: U.uCloudShadowPhase,
			period: DRIFT_WRAP,
			rate: () => U.uCloudShadowSpeed.value
		}]
	};
}
/**
* Also advance uSkyCloudPhase / uWavePhase: a module that owns a speed hands it over. remove() when the module goes (a stale rate must not keep running).
* @internal @param {any} e @param {string} name 'uSkyCloudPhase' | 'uWavePhase' @param {() => any} rate number or { x, y } per second @param {number} period
*/
function trackPhase(e, name, rate, period) {
	const entry = {
		node: e.gfx.uniforms[name],
		rate,
		period
	}, list = e._phases.list;
	list.push(entry);
	return { remove() {
		const i = list.indexOf(entry);
		if (i >= 0) list.splice(i, 1);
	} };
}
/** Move every phase by the ambient time shown since the last call (0 after a clock reset). Once per frame, before the frame hooks (loop.js) @internal @param {any} e */
function advancePhases(e) {
	const P = e._phases, t = e.gfx.uniforms.uTime.value;
	P.dt = Math.max(0, t - P.last);
	P.last = t;
	if (!P.dt) return;
	for (const { node, rate, period } of P.list) {
		const r = rate(), v = node.value;
		if (typeof v === "number") node.value = wrapAdd(v, P.dt * r, period);
		else {
			v.x = wrapAdd(v.x, P.dt * r.x, period);
			v.y = wrapAdd(v.y, P.dt * r.y, period);
		}
	}
}
var TEMPLATE = createUniforms();
var pick = (...keys) => Object.fromEntries(keys.map((k) => [k, TEMPLATE[k]]));
var CLOUD_UNIFORMS = [
	"uTime",
	"uCloudShadowPhase",
	"uWeatherCloud",
	"uCloudShadow",
	"uCloudShadowScale",
	"uCloudShadowSpeed"
];
var SEASON_UNIFORMS = [
	"uFoliageTint",
	"uGroundTint",
	"uFoliageMix",
	"uGroundMix"
];
var TSL_ONCE = /* @__PURE__ */ new Map();
var tslOnce = (key, make) => {
	let t = TSL_ONCE.get(key);
	if (!t) TSL_ONCE.set(key, t = make());
	return t;
};
/** @internal @type {Record<string, (...args: any[]) => import('./patches.js').ShaderPatch>} */
var EFFECTS = {
	clouds: () => ({
		name: "clouds",
		uniforms: pick(...CLOUD_UNIFORMS),
		tsl: tslOnce("clouds", () => ({ lighting: { light: (L, c) => {
			if (!L.light?.isDirectionalLight && !L.light?.isSunLight) return void 0;
			const T = c.tsl;
			if (!c.state.cloud) {
				const k = c.state.cloud = T.float(1).toVar("tdCloud");
				T.If(c.fx.uniform("uCloudShadow").greaterThan(0), () => {
					k.assign(c.fx.cloudShadow(T.positionWorld));
				});
			}
			return L.color.mul(c.state.cloud);
		} } }))
	}),
	wind: (amplitude, custom) => ({
		name: "wind",
		cacheKey: custom ? `${amplitude}|custom` : amplitude,
		shadow: true,
		uniforms: {
			...pick("uTime", "uWindPhase", "uWind", "uWindFreq", "uWindAmp"),
			...custom?.uniforms
		},
		slot: "position",
		...custom?.tsl && { tsl: custom.tsl },
		...!custom && { tsl: tslOnce(`wind ${(+amplitude).toFixed(4)}`, () => (c) => c.position.add(c.fx.wind(c.tsl.positionGeometry, c.fx.objectOrigin(), c.tsl.float(+(+amplitude).toFixed(4)).mul(c.fx.uniform("uWindAmp"))))) }
	}),
	season: (kind) => {
		const id = kind === "ground" ? 1 : 0;
		return {
			name: "season",
			cacheKey: kind,
			uniforms: pick(...SEASON_UNIFORMS),
			slot: "color",
			tsl: tslOnce(`season ${id}`, () => (c) => c.tsl.vec4(c.fx.season(c.color.rgb, id), c.color.a))
		};
	}
};
/**
* Neutral 1x1 linear stand-in DataTexture for a texture that is still loading: 'detail' (0.5 gray, which the detail shader doubles to 1),
* 'normal' (a flat normal), or 'white'. Callers swap the material/uniform value or replace `source` once the real texture loads.
* @internal
* @param {'detail' | 'normal' | 'white'} kind
* @returns {any}
*/
function placeholderTexture(kind) {
	const px = new Uint8Array(kind === "normal" ? [
		128,
		128,
		255,
		255
	] : kind === "white" ? [
		255,
		255,
		255,
		255
	] : [
		128,
		128,
		128,
		255
	]);
	const t = new DataTexture(px, 1, 1, RGBAFormat, UnsignedByteType);
	t.needsUpdate = true;
	return t;
}
// node_modules/threedog/render/terms.js
var SEASON_U = [...SEASON_UNIFORMS, "uGroundCover"];
/** engine -> Set of WeakRef(material); material -> { clouds: boolean, season: 'foliage' | 'ground' | null, engine: WeakRef } */
var BY_ENGINE = /* @__PURE__ */ new WeakMap();
var REC = /* @__PURE__ */ new WeakMap();
/**
* Remember which built-in terms applyEffects gave a material, under its engine, so a later replace reaches it @internal render/materials.js
* @param {any} e @param {any} m @param {{ clouds?: boolean, season?: string | null }} rec
*/
function trackTerms(e, m, rec) {
	if (!e) return;
	const was = REC.get(m);
	REC.set(m, {
		clouds: !!(rec.clouds || was?.clouds),
		season: rec.season ?? was?.season ?? null,
		engine: new WeakRef(e)
	});
	if (was) return;
	let s = BY_ENGINE.get(e);
	if (!s) BY_ENGINE.set(e, s = /* @__PURE__ */ new Set());
	s.add(new WeakRef(m));
}
/** copyPatches(from, to): the copy carries the terms, under the same engine @internal render/patches.js @param {any} from @param {any} to */
function copyTerms(from, to) {
	const rec = REC.get(from), e = rec?.engine.deref();
	if (e) trackTerms(e, to, rec);
}
/**
* Check a term spec before it is taken: why it is wrong, or null
* @param {'cloudShadow' | 'season'} part @param {any} v
*/
function badTerm(part, v) {
	if (v === false) return null;
	if (part === "season" && typeof v === "function") return null;
	const shape = part === "season" ? "{ tsl, uniforms? }, kind => { tsl }, or false" : "{ tsl, uniforms? } or false";
	if (v == null || typeof v !== "object") return `is ${shape}; got ${v === null ? "null" : typeof v}`;
	if (v.tsl == null) return `is ${shape}: give tsl: (ctx) => node`;
	if (typeof v.tsl !== "function" && typeof v.tsl !== "object") return "tsl is (ctx) => node";
	return null;
}
var pickU = (e, keys) => Object.fromEntries(keys.map((k) => [k, e.gfx.uniforms[k]]));
var BUILT = /* @__PURE__ */ new WeakMap();
function own(spec, kind, make) {
	let t = BUILT.get(spec);
	if (!t) BUILT.set(spec, t = {});
	return t[kind] ??= make();
}
/**
* The 'clouds' patch this engine puts on a material: the built-in one, the game's (engine.gfx.terms.overrideCloudShadow(spec)), or null (false)
* @internal render/materials.js applyEffects
* @param {any} e
*/
function cloudsPatch(e) {
	const r = e?._terms?.clouds;
	if (r === false) return null;
	if (!r) return EFFECTS.clouds();
	return own(r, "clouds", () => ({
		name: "clouds",
		slot: r.slot ?? "lighting",
		cacheKey: "game~" + hashText(String(r.slot ?? "")),
		uniforms: {
			...pickU(e, CLOUD_UNIFORMS),
			...r.uniforms
		},
		tsl: r.tsl
	}));
}
/**
* The 'season' patch for kind ('foliage' | 'ground'): built-in, the game's (engine.gfx.terms.overrideSeason(spec)), or null (false)
* @internal render/materials.js applyEffects
* @param {any} e @param {string} kind
*/
function seasonPatch(e, kind) {
	const r = e?._terms?.season;
	if (r === false) return null;
	if (!r) return EFFECTS.season(kind);
	return own(r, kind, () => {
		const s = typeof r === "function" ? r(kind) : r, bad = badTerm("season", s);
		if (bad || typeof s === "function") throw codedError("engine-terms", `engine.gfx.terms.overrideSeason(kind => spec): for '${kind}' the spec ${bad ?? "is { tsl }"}`);
		return {
			name: "season",
			slot: s.slot ?? "color",
			cacheKey: `${kind}~game~` + hashText(String(s.slot ?? "")),
			uniforms: {
				...pickU(e, SEASON_U),
				...s.uniforms
			},
			tsl: s.tsl
		};
	});
}
/**
* A term changed: every live material that carries it gets the new one (or loses it)
* @param {any} e @param {'clouds' | 'season'} term
*/
function retakeTerms(e, term) {
	const s = BY_ENGINE.get(e);
	if (!s) return;
	for (const ref of s) {
		const m = ref.deref(), rec = m && REC.get(m);
		if (!m) {
			s.delete(ref);
			continue;
		}
		if (term === "clouds" ? !rec.clouds : !rec.season) continue;
		const p = term === "clouds" ? cloudsPatch(e) : seasonPatch(e, rec.season);
		if (!p) {
			if (materialPatches(m).includes(term)) unpatchMaterial(m, term);
			continue;
		}
		patchMaterial(m, [p], { strict: false });
	}
}
/**
* Put a term in place, on every material that carries it now and later: returns the handle whose remove() gives the engine's back
* @param {any} e @param {'cloudShadow' | 'season'} part @param {'clouds' | 'season'} term @param {any} spec
*/
function take(e, part, term, spec) {
	const bad = badTerm(part, spec);
	if (bad) throw codedError("engine-terms", `engine.gfx.terms.${part}(spec): spec ${bad}`);
	const held = e._terms, mine = { spec };
	held[term] = spec;
	held.who[term] = mine;
	retakeTerms(e, term);
	return { remove() {
		if (held.who[term] !== mine) return;
		delete held[term];
		delete held.who[term];
		retakeTerms(e, term);
	} };
}
/** engine.gfx.terms @param {any} e */
function defineTerms(e) {
	/** @internal the game's terms now, by patch name; who = the handle that holds each */
	e._terms = { who: {} };
	e.gfx.terms = {
		/**
		* Put your own cloud shadow in place of the engine's on engine materials and on every material you passed to applyEffects, built before the call too; false
		* takes it off them all. uWeatherCloud, uCloudShadow*, uTime stay readable, and ctx.fx.cloudShadow(worldPos) is the engine's own shadow. remove() gives the engine's back.
		* @example
		* const mine = engine.gfx.terms.overrideCloudShadow({ tsl: c => ({ directDiffuse: c.directDiffuse.mul(0.5) }) });
		* mine.remove();
		* @param {{ tsl?: any, uniforms?: Record<string, any>, slot?: string } | false} spec a patch, slot 'lighting' unless you name one
		* @returns {{ remove(): void }}
		*/
		overrideCloudShadow: (spec) => take(e, "cloudShadow", "clouds", spec),
		/**
		* Put your own season and snow tint in place of the engine's on engine materials and on every material you passed to applyEffects with a season, built before the
		* call too; false takes it off them all. uFoliageTint, uGroundTint, uFoliageMix, uGroundMix, uGroundCover (the cover amount alone: x foliage, y ground) stay readable,
		* and ctx.fx.season(color, kind) is the engine's own tint. remove() gives the engine's back.
		* @example
		* const mine = engine.gfx.terms.overrideSeason(kind => ({ tsl: c => c.color }));
		* mine.remove();
		* @param {{ tsl?: any, uniforms?: Record<string, any>, slot?: string } | ((kind: 'foliage' | 'ground') => any) | false} spec slot 'color' unless you name one
		* @returns {{ remove(): void }}
		*/
		overrideSeason: (spec) => take(e, "season", "season", spec)
	};
}
// node_modules/threedog/render/materialClone.js
/** @import { Material } from '../types/common' */
var MAT_STATE = /* @__PURE__ */ new WeakMap();
var ensureState = (m) => {
	let s = MAT_STATE.get(m);
	if (!s) MAT_STATE.set(m, s = {
		list: [],
		shadows: null
	});
	return s;
};
var listOf = (m) => MAT_STATE.get(m)?.list;
/** Drop cached derived depth/distance shadow materials when patches change or the material disposes */
function dropShadow(material) {
	const s = MAT_STATE.get(material);
	if (!s?.shadows) return;
	for (const k in s.shadows) s.shadows[k]?.dispose();
	s.shadows = null;
}
var MADE = /* @__PURE__ */ new WeakSet();
/**
* Record a material (terrain, vegetation clones, water) or a texture as engine-made; returns it. It is also the creator record engine.dispose reads
* (core/engine/lifecycle.js): only a marked material or texture is freed there, a texture never because the material it sits on is the engine's.
* @internal
* @template {Material | import('three/webgpu').Texture} M @param {M} m @returns {M}
*/
function markEngineMade(m) {
	MADE.add(m);
	return m;
}
/**
* Whether the engine made this material or texture (see markEngineMade); a game's `new THREE.*Material` is false.
* @internal
* @param {Material | import('three/webgpu').Texture} m @returns {boolean}
*/
function isEngineMade(m) {
	return MADE.has(m);
}
var moves = (m) => !!listOf(m)?.some((p) => p.shadow);
/**
* Whether the material carries a vertex-moving patch (shadow: true, e.g. wind). Such code reads object space (position.y, the model
* origin), so baking these meshes into world space (merging, HLOD proxies) would change how they move.
* @internal
* @param {Material | Material[]} material
* @returns {boolean}
*/
function movesVertices(material) {
	return [].concat(material).some(moves);
}
/** Keep only vertex-stage TSL slots for a derived depth / distance shadow material so fragment slots (lighting, roughness, color) do not fail on unlit depth twins */
function shadowTsl(tsl) {
	if (!tsl || typeof tsl !== "object") return void 0;
	const out = {};
	if (tsl.shadowPosition) out.position = tsl.shadowPosition;
	else if (tsl.position) out.position = tsl.position;
	if (tsl.clipPosition) out.clipPosition = tsl.clipPosition;
	return Object.keys(out).length ? out : void 0;
}
var SHADOW_PROPS = [
	"map",
	"alphaMap",
	"alphaTest",
	"alphaToCoverage",
	"displacementMap",
	"displacementScale",
	"displacementBias",
	"side",
	"shadowSide",
	"clippingPlanes",
	"clipShadows"
];
/** Copy the props the shadow follows from the material; the program is rebuilt only when one really changed (a cutout, a texture, a side the game set later) */
function syncShadowProps(from, to) {
	let changed = false;
	for (const k of SHADOW_PROPS) if (k in from && from[k] !== void 0 && to[k] !== from[k]) {
		to[k] = from[k];
		changed = true;
	}
	if (changed) to.needsUpdate = true;
}
function shadowMaterial(material, kind, derive) {
	const s = ensureState(material);
	const byKind = s.shadows ??= {};
	if (kind in byKind) {
		syncShadowProps(material, byKind[kind]);
		return byKind[kind];
	}
	const moving = s.list.filter((p) => p.shadow).map((p) => ({
		...p,
		needs: { data: p.needs?.data },
		conflicts: void 0,
		tsl: shadowTsl(p.tsl)
	}));
	const base = kind === "depth" ? new MeshDepthMaterial() : new MeshDistanceMaterial();
	syncShadowProps(material, base);
	return byKind[kind] = derive(base, moving);
}
// node_modules/threedog/render/patches.js
/** @import { Material } from '../types/common' */
/** An engine wrapper put on a material instance carries this key: returns the game's part it wraps. @internal */
var WRAPPED = Symbol.for("threedog.patchWrapper");
var NOT_CARRIED = /^(?:is[A-Z]|_)|^(?:id|uuid|version|type|userData|clippingPlanes)$/;
/** The game's part under engine wrappers (WRAPPED), else the value itself */
var gamePart = (v) => {
	while (typeof v === "function" && v[WRAPPED]) v = v[WRAPPED]();
	return v;
};
var ANCHORED = /* @__PURE__ */ new WeakSet();
var anchored = (p) => {
	if (ANCHORED.has(p)) return p;
	const a = toAnchors(p);
	ANCHORED.add(a);
	return a;
};
var DATA = [
	"instancing",
	"instancingColor",
	"vertexColors",
	"skinning",
	"batching"
];
/** Validate whether patch p can join list; returns '' or an error description */
function clash(list, p) {
	for (const d of p.needs?.data || []) if (!DATA.includes(d)) {
		const near = closest(d, DATA);
		return `patch '${p.name}' needs.data names '${d}', which is not a program input; use ${DATA.join(" | ")}` + (near ? ` (did you mean '${near}'?)` : "");
	}
	const others = list.filter((q) => q.name !== p.name);
	for (const q of others) if (p.conflicts?.includes(q.name) || q.conflicts?.includes(p.name)) return `patches '${q.name}' and '${p.name}' cannot be combined on one material; keep one of them, or use two materials`;
	for (const n of p.needs?.patches || []) if (!others.some((q) => q.name === n)) return `patch '${p.name}' needs patch '${n}' on the material first; put '${n}' before it in the patches list, or fix why '${n}' was skipped`;
	for (const q of others) for (const u in p.uniforms || {}) if (q.uniforms?.[u] && !sameUniform(q.uniforms[u], p.uniforms[u])) return `patches '${q.name}' and '${p.name}' both bring a uniform named '${u}'; rename one (prefix it with the patch name), or share engine.gfx.uniforms.${u}`;
	return "";
}
/** The TSL side of a classic material: its nodes follow the list (rebuilt on the next read) */
var NODE_KEY = "threedogNodeKey";
var IDS = /* @__PURE__ */ new WeakMap();
var nextId = 0;
var idOf = (o) => {
	let i = IDS.get(o);
	if (i === void 0) IDS.set(o, i = ++nextId);
	return i;
};
var tslFunctions = (t) => typeof t === "function" ? [t] : t && typeof t === "object" ? Object.values(t).flatMap(tslFunctions) : [];
function changedClassic(m) {
	invalidate(m, () => listOf(m) ?? []);
	if (!Object.hasOwn(m, NODE_KEY)) Object.defineProperty(m, NODE_KEY, {
		configurable: true,
		enumerable: true,
		get() {
			const ids = [];
			for (const p of listOf(m) ?? []) {
				for (const u in p.uniforms ?? {}) if (!engineUniformName(p.uniforms[u])) ids.push(idOf(p.uniforms[u]));
				for (const f of tslFunctions(p.tsl)) ids.push(idOf(f));
			}
			return ids.join(".");
		}
	});
}
/**
* The patches on a material with the TSL slots they target (engine.dev.inspect.materials)
* @internal
* @param {Material} material
* @returns {{ name: string, slots: string[] }[]}
*/
function materialPatchSlots(material) {
	return (listOf(material) || []).map((p) => ({
		name: p.name,
		slots: p.tsl && typeof p.tsl === "object" ? Object.keys(p.tsl) : []
	}));
}
/**
* Clone a material keeping engine shader patches and instance hooks (`material.clone()` drops them).
* @template {Material} M @param {M} from @returns {M}
*/
function cloneMaterial(from) {
	const to = from.clone();
	for (const k of Object.getOwnPropertyNames(from)) {
		if (NOT_CARRIED.test(k) || Object.hasOwn(to, k)) continue;
		const d = Object.getOwnPropertyDescriptor(from, k), raw = d.get ? d.get.call(from) : d.value;
		if (d.get && !raw?.[WRAPPED]) continue;
		const v = gamePart(raw);
		if (v != null && v !== to[k]) to[k] = v;
	}
	return copyPatches(from, to);
}
/**
* @typedef {'position' | 'shadowPosition' | 'clipPosition' | 'map' | 'color' | 'normal' | 'roughness' | 'emissive' | 'lighting' | 'output'} PatchSlot
* @typedef {{ name: string, cacheKey?: string | number, uniforms?: Record<string, { value: any }>, shadow?: boolean,
*   needs?: { data?: string[], patches?: string[] }, conflicts?: string[], slot?: PatchSlot,
*   tsl?: ((ctx: any) => any) | { [slot in PatchSlot]?: any } }} ShaderPatch
*/
var deriving = false;
/**
* Add named shader patches to any material; returns the same material. Stacks with earlier patches; a patch with the same name
* replaces the earlier one. Composition errors (conflicts, a needed patch missing, a uniform name taken) throw (strict) or skip
* with a one-time warning (strict: false).
* @internal games go through applyEffects(material, { patches })
* @param {Material} material
* @param {ShaderPatch[]} patches
* @param {{ strict?: boolean }} [opts]
* @returns {Material}
*/
function patchMaterial(material, patches, { strict = true } = {}) {
	const m = material;
	let list = listOf(m);
	if (!list) {
		list = ensureState(m).list;
		if (!m.isNodeMaterial) m.addEventListener("dispose", () => dropShadow(m));
	}
	const before = list.slice();
	try {
		for (const p of deriving ? patches : patches.map(anchored)) {
			if (!deriving && p.tsl == null) throw codedError("shader-patch", `[threedog] patch '${p.name}' has no tsl version; add tsl: (ctx) => ... (recipes/22-shaders.md)`);
			const nodeGap = !deriving ? gaps(m, p) : "";
			if (nodeGap) {
				if (strict) throw codedError("shader-patch", `[threedog] ${nodeGap}`);
				warnOnce(coded("shader-patch", `[threedog] ${nodeGap}; skipped`));
				continue;
			}
			const bad = deriving ? "" : clash(list, p);
			if (bad) {
				if (strict) throw codedError("shader-patch", `[threedog] ${bad}`);
				warnOnce(coded("shader-patch", `[threedog] ${bad}; patch '${p.name}' skipped`));
				continue;
			}
			const i = list.findIndex((q) => q.name === p.name);
			if (i >= 0) list[i] = p;
			else list.push(p);
		}
		if (m.isNodeMaterial) apply(m, list);
	} catch (e) {
		list.splice(0, list.length, ...before);
		throw e;
	}
	if (!m.isNodeMaterial) changedClassic(m);
	dropShadow(m);
	m.needsUpdate = true;
	return m;
}
/**
* @internal One patch object per (owner, kind, options): materials made from the same spec share one patch and threedogNodeKey.
* @template T @param {object | null} owner @param {string} kind @param {any} opts @param {() => T} make @returns {T}
*/
function sharedPatch(owner, kind, opts, make) {
	const key = optionsKey(opts);
	if (key == null) return make();
	const o = owner ?? SHARED_PAGE;
	let t = SHARED.get(o);
	if (!t) SHARED.set(o, t = /* @__PURE__ */ new Map());
	const k = kind + ":" + key;
	let p = t.get(k);
	if (!p) t.set(k, p = make());
	return p;
}
var SHARED = /* @__PURE__ */ new WeakMap();
var SHARED_PAGE = {};
function optionsKey(v) {
	let ok = true;
	const s = JSON.stringify(v, (k, x) => {
		if (!ok || x == null || typeof x !== "object") {
			if (typeof x === "function") ok = false;
			return x;
		}
		if (k === "uniforms") {
			ok = false;
			return null;
		}
		if (x.isTexture) return "tex#" + idOf(x);
		if (x.isColor) return "c#" + x.getHexString();
		if (x.isVector2 || x.isVector3 || x.isVector4) return x.toArray();
		if (Array.isArray(x) || Object.getPrototypeOf(x) === Object.prototype) return x;
		ok = false;
		return null;
	});
	return ok ? s : null;
}
/** @internal core/engine/Engine.js, once per WebGPURenderer: dress node twins of classic materials with their patches */
function dressNodeTwins(r) {
	const lib = r?.library;
	if (!lib || lib._threedogTwins) return;
	const from = lib.fromMaterial.bind(lib);
	lib.fromMaterial = (material) => {
		const twin = from(material);
		if (!twin || twin === material) return twin;
		return dress(twin, material, listOf(material) ?? []);
	};
	lib._threedogTwins = true;
}
notePatch("node-twin-dress", "renderer.library.fromMaterial of a WebGPURenderer: the node twin of a classic material gets the material's patches as nodes (render/patches.js)", null, {
	scope: "engine renderer",
	lost: "without it every patched material on WebGPU draws without its picture and without a word (wind, season, cloud shadows, detail, lighting), so it stays"
});
addWebGPURule((m) => {
	const list = !m.isNodeMaterial ? listOf(m) : null;
	return list?.length ? problem(m, list) : null;
});
/**
* Names of the patches on a material (in order), e.g. ['clouds', 'tint', 'wind']
* @param {Material} material
* @returns {string[]}
* @experimental
*/
function materialPatches(material) {
	return (listOf(material) || []).map((p) => p.name);
}
/**
* The patches on a material, a copy of the list. @internal modules hand it out as engine.<module>.patches
* @param {Material} material
* @returns {ShaderPatch[]}
*/
function patchesOf(material) {
	return [...listOf(material) ?? []];
}
/**
* Take the patch named `name` off a material (no-op when absent); returns the material.
* @internal shader terms, and the modules that swap one patch
* @param {Material} material
* @param {string} name
* @returns {Material}
*/
function unpatchMaterial(material, name) {
	const list = listOf(material), i = list ? list.findIndex((p) => p.name === name) : -1;
	if (i >= 0) {
		list.splice(i, 1);
		dropShadow(material);
		material.needsUpdate = true;
		if (material.isNodeMaterial) apply(material, list);
		else changedClassic(material);
	}
	return material;
}
/**
* Give `to` the patches of `from` (`material.clone()` drops them). Returns `to`.
* @internal a copy made from `from` goes through cloneMaterial, which calls this; alone it gives the patches to another material
* @param {Material} from
* @param {Material} to
* @returns {Material}
*/
function copyPatches(from, to) {
	const list = listOf(from);
	if (!list?.length || from === to) return to;
	copyTerms(from, to);
	deriving = true;
	try {
		return patchMaterial(to, list, { strict: false });
	} finally {
		deriving = false;
	}
}
function deriveShadow(base, moving) {
	deriving = true;
	try {
		return patchMaterial(base, moving, { strict: false });
	} finally {
		deriving = false;
	}
}
{
	const w = noteCopy({
		version: VERSION$1,
		url: import.meta.url
	});
	if (w) warnOnce(w);
}
{
	/** @type {[string, PropertyDescriptor | undefined][]} */
	const before = ["customDepthMaterial", "customDistanceMaterial"].map((p) => [p, Object.getOwnPropertyDescriptor(Mesh.prototype, p)]);
	notePatch("shadow-accessors", "Mesh.prototype.customDepthMaterial / customDistanceMaterial: an unassigned one returns the moving shadow of a wind-patched material", () => {
		for (const [p, d] of before) if (d) Object.defineProperty(Mesh.prototype, p, d);
		else delete Mesh.prototype[p];
	}, { lost: "meshes with wind or another vertex-moving patch cast a still shadow" });
}
for (const [prop, kind] of [["customDepthMaterial", "depth"], ["customDistanceMaterial", "distance"]]) {
	const own = Symbol.for("threedog." + prop);
	Object.defineProperty(Mesh.prototype, prop, {
		configurable: true,
		get() {
			if (Object.hasOwn(this, own)) return this[own];
			const m = Array.isArray(this.material) ? this.material.find(movesVertices) : this.material;
			return movesVertices(m) && !m.isNodeMaterial ? shadowMaterial(m, kind, deriveShadow) : void 0;
		},
		set(v) {
			if (v === void 0) delete this[own];
			else this[own] = v;
		}
	});
}
// node_modules/threedog/core/scene/sceneDelta.js
var KEY = Symbol.for("threedog.sceneDelta");
var P = Object3D.prototype;
/** scene -> its tracker (one per scene, made when the first visitor registers, dropped with the last) */
var shared = globalThis[KEY] ??= { trackers: /* @__PURE__ */ new WeakMap() };
/** The tracker of the scene this object is in, if that scene is watched (O(depth) parent walk) */
function trackerOf(o) {
	let r = o;
	while (r.parent) r = r.parent;
	return shared.trackers.get(r);
}
var ORIG = Symbol.for("threedog.sceneDelta.orig");
if (!P[KEY]) {
	const add = P.add, remove = P.remove;
	Object.defineProperty(P, KEY, {
		value: true,
		configurable: true
	});
	Object.defineProperty(P, ORIG, {
		value: {
			add,
			remove
		},
		configurable: true
	});
	P.add = function(...a) {
		if (!patchOn("scene-add-hook") || a.length > 1) return add.apply(this, a);
		const out = add.apply(this, a);
		const t = trackerOf(this);
		if (t) {
			for (const c of a) if (c?.parent === this) {
				t.pending.add(c);
				c.matrixWorldNeedsUpdate = true;
			}
		}
		if (t?.roots.size && this === t.scene) {
			for (const c of a) if (c?.parent === this) for (const f of t.roots) f(c);
		}
		return out;
	};
	P.remove = function(...a) {
		if (!patchOn("scene-add-hook") || a.length > 1) return remove.apply(this, a);
		const t = trackerOf(this);
		if (!t) return remove.apply(this, a);
		let gone = null, roots = null;
		for (const c of a) if (c?.parent === this) (gone ??= []).push(c);
		if (t.rootLeaves.size && this === t.scene) {
			for (const c of a) if (c?.parent === this) (roots ??= []).push(c);
		}
		const out = remove.apply(this, a);
		if (gone) for (const c of gone) t.left(c);
		if (roots) {
			for (const c of roots) if (c.parent !== this) for (const f of t.rootLeaves) f(c);
		}
		return out;
	};
	P[ORIG].ours = {
		add: P.add,
		remove: P.remove
	};
}
notePatch("scene-add-hook", "Object3D.prototype.add / remove: wrapped once per page to see what enters and leaves a watched scene at any depth (three's childadded fires on the direct parent only)", () => {
	const o = P[ORIG];
	if (!o?.ours) return;
	if (P.add === o.ours.add) P.add = o.add;
	if (P.remove === o.ours.remove) P.remove = o.remove;
	if (P.add === o.add && P.remove === o.remove) {
		delete P[KEY];
		delete P[ORIG];
	}
}, { lost: "plain scene.add is no longer adopted like engine.add, and cascades, night glow and light counts miss objects added later; an added subtree whose matrices were set by hand (matrixAutoUpdate off) without matrixWorldNeedsUpdate keeps stale world matrices" });
notePatch("mesh-material-accessor", "mesh.material on each object with a material that enters a watched scene: an own get / set on that object (the class accessor still runs) so a material swap is seen", () => {}, {
	scope: "objects in the scene",
	lost: "mesh.material = other on objects entering from now on is not seen: the new material misses cascades until the object re-enters"
});
/** The accessor (get / set) `material` resolves to on this object or up its prototype chain, or null when it is a plain value */
function materialAccessor(o) {
	for (let p = o; p; p = Object.getPrototypeOf(p)) {
		const d = Object.getOwnPropertyDescriptor(p, "material");
		if (d) return d.get || d.set ? d : null;
	}
	return null;
}
/**
* Make `o.material = x` on this object count as it leaving and entering again (idempotent; three still reads and writes o.material as usual).
* A plain Mesh keeps material as a value: the own accessor below stores it. A class with its own material accessor (troika-three-text
* derives the material it renders from the one assigned; other libraries do the same) keeps it: the own accessor calls the original getter
* and setter, so the library's logic still runs, and only adds the leave / enter around the set. Such a getter may return a derived
* material that is never === the one assigned, so there every set counts as a swap (one extra re-enter, harmless).
*/
function watchMaterial(o) {
	if (Object.prototype.hasOwnProperty.call(o, KEY)) return;
	if (Object.getOwnPropertyDescriptor(o, "material")?.configurable === false) return;
	const acc = materialAccessor(o);
	if (acc && !acc.set) return;
	let mat = acc ? void 0 : o.material;
	Object.defineProperty(o, KEY, { value: true });
	Object.defineProperty(o, "material", {
		configurable: true,
		enumerable: true,
		get: acc ? function() {
			return acc.get?.call(this);
		} : function() {
			return mat;
		},
		set(m) {
			if (!acc && m === mat) return;
			const t = trackerOf(o), was = t?.seen.has(o);
			if (was) t.left(o, false);
			if (acc) acc.set.call(this, m);
			else mat = m;
			if (was) t.pending.add(o);
		}
	});
}
var Tracker = class {
	/** @param {THREE.Object3D} scene */
	constructor(scene) {
		this.scene = scene;
		/** objects in the scene that every visitor has been shown (a WeakSet: an object that left and was dropped is not held) */
		this.seen = /* @__PURE__ */ new WeakSet();
		/** subtree roots attached since the last flush (may have left again: flush checks) */
		this.pending = /* @__PURE__ */ new Set();
		this.visitors = /* @__PURE__ */ new Set();
		/** onSceneRoot listeners: called synchronously for each object added directly under the scene */
		this.roots = /* @__PURE__ */ new Set();
		/** onSceneRoot leave listeners: called synchronously for each object taken off directly from under the scene */
		this.rootLeaves = /* @__PURE__ */ new Set();
		this._walk(scene, null);
	}
	/** Visit a subtree: objects not yet seen get seen and shown to the visitors (only `only` when given) */
	_walk(root, only) {
		const stack = [root];
		while (stack.length) {
			const o = stack.pop();
			if (only) only.enter(o);
			else if (!this.seen.has(o)) {
				this.seen.add(o);
				if (o.material !== void 0 && patchOn("mesh-material-accessor")) watchMaterial(o);
				for (const v of this.visitors) if (!v.full) v.spec.enter(o);
			}
			for (const c of o.children) stack.push(c);
		}
	}
	/** An object left (removed, or its material swapped when deep = false): every seen object in its subtree leaves */
	left(root, deep = true) {
		const stack = [root];
		while (stack.length) {
			const o = stack.pop();
			if (this.seen.has(o)) {
				this.seen.delete(o);
				for (const v of this.visitors) if (!v.full) v.spec.leave?.(o);
			}
			if (deep) for (const c of o.children) stack.push(c);
		}
	}
	/** Show the visitors what entered since the last flush (the first visitor to sync in a frame pays for all) */
	flush() {
		if (!this.pending.size) return;
		const batch = [...this.pending];
		this.pending.clear();
		for (const r of batch) {
			let top = r;
			while (top.parent) top = top.parent;
			if (top === this.scene) this._walk(r, null);
		}
	}
};
/**
* Register a visitor on a scene. enter(o) runs once for every object in the scene and every object that enters it later, leave(o) once
* for each of those that leaves (o.material is still the old one when a material swap is the reason). Call sync() on the frame the
* visitor needs to be up to date; it costs one size check when nothing entered.
* @param {THREE.Object3D} scene
* @param {{ enter(o: THREE.Object3D): void, leave?(o: THREE.Object3D): void }} spec
*/
function sceneVisitor(scene, spec) {
	const t = shared.trackers.get(scene) ?? new Tracker(scene);
	shared.trackers.set(scene, t);
	const v = {
		spec,
		full: true,
		/** full walks this visitor ran (tests read it: a quiet frame or an add must not add one) */
		walks: 0,
		/** Bring the visitor up to date: what entered since the last flush, or the whole scene once after creation / rescan() */
		sync() {
			t.flush();
			if (v.full) {
				v.full = false;
				v.walks++;
				t._walk(scene, spec);
			}
		},
		/** Show this visitor the whole scene again at the next sync (its own rules changed); it resets its own state first */
		rescan() {
			v.full = true;
		},
		/** Stop visiting; the scene stops being watched when no visitor is left */
		remove() {
			t.visitors.delete(v);
			if (!t.visitors.size && !t.roots.size && shared.trackers.get(scene) === t) shared.trackers.delete(scene);
		}
	};
	t.visitors.add(v);
	return v;
}
/**
* Call fn(obj) synchronously each time an object is added directly under scene (scene.add, engine.add, attach), from any code. The thing
* registry uses it so a plain three.js scene.add is adopted like engine.add. leave(obj), when given, runs each time one is taken off from
* directly under scene (scene.remove, removeFromParent, attach elsewhere). Returns { remove() }.
* @param {THREE.Object3D} scene @param {(o: THREE.Object3D) => void} fn @param {(o: THREE.Object3D) => void} [leave]
*/
function onSceneRoot(scene, fn, leave) {
	const t = shared.trackers.get(scene) ?? new Tracker(scene);
	shared.trackers.set(scene, t);
	t.roots.add(fn);
	if (leave) t.rootLeaves.add(leave);
	return { remove() {
		t.roots.delete(fn);
		if (leave) t.rootLeaves.delete(leave);
		if (!t.visitors.size && !t.roots.size && shared.trackers.get(scene) === t) shared.trackers.delete(scene);
	} };
}
/**
* Run fn, which moves o, with o counted as leaving before it and entering after it: every visitor's leave sees where it was, its enter where it is (a static
* prop moved through its handle redraws the GI cover at both places, render/giLayout.js _watchStatics). An object no watched scene has seen just runs fn.
* @param {THREE.Object3D} o @param {() => void} fn
*/
function reenter(o, fn) {
	const t = trackerOf(o);
	if (!t?.seen.has(o)) {
		fn();
		return;
	}
	t.left(o);
	try {
		fn();
	} finally {
		t.pending.add(o);
	}
}
useSceneVisitor(sceneVisitor);
// node_modules/threedog/render/staticGeometry.js
/** The nearest `userData.static` up the tree (true / false), or undefined when nobody said */
function staticFlag(object) {
	for (let o = object; o; o = o.parent) {
		const f = o.userData?.static;
		if (f !== void 0) return f === true;
	}
}
/** @param {any} object @returns {boolean} true for a plain mesh of the fixed built world */
function isStaticMesh(object) {
	if (!object.isMesh || object.isInstancedMesh || object.isBatchedMesh || object.isSkinnedMesh) return false;
	if (staticFlag(object) === false) return false;
	const m = object.material;
	if (Array.isArray(m)) return !m.some((x) => x?.alphaTest > 0);
	return !(m?.alphaTest > 0);
}
/**
* The renderables of a scene (mesh, line, points, sprite) sorted as they enter it: statics (isStaticMesh) and others. One set per scene, kept by a scene
* visitor (core/scene/sceneDelta.js), so a pass that draws only the static world (heightField.js drawStatic) or hides what a capture leaves out
* (probeCapture.js, probeVisibility.js) loops a flat set instead of walking the scene and testing every object: on a 31k-mesh town the walk was 5 ms of a
* cover pass and 70 ms of a capture step.
* Sorted when an object enters: a material swap re-enters it (sceneDelta), so its alphaTest is read again; `userData.static` or a material's alphaTest
* changed in place after the object entered counts from its next entry. Flags read per draw (visible, castShadow, transparent) stay with the caller.
* @param {any} scene @returns {{ statics: Set<any>, others: Set<any> }}
*/
function staticSets(scene) {
	let w = SETS.get(scene);
	if (!w) {
		const statics = /* @__PURE__ */ new Set(), others = /* @__PURE__ */ new Set();
		const view = sceneVisitor(scene, {
			enter: (o) => {
				if (o.isMesh || o.isLine || o.isPoints || o.isSprite) (isStaticMesh(o) ? statics : others).add(o);
			},
			leave: (o) => {
				statics.delete(o);
				others.delete(o);
			}
		});
		SETS.set(scene, w = {
			statics,
			others,
			view
		});
	}
	w.view.sync();
	return w;
}
/** scene -> its sorted renderables (staticSets) */
var SETS = /* @__PURE__ */ new WeakMap();
/**
* Engine-placed static content keeps its matrices: the root and every part get matrixAutoUpdate = false, their matrix composed once here. Why: three composes
* every matrixAutoUpdate object on every render of the scene, and a moved parent forces its whole subtree; on a 31k-mesh streamed town that was 14 ms of each
* scene render (the main view and every GI pass) and the frame median went 54 -> 42 ms with it off. The engine's scene keeps its own matrix too (Engine.js),
* so nothing above forces the subtree. The trade: a part written directly (mesh.position.x = 3) no longer moves; the content is the engine's (thing.set refuses
* engine-owned things) and changes at its source, and the dev watch (core/inspect/staticWatch.js) names a part written directly.
* Left as they are: a root marked userData.static = false or with clips (root.animations: a clip moves parts), and under it any subtree marked
* userData.static = false, skinned meshes and bones. Undone by thawContent when the root leaves the scene (a stream entry's object may be reused by the game).
* @param {any} root
*/
function freezeContent(root) {
	if (FROZEN.has(root) || staticFlag(root) === false || root.animations?.length) return;
	const held = [];
	const walk = (o) => {
		if (o.userData?.static === false || o.isSkinnedMesh || o.isBone) return;
		if (o.matrixAutoUpdate) {
			o.updateMatrix();
			o.matrixAutoUpdate = false;
			held.push(o);
		}
		for (const c of o.children) walk(c);
	};
	walk(root);
	FROZEN.set(root, held);
}
/** The root left the scene: its parts compose their matrices again @param {any} root */
function thawContent(root) {
	const held = FROZEN.get(root);
	if (!held) return;
	FROZEN.delete(root);
	for (const o of held) o.matrixAutoUpdate = true;
}
/** root -> the objects freezeContent turned off (the dev watch reads it) @type {Map<any, any[]>} */
var FROZEN = /* @__PURE__ */ new Map();
/**
* Samples the packed SH atlas and evaluates L2 irradiance for the given normal.
*
* The atlas stores the seven RGBA sub-volumes stacked along Z, each occupying
* `( nz + 2 )` slices: one padding slice (a copy of the nearest edge slice) at
* each end to prevent color bleeding when the hardware trilinear filter reads
* across a sub-volume boundary.
*
* @private
* @param {Texture3DNode} atlas - The atlas texture node.
* @param {Node<vec3>} uvw - The probe-grid sample coordinate (texel centers).
* @param {Node<vec3>} res - The probe resolution.
* @param {Node<vec3>} normal - The world-space normal.
* @return {Node<vec3>} The non-negative irradiance.
*/
function evaluateGridIrradiance(atlas, uvw, res, normal) {
	const nz = res.z;
	const paddedSlices = nz.add(2);
	const atlasDepth = paddedSlices.mul(7);
	const uvZBase = uvw.z.mul(nz).add(1);
	const slice = (t) => atlas.sample(vec3$2(uvw.xy, uvZBase.add(paddedSlices.mul(t)).div(atlasDepth)));
	const s0 = slice(0), s1 = slice(1), s2 = slice(2), s3 = slice(3);
	const s4 = slice(4), s5 = slice(5), s6 = slice(6);
	const sh = array([
		s0.xyz,
		vec3$2(s0.w, s1.xy),
		vec3$2(s1.zw, s2.x),
		s2.yzw,
		s3.xyz,
		vec3$2(s3.w, s4.xy),
		vec3$2(s4.zw, s5.x),
		s5.yzw,
		s6.xyz
	]);
	return getShIrradianceAt(normal, sh).max(vec3$2(0));
}
/**
* Evaluates the irradiance of a light probe grid at the given world-space position and normal.
*
* @private
* @param {LightProbeGrid} light - The light probe grid.
* @param {Node<vec3>} min - The minimum of the grid bounds.
* @param {Node<vec3>} max - The maximum of the grid bounds.
* @param {Node<vec3>} res - The probe resolution.
* @param {Node<float>} intensity - The intensity.
* @param {Node<vec3>} position - The world-space position.
* @param {Node<vec3>} normal - The world-space normal.
* @return {Node<vec3>} The irradiance.
*/
function getGridIrradiance(light, min, max, res, intensity, position, normal) {
	const range = max.sub(min);
	const spacing = range.div(res);
	const samplePos = position.add(normal.mul(spacing).mul(.5));
	const halfTexel = vec3$2(.5).div(res);
	const uvw = samplePos.sub(min).div(range).clamp(halfTexel, halfTexel.oneMinus());
	return evaluateGridIrradiance(texture3D(light.texture), uvw, res, normal).mul(intensity);
}
/**
* The light node that applies a {@link LightProbeGrid} to the scene. It samples
* the baked L2 spherical-harmonic atlas at the surface position and adds the
* resulting irradiance to the lighting context, so every standard node material
* picks up the grid automatically (same role as the WebGL `lights_fragment_begin`
* integration).
*
* @private
* @augments AnalyticLightNode
*/
var LightProbeGridNode = class extends AnalyticLightNode {
	static get type() {
		return "LightProbeGridNode";
	}
	constructor(light = null) {
		super(light);
		this._min = uniform(new Vector3());
		this._max = uniform(new Vector3());
		this._resolution = uniform(new Vector3());
		this._intensity = uniform(1).setGroup(renderGroup);
		this._priority = uniform(0).setGroup(renderGroup);
		this.updateType = NodeUpdateType.RENDER;
	}
	update() {
		const light = this.light;
		this._min.value.copy(light.boundingBox.min);
		this._max.value.copy(light.boundingBox.max);
		this._resolution.value.copy(light.resolution);
		this._intensity.value = light.intensity;
		this._priority.value = light.priority;
	}
	setup(builder) {
		const light = this.light;
		const min = this._min;
		const max = this._max;
		const res = this._resolution;
		const spacing = max.sub(min).div(res);
		const samplePos = positionWorld.add(normalWorld.mul(spacing).mul(.5));
		const margin = spacing.mul(.01);
		const inside = samplePos.greaterThanEqual(min.sub(margin)).all().and(samplePos.lessThanEqual(max.add(margin)).all());
		builder.context.lightProbeIrradiance ||= vec3$2().toVar("lightProbeIrradiance");
		builder.context.lightProbePriority ||= INFINITY.negate().toVar("lightProbePriority");
		const prioritized = this._priority.greaterThanEqual(builder.context.lightProbePriority);
		If(inside.and(prioritized), () => {
			const irradiance = getGridIrradiance(light, min, max, res, this._intensity, positionWorld, normalWorld).toConst();
			builder.context.lightProbeIrradiance.assign(irradiance);
			builder.context.lightProbePriority.assign(this._priority);
		});
	}
};
// node_modules/three/examples/jsm/lighting/LightProbeGridUtils.js
var _casterBox = /*@__PURE__*/ new Box3();
var _casterSphere = /*@__PURE__*/ new Sphere();
var _sunDirection = /*@__PURE__*/ new Vector3();
var _bakeLights = /*@__PURE__*/ new WeakMap();
/**
* Replaces every visible, shadow-casting `SunLight` in the scene with a
* directional light fitted to the shadow casters. SunLight shadow cascades are
* fitted to the active camera every render, which the frozen shadow maps of a
* bake cannot provide.
*
* @param {Scene} scene - The scene to bake.
* @return {?Array<Object>} The replacements to pass to {@link restoreSunLights}, or `null` if the scene has no such lights.
*/
function replaceSunLights(scene) {
	const sunLights = [];
	scene.traverse((object) => {
		if (object.isSunLight === true && object.visible === true && object.castShadow === true) sunLights.push(object);
	});
	if (sunLights.length === 0) return null;
	_casterBox.makeEmpty();
	scene.traverse((object) => {
		if (object.isMesh === true && object.castShadow === true) _casterBox.expandByObject(object);
	});
	_casterBox.getBoundingSphere(_casterSphere);
	const center = _casterSphere.center;
	const radius = Math.max(_casterSphere.radius, 1);
	const replacements = [];
	for (const sunLight of sunLights) {
		let bakeLight = _bakeLights.get(sunLight);
		if (bakeLight === void 0) {
			bakeLight = new DirectionalLight();
			bakeLight.castShadow = true;
			_bakeLights.set(sunLight, bakeLight);
		}
		bakeLight.color.copy(sunLight.color);
		bakeLight.intensity = sunLight.intensity;
		bakeLight.shadow.mapSize.copy(sunLight.shadow.mapSize);
		const shadowCamera = bakeLight.shadow.camera;
		shadowCamera.left = -radius;
		shadowCamera.right = radius;
		shadowCamera.top = radius;
		shadowCamera.bottom = -radius;
		shadowCamera.near = radius * .5;
		shadowCamera.far = radius * 3.5;
		shadowCamera.updateProjectionMatrix();
		_sunDirection.setFromMatrixPosition(sunLight.matrixWorld).normalize();
		bakeLight.target.position.copy(center);
		bakeLight.position.copy(center).addScaledVector(_sunDirection, radius * 2);
		scene.add(bakeLight, bakeLight.target);
		bakeLight.target.updateMatrixWorld();
		bakeLight.updateMatrixWorld();
		sunLight.visible = false;
		replacements.push({
			sunLight,
			bakeLight
		});
	}
	return replacements;
}
/**
* Restores the sun lights replaced by {@link replaceSunLights}.
*
* @param {Scene} scene - The baked scene.
* @param {Array<Object>} replacements - The replacements to undo.
*/
function restoreSunLights(scene, replacements) {
	for (const { sunLight, bakeLight } of replacements) {
		scene.remove(bakeLight, bakeLight.target);
		sunLight.visible = true;
	}
}
// node_modules/three/examples/jsm/lighting/LightProbeGrid.js
var PROBES_PER_BATCH = 8;
var FACE_BLOCKS = 4;
var FACE_FORWARD$1 = [
	[
		1,
		0,
		0
	],
	[
		-1,
		0,
		0
	],
	[
		0,
		1,
		0
	],
	[
		0,
		-1,
		0
	],
	[
		0,
		0,
		1
	],
	[
		0,
		0,
		-1
	]
];
var FACE_RIGHT$1 = [
	[
		0,
		0,
		1
	],
	[
		0,
		0,
		-1
	],
	[
		-1,
		0,
		0
	],
	[
		-1,
		0,
		0
	],
	[
		-1,
		0,
		0
	],
	[
		1,
		0,
		0
	]
];
var FACE_UP$1 = [
	[
		0,
		1,
		0
	],
	[
		0,
		1,
		0
	],
	[
		0,
		0,
		-1
	],
	[
		0,
		0,
		1
	],
	[
		0,
		1,
		0
	],
	[
		0,
		1,
		0
	]
];
var _quad = /*@__PURE__*/ new QuadMesh();
var _position = /*@__PURE__*/ new Vector3();
var _target = /*@__PURE__*/ new Vector3();
var _size = /*@__PURE__*/ new Vector3();
var _copyRegion = /*@__PURE__*/ new Box3();
var _shMaterial = null;
var _shFaceSize = -1;
var _faceNode = null;
var _batchNode = null;
var _batchStartUniform = null;
var _resolutionUniform = null;
var _sliceZUniform = null;
var _repackMaterials = null;
var _faceTarget = null;
var _faceSize = -1;
var _batchTarget = null;
var _batchProbes = -1;
var _captureCamera = null;
/**
* Returns the output node for the spherical-harmonic projection pass. Each
* fragment of a batch row integrates one SH coefficient over one row block of a
* captured cube face, weighting every texel by its exact solid angle. Columns are ordered
* `( coefficient * 6 + face ) * FACE_BLOCKS + block`; the repack pass sums them.
*
* @private
* @param {Node} faces - The face atlas texture node.
* @param {number} size - The face resolution.
* @param {Node<int>} batchStart - The probe index of the first batch row.
* @return {Node<vec4>} The projected coefficient for one face.
*/
function projectSHNode(faces, size, batchStart) {
	return Fn$1(() => {
		const column = int(screenCoordinate.x);
		const block = column.mod(FACE_BLOCKS);
		const coefIndex = column.div(24).toVar();
		const face = column.div(FACE_BLOCKS).mod(6).toVar();
		const slot = int(screenCoordinate.y).sub(batchStart);
		const rows = size / FACE_BLOCKS;
		const rowStart = block.mul(rows).toVar();
		const forward = array(FACE_FORWARD$1.map((v) => vec3$2(...v))).element(face).toVar();
		const right = array(FACE_RIGHT$1.map((v) => vec3$2(...v))).element(face).toVar();
		const up = array(FACE_UP$1.map((v) => vec3$2(...v))).element(face).toVar();
		const origin = ivec2(face.mul(size), slot.mul(size).add(rowStart)).toVar();
		const texelSize = 2 / size;
		const accum = vec3$2(0).toVar();
		const area = (x, y) => atan(x.mul(y).div(x.mul(x).add(y.mul(y)).add(1).sqrt()));
		Loop(size, rows, ({ i, j }) => {
			const x0 = float(i).mul(texelSize).sub(1);
			const x1 = x0.add(texelSize);
			const y0 = float(1).sub(float(j.add(rowStart)).mul(texelSize));
			const y1 = y0.sub(texelSize);
			const solidAngle = area(x0, y0).sub(area(x0, y1)).sub(area(x1, y0)).add(area(x1, y1)).abs();
			const x = x0.add(texelSize * .5);
			const y = y0.sub(texelSize * .5);
			const dir = forward.add(right.mul(x)).add(up.mul(y)).normalize().toVar();
			const radiance = faces.load(origin.add(ivec2(i, j))).rgb;
			const dx = dir.x, dy = dir.y, dz = dir.z;
			const basis = array([
				float(.282095),
				dy.mul(.488603),
				dz.mul(.488603),
				dx.mul(.488603),
				dx.mul(dy).mul(1.092548),
				dy.mul(dz).mul(1.092548),
				dz.mul(dz).mul(3).sub(1).mul(.315392),
				dx.mul(dz).mul(1.092548),
				dx.mul(dx).sub(dy.mul(dy)).mul(.546274)
			]).element(coefIndex);
			accum.addAssign(radiance.mul(basis.mul(solidAngle)));
		});
		return vec4(accum, 1);
	})();
}
/**
* Returns the repack output node for one of the seven SH textures. It sums the
* per-face projections of the 9 coefficients from the batch texture for the
* probe at the current texel and packs the four floats stored by this texture
* index.
*
* @private
* @param {Node} batch - The batch texture node holding projected coefficients.
* @param {number} textureIndex - The output texture index (0–6).
* @param {Node<vec3>} resolution - The probe grid resolution uniform.
* @param {Node<int>} sliceZ - The current Z slice being written.
* @return {Node<vec4>} The packed texel.
*/
function repackNode$1(batch, textureIndex, resolution, sliceZ) {
	return Fn$1(() => {
		const ix = int(screenCoordinate.x);
		const iy = int(screenCoordinate.y);
		const nx = int(resolution.x);
		const nz = int(resolution.z);
		const probeIndex = ix.add(sliceZ.mul(nx)).add(iy.mul(nx).mul(nz)).toVar();
		const [c0, c1, c2, c3, c4, c5, c6, c7, c8] = [
			0,
			1,
			2,
			3,
			4,
			5,
			6,
			7,
			8
		].map((c) => {
			let sum = batch.load(ivec2(c * 6 * FACE_BLOCKS, probeIndex));
			for (let k = 1; k < 24; k++) sum = sum.add(batch.load(ivec2(c * 6 * FACE_BLOCKS + k, probeIndex)));
			return sum;
		});
		let packed;
		switch (textureIndex) {
			case 0:
				packed = vec4(c0.xyz, c1.x);
				break;
			case 1:
				packed = vec4(c1.yz, c2.xy);
				break;
			case 2:
				packed = vec4(c2.z, c3.xyz);
				break;
			case 3:
				packed = vec4(c4.xyz, c5.x);
				break;
			case 4:
				packed = vec4(c5.yz, c6.xy);
				break;
			case 5:
				packed = vec4(c6.z, c7.xyz);
				break;
			default: packed = vec4(c8.xyz, 0);
		}
		return packed;
	})();
}
/**
* Lazily creates the shared capture camera: six 90° sub-cameras per batch slot.
*
* @private
* @param {number} near - Capture near plane.
* @param {number} far - Capture far plane.
*/
function ensureCaptureCamera(near, far) {
	if (_captureCamera === null) {
		const cameras = [];
		for (let i = 0; i < 48; i++) {
			const camera = new PerspectiveCamera(90, 1, near, far);
			camera.viewport = new Vector4();
			camera.up.fromArray(FACE_UP$1[i % 6]);
			cameras.push(camera);
		}
		_captureCamera = new ArrayCamera(cameras);
		_captureCamera.perCameraFrustumCulled = true;
	}
	for (const camera of _captureCamera.cameras) if (camera.near !== near || camera.far !== far) {
		camera.near = near;
		camera.far = far;
		camera.updateProjectionMatrix();
	}
}
/**
* Lazily pools the shared face atlas and batch render targets, recreating them
* only when their dimensions change. Each capture sub-camera renders into its
* own tile of the face atlas.
*
* @private
* @param {number} cubemapSize - Resolution of each cubemap face.
* @param {number} totalProbes - Number of probes (batch target height).
*/
function ensureBakeTargets(cubemapSize, totalProbes) {
	if (_faceTarget === null || _faceSize !== cubemapSize) {
		if (_faceTarget !== null) _faceTarget.dispose();
		_faceTarget = new RenderTarget(6 * cubemapSize, PROBES_PER_BATCH * cubemapSize, {
			type: HalfFloatType,
			minFilter: NearestFilter,
			magFilter: NearestFilter,
			generateMipmaps: false
		});
		_captureCamera.cameras.forEach((camera, i) => {
			camera.viewport.set(i % 6 * cubemapSize, Math.floor(i / 6) * cubemapSize, cubemapSize, cubemapSize);
		});
		_faceSize = cubemapSize;
	}
	if (_batchTarget === null || _batchProbes !== totalProbes) {
		if (_batchTarget !== null) _batchTarget.dispose();
		_batchTarget = new RenderTarget(216, totalProbes, {
			type: FloatType,
			format: RGBAFormat,
			minFilter: NearestFilter,
			magFilter: NearestFilter,
			depthBuffer: false
		});
		_batchProbes = totalProbes;
	}
}
/**
* Lazily builds the shared bake materials and rebinds them to the current
* face/batch textures. The SH projection material is rebuilt only when the
* face size changes; the repack materials are static.
*
* @private
* @param {number} cubemapSize - Resolution of each cubemap face.
* @param {Texture} faceMap - The current face atlas texture.
* @param {Texture} batchMap - The current batch render target texture.
*/
function ensureBakeMaterials(cubemapSize, faceMap, batchMap) {
	if (_repackMaterials === null) {
		_faceNode = texture(faceMap);
		_batchNode = texture(batchMap);
		_batchStartUniform = uniform(0, "int");
		_resolutionUniform = uniform(new Vector3());
		_sliceZUniform = uniform(0, "int");
		_repackMaterials = [];
		for (let t = 0; t < 7; t++) {
			const material = new NodeMaterial();
			material.outputNode = repackNode$1(_batchNode, t, _resolutionUniform, _sliceZUniform);
			material.depthTest = false;
			material.depthWrite = false;
			_repackMaterials.push(material);
		}
	} else {
		_faceNode.value = faceMap;
		_batchNode.value = batchMap;
	}
	if (_shMaterial === null || _shFaceSize !== cubemapSize) {
		if (_shMaterial !== null) _shMaterial.dispose();
		_shMaterial = new NodeMaterial();
		_shMaterial.outputNode = projectSHNode(_faceNode, cubemapSize, _batchStartUniform);
		_shMaterial.depthTest = false;
		_shMaterial.depthWrite = false;
		_shFaceSize = cubemapSize;
	}
}
/**
* A 3D grid of L2 Spherical Harmonic irradiance probes that provides
* position-dependent diffuse global illumination.
*
* This is the {@link WebGPURenderer} version of `LightProbeGrid`. The grid is a
* {@link Light}, so adding it to the scene applies its baked irradiance to every
* lit node material automatically. When using {@link WebGLRenderer}, import the
* grid from `LightProbeGridWebGL.js` instead.
*
* The baked data is stored in a single RGBA `RenderTarget3D` atlas that packs
* the nine L2 SH coefficients into seven sub-volumes stacked along Z. Baking is
* fully GPU-resident: cubemap rendering, SH projection, and texture packing all
* happen on the GPU with zero CPU readback.
*
* @augments Light
* @three_import import { LightProbeGrid } from 'three/addons/lighting/LightProbeGrid.js';
*/
var LightProbeGrid = class LightProbeGrid extends Light {
	/**
	* Constructs a new irradiance probe grid.
	*
	* The volume is centered at the object's position. It is split into one cell
	* per probe, with each probe at the center of its cell, so the probes sit half
	* a cell inside the volume.
	*
	* @param {number} [width=1] - Full width of the volume along X.
	* @param {number} [height=1] - Full height of the volume along Y.
	* @param {number} [depth=1] - Full depth of the volume along Z.
	* @param {number} [widthProbes] - Number of probes along X. Defaults to `Math.max( 1, Math.round( width ) )`.
	* @param {number} [heightProbes] - Number of probes along Y. Defaults to `Math.max( 1, Math.round( height ) )`.
	* @param {number} [depthProbes] - Number of probes along Z. Defaults to `Math.max( 1, Math.round( depth ) )`.
	*/
	constructor(width = 1, height = 1, depth = 1, widthProbes, heightProbes, depthProbes) {
		super(0xffffff, 1);
		/**
		* This flag can be used for type testing.
		*
		* @type {boolean}
		* @readonly
		* @default true
		*/
		this.isLightProbeGrid = true;
		this.type = "LightProbeGrid";
		/**
		* The full width of the volume along X.
		*
		* @type {number}
		*/
		this.width = width;
		/**
		* The full height of the volume along Y.
		*
		* @type {number}
		*/
		this.height = height;
		/**
		* The full depth of the volume along Z.
		*
		* @type {number}
		*/
		this.depth = depth;
		/**
		* The number of probes along each axis.
		*
		* @type {Vector3}
		*/
		this.resolution = new Vector3(widthProbes !== void 0 ? widthProbes : Math.max(1, Math.round(width)), heightProbes !== void 0 ? heightProbes : Math.max(1, Math.round(height)), depthProbes !== void 0 ? depthProbes : Math.max(1, Math.round(depth)));
		/**
		* The world-space bounding box for the grid. This is the volume the grid
		* lights, with the probes half a cell inside it. Updated automatically
		* by {@link LightProbeGrid#bake}.
		*
		* @type {Box3}
		*/
		this.boundingBox = new Box3();
		/**
		* Where grids overlap, the grid with the highest priority lights the
		* fragment. On ties, the most recently created grid wins.
		*
		* @type {number}
		* @default 0
		*/
		this.priority = 0;
		/**
		* The single RGBA atlas 3D texture storing all seven packed SH
		* sub-volumes stacked along Z.
		*
		* @type {?Data3DTexture}
		*/
		this.texture = null;
		/**
		* Internal render target for GPU-resident baking.
		*
		* @private
		* @type {?RenderTarget3D}
		* @default null
		*/
		this._renderTarget = null;
		this._bounceGrid = null;
		this._bouncePass = -1;
		this.updateBoundingBox();
		this._ensureTextures();
	}
	/**
	* Returns the world-space position of the probe at grid indices (ix, iy, iz).
	*
	* @param {number} ix - X index.
	* @param {number} iy - Y index.
	* @param {number} iz - Z index.
	* @param {Vector3} target - The target vector.
	* @return {Vector3} The world-space position.
	*/
	getProbePosition(ix, iy, iz, target) {
		const pos = this.position;
		const res = this.resolution;
		const w = this.width, h = this.height, d = this.depth;
		target.set(pos.x - w / 2 + (ix + .5) * w / res.x, pos.y - h / 2 + (iy + .5) * h / res.y, pos.z - d / 2 + (iz + .5) * d / res.z);
		return target;
	}
	/**
	* Updates the world-space bounding box from the current position and size.
	*/
	updateBoundingBox() {
		_size.set(this.width, this.height, this.depth);
		this.boundingBox.setFromCenterAndSize(this.position, _size);
	}
	/**
	* Bakes probes by rendering cubemaps at each probe position and
	* projecting to L2 SH. Optionally iterates additional passes to capture
	* indirect bounces: each extra pass samples the previous pass's data as
	* indirect light, accumulating one bounce per extra pass.
	*
	* Use `start` and `count` to bake a range and publish its cells immediately.
	* Indices advance along X, then Z, then Y, filling horizontal layers from bottom
	* to top. For incremental indirect bounces, finish the whole grid for `pass: 0`,
	* then repeat with `pass: 1`, etc. Start each pass at index 0 to snapshot the
	* previous pass before updating its cells.
	*
	* Shadow-casting instances of `SunLight` are temporarily replaced with
	* equivalent directional lights, since their view-fitted shadow cascades
	* cannot be frozen across probe renders.
	*
	* @param {WebGPURenderer} renderer - The renderer.
	* @param {Scene} scene - The scene to render.
	* @param {Object} [options] - Bake options.
	* @param {number} [options.cubemapSize=8] - Resolution of each cubemap face. Must be a multiple of 4.
	* @param {number} [options.near=0.1] - Near plane for the cube camera.
	* @param {number} [options.far=100] - Far plane for the cube camera.
	* @param {number} [options.bounces=0] - Additional bounce passes. Only available when baking the whole grid.
	* @param {number} [options.start=0] - Index of the first probe to bake.
	* @param {number} [options.count] - Number of probes to bake. Defaults to the remaining probes.
	* @param {number} [options.pass=0] - Starting pass. Zero captures direct light; later passes sample the previous pass. Ranged calls require `bounces: 0`.
	*/
	bake(renderer, scene, options = {}) {
		if (renderer.isWebGPURenderer !== true) throw new Error("THREE.LightProbeGrid: .bake() requires a WebGPURenderer. For WebGLRenderer, use LightProbeGridWebGL.");
		if (renderer.initialized === false) throw new Error("THREE.LightProbeGrid: .bake() called before the renderer is initialized. Use \"await renderer.init();\" first.");
		const res = this.resolution;
		const totalProbes = res.x * res.y * res.z;
		const { cubemapSize = 8, near = .1, far = 100, bounces = 0, start = 0, count = totalProbes - start, pass: firstPass = 0 } = options;
		const end = start + count;
		if (!Number.isInteger(start) || !Number.isInteger(count) || start < 0 || count < 0 || end > totalProbes) throw new RangeError("THREE.LightProbeGrid: Invalid probe range.");
		if (!Number.isInteger(firstPass) || firstPass < 0 || !Number.isInteger(bounces) || bounces < 0) throw new RangeError("THREE.LightProbeGrid: Pass and bounce counts must be non-negative integers.");
		if (bounces > 0 && count !== totalProbes) throw new RangeError("THREE.LightProbeGrid: For ranged baking, use pass instead of bounces.");
		if (count === 0) return;
		if (firstPass > 0 && start > 0 && this._bouncePass !== firstPass) throw new Error("THREE.LightProbeGrid: Start each indirect pass at probe 0.");
		this._ensureTextures();
		this.updateBoundingBox();
		ensureCaptureCamera(near, far);
		ensureBakeTargets(cubemapSize, totalProbes);
		ensureBakeMaterials(cubemapSize, _faceTarget.texture, _batchTarget.texture);
		_resolutionUniform.value.copy(res);
		const currentRenderTarget = renderer.getRenderTarget();
		const currentActiveCubeFace = renderer.getActiveCubeFace();
		const currentActiveMipmapLevel = renderer.getActiveMipmapLevel();
		const currentAutoClear = renderer.autoClear;
		const currentXrEnabled = renderer.xr.enabled;
		const currentInspectorEnabled = renderer.inspector.enabled;
		const currentMatrixWorldAutoUpdate = scene.matrixWorldAutoUpdate;
		const currentVisible = this.visible;
		const renderTarget = this._renderTarget;
		const currentViewport = renderTarget.viewport.clone();
		const shadowStates = [];
		let replacedSunLights = null;
		try {
			renderer.inspector.enabled = false;
			renderer.xr.enabled = false;
			this.visible = false;
			if (currentMatrixWorldAutoUpdate === true) {
				scene.updateMatrixWorld(true);
				scene.matrixWorldAutoUpdate = false;
			}
			replacedSunLights = replaceSunLights(scene);
			scene.traverse((object) => {
				if (object.isLight && object.castShadow && object.shadow) {
					const shadow = object.shadow;
					shadowStates.push({
						shadow,
						autoUpdate: shadow.autoUpdate
					});
					shadow.autoUpdate = false;
					shadow.needsUpdate = true;
				}
			});
			for (let pass = firstPass; pass <= firstPass + bounces; pass++) {
				this._updateBounceGrid(renderer, scene, pass, start);
				this._captureProbes(renderer, scene, start, end);
				this._repackProbes(renderer, start, end);
			}
		} finally {
			renderTarget.viewport.copy(currentViewport);
			renderer.setRenderTarget(currentRenderTarget, currentActiveCubeFace, currentActiveMipmapLevel);
			renderer.autoClear = currentAutoClear;
			renderer.xr.enabled = currentXrEnabled;
			scene.matrixWorldAutoUpdate = currentMatrixWorldAutoUpdate;
			for (const { shadow, autoUpdate } of shadowStates) shadow.autoUpdate = autoUpdate;
			if (replacedSunLights !== null) restoreSunLights(scene, replacedSunLights);
			this.visible = currentVisible;
			if (this._bounceGrid !== null) this._bounceGrid.removeFromParent();
			renderer.inspector.enabled = currentInspectorEnabled;
		}
	}
	/**
	* Snapshots each indirect pass before its first range overwrites the live atlas.
	* A separate light keeps the capture and main-view texture bindings stable.
	*
	* @private
	* @param {WebGPURenderer} renderer - The renderer.
	* @param {Scene} scene - The scene to capture.
	* @param {number} pass - The bounce pass.
	* @param {number} start - The first probe index.
	*/
	_updateBounceGrid(renderer, scene, pass, start) {
		if (this._bounceGrid === null) {
			const res = this.resolution;
			this._bounceGrid = new LightProbeGrid(this.width, this.height, this.depth, res.x, res.y, res.z);
		}
		if (pass === 0) {
			if (start === 0) this._bouncePass = -1;
		} else if (start === 0) {
			const renderTarget = this._renderTarget;
			_copyRegion.min.set(0, 0, 0);
			_copyRegion.max.set(renderTarget.width, renderTarget.height, renderTarget.depth);
			renderer.copyTextureToTexture(renderTarget.texture, this._bounceGrid.texture, _copyRegion);
			this._bouncePass = pass;
		}
		const bounceGrid = this._bounceGrid;
		bounceGrid.boundingBox.copy(this.boundingBox);
		bounceGrid.intensity = pass === 0 ? 0 : this.intensity;
		bounceGrid.priority = this.priority;
		scene.add(bounceGrid);
	}
	/**
	* Captures the cube faces of probe batches in single passes and projects
	* their SH coefficients into the batch target, one row per probe in bake order.
	*
	* @private
	* @param {WebGPURenderer} renderer - The renderer.
	* @param {Scene} scene - The scene to capture.
	* @param {number} start - The first probe index.
	* @param {number} end - The exclusive end probe index.
	*/
	_captureProbes(renderer, scene, start, end) {
		const { x: nx, z: nz } = this.resolution;
		const probesPerLayer = nx * nz;
		const cameras = _captureCamera.cameras;
		for (let batchStart = start; batchStart < end; batchStart += PROBES_PER_BATCH) {
			const batchCount = Math.min(PROBES_PER_BATCH, end - batchStart);
			for (let slot = 0; slot < PROBES_PER_BATCH; slot++) {
				const probeIndex = batchStart + slot;
				if (slot < batchCount) {
					const ix = probeIndex % nx;
					const iy = Math.floor(probeIndex / probesPerLayer);
					const iz = Math.floor(probeIndex / nx) % nz;
					this.getProbePosition(ix, iy, iz, _position);
				}
				for (let face = 0; face < 6; face++) {
					const camera = cameras[slot * 6 + face];
					if (slot < batchCount) {
						camera.layers.set(0);
						camera.position.copy(_position);
						camera.lookAt(_target.fromArray(FACE_FORWARD$1[face]).add(_position));
						camera.updateMatrixWorld();
					} else camera.layers.disableAll();
				}
			}
			renderer.autoClear = true;
			renderer.setRenderTarget(_faceTarget);
			renderer.render(scene, _captureCamera);
			renderer.autoClear = false;
			_batchStartUniform.value = batchStart;
			_batchTarget.viewport.set(0, batchStart, 216, batchCount);
			renderer.setRenderTarget(_batchTarget);
			_quad.material = _shMaterial;
			_quad.render(renderer);
		}
	}
	/**
	* Packs a probe range into the live atlas, including its boundary padding.
	*
	* @private
	* @param {WebGPURenderer} renderer - The renderer.
	* @param {number} start - The first probe index.
	* @param {number} end - The exclusive end probe index.
	*/
	_repackProbes(renderer, start, end) {
		const { x: nx, y: ny, z: nz } = this.resolution;
		const probesPerLayer = nx * nz;
		const startY = Math.floor(start / probesPerLayer);
		const endY = Math.floor(end / probesPerLayer);
		const paddedSlices = nz + 2;
		const renderTarget = this._renderTarget;
		for (let iz = 0; iz < nz; iz++) {
			const sliceStart = startY * nx + MathUtils.clamp(start % probesPerLayer - iz * nx, 0, nx);
			const sliceEnd = endY * nx + MathUtils.clamp(end % probesPerLayer - iz * nx, 0, nx);
			for (let probeIndex = sliceStart; probeIndex < sliceEnd;) {
				const ix = probeIndex % nx;
				const iy = Math.floor(probeIndex / nx);
				const width = Math.min(nx - ix, sliceEnd - probeIndex);
				let height = 1;
				if (width === nx) height = Math.min(ny - iy, Math.floor((sliceEnd - probeIndex) / nx));
				renderTarget.viewport.set(ix, iy, width, height);
				_sliceZUniform.value = iz;
				for (let t = 0; t < 7; t++) {
					_quad.material = _repackMaterials[t];
					const base = t * paddedSlices;
					renderer.setRenderTarget(renderTarget, base + 1 + iz);
					_quad.render(renderer);
					if (iz === 0) {
						renderer.setRenderTarget(renderTarget, base);
						_quad.render(renderer);
					}
					if (iz === nz - 1) {
						renderer.setRenderTarget(renderTarget, base + 1 + nz);
						_quad.render(renderer);
					}
				}
				probeIndex += width * height;
			}
		}
	}
	/**
	* Ensures the atlas 3D texture exists with the correct dimensions.
	*
	* @private
	*/
	_ensureTextures() {
		if (this._renderTarget !== null) return;
		const res = this.resolution;
		const nx = res.x, ny = res.y;
		const atlasDepth = 7 * (res.z + 2);
		this._renderTarget = new RenderTarget3D(nx, ny, atlasDepth, {
			type: HalfFloatType,
			format: RGBAFormat,
			minFilter: LinearFilter,
			magFilter: LinearFilter,
			generateMipmaps: false,
			depthBuffer: false
		});
		this.texture = this._renderTarget.texture;
	}
	/**
	* Frees GPU resources.
	*/
	dispose() {
		if (this._bounceGrid !== null) {
			this._bounceGrid.dispose();
			this._bounceGrid = null;
			this._bouncePass = -1;
		}
		if (this._renderTarget !== null) {
			this._renderTarget.dispose();
			this._renderTarget = null;
			this.texture = null;
		}
		super.dispose();
	}
};
LightProbeGrid.registerNode(LightProbeGridNode);
// node_modules/threedog/core/base/mulberry32.js
/**
* Advance r.state by one mulberry32 step and return the next number in [0, 1); allocates nothing.
* @param {{ state: number }} r
* @returns {number}
* @internal
*/
function mulberry32(r) {
	const s = r.state = r.state + 0x6d2b79f5 | 0;
	let t = Math.imul(s ^ s >>> 15, 1 | s);
	t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
	return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
/** Cube face basis (same as three LightProbeGrid.js FACE_*): camera looks along forward, screen x is right, y is up; projection and visibility use it to turn texels back into directions, rows top to bottom */
var FACE_FORWARD = [
	[
		1,
		0,
		0
	],
	[
		-1,
		0,
		0
	],
	[
		0,
		1,
		0
	],
	[
		0,
		-1,
		0
	],
	[
		0,
		0,
		1
	],
	[
		0,
		0,
		-1
	]
];
var FACE_RIGHT = [
	[
		0,
		0,
		1
	],
	[
		0,
		0,
		-1
	],
	[
		-1,
		0,
		0
	],
	[
		-1,
		0,
		0
	],
	[
		-1,
		0,
		0
	],
	[
		1,
		0,
		0
	]
];
var FACE_UP = [
	[
		0,
		1,
		0
	],
	[
		0,
		1,
		0
	],
	[
		0,
		0,
		-1
	],
	[
		0,
		0,
		1
	],
	[
		0,
		1,
		0
	],
	[
		0,
		1,
		0
	]
];
var BLOCKS = 4;
var COLS = 216;
var ATLAS$1 = 7;
var PAD = 1;
var MAX_P = 16;
var SHIFT = .0013;
/** 32-bit integer mixer (splitmix32 / murmur3 finalizer style): uses only Math.imul and shifts, bit-identical across JS engines */
function mix32(x) {
	x = Math.imul(x ^ x >>> 16, 569420461);
	x = Math.imul(x ^ x >>> 15, 0x735a2d97);
	return (x ^ x >>> 15) >>> 0;
}
/**
* Rotation for a probe's k-th capture: determined by the key (integer world probe coordinates cx, cy, cz, level, pass index k, seed), independent of bake order and slot; probes on a face shared by neighbouring bricks get the same one.
* Rejection sampling a point inside the unit ball in [−1, 1]⁴ then normalising = uniform on SO(3) (Haar); uses only integer ops and + − × ÷ √ (IEEE 754 correctly rounded), so Node, browser and native are bit-identical,
* hence no sin / cos (the Shoemake formula needs them, and transcendental functions are not guaranteed equal across engines). k = 0 is random too: alignment is the worst case.
* @param {number} cx @param {number} cy @param {number} cz may be negative @param {number} level @param {number} k @param {number} seed
* @param {number[] | Float64Array} [out] 9 numbers, column-major (like THREE.Matrix3.elements)
*/
function captureRotation(cx, cy, cz, level, k, seed, out = new Array(9)) {
	let h = mix32(seed >>> 0);
	for (const v of [
		cx,
		cy,
		cz,
		level,
		k
	]) h = mix32(Math.imul(h, 31) + (v >>> 0) + 0x9e3779b9 | 0);
	const r = { state: h | 0 };
	let a, b, c, d, q2;
	do {
		a = 2 * mulberry32(r) - 1;
		b = 2 * mulberry32(r) - 1;
		c = 2 * mulberry32(r) - 1;
		d = 2 * mulberry32(r) - 1;
		q2 = a * a + b * b + c * c + d * d;
	} while (q2 > 1 || q2 < 1e-4);
	const n = Math.sqrt(q2), w = a / n, x = b / n, y = c / n, z = d / n;
	out[0] = 1 - 2 * (y * y + z * z);
	out[3] = 2 * (x * y - w * z);
	out[6] = 2 * (x * z + w * y);
	out[1] = 2 * (x * y + w * z);
	out[4] = 1 - 2 * (x * x + z * z);
	out[7] = 2 * (y * z - w * x);
	out[2] = 2 * (x * z - w * y);
	out[5] = 2 * (y * z + w * x);
	out[8] = 1 - 2 * (x * x + y * y);
	return out;
}
/**
* ArrayCamera of 8 x 6 90° sub-cameras (same layout as three bake: face f of slot slot is camera slot·6 + f); matrices are written directly by placeCameras and not reset from position / quaternion before rendering.
* @param {number} near @param {number} far @returns {THREE.ArrayCamera}
*/
function makeCaptureCameras(near, far) {
	const cams = [];
	for (let i = 0; i < 48; i++) {
		const c = new PerspectiveCamera(90, 1, near, far);
		c.viewport = new Vector4();
		c.matrixAutoUpdate = false;
		c.matrixWorldAutoUpdate = false;
		cams.push(c);
	}
	const arr = new ArrayCamera(cams);
	arr.perCameraFrustumCulled = true;
	return arr;
}
/** near/far planes of the camera array (projection recomputed only on change) @param {THREE.ArrayCamera} arr @param {number} near @param {number} far */
function setCaptureRange(arr, near, far) {
	for (const c of arr.cameras) if (c.near !== near || c.far !== far) {
		c.near = near;
		c.far = far;
		c.updateProjectionMatrix();
	}
}
var FACE_BASIS = FACE_FORWARD.map((f, i) => new Matrix4().makeBasis(new Vector3(...FACE_RIGHT[i]), new Vector3(...FACE_UP[i]), new Vector3(...f).negate()));
var _p = new Vector3();
var _r = new Matrix4();
var _m3 = new Matrix3();
var _rot = new Array(9);
/**
* Place the cameras of the first n slots: matrixWorld = T(probe position) · R(probe) · F(face), also writing matrixWorldInverse; other slots draw nothing (camera count is fixed, so the pipeline is unchanged).
* Viewport: face f of slot slot is at (f·size, (row0 + slot)·size), like three's _faceTarget (visibility puts several batches in one target, offset by row0);
* when row0 is a function, slot slot is at row row0(slot) (when visibility redraws only moved probes, each probe draws back into its own row).
* @param {THREE.ArrayCamera} arr @param {number} n @param {(slot: number, out: THREE.Vector3) => void} position
* @param {((slot: number, out: number[]) => void) | null} rotation writes 9 numbers (column-major); null = identity rotation @param {number} size @param {number | ((slot: number) => number)} [row0]
*/
function placeCameras(arr, n, position, rotation, size, row0 = 0) {
	for (let slot = 0; slot < 8; slot++) {
		if (slot < n) {
			position(slot, _p);
			if (rotation) {
				rotation(slot, _rot);
				_r.setFromMatrix3(_m3.fromArray(_rot));
			} else _r.identity();
		}
		for (let f = 0; f < 6; f++) {
			const c = arr.cameras[slot * 6 + f];
			if (slot >= n) {
				c.layers.disableAll();
				continue;
			}
			c.layers.set(0);
			c.matrixWorld.multiplyMatrices(_r, FACE_BASIS[f]).setPosition(_p);
			c.matrixWorldInverse.copy(c.matrixWorld).invert();
			c.matrixWorld.decompose(c.position, c.quaternion, c.scale);
			c.viewport.set(f * size, (typeof row0 === "function" ? row0(slot) : row0 + slot) * size, size, size);
		}
	}
}
/** Projection resolution P for render resolution S: ≤ 16, divides S, a multiple of BLOCKS (S is first rounded to a multiple of 4). For S ≤ 16, P = S, no downsampling @param {number} S */
function projectSize(S) {
	for (let f = Math.ceil(S / MAX_P);; f++) if (S % f === 0 && S / f % BLOCKS === 0) return S / f;
}
/** Render resolution rounded to a multiple of 4 (projection splits rows into BLOCKS blocks), range 4–64 @param {number} S */
var captureSize = (S) => Math.min(64, Math.max(4, Math.ceil(S / BLOCKS) * BLOCKS));
/** signed solid angle on a cube face from the centre to (x, y) (formula of three projectSHNode), one copy each in JS and TSL */
var areaJS = (x, y) => Math.atan(x * y / Math.sqrt(x * x + y * y + 1));
var areaTSL = (x, y) => atan(x.mul(y).div(x.mul(x).add(y.mul(y)).add(1).sqrt()));
/**
* Downsampling attenuation factors for the l = 1, 2 bands: in-texel averaging = convolution with a narrow kernel, band l multiplied by ⟨P_l(cos δ)⟩ (δ = angle between a sub-texel direction and the P texel centre direction, weighted by sub-texel solid angle),
* then averaged over the P texels' solid angles on one face (six faces are symmetric, one suffices). 1 when not downsampling. What remains is the factor's variation between texels, < 1e-4. @param {number} S @param {number} P @returns {[number, number]}
*/
function bandFactors(S, P) {
	if (S === P) return [1, 1];
	const f = S / P, ts = 2 / S, dir = (x, y) => {
		const l = Math.hypot(x, y, 1);
		return [
			x / l,
			y / l,
			1 / l
		];
	};
	let c1 = 0, c2 = 0, all = 0;
	for (let i = 0; i < P; i++) for (let j = 0; j < P; j++) {
		const c = dir(-1 + (i + .5) * f * ts, -1 + (j + .5) * f * ts);
		let w = 0, a1 = 0, a2 = 0;
		for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) {
			const x0 = -1 + (i * f + a) * ts, y0 = -1 + (j * f + b) * ts, x1 = x0 + ts, y1 = y0 + ts;
			const sa = Math.abs(areaJS(x0, y0) - areaJS(x0, y1) - areaJS(x1, y0) + areaJS(x1, y1)), d = dir(x0 + ts / 2, y0 + ts / 2);
			const cos = c[0] * d[0] + c[1] * d[1] + c[2] * d[2];
			w += sa;
			a1 += sa * cos;
			a2 += sa * (1.5 * cos * cos - .5);
		}
		c1 += a1;
		c2 += a2;
		all += w;
	}
	return [c1 / all, c2 / all];
}
/** pass A: outputs 6P x 8P, each P texel = weighted average of its f x f S sub-texels by exact solid angle */
function downNode(faces, S, P) {
	return Fn$1(() => {
		const f = S / P, ts = 2 / S;
		const X = int(screenCoordinate.x), Y = int(screenCoordinate.y);
		const face = X.div(P), ti = X.mod(P), slot = Y.div(P), tj = Y.mod(P);
		const origin = ivec2(face.mul(S).add(ti.mul(f)), slot.mul(S).add(tj.mul(f))).toVar();
		const acc = vec3$2(0).toVar(), wsum = float(0).toVar();
		Loop(f, f, ({ i, j }) => {
			const x0 = float(ti.mul(f).add(i)).mul(ts).sub(1), x1 = x0.add(ts);
			const y0 = float(1).sub(float(tj.mul(f).add(j)).mul(ts)), y1 = y0.sub(ts);
			const w = abs(areaTSL(x0, y0).sub(areaTSL(x0, y1)).sub(areaTSL(x1, y0)).add(areaTSL(x1, y1)));
			acc.addAssign(faces.load(origin.add(ivec2(i, j))).rgb.mul(w));
			wsum.addAssign(w);
		});
		return vec4(acc.div(wsum), 1);
	})();
}
/** pass B: like three projectSHNode (one fragment per coefficient x face x block, exact solid angle), with one extra step: the texel direction is multiplied by this slot's rotation; l = 1, 2 bands are divided by the downsampling factor */
function projectNode(src, P, batchStart, rot, [c1, c2]) {
	return Fn$1(() => {
		const column = int(screenCoordinate.x), block = column.mod(BLOCKS);
		const coef = column.div(24).toVar(), face = column.div(BLOCKS).mod(6).toVar();
		const slot = int(screenCoordinate.y).sub(batchStart).toVar();
		const rows = P / BLOCKS, rowStart = block.mul(rows).toVar();
		const forward = array(FACE_FORWARD.map((v) => vec3$2(...v))).element(face).toVar();
		const right = array(FACE_RIGHT.map((v) => vec3$2(...v))).element(face).toVar();
		const up = array(FACE_UP.map((v) => vec3$2(...v))).element(face).toVar();
		const r0 = rot.element(slot.mul(3)).xyz.toVar(), r1 = rot.element(slot.mul(3).add(1)).xyz.toVar(), r2 = rot.element(slot.mul(3).add(2)).xyz.toVar();
		const origin = ivec2(face.mul(P), slot.mul(P).add(rowStart)).toVar();
		const ts = 2 / P, acc = vec3$2(0).toVar();
		Loop(P, rows, ({ i, j }) => {
			const x0 = float(i).mul(ts).sub(1), x1 = x0.add(ts);
			const y0 = float(1).sub(float(j.add(rowStart)).mul(ts)), y1 = y0.sub(ts);
			const sa = areaTSL(x0, y0).sub(areaTSL(x0, y1)).sub(areaTSL(x1, y0)).add(areaTSL(x1, y1)).abs();
			const d = forward.add(right.mul(x0.add(ts * .5))).add(up.mul(y0.sub(ts * .5))).normalize().toVar();
			const dir = vec3$2(dot(r0, d), dot(r1, d), dot(r2, d)).toVar();
			const dx = dir.x, dy = dir.y, dz = dir.z;
			const basis = array([
				float(.282095),
				dy.mul(.488603),
				dz.mul(.488603),
				dx.mul(.488603),
				dx.mul(dy).mul(1.092548),
				dy.mul(dz).mul(1.092548),
				dz.mul(dz).mul(3).sub(1).mul(.315392),
				dx.mul(dz).mul(1.092548),
				dx.mul(dx).sub(dy.mul(dy)).mul(.546274)
			]).element(coef);
			acc.addAssign(src.load(origin.add(ivec2(i, j))).rgb.mul(basis.mul(sa)));
		});
		const scale = array([
			1,
			1 / c1,
			1 / c1,
			1 / c1,
			1 / c2,
			1 / c2,
			1 / c2,
			1 / c2,
			1 / c2
		].map((v) => float(v))).element(coef);
		return vec4(acc.mul(scale), 1);
	})();
}
/** atlas repacking: for all probes of one z layer, sum the partial sums of the 6 x BLOCKS columns and pack into three's 7 sub-volumes (same as three repackNode). Batch-target rows = capture order (x, then z, then y) */
function repackNode(batch, t, counts, sliceZ) {
	return Fn$1(() => {
		const ix = int(screenCoordinate.x), iy = int(screenCoordinate.y), nx = int(counts.x), nz = int(counts.z);
		const row = ix.add(sliceZ.mul(nx)).add(iy.mul(nx).mul(nz)).toVar();
		const c = [
			0,
			1,
			2,
			3,
			4,
			5,
			6,
			7,
			8
		].map((k) => {
			let sum = batch.load(ivec2(k * 6 * BLOCKS, row));
			for (let m = 1; m < 24; m++) sum = sum.add(batch.load(ivec2(k * 6 * BLOCKS + m, row)));
			return sum;
		});
		return [
			vec4(c[0].xyz, c[1].x),
			vec4(c[1].yz, c[2].xy),
			vec4(c[2].z, c[3].xyz),
			vec4(c[4].xyz, c[5].x),
			vec4(c[5].yz, c[6].xy),
			vec4(c[6].z, c[7].xyz),
			vec4(c[8].xyz, 0)
		][t];
	})();
}
/** @type {any} */ var K = null;
function kit() {
	if (K) return K;
	const tex = () => texture(new Texture());
	K = {
		faceNode: tex(),
		srcNode: tex(),
		batchNode: tex(),
		batchStart: uniform(0, "int"),
		counts: uniform(new Vector3()),
		sliceZ: uniform(0, "int"),
		rotRows: Array.from({ length: 24 }, () => new Vector4()),
		rots: Array.from({ length: 8 }, () => new Array(9)),
		quad: new QuadMesh(),
		cams: makeCaptureCameras(.05, 100),
		face: null,
		down: null,
		S: 0,
		P: 0,
		downMat: null,
		projMat: null,
		repack: []
	};
	K.rot = uniformArray(K.rotRows, "vec4");
	for (let t = 0; t < ATLAS$1; t++) {
		const m = new NodeMaterial();
		m.outputNode = repackNode(K.batchNode, t, K.counts, K.sliceZ);
		m.depthTest = m.depthWrite = false;
		K.repack.push(m);
	}
	return K;
}
var target2 = (w, h, o) => new RenderTarget(w, h, {
	type: HalfFloatType,
	minFilter: NearestFilter,
	magFilter: NearestFilter,
	generateMipmaps: false,
	...o
});
/** Prepare cube targets, downsampling target and the two passes' materials for a resolution (rebuilt only when the resolution changes) */
function ensureSize(k, S) {
	if (k.S === S) return;
	const P = projectSize(S);
	k.face?.dispose();
	k.down?.dispose();
	k.downMat?.dispose();
	k.projMat?.dispose();
	k.face = target2(6 * S, 8 * S);
	k.down = P < S ? target2(6 * P, 8 * P, { depthBuffer: false }) : null;
	k.faceNode.value = k.face.texture;
	k.srcNode.value = (k.down ?? k.face).texture;
	if (k.down) {
		k.downMat = new NodeMaterial();
		k.downMat.outputNode = downNode(k.faceNode, S, P);
		k.downMat.depthTest = k.downMat.depthWrite = false;
	} else k.downMat = null;
	k.projMat = new NodeMaterial();
	k.projMat.outputNode = projectNode(k.srcNode, P, k.batchStart, k.rot, bandFactors(S, P));
	k.projMat.depthTest = k.projMat.depthWrite = false;
	k.S = S;
	k.P = P;
}
/**
* Output of one capture, held by the caller and disposed after use: atlas is a half-float 3D target in three's atlas layout (read by readGrid, copied by giPool.copyBake), batch holds the projection partial sums (kept across steps).
* @param {number[]} counts [nx, ny, nz] @returns {{ atlas: THREE.RenderTarget3D, batch: THREE.RenderTarget, counts: number[], dispose(): void }}
*/
function makeCaptureTarget(counts) {
	const [nx, ny, nz] = counts;
	const atlas = new RenderTarget3D(nx, ny, ATLAS$1 * (nz + 2), {
		type: HalfFloatType,
		format: RGBAFormat,
		minFilter: LinearFilter,
		magFilter: LinearFilter,
		generateMipmaps: false,
		depthBuffer: false
	});
	const batch = new RenderTarget(COLS, nx * ny * nz, {
		type: FloatType,
		format: RGBAFormat,
		minFilter: NearestFilter,
		magFilter: NearestFilter,
		depthBuffer: false
	});
	return {
		atlas,
		batch,
		counts,
		dispose() {
			atlas.dispose();
			batch.dispose();
		}
	};
}
/**
* Generator capturing the SH of a group of probes: each step draws chunk probes (a multiple of BATCH) then yields, and the last step repacks the whole group into target.atlas. The caller decides how to space the steps
* (a timer during loading, a per-frame budget during play); the page draws normally between steps, so the scene and renderer state changed here are restored every step.
* Probe order as in three bake (x, then z, then y); position / rotation are given by (ix, iy, iz).
* The scene set-up of each step is captureState (the other probe lights and the meshes include rejects hidden, around(), what three's bake did for us);
* compileCapture builds the capture's programs ahead under the same one.
* three's bounce helper meshes are not wanted: the static bake has direct light only, and GI bounce is read from the baked pool by the pool light (GIPoolLight.useBake).
* only: capture just these probes (capture-order indices, ascending); uncaptured ones are 0 in the atlas (GI knows before capture which probes will be read, design §11.4-1). Omitted = capture all.
* @param {any} e has renderer, scene, camera @param {{ counts: number[], target: ReturnType<typeof makeCaptureTarget>, position: (ix: number, iy: number, iz: number, out: THREE.Vector3) => void,
*   rotation: ((ix: number, iy: number, iz: number, out: number[]) => void) | null, resolution: number, chunk?: number, near?: number, far?: number, only?: number[] | null,
*   include?: (o: THREE.Object3D) => boolean, around?: () => (() => void) | void, live?: any[] }} o
*/
function* captureSteps(e, o) {
	const [nx, ny, nz] = o.counts, n = nx * ny * nz, chunk = o.chunk ?? 8, r = e.renderer, k = kit();
	const S = captureSize(o.resolution), idx = (i, a) => {
		a[0] = i % nx;
		a[1] = Math.floor(i / (nx * nz));
		a[2] = Math.floor(i / nx) % nz;
		return a;
	}, at = [
		0,
		0,
		0
	];
	/** @type {number[][]} */ const runs = [];
	if (o.only) for (const i of o.only) {
		const last = runs.at(-1);
		if (last && last[1] === i) last[1]++;
		else runs.push([i, i + 1]);
	}
	else runs.push([0, n]);
	/** @type {number[][]} */ const pieces = [];
	for (const [a, b] of runs) for (let b0 = a; b0 < b; b0 += 8) pieces.push([b0, Math.min(8, b - b0)]);
	const per = Math.max(1, Math.round(chunk / 8)), steps = Math.max(1, Math.ceil(pieces.length / per)), state = captureState(e, o);
	for (let step = 0, first = true; step < steps; step++, first = false) {
		try {
			state.enter(first);
			borrowRenderer(r, () => {
				freshFrame(r);
				ensureSize(k, S);
				setCaptureRange(k.cams, o.near ?? .05, o.far ?? e.camera.far);
				k.batchNode.value = o.target.batch.texture;
				if (first && o.only) {
					r.setClearColor(0, 0);
					r.setRenderTarget(o.target.batch);
					r.clear();
				}
				for (const [b0, count] of pieces.slice(step * per, (step + 1) * per)) {
					for (let slot = 0; slot < 8; slot++) {
						const m = k.rots[slot];
						if (slot < count && o.rotation) {
							idx(b0 + slot, at);
							o.rotation(at[0], at[1], at[2], m);
						} else m.splice(0, 9, 1, 0, 0, 0, 1, 0, 0, 0, 1);
						for (let row = 0; row < 3; row++) k.rotRows[slot * 3 + row].set(m[row], m[row + 3], m[row + 6], 0);
					}
					placeCameras(k.cams, count, (slot, out) => {
						idx(b0 + slot, at);
						o.position(at[0], at[1], at[2], out);
						out.addScalar(SHIFT);
					}, o.rotation ? (slot, out) => {
						for (let q = 0; q < 9; q++) out[q] = k.rots[slot][q];
					} : null, S);
					r.autoClear = true;
					r.setRenderTarget(k.face);
					r.render(e.scene, k.cams);
					r.autoClear = false;
					if (k.down) {
						r.setRenderTarget(k.down);
						k.quad.material = k.downMat;
						k.quad.render(r);
					}
					k.batchStart.value = b0;
					o.target.batch.viewport.set(0, b0, COLS, count);
					r.setRenderTarget(o.target.batch);
					k.quad.material = k.projMat;
					k.quad.render(r);
					o.target.batch.viewport.set(0, 0, COLS, n);
				}
				if (step === steps - 1) repack(r, k, o.target);
			}, { scene: e.scene });
		} finally {
			state.exit();
		}
		yield;
	}
}
/**
* The scene as a capture draws it, the one place that sets it up (captureSteps for the draw, compileCapture for its programs ahead of time).
* enter() hides the other probe lights (but live) and the meshes include rejects, runs around(), and does what three's own bake did for us: xr and the
* inspector off, the scene matrices updated once and frozen, the SunLights swapped for directional lights over the casters (three's replaceSunLights),
* every shadow map drawn at most once per capture (needsUpdate on the first step, autoUpdate off). exit() puts all of it back.
* Every program the capture builds depends on this state (the light set, fog, environment), so a compile ahead of the capture must see the same one.
* @param {any} e has renderer, scene, camera
* @param {{ include?: (o: THREE.Object3D) => boolean, around?: () => (() => void) | void, live?: any[] }} o
* @returns {{ enter(first?: boolean): void, exit(): void }}
*/
function captureState(e, o) {
	const r = e.renderer, scene = e.scene;
	/** @type {any} */ let was = null;
	return {
		enter(first = false) {
			const hide = [], lights = sceneLights(scene);
			for (const x of lights) if (x.visible && (x.isLightProbe || x.isLightProbeGrid && !o.live?.includes(x))) hide.push(x);
			if (o.include) {
				const { statics, others } = staticSets(scene);
				for (const set of [statics, others]) for (const x of set) if (x.visible && !o.include(x)) hide.push(x);
			}
			for (const x of hide) x.visible = false;
			was = {
				hide,
				undo: null,
				xr: r.xr?.enabled,
				insp: r.inspector?.enabled,
				autoMat: scene.matrixWorldAutoUpdate,
				shadows: [],
				suns: null
			};
			was.undo = o.around?.();
			if (r.xr) r.xr.enabled = false;
			if (r.inspector) r.inspector.enabled = false;
			if (was.autoMat) {
				scene.updateMatrixWorld();
				scene.matrixWorldAutoUpdate = false;
			}
			let sun = false;
			for (const l of lights) if (l.isSunLight && l.visible && l.castShadow) sun = true;
			was.suns = sun ? replaceSunLights(scene) : null;
			for (const l of sceneLights(scene)) {
				if (!l.castShadow || !l.shadow) continue;
				was.shadows.push([l.shadow, l.shadow.autoUpdate]);
				l.shadow.autoUpdate = false;
				if (first) l.shadow.needsUpdate = true;
			}
		},
		exit() {
			if (!was) return;
			const w = was;
			was = null;
			for (const [sh, auto] of w.shadows) sh.autoUpdate = auto;
			if (w.suns) restoreSunLights(scene, w.suns);
			scene.matrixWorldAutoUpdate = w.autoMat;
			if (r.xr) r.xr.enabled = w.xr;
			if (r.inspector) r.inspector.enabled = w.insp;
			w.undo?.();
			for (const x of w.hide) x.visible = true;
		}
	};
}
/**
* Build the programs a capture with these options draws, behind the loading screen instead of in the first capture (which draws synchronously: every
* lit material of the scene again for the capture's light set, seconds of frame). Two steps under the one capture state (captureState):
*  - compileForTarget: the lit programs, compiled in parallel; the state is set only while three collects the work items.
*  - one hidden capture draw: the stand-in sun's shadow pass (three picks a shadow pass's program per drawn object inside its own draw, ShadowNode's render
*    object function, which compileAsync never sees; the startup's hidden warm-up frame is there for the same reason) and the projection quads, into a
*    throwaway target. The lit draw itself hits the programs compiled in the first step.
* The cameras sit at the view camera and frustum culling is off for both steps, so every object in the scene is built, not only the ones a first batch of
* probes happens to see. One compileAsync at a time on a renderer: the caller chains it after any other.
* @param {any} e @param {{ resolution: number, near?: number, far?: number, include?: (o: THREE.Object3D) => boolean, around?: () => (() => void) | void, live?: any[] }} o
* @returns {Promise<void>}
*/
function compileCapture(e, o) {
	const r = e.renderer, k = kit(), state = captureState(e, o), culled = [];
	ensureSize(k, captureSize(o.resolution));
	setCaptureRange(k.cams, o.near ?? .05, o.far ?? e.camera.far);
	placeCameras(k.cams, 8, (slot, out) => out.copy(e.camera.position), null, k.S);
	const enter = (first = false) => {
		state.enter(first);
		e.scene.traverse((x) => {
			if (x.frustumCulled) {
				culled.push(x);
				x.frustumCulled = false;
			}
		});
	};
	const exit = () => {
		for (const x of culled.splice(0)) x.frustumCulled = true;
		state.exit();
	};
	return compileForTarget(r, e.scene, k.cams, k.face, {
		enter,
		exit
	}).then(() => {
		if (e.phase === "disposed") return;
		try {
			enter(true);
			borrowRenderer(r, () => {
				freshFrame(r);
				r.autoClear = true;
				r.setRenderTarget(k.face);
				r.render(e.scene, k.cams);
				r.autoClear = false;
				const t = makeCaptureTarget([
					1,
					1,
					1
				]);
				try {
					k.batchNode.value = t.batch.texture;
					if (k.down) {
						r.setRenderTarget(k.down);
						k.quad.material = k.downMat;
						k.quad.render(r);
					}
					r.setRenderTarget(t.batch);
					k.quad.material = k.projMat;
					k.quad.render(r);
					repack(r, k, t);
				} finally {
					t.dispose();
				}
			}, { scene: e.scene });
		} finally {
			exit();
		}
	});
}
/** batch target -> atlas: for each z layer and each of the 7 sub-volumes, draw one full-layer quad; the padding layers at both ends copy the adjacent layer so filtering does not read into the next sub-volume */
function repack(r, k, target) {
	const [nx, ny, nz] = target.counts, atlas = target.atlas, padded = nz + 2;
	k.counts.value.set(nx, ny, nz);
	atlas.viewport.set(0, 0, nx, ny);
	for (let iz = 0; iz < nz; iz++) {
		k.sliceZ.value = iz;
		for (let t = 0; t < ATLAS$1; t++) {
			k.quad.material = k.repack[t];
			const layers = [t * padded + PAD + iz];
			if (iz === 0) layers.push(t * padded);
			if (iz === nz - 1) layers.push(t * padded + PAD + nz);
			for (const layer of layers) {
				r.setRenderTarget(atlas, layer);
				k.quad.render(r);
			}
		}
	}
}
// node_modules/threedog/render/probes.js
/**
* The one place that says "this light counts twice" (lightmap baker design 7.1): probes.js and lightmap.js at load time, the picture check and describe all take its words.
* Only what the shader cannot sort out itself is said. A material with a lightMap takes its diffuse indirect light from the map alone (the indirect-owner patch,
* render/fx/patchNodes.tsl.js drops the hemisphere / ambient lights, the environment, LightProbe, probe grids and GI there), so a fill light is never doubled on it.
* What is left:
* - a probe set plus a fill light or the environment: the probes light every other material and saw that light in their bake;
* - a lightMap beside a realtime direct light: the engine keeps direct light realtime and cannot tell from a map whether it holds direct light too
*   (Blender's "Combined" bake does), so that light may count twice on it;
* - a lightmap file plus a three probe grid: the grid lights the other meshes from another bake, so the two may not match where they meet.
* @param {any} e @returns {string | null}
*/
function litTwice(e) {
	const probes = !!e._probeSets?.size, file = !!e._lightmap;
	const doubled = [], direct = [], grids = [];
	let mapped = 0;
	e.scene.traverseVisible((o) => {
		if (noteFillLight(o, probes ? doubled : [])) return;
		if (o.isLightProbeGrid) grids.push(`probe grid ${o.name || o.id}`);
		else if ((o.isDirectionalLight || o.isPointLight || o.isSpotLight || o.isRectAreaLight) && o.intensity > 0) direct.push(`${o.type} ${o.name || o.id}`);
		else if (o.isMesh && mats(o).some((m) => m?.lightMap && !isPool(m.lightMap))) mapped++;
	});
	if (probes) noteEnvironment(e.scene, doubled);
	const list = (l) => l.slice(0, 2).join(", ") + (l.length > 2 ? ` and ${l.length - 2} more` : "");
	const said = [];
	if (doubled.length) said.push(bakeSeenScene(e) ? `probe light is added on top of ${list(doubled)}, which the bake already saw, so it counts twice. Fix: lower it where the bake takes over, or bake without it.` : `probe light is added on top of ${list(doubled)}. If the bake saw it, it counts twice (a loaded file does not say which lights it saw). Fix: lower it where the bake takes over, or bake without it.`);
	if (mapped && direct.length && !raysOwnIndirect(e.renderer)) said.push(`material.lightMap on ${mapped} mesh(es) beside realtime ${list(direct)}: direct light stays realtime, so a map baked with direct light in it (Blender "Combined") counts that light twice. Fix: bake indirect light only.`);
	if (file && grids.length) said.push(`the lightmap and ${list(grids)} come from different bakes: lightmapped meshes ignore the grid, the others take it, so the light may not match where they meet.`);
	return said.length ? said.join(" ") : null;
}
/** True only when every baked light came from a bake made in this session (engine.gfx.probes.bake): it saw this scene's lights. A loaded file or a lightmap carries no record of them */
var bakeSeenScene = (e) => !!e._probeSets?.size && !e._lightmap && [...e._probeSets].every((s) => s.source === "bake");
var FORMAT = "threedog-probes";
var VERSION = 2;
var MAX_PROBES = 4096;
var SH = 27;
var REFINE = 8;
var ATLAS = 7;
var BAKE = {
	bounds: {
		type: "object",
		desc: "THREE.Box3 or { min, max } (positions) the grid spans; light reaches half a step past it, outside there is none"
	},
	spacing: {
		type: "number",
		min: .01,
		desc: "largest distance between neighbour probes, meters"
	},
	resolution: {
		type: "int",
		default: 64,
		min: 4,
		max: 64,
		desc: "cube face size in px per probe (default SH_FACE: an opening narrower than a texel is caught or missed whole, so small faces mis-weigh windows; three's projection shader unrolls over every pixel, so the first bake compiles slowly)"
	},
	refine: {
		type: "int",
		default: REFINE,
		min: 1,
		max: 32,
		desc: "captures per probe, each turned by its own random rotation and averaged (precision only: a sliver of sky narrower than a texel is caught on average instead of all or nothing); the bake takes refine times as long"
	},
	include: {
		type: "function",
		optional: true,
		desc: "(object) => bool: meshes that return false are hidden while baking (the player, moving props)"
	},
	owner: {
		type: "string",
		default: "game",
		desc: "who made the set (describe().render.probes)"
	}
};
var LOAD = { owner: BAKE.owner };
var STRINGS = {
	bounds: "engine.gfx.probes.bake({ bounds }): bounds must be a THREE.Box3 or { min: [x, y, z], max: [x, y, z] } with max >= min on every axis; got {got}",
	tooMany: "engine.gfx.probes.bake(): {n} probes ({dims}) is more than {max}; raise spacing (each probe costs 6 renders)",
	noFloat: "engine.gfx.probes.bake(): this device cannot render to float textures (EXT_color_buffer_float), which three's WebGL bake needs. Bake on a desktop and ship the file: engine.gfx.probes.load(json) works here",
	data: "engine.gfx.probes.load(json): {why}. Pass what handle.toJSON() returned (format 'threedog-probes', version 2), or bake again",
	outside: "{n} lit object(s) reach outside the probe grid ({names}): the part outside gets no probe light and can go black. Widen bounds, or add light there. describe().render.probes lists them",
	filled: "engine.gfx.probes.bake(): {n} probe(s) saw a pixel that is not a number (a shader dividing by zero or taking pow of a negative; first at {at}) and took the light of their nearest good neighbours. Fix that material, or leave it out with include",
	noLight: "engine.gfx.probes.bake(): every probe saw a pixel that is not a number, so nothing usable was baked. A material in view writes NaN (a shader dividing by zero or taking pow of a negative): fix it, or leave it out with include"
};
var sets = (e) => e._probeSets ??= /* @__PURE__ */ new Set();
/** Grid layout from bounds + spacing: probes on the bounds, at least 2 per axis. Why 2: three tests a pixel half a cell along its normal, so with one
* cell on an axis every upward surface above the middle of the box falls outside it. A flat axis gets its 2 layers a spacing apart around the bounds. */
/** @param {any} bounds @param {number} spacing @returns {any} grid data { origin, step, counts } (sh and bakeMs are added by the bake) */
function layout(bounds, spacing) {
	const min = vec3$1(bounds.min), max = vec3$1(bounds.max);
	if (![
		min.x,
		min.y,
		min.z,
		max.x,
		max.y,
		max.z
	].every(Number.isFinite) || max.x < min.x || max.y < min.y || max.z < min.z) throw codedError("probes-option", fmt(STRINGS.bounds, { got: JSON.stringify({
		min,
		max
	}) }));
	const origin = [], step = [], counts = [];
	for (const k of [
		"x",
		"y",
		"z"
	]) {
		const size = max[k] - min[k], flat = size < Math.max(1e-6, spacing * 1e-6), n = flat ? 2 : Math.ceil(size / spacing - 1e-6) + 1;
		counts.push(n);
		step.push(flat ? spacing : size / (n - 1));
		origin.push(flat ? min[k] - spacing / 2 : min[k]);
	}
	return {
		origin,
		step,
		counts
	};
}
/** The world box of a grid: the probes plus half a step on every side (what three calls the volume) */
function boxOf({ origin, step, counts }) {
	const lo = (i) => origin[i] - step[i] / 2, hi = (i) => origin[i] + (counts[i] - .5) * step[i];
	return new Box3(new Vector3(lo(0), lo(1), lo(2)), new Vector3(hi(0), hi(1), hi(2)));
}
/** three's LightProbeGrid placed on the data, not in the scene yet: only the light that draws a set (the capture is probeCapture.js) @param {{ origin: number[], step: number[], counts: number[] }} d @returns {any} */
function makeGrid(d) {
	const box = boxOf(d), size = box.getSize(new Vector3()), grid = new LightProbeGrid(size.x, size.y, size.z, ...d.counts);
	box.getCenter(grid.position);
	grid.updateBoundingBox();
	return grid;
}
/** The half-float atlas three's lighting reads, from sh (probe at (z * ny + y) * nx + x, 27 numbers each, in three's packed order) */
var F16 = globalThis.Float16Array;
function atlasData(sh, [nx, ny, nz], data = new Uint16Array(nx * ny * ATLAS * (nz + 2) * 4)) {
	const padded = nz + 2, row = nx * ny, f16 = F16 && new F16(data.buffer, data.byteOffset, data.length), half = DataUtils.toHalfFloat;
	for (let t = 0; t < ATLAS; t++) for (let slice = 0; slice < padded; slice++) {
		const iz = Math.min(nz - 1, Math.max(0, slice - 1));
		for (let p = 0; p < row; p++) for (let c = 0; c < 4; c++) {
			const k = t * 4 + c, at = ((t * padded + slice) * row + p) * 4 + c;
			if (k >= SH) continue;
			if (f16) f16[at] = sh[(iz * row + p) * SH + k];
			else data[at] = half(sh[(iz * row + p) * SH + k]);
		}
	}
	return data;
}
/** A half-float Data3DTexture in three's atlas layout from sh (atlasData) @param {Float32Array} sh @param {[number, number, number]} counts */
function atlasTexture(sh, counts) {
	const [nx, ny, nz] = counts, tex = new Data3DTexture(atlasData(sh, counts), nx, ny, ATLAS * (nz + 2));
	tex.format = RGBAFormat;
	tex.type = HalfFloatType;
	tex.minFilter = tex.magFilter = LinearFilter;
	tex.needsUpdate = true;
	return tex;
}
/** A capture atlas (probeCapture.js makeCaptureTarget().atlas, three's layout) back as sh numbers, rounded to half so the bake and its file are the same light.
* Every layer's read is asked for at once and awaited together: each read waits for the GPU to be done with the work before it, and one after the other
* that wait came 98 times (7 atlas layers x 14 slices), a frame or more each (about 1.6 s per pass on a real GPU, measured on the showcase inn)
* @param {any} r @param {THREE.RenderTarget3D} atlas @param {number[]} counts */
async function readGrid(r, atlas, [nx, ny, nz]) {
	const sh = new Float32Array(nx * ny * nz * SH), row = nx * ny, { fromHalfFloat, toHalfFloat } = DataUtils, reads = [];
	for (let t = 0; t < ATLAS; t++) for (let iz = 0; iz < nz; iz++) reads.push(readLayer(r, atlas, nx, ny, t * (nz + 2) + 1 + iz));
	const layers = await Promise.all(reads);
	for (let t = 0; t < ATLAS; t++) for (let iz = 0; iz < nz; iz++) {
		const px = layers[t * nz + iz], stride = px.length / ny;
		const half = px instanceof Uint16Array;
		for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) for (let c = 0; c < 4; c++) {
			const k = t * 4 + c, v = px[iy * stride + ix * 4 + c];
			if (k < SH) sh[(iz * row + iy * nx + ix) * SH + k] = fromHalfFloat(half ? v : toHalfFloat(v));
		}
	}
	return sh;
}
/** Visible lit meshes no set fully holds (light counted twice is a picture check: core/inspect/pictureChecks.js). Runs on describe() and when a set is added, never per frame */
function probeChecks(e) {
	const boxes = [...sets(e)].map((s) => s.box), b = new Box3(), outside = [];
	e.scene.traverseVisible((o) => {
		if (!o.isMesh || !mats(o).some(lit)) return;
		const src = o.isInstancedMesh ? o : o.geometry;
		if (!src.boundingBox) src.computeBoundingBox();
		b.copy(src.boundingBox).applyMatrix4(o.matrixWorld);
		if (!boxes.some((x) => x.containsBox(b))) outside.push(o.name || `${o.type} ${o.id}`);
	});
	return { outside };
}
/**
* A game's shader can write NaN, and one such pixel in a probe's cube turns all of its numbers to NaN; three's sum cannot skip it: the light of that one pixel is lost, but what the probe stands in is known from its neighbours.
* So a broken probe takes the mean of the nearest good ones. Good ones only, so the result does not depend on the order. A file must hold finite numbers (readData refuses others).
* @param {{ sh: Float32Array, counts: number[], step: number[], origin: number[] }} d
*/
function fillBroken(d) {
	const [nx, ny, nz] = d.counts, n = nx * ny * nz, good = [], broken = [];
	const at = (i) => [
		i % nx * d.step[0],
		Math.floor(i / nx) % ny * d.step[1],
		Math.floor(i / (nx * ny)) * d.step[2]
	];
	for (let i = 0; i < n; i++) (d.sh.subarray(i * SH, (i + 1) * SH).every(Number.isFinite) ? good : broken).push(i);
	if (!broken.length) return;
	if (!good.length) throw codedError("probes-data", STRINGS.noLight);
	for (const i of broken) {
		const p = at(i), far = good.map((g) => at(g).reduce((s, v, k) => s + (v - p[k]) ** 2, 0)), near = Math.min(...far), from = good.filter((_, k) => far[k] <= near * (1 + 1e-6));
		for (let c = 0; c < SH; c++) d.sh[i * SH + c] = from.reduce((s, g) => s + d.sh[g * SH + c], 0) / from.length;
	}
	const first = at(broken[0]).map((v, k) => +(v + d.origin[k]).toFixed(2));
	warnOnce(coded("probes-check", fmt(STRINGS.filled, {
		n: broken.length,
		at: first.join(", ")
	})));
}
/** A probe set: grid data + the three.js grid in the scene that draws it. Made by bakeProbes / loadProbes only */
var ProbeSet = class {
	/** @type {any} */ _e;
	/** @type {number[]} */ origin;
	/** @type {number[]} */ step;
	/** @type {number[]} */ counts;
	/** @type {Float32Array} */ sh;
	/** @type {string} */ owner;
	/** @type {string} */ source;
	/** @type {THREE.Vector3 | undefined} */ _s;
	/** @param {any} e @param {any} data @param {{ owner: string, source: string, priority?: number }} o */
	constructor(e, data, { owner, source, priority = 0 }) {
		Object.assign(this, {
			_e: e,
			origin: data.origin,
			step: data.step,
			counts: data.counts,
			sh: data.sh,
			owner,
			source
		});
		this.count = this.counts[0] * this.counts[1] * this.counts[2];
		/** bake time in ms (null for a loaded set) */ this.bakeMs = data.bakeMs ?? null;
		/** the world box the grid lights */ this.box = boxOf(this);
		this._tex = atlasTexture(this.sh, this.counts);
		/** three's probe grid, a plain light in the scene: priority, visible and (on WebGPU) intensity are the game's; three's WebGL shader ignores intensity */
		this.grid = null;
		this._priority = priority;
		this._build();
		sets(e).add(this);
	}
	_build() {
		const grid = makeGrid(this);
		grid.name = "probes:" + this.owner;
		grid.texture = this._tex;
		grid.priority = this._priority;
		this._e.scene.add(engineOwned("probes", grid));
		this.grid = grid;
	}
	/**
	* New light for the same grid size: the data is written into the texture the grid already draws, so nothing is rebuilt and no shader recompiles
	* (a second grid beside the first would, and would draw two lights for a frame). For a grid baked again while the game plays
	* @param {{ origin: number[], step: number[], sh: Float32Array, bakeMs?: number }} d same counts as this set
	*/
	update(d) {
		Object.assign(this, {
			origin: d.origin,
			step: d.step,
			sh: d.sh,
			bakeMs: d.bakeMs ?? this.bakeMs
		});
		this.box = boxOf(this);
		atlasData(d.sh, this.counts, this._tex.image.data);
		this._tex.needsUpdate = true;
		this._e.renderer?.initTexture(this._tex);
		const g = this.grid;
		this.box.getCenter(g.position);
		g.updateMatrixWorld();
		g.updateBoundingBox();
	}
	/**
	* The interpolated SH at a position (trilinear between the 8 grid probes around it; outside the grid the nearest edge). For what the grid does not
	* light by itself: a gameplay "how dark is it here", or a LightProbe of your own.
	* @param {any} pos any position form (Vector3, Object3D, [x, y, z], { x, y, z })
	* @param {THREE.SphericalHarmonics3 | THREE.LightProbe} [target] written in place (a LightProbe's sh); a new SphericalHarmonics3 when omitted
	* @returns {THREE.SphericalHarmonics3}
	*/
	sample(pos, target) {
		const t = target, sh = t?.isLightProbe ? t.sh : t ?? new SphericalHarmonics3();
		const v = vec3$1(pos, this._s ??= new Vector3()), [nx, ny] = this.counts, c = sh.coefficients;
		const axis = (x, i) => {
			const n = this.counts[i], t = Math.min(n - 1, Math.max(0, (x - this.origin[i]) / this.step[i])), a = Math.min(n - 2, Math.floor(t));
			return [
				a,
				a + 1,
				t - a
			];
		};
		const [x0, x1, fx] = axis(v.x, 0), [y0, y1, fy] = axis(v.y, 1), [z0, z1, fz] = axis(v.z, 2);
		for (const k of c) k.set(0, 0, 0);
		const add = (ix, iy, iz, w) => {
			if (w === 0) return;
			const b = ((iz * ny + iy) * nx + ix) * SH;
			for (let j = 0; j < 9; j++) c[j].x += this.sh[b + j * 3] * w, c[j].y += this.sh[b + j * 3 + 1] * w, c[j].z += this.sh[b + j * 3 + 2] * w;
		};
		for (const [iz, wz] of [[z0, 1 - fz], [z1, fz]]) for (const [iy, wy] of [[y0, 1 - fy], [y1, fy]]) for (const [ix, wx] of [[x0, 1 - fx], [x1, fx]]) add(ix, iy, iz, wx * wy * wz);
		return sh;
	}
	/** World position of probe i @param {number} i @param {THREE.Vector3} [out] */
	point(i, out = new Vector3()) {
		const [nx, ny] = this.counts, ix = i % nx, iy = Math.floor(i / nx) % ny, iz = Math.floor(i / (nx * ny));
		return out.set(this.origin[0] + ix * this.step[0], this.origin[1] + iy * this.step[1], this.origin[2] + iz * this.step[2]);
	}
	/** Plain data to ship as a file and give to engine.gfx.probes.load (half precision, base64) */
	toJSON() {
		const half = Uint16Array.from(this.sh, (v) => DataUtils.toHalfFloat(v));
		return {
			format: FORMAT,
			version: VERSION,
			origin: this.origin,
			step: this.step,
			counts: this.counts,
			half: bytesToBase64(new Uint8Array(half.buffer))
		};
	}
	/** describe().render.probes row */
	info() {
		const { outside } = probeChecks(this._e);
		return {
			count: this.count,
			counts: this.counts,
			step: this.step.map((s) => Math.round(s * 100) / 100),
			source: this.source,
			owner: this.owner,
			outside: {
				count: outside.length,
				names: outside.slice(0, 3)
			},
			...this.bakeMs != null ? { bakeMs: Math.round(this.bakeMs) } : {}
		};
	}
	/** Take the grid out of the scene and free its texture; the data stays readable (sample, toJSON). Safe to call twice */
	remove() {
		if (!sets(this._e).delete(this)) return;
		this.grid.removeFromParent();
		this._tex.dispose();
	}
};
/** The debug view: one dot per probe, colored by its average (DC) light, over the real picture */
function drawProbes(e, scene) {
	const list = [...sets(e)], n = list.reduce((s, x) => s + x.count, 0);
	if (!n) return () => {};
	const geo = new SphereGeometry(.15, 8, 6), mat = new MeshBasicMaterial({ toneMapped: false });
	const dots = new InstancedMesh(geo, mat, n), m = new Matrix4(), p = new Vector3(), c = new Color();
	let k = 0;
	for (const s of list) for (let i = 0; i < s.count; i++, k++) {
		dots.setMatrixAt(k, m.makeTranslation(s.point(i, p)));
		const b = i * SH, Y00 = .282095;
		dots.setColorAt(k, c.setRGB(s.sh[b] * Y00, s.sh[b + 1] * Y00, s.sh[b + 2] * Y00));
	}
	dots.name = "debug:probes";
	scene.add(engineOwned("debug", dots));
	return () => {
		dots.removeFromParent();
		geo.dispose();
		mat.dispose();
		dots.dispose();
	};
}
/** @param {any} e @param {any} data @param {any} o @returns {any} */
function addSet(e, data, o) {
	e._probeView ??= e.dev?.defineViewMode("probes", {
		what: "each light probe as a dot colored by its average light",
		apply: (scene) => drawProbes(e, scene)
	});
	const set = new ProbeSet(e, data, o), { outside } = probeChecks(e), twice = litTwice(e);
	if (outside.length) warnOnce(coded("probes-check", fmt(STRINGS.outside, {
		n: outside.length,
		names: outside.slice(0, 3).join(", ")
	})));
	if (twice) warnOnce(coded("probes-check", twice));
	return set;
}
/** Check a loaded file's shape; every problem is a coded refusal, never a half-applied grid */
function readData(json) {
	const bad = (why) => codedError("probes-data", fmt(STRINGS.data, { why }));
	if (!json || typeof json !== "object") throw bad(`got ${typeof json}`);
	if (json.format !== FORMAT) throw bad(`format is ${JSON.stringify(json.format)}`);
	if (json.version !== VERSION) throw bad(`version ${JSON.stringify(json.version)} is not supported`);
	const tri = (k, ok) => {
		const v = json[k];
		if (!Array.isArray(v) || v.length !== 3 || !v.every(ok)) throw bad(`${k} must be 3 numbers, got ${JSON.stringify(v)}`);
		return v;
	};
	const counts = tri("counts", (x) => Number.isInteger(x) && x >= 2), origin = tri("origin", Number.isFinite), step = tri("step", (x) => Number.isFinite(x) && x > 0);
	const n = counts[0] * counts[1] * counts[2];
	if (n > MAX_PROBES) throw bad(`${n} probes is more than ${MAX_PROBES}`);
	if (typeof json.half !== "string") throw bad(`half must be a base64 string, got ${typeof json.half}`);
	let text;
	try {
		text = atob(json.half);
	} catch {
		throw bad("half is not base64");
	}
	if (text.length !== n * SH * 2) throw bad(`half must hold ${n} x ${SH} half floats, got ${text.length} bytes`);
	const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
	const sh = Float32Array.from(new Uint16Array(bytes.buffer), DataUtils.fromHalfFloat);
	if (!sh.every(Number.isFinite)) throw bad("half holds a value that is not a finite number");
	return {
		origin,
		step,
		counts,
		sh
	};
}
/** Mixed into Engine.prototype (core/engine/Engine.js) */
var probeMethods = {
	/**
	* Bake a grid of light probes from the scene as it is now: three's probe grid renders a cube at every grid point and keeps spherical harmonics, and
	* every lit pixel inside the grid then takes its own interpolated light, on WebGL and WebGPU alike. The grid adds to whatever ambient light the
	* scene has (hemi, environment), which the bake also saw: lower those where the probes take over (a warning and describe().render.probes say so).
	* Outside the grid there is no probe light. A load-time cost, not per frame: 6 renders per probe and capture (refine captures, default 8), a few probes per task so the page keeps drawing;
	* ship the result with `toJSON()` + `engine.gfx.probes.load(json)` instead of baking at every start. Adding a grid recompiles the lit materials once:
	* bake at start-up, not mid-play.
	* @example const probes = await engine.gfx.probes.bake({ bounds: { min: [-20, 0, -20], max: [20, 6, 20] }, spacing: 4, include: o => !o.userData.moving });
	* saveFile('probes.json', JSON.stringify(probes.toJSON()));
	* @param {{ bounds: THREE.Box3 | { min: any, max: any }, spacing: number, resolution?: number, refine?: number, include?: (o: THREE.Object3D) => boolean, owner?: string }} opts
	* @returns {Promise<import('../types/core').ProbeSet>}
	*/
	async bakeProbes(opts) {
		/** @type {any} */
		const o = readParams("engine.gfx.probes.bake()", BAKE, opts), r = this.renderer;
		const d = layout(o.bounds, o.spacing), n = d.counts[0] * d.counts[1] * d.counts[2];
		if (n > MAX_PROBES) throw codedError("probes-option", fmt(STRINGS.tooMany, {
			n,
			dims: d.counts.join(" x "),
			max: MAX_PROBES
		}));
		const t0 = performance.now();
		const target = makeCaptureTarget(d.counts), [ox, oy, oz] = d.origin, [sx, sy, sz] = d.step;
		try {
			for (let k = 0; k < o.refine; k++) {
				for (const _ of captureSteps(this, {
					counts: d.counts,
					target,
					resolution: o.resolution,
					include: o.include,
					far: /** @type {any} */ this.camera.far,
					position: (ix, iy, iz, out) => out.set(ox + ix * sx, oy + iy * sy, oz + iz * sz),
					rotation: (ix, iy, iz, out) => captureRotation(ix, iy, iz, 0, k, 0, out)
				})) await new Promise((go) => setTimeout(go));
				const sh = await readGrid(r, target.atlas, d.counts);
				if (!k) d.sh = sh;
				else for (let i = 0; i < sh.length; i++) d.sh[i] += (sh[i] - d.sh[i]) / (k + 1);
			}
			const { toHalfFloat, fromHalfFloat } = DataUtils;
			for (let i = 0; i < d.sh.length; i++) d.sh[i] = fromHalfFloat(toHalfFloat(d.sh[i]));
			fillBroken(d);
		} finally {
			target.dispose();
		}
		d.bakeMs = performance.now() - t0;
		return addSet(this, d, {
			owner: o.owner,
			source: "bake"
		});
	},
	/**
	* A probe set from a file made by `handle.toJSON()` (no baking), on either renderer whichever one baked it. A wrong shape is refused with code `probes-data` and nothing is added.
	* @example const probes = engine.gfx.probes.load(await (await fetch('probes.json')).json());
	* @param {object} json
	* @param {{ owner?: string }} [opts]
	* @returns {import('../types/core').ProbeSet}
	*/
	loadProbes(json, opts) {
		/** @type {any} */
		const o = readParams("engine.gfx.probes.load()", LOAD, opts);
		return addSet(this, readData(json), {
			owner: o.owner,
			source: "file"
		});
	}
};
export { lostStatements as $, checkComputeStorage as $n, unmount as $t, patchMaterial as A, releaseRenderer as An, setFramePass as At, trackTerms as B, syncProjection as Bn, withDefaults as Bt, onSceneRoot as C, programCount as Cn, rotOf as Cr, luminance as Ct, dressNodeTwins as D, rebuildShadow as Dn, wrapAngle as Dr, engineUniformName as Dt, cloneMaterial as E, rebuildMaterials as En, vec3$1 as Er, bindUniforms as Et, markEngineMade as F, shadowMaps as Fn, parseSchema as Ft, createUniforms as G, cascadeShadowNodesOf as Gn, checkTypeRule as Gt, EFFECTS as H, watchNodePrograms as Hn, TIME_HOOKS as Ht, movesVertices as I, shadowsOn as In, parseSpec as It, trackPhase as J, initCascadeShadowNode as Jn, moduleRow as Jt, placeholderTexture as K, drawnShadowMap as Kn, guardMounts as Kt, cloudsPatch as L, softwareGpu as Ln, readParams as Lt, sharedPatch as M, resetStats as Mn, checkOf as Mt, unpatchMaterial as N, sceneLights as Nn, defaultsOf as Nt, materialPatchSlots as O, redrawLightShadow as On, xzOf as Or, compileForFrame as Ot, isEngineMade as P, setShadowUpdate as Pn, keysSchema as Pt, markClassicTwin as Q, wrapOcclusionReadback as Qn, trackForModule as Qt, defineTerms as R, stagedRow as Rn, schemaInfo as Rt, thawContent as S, ownMsaa as Sn, r1 as Sr, lumaOf as St, sceneVisitor as T, readPixels as Tn, scaleOf as Tr, valueNode as Tt, advancePhases as U, webglOnlyOn as Un, asModule as Ut, DRIFT_WRAP as V, tier as Vn, SKIP_KINDS as Vt, createPhases as W, whyNoWebGPU as Wn, checkType as Wt, hashText as X, prepareCamera as Xn, mountedValue as Xt, wrapAdd as Y, nodeBuilderStateOf as Yn, mountPoint as Yt, hashValue as Z, setLightShadowAutoUpdate as Zn, ownHook as Zt, FROZEN as _, max3DTextureSize as _n, threePatches as _r, LUMA_601 as _t, readGrid as a, copyRegion as an, unsavedWhy as ar, markPool as at, staticFlag as b, memory as bn, median as br, WAVE_MAX as bt, FACE_UP as c, drawnAFrame as cn, checkSaveFile as cr, unmarkPool as ct, compileCapture as d, freshFrame as dn, callerAt as dr, mats as dt, GPU_MEMORY as en, Things as er, nameNodeBuild as et, makeCaptureCameras as f, gpuMemoryMB as fn, engineFile as fr, raysOwnIndirect as ft, mulberry32 as g, lightShadowPending as gn, patchOn as gr, FOAM as gt, setCaptureRange as h, lightKeyChanges as hn, notePatch as hr, DEPTH as ht, probeMethods as i, borrowRenderer as in, snap as ir, isPool as it, patchesOf as j, renderOnce as jn, OP_TYPES as jt, materialPatches as k, releaseContext as kn, yOf as kr, framePassOf as kt, captureRotation as l, findNodeBuild as ln, refuseSave as lr, unplace as lt, placeCameras as m, leftQuarter as mn, stackFrames as mr, season as mt, fillBroken as n, backendFacts as nn, engineOwned as nr, ST_ATTRIBUTE as nt, FACE_FORWARD as o, countedTextureBytes as on, write as or, place as ot, makeCaptureTarget as p, holdRenderer as pn, frameText as pr, library_tsl_exports as pt, resetSignals as q, fogNodeColorInput as qn, hasMounted as qt, litTwice as r, backendName as rn, moduleOwnerOf as rr, isPlaced as rt, FACE_RIGHT as s, drawStamps as sn, SAVE_MAX_SECONDS as sr, placeOf as st, bakeSeenScene as t, advanceFrame as tn, claimId as tr, NOT_THERE as tt, captureSteps as u, frameId as un, saveValues as ur, lit as ut, freezeContent as v, maxAnisotropy as vn, badPosition as vr, RIPPLE as vt, reenter as w, readLayer as wn, rv as wr, uniformNodes as wt, staticSets as x, nodeProgram as xn, quantile as xr, WAVE_PERIOD as xt, isStaticMesh as y, maxTextureSize as yn, cameraFrustum as yr, SKY as yt, seasonPatch as z, stats as zn, whyBad as zt };
