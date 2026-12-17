import { An as Group, Gr as MaterialLoader, Lr as LoaderUtils, Nt as DataTexture, R as BoxGeometry, Rr as LoadingManager, Zr as Mesh, _i as NearestMipmapNearestFilter, fo as RepeatWrapping, pi as NearestFilter, ti as MeshLambertMaterial, vn as Frustum, xo as SRGBColorSpace } from "./three.core-o2tAhsiZ.js";
import { B as runToEnd, E as warnOnce, a as hintText, b as note, i as errorInfo, m as fmt, n as coded, o as BASE_URL, r as codedError, s as DEV } from "./layers-BLODwVDe.js";
import { Cn as programCount, F as markEngineMade, Lt as readParams, Or as xzOf, Ot as compileForFrame, Pt as keysSchema, Ut as asModule, dr as callerAt, q as resetSignals, sr as SAVE_MAX_SECONDS, ur as saveValues, vn as maxAnisotropy, yr as cameraFrustum } from "./probes-BYIxXDJ9.js";
// node_modules/threedog/core/base/errors.js
var STRINGS$2 = {
	once: "[engine] {key} threw (later errors at the same place are not reported again)",
	disabled: "[engine] {type} module {name} threw and was disabled (the game continues) [module-disabled]",
	halted: "[engine] {key} threw and gameplay is frozen (in dev / tests a gameplay error fails hard; see engine.dev.error for details) [gameplay-frozen]",
	listener: "listener of event {name}",
	rejected: "[engine] a promise rejected and nothing caught it (e.g. audio.play() of a missing file, an async callback that threw); reported once, the game continues. Add .catch or await it in try. "
};
var SOFT_MAX = 20;
/** picture / ui modules only show the game, so an error in one switches it off instead of freezing gameplay (the type is the one source; no extra flag) */
var failsSoft = (m) => m?.type === "picture" || m?.type === "ui";
/** Handle an error. key: where it happened (for display); module: the module definition that threw (none means a game callback / event listener, counted as gameplay); soft: report only once */
function reportError(engine, err, key, { module = null, soft = false } = {}) {
	if (failsSoft(module)) return disableModule(engine, module, err);
	if (soft) {
		engine.host.reportSoft(err, key);
		if (DEV && engine._softErrors?.length < SOFT_MAX) engine._softErrors.push({
			where: key,
			message: String(err?.message ?? err),
			...errorInfo(err)
		});
	}
	if (!soft && (DEV ? !engine.dev.error : !engine._hookErrors.has(key))) {
		const message = String(err?.message ?? err);
		const info = {
			where: key,
			message,
			...errorInfo(err),
			at: firstFrame(err)
		};
		engine.dev.error ??= info;
		if (DEV) {
			engine.time.freeze("error");
			console.error(fmt(STRINGS$2.halted, { key }) + hintText(err?.code ? `[${err.code}]` : message), err);
		} else {
			engine._hookErrors.add(key);
			console.error(fmt(STRINGS$2.once, { key }), err);
		}
		engine.events.emit("engine:error", info);
		return;
	}
	if (engine._hookErrors.has(key)) return;
	engine._hookErrors.add(key);
	console.error(fmt(STRINGS$2.once, { key }), err);
}
/** First stack frame of an error: V8 "at fn (file:line:col)", Firefox / Safari "fn@file:line:col"; null without a stack */
var firstFrame = (err) => String(err?.stack ?? "").split("\n").map((l) => l.trim()).find((l) => l.startsWith("at ") || /@\S+:\d+/.test(l)) ?? null;
/**
* Dev / tests: a rejection nobody caught is reported once as a soft error (console + describe().unhandled { message, code, fix, docs, count }); it never freezes,
* since an uncaught promise is usually presentation (a sound, a fetch). Without this it was only a red line in the console that tools and AIs never saw.
*/
function watchRejections(engine) {
	if (!DEV) return;
	engine.host.page.listen("unhandledrejection", (ev) => {
		if (engine._unhandled) {
			engine._unhandled.count++;
			return;
		}
		const err = ev.reason;
		engine._unhandled = {
			message: String(err?.message ?? err),
			...errorInfo(err),
			count: 1
		};
		console.error(STRINGS$2.rejected + hintText(err?.code ? `[${err.code}]` : engine._unhandled.message), err);
	}, { signal: engine.signal });
}
/** An event listener threw (called by the event bus): counted as gameplay */
function reportListenerError(engine, name, err) {
	reportError(engine, err, fmt(STRINGS$2.listener, { name }));
}
/** Disable a picture / ui module: remove everything it tracked (borrows given back) and its fixed / frame / afterRender hooks */
function disableModule(engine, m, err) {
	const was = engine._modState.get(m.name);
	if (was === "disabled") return;
	engine._dropTracked(m.name);
	if (was !== "failed") engine._setModState(m, "disabled");
	console.error(fmt(STRINGS$2.disabled, {
		type: m.type,
		name: m.name
	}), err);
	engine.events.emit("module:disabled", {
		name: m.name,
		message: String(err?.message ?? err)
	});
}
/**
* @internal The one cleanup rule: remove every handle, newest first when the caller orders them so; one that throws is reported (soft) and the rest still go.
* Modules (unload, failed init) and sessions (the old playthrough's session.track handles) both clean up through it.
* @param {any} e @param {Iterable<{ remove(): void }>} handles @param {string} where @param {(h: any) => void} [first]  runs before each remove(), inside its catch
*/
function removeEach(e, handles, where, first) {
	for (const h of handles) try {
		first?.(h);
		h.remove();
	} catch (err) {
		reportError(e, err, where, { soft: true });
	}
}
// node_modules/threedog/render/neutral.js
/** The gray of everything the engine draws until the game gives it a picture */
var NEUTRAL = 9211020;
/**
* A plain MeshLambertMaterial for engine code: neutral gray unless params say otherwise. params are three.js material properties.
* @internal
* @param {string} what who made it, for inspect.scene ('water', 'pickup', ...)
* @param {THREE.MeshLambertMaterialParameters} [params]
* @returns {THREE.MeshLambertMaterial}
*/
function neutralMaterial(what, params = {}) {
	const m = new MeshLambertMaterial({
		color: params.vertexColors ? 0xffffff : NEUTRAL,
		...params
	});
	m.userData.purpose = what;
	markEngineMade(m);
	return m;
}
// node_modules/threedog/render/prepare.js
var addTextures = (m, out) => {
	for (const k in m) if (m[k]?.isTexture) out.add(m[k]);
};
/** Every texture the materials under root hold in a slot (map, normalMap...); a texture reached only through a TSL node is uploaded by the compile @param {any} root @param {Set<any>} [out] */
function texturesOf(root, out = /* @__PURE__ */ new Set()) {
	root.traverse((o) => {
		for (const m of [].concat(o.material || [])) addTextures(m, out);
	});
	return out;
}
/** How an object is drawn: the same material builds a different program for each (an instanced or batched mesh has its own vertex stage, a skinned one its bones) @param {any} o */
var drawKind = (o) => o.isBatchedMesh ? "batch" : o.isInstancedMesh ? "instanced" : o.isSkinnedMesh ? "skinned" : "plain";
/** @internal The prepare step behind engine.gfx.prepare (one per engine, on engine.gfx._prep; core calls it through engine.gfx.prepareStep / markCompiled) */
var Prepare = class {
	constructor(engine) {
		this.engine = engine;
		const store = { known: /* @__PURE__ */ new WeakMap() };
		this._store = store;
		this._forget = (ev) => store.known.delete(ev.target);
		/** compileAsync calls made during play (inspect perf, the streaming test) */ this.compiles = 0;
		/** @internal the compile in flight, or null */ this._busy = null;
	}
	/** @internal compileAsync(obj) for what the frame really draws through: the post chain's scene pass, else the canvas (render/passCompile.js) */
	_compile(obj) {
		const e = this.engine, r = e.renderer;
		if (e.phase === "disposed") return Promise.resolve();
		const culled = [];
		obj.traverse((o) => {
			if (o.frustumCulled) {
				culled.push(o);
				o.frustumCulled = false;
			}
		});
		try {
			return Promise.resolve(compileForFrame(r, obj, e.camera, e.scene));
		} catch (err) {
			return Promise.reject(err);
		} finally {
			for (const o of culled) o.frustumCulled = true;
			const n = programCount(r), c = e.dev.budget.cost;
			if (n != null && c._programs >= 0) c._programs = n;
		}
	}
	/** @internal what is known of material m drawn as `kind`: true, the Promise of its compile, or undefined */
	get(m, kind) {
		return this._store.known.get(m)?.get(kind);
	}
	/** @internal Track m as drawn by `kind` (three's addEventListener skips a listener already added) */
	_know(m, kind, v) {
		m.addEventListener("dispose", this._forget);
		let k = this._store.known.get(m);
		if (!k) this._store.known.set(m, k = /* @__PURE__ */ new Map());
		k.set(kind, v);
	}
	/** @internal Drop every mark: the main scene pass was rebuilt (other samples, MRT or camera), so nothing compiled for the old one counts */
	forgetAll() {
		this._store.known = /* @__PURE__ */ new WeakMap();
	}
	/**
	* Materials under root count as compiled, each as the kind of object that holds it (start() calls it on the whole scene after compiling all of it).
	* Only what compileAsync collects: three's _projectObject skips an invisible object with its whole subtree and an object the camera's layers do not see,
	* so those were not compiled and must stay unknown (prepare compiles them when they are shown or the layer is turned on).
	* @param {any} root
	*/
	mark(root) {
		const cam = this.engine.camera;
		const walk = (o) => {
			if (o.visible === false) return;
			if (o.layers.test(cam.layers)) for (const m of [].concat(o.material || [])) this._know(m, drawKind(o), true);
			for (const c of o.children) walk(c);
		};
		walk(root);
	}
	/**
	* Upload obj's textures and compile its unseen materials. null: nothing to wait for, show it now. Otherwise a Promise that resolves (never rejects:
	* a shader error is the renderer's to report, and the object is shown as it would have been) when it may be shown.
	* @param {any} obj @returns {Promise<void> | null}
	*/
	run(obj) {
		const e = this.engine, r = e.renderer;
		if (!e.ready || e.phase === "disposed" || r.initialized === false) return null;
		const t0 = performance.now();
		const tex = /* @__PURE__ */ new Set(), waits = /* @__PURE__ */ new Set(), fresh = [], seen = /* @__PURE__ */ new Set();
		obj.traverse((o) => {
			const kind = drawKind(o);
			for (const m of [].concat(o.material || [])) {
				addTextures(m, tex);
				const k = this.get(m, kind);
				if (k === void 0) {
					const id = `${m.id}|${kind}`;
					if (!seen.has(id)) {
						seen.add(id);
						fresh.push([m, kind]);
					}
				} else if (k !== true) waits.add(k);
			}
		});
		for (const t of tex) r.initTexture(t);
		if (fresh.length) {
			this.compiles++;
			const done = (this._busy ? this._busy.then(() => this._compile(obj)) : this._compile(obj)).then(() => true, () => false).then((ok) => {
				for (const [m, kind] of fresh) if (this.get(m, kind) === done) {
					if (ok) this._know(m, kind, true);
					else this._store.known.get(m).delete(kind);
				}
				if (this._busy === done) this._busy = null;
			});
			this._busy = done;
			for (const [m, kind] of fresh) this._know(m, kind, done);
			waits.add(done);
		}
		if (tex.size || fresh.length) e.dev.budget.cost.add("upload", performance.now() - t0);
		return waits.size ? Promise.all(waits).then(() => {}) : null;
	}
};
// node_modules/threedog/core/assets/Baked.js
var TEX_KEYS = [
	"map",
	"normalMap",
	"roughnessMap",
	"metalnessMap",
	"emissiveMap",
	"aoMap",
	"alphaMap",
	"bumpMap",
	"lightMap",
	"specularMap",
	"envMap",
	"gradientMap",
	"displacementMap"
];
var LOST_SLOTS = [
	"lightMap",
	"specularMap",
	"gradientMap",
	"envMap"
];
var LOST = "[bake] '{name}': {list} cannot be stored in the cached / baked GLB and would come back missing. Keep this model out of the cache: assets.manifest({ models: { {name}: { build, cache: false } } }), or set {first} after loading";
/** Texture slots of m the GLB loses (toon ramp, lightMap, specularMap, envMap); [] when nothing is lost @param {any} m */
function lostSlots(m) {
	return LOST_SLOTS.filter((k) => m[k]?.isTexture);
}
/**
* Object (or geometry) -> GLB. Marks are written on a copy; the original is untouched.
* @returns {Promise<ArrayBuffer>}
*/
async function toGLB(value, name = "model") {
	const { GLTFExporter } = await import("./GLTFExporter-DsNk__7g.js");
	const geo = value.isBufferGeometry;
	const root = geo ? new Mesh(value, neutralMaterial("default", { vertexColors: !!value.attributes.color })) : value.clone();
	if (geo) root.userData.threedogGeometry = true;
	const mats = /* @__PURE__ */ new Map(), lost = /* @__PURE__ */ new Set();
	root.traverse((o) => {
		for (const m of [].concat(o.material ?? [])) for (const k of lostSlots(m)) lost.add(k);
	});
	if (lost.size) warnOnce(fmt(LOST, {
		name,
		list: [...lost].join(", "),
		first: [...lost][0]
	}));
	const tag = (m) => {
		if (!mats.has(m)) {
			const j = m.toJSON();
			for (const k of [
				"textures",
				"images",
				"uuid",
				"metadata",
				"userData",
				...TEX_KEYS
			]) delete j[k];
			const c = new MaterialLoader().parse({
				type: "MeshStandardMaterial",
				name: m.name,
				color: m.color?.getHex() ?? 0xffffff,
				vertexColors: m.vertexColors,
				transparent: m.transparent,
				opacity: m.opacity,
				side: m.side,
				roughness: 1,
				metalness: 0
			});
			for (const k of TEX_KEYS) if (m[k] && k in c) c[k] = m[k];
			c.userData = {
				...m.userData,
				threedogMat: j
			};
			mats.set(m, c);
		}
		return mats.get(m);
	};
	root.traverse((o) => {
		o.userData = {
			...o.userData,
			threedog: {
				cast: o.castShadow,
				receive: o.receiveShadow,
				hidden: !o.visible
			}
		};
		if (o.material) o.material = Array.isArray(o.material) ? o.material.map(tag) : tag(o.material);
	});
	return await new GLTFExporter().parseAsync(root, {
		binary: true,
		onlyVisible: false
	});
}
/** The part of a GLTFLoader result that toGLB exported: restores shadow flags, visibility and materials in place (other glTF files are unaffected). Returns the gltf. */
function restoreBaked(gltf) {
	const mats = /* @__PURE__ */ new Map();
	const rebuild = (m) => {
		const spec = m.userData.threedogMat;
		if (!spec) return m;
		if (!mats.has(m)) {
			const out = new MaterialLoader().parse(spec), { purpose } = m.userData;
			for (const k of TEX_KEYS) if (m[k] && k in out) out[k] = m[k];
			out.name = m.name;
			if (purpose) {
				out.userData.purpose = purpose;
				markEngineMade(out);
			}
			mats.set(m, out);
		}
		return mats.get(m);
	};
	gltf.scene.traverse((o) => {
		const t = o.userData.threedog;
		if (!t) return;
		o.castShadow = t.cast;
		o.receiveShadow = t.receive;
		o.visible = !t.hidden;
		delete o.userData.threedog;
		if (o.material) o.material = Array.isArray(o.material) ? o.material.map(rebuild) : rebuild(o.material);
	});
	return gltf;
}
/** A GLTFLoader result (already restoreBaked) -> the object that was exported (a geometry if toGLB was given one). */
function fromGLTF(gltf) {
	const kids = gltf.scene.children, root = kids.length === 1 ? kids[0] : gltf.scene;
	if (root.userData.threedogGeometry) {
		let g = null;
		root.traverse((o) => {
			if (!g && o.isMesh) g = o.geometry;
		});
		return g;
	}
	root.removeFromParent();
	return root;
}
// node_modules/threedog/core/assets/assetLoad.js
var BASE = BASE_URL;
var STALE = "The generator code for \"{name}\" has changed, so it is built from code now; run npm run bake once it is final";
var NO_CACHE = "[cache] the dev server has no threedog model cache (a plain Vite server without the threedog plugin): code-generated models are built every time. Use the vite config of the game template (threedog gameConfig) to cache them";
var CACHE_ERR = "[cache] the threedog model cache could not key \"{name}\" ({why}), so code-generated models are built every time; the vite config is fine, the dev server log has the cause";
var NOT_THERE = "not found (404: the server sent an HTML page instead, so the file is not at this path)";
var isHtml = (res) => /text\/html/i.test(res.headers.get("content-type") || "");
/** Error with the failing URL and HTTP status (status 0 = network / CORS / not an HTTP failure) */
var LoadError = class extends Error {
	/** @param {string} message @param {{ url: string, status?: number, transient?: boolean }} info transient: asking again may work (default: the server's own trouble, 5xx / 408 / 429) */
	constructor(message, { url, status = 0, transient = status >= 500 || status === 408 || status === 429 }) {
		super(message);
		this.url = url;
		this.status = status;
		this.transient = transient;
	}
};
var RETRIES = 2;
/**
* Run a download, and ask again after a wait (assets._retryMs, then 3x that) when it failed for a reason that may pass: the network dropped (fetch rejects), or the server was
* busy (LoadError.transient). A 404, a file that does not decode and a stopped load (task.signal) are not asked again. Without it one blip fell the whole game back to a placeholder
*/
async function retrying(assets, task, attempt) {
	for (let n = 0;; n++) try {
		return await attempt();
	} catch (err) {
		if (task.signal.aborted || n >= RETRIES || !(err instanceof LoadError ? err.transient : err?.name !== "AbortError")) throw err;
		await new Promise((res, rej) => {
			const t = setTimeout(res, assets._retryMs * 3 ** n);
			task.signal.addEventListener("abort", () => {
				clearTimeout(t);
				rej(task.signal.reason);
			}, { once: true });
		});
	}
}
/** Extensions a glTF file uses (reads only the JSON part, not the whole file) */
function gltfExtensions(buf) {
	const dv = new DataView(buf);
	let json;
	if (buf.byteLength >= 20 && dv.getUint32(0, true) === 0x46546c67) json = new TextDecoder().decode(new Uint8Array(buf, 20, dv.getUint32(12, true)));
	else json = new TextDecoder().decode(buf);
	try {
		return JSON.parse(json).extensionsUsed || [];
	} catch {
		return [];
	}
}
/** Download as ArrayBuffer, reporting progress when the server sends a length; records size and version headers on the task */
function download(assets, url, task) {
	task.phase("download", 0);
	return retrying(assets, task, () => downloadOnce(assets, url, task));
}
async function downloadOnce(assets, url, task) {
	const res = await assets.engine.host.fetch(url, { signal: task.signal });
	if (!res.ok) throw new LoadError(`${res.status} ${res.statusText}`.trim(), {
		url,
		status: res.status
	});
	if (isHtml(res)) throw new LoadError(NOT_THERE, {
		url,
		status: 404
	});
	const total = +(res.headers.get("content-length") || 0);
	task.source.version = res.headers.get("etag") || res.headers.get("last-modified") || null;
	let buf;
	if (total && res.body) {
		const reader = res.body.getReader(), parts = [];
		let got = 0;
		for (let r; !(r = await reader.read()).done;) {
			parts.push(r.value);
			got += r.value.length;
			task.progress = Math.min(1, got / total);
		}
		const all = new Uint8Array(got);
		let at = 0;
		for (const p of parts) {
			all.set(p, at);
			at += p.length;
		}
		buf = all.buffer;
	} else buf = await res.arrayBuffer();
	task.source.bytes = buf.byteLength;
	return buf;
}
/** Upload textures to the GPU now, so the first frame that shows them does not stall (the 'upload' phase). A WebGPURenderer before start() has no GPU to upload to and
*  throws if asked, so a load then leaves the texture for its first frame: this step only saves a stall, it never decides whether the load works */
function upload(assets, textures, task) {
	task.phase("upload");
	const r = assets.engine.renderer;
	if (r.initialized === false) return;
	for (const t of textures) r.initTexture(t);
}
/** Download a glTF, set up the Draco / KTX2 decoder it needs, parse it and upload its textures. Returns the gltf */
async function loadGltf(assets, url, task) {
	const buf = await download(assets, url, task), used = gltfExtensions(buf);
	task.phase("decode");
	const held = [];
	try {
		if (used.includes("KHR_draco_mesh_compression")) held.push((await hold(assets, "draco")).release);
		if (used.includes("KHR_texture_basisu")) held.push((await hold(assets, "ktx2")).release);
		return await parseGltf(assets, url, task, buf);
	} finally {
		for (const r of held) r();
	}
}
async function parseGltf(assets, url, task, buf) {
	task.signal.throwIfAborted();
	const mgr = new LoadingManager(), missing = task.missing;
	mgr.onError = (ref) => {
		if (!missing.includes(ref)) missing.push(ref);
	};
	const prev = assets.gltf.manager;
	assets.gltf.manager = mgr;
	const parsing = assets.gltf.parseAsync(buf, LoaderUtils.extractUrlBase(url));
	assets.gltf.manager = prev;
	let gltf;
	try {
		gltf = restoreBaked(await parsing);
	} catch (err) {
		throw new LoadError(String(err?.message ?? err) + (missing.length ? ` (missing: ${missing.join(", ")})` : ""), { url: missing[0] ?? url });
	}
	if (task.signal.aborted) return gltf;
	await noteFailedTextures(gltf, missing);
	task.source.animations = gltf.animations.map((a) => a.name);
	upload(assets, texturesOf(gltf.scene), task);
	return gltf;
}
/** GLTFLoader swallows a texture that fails to decode (KTX2 / basis transcoder, bad image): it logs "Couldn't load texture" and the material just has no map,
*  and the LoadingManager never hears of it. Its texture cache still holds the answer (null), so a model that arrived without a texture is recorded as
*  missing a reference: loading shows it as partial instead of ok. Names are the image file, or "embedded texture" for data inside the file */
async function noteFailedTextures(gltf, missing) {
	const cache = gltf.parser?.textureCache;
	if (!cache) return;
	for (const [key, p] of Object.entries(cache)) {
		if (await p) continue;
		const ref = key.slice(0, key.lastIndexOf(":"));
		const name = /^\d+$/.test(ref) ? `embedded texture (buffer view ${ref}, failed to decode)` : ref.startsWith("data:") ? "embedded texture (failed to decode)" : ref;
		if (!missing.includes(name)) missing.push(name);
	}
}
/** Load a texture (.ktx2 through KTX2Loader, .hdr through HDRLoader), apply the entry's options and upload it */
async function loadTexture(assets, e, task) {
	if (e.opts.build || e.opts.texture) {
		task.phase("build");
		const t = e.opts.texture ?? await e.opts.build.call({
			palette: assets.palette,
			engine: assets.engine
		});
		if (!t?.isTexture) throw new LoadError(`the texture generator returned ${t === null ? "null" : typeof t}, not a THREE.Texture`, { url: null });
		return t;
	}
	task.phase("download");
	const ktx = /\.ktx2(\?|$)|^data:image\/ktx2/i.test(e.url);
	const hdr = /\.hdr(\?|$)/i.test(e.url);
	const t = await retrying(assets, task, async () => {
		try {
			if (ktx) {
				const d = await hold(assets, "ktx2");
				try {
					task.signal.throwIfAborted();
					return await d.loader.loadAsync(e.url);
				} finally {
					d.release();
				}
			}
			if (hdr) return await new (await (import("./HDRLoader-Cr79E78i.js"))).HDRLoader().loadAsync(e.url);
			return await assets.tex.loadAsync(e.url);
		} catch (err) {
			if (task.signal.aborted) throw err;
			let down = false;
			const status = await assets.engine.host.fetch(e.url, { method: "HEAD" }).then((r) => !r.ok ? r.status : isHtml(r) ? 404 : 0, () => (down = true, 0));
			throw new LoadError(status === 404 ? NOT_THERE : status ? `HTTP ${status}` : String(err?.message ?? "not a decodable image"), {
				url: e.url,
				status,
				...down && { transient: true }
			});
		}
	});
	if (task.signal.aborted) return t;
	t.userData.url = e.url;
	if (e.opts.color === false) t.colorSpace = "";
	else if (!t.isCompressedTexture && !hdr) t.colorSpace = SRGBColorSpace;
	t.anisotropy = maxAnisotropy(assets.engine.renderer);
	if (e.opts.pixelated) {
		t.magFilter = NearestFilter;
		t.minFilter = NearestMipmapNearestFilter;
	}
	if (e.opts.repeat) {
		t.wrapS = t.wrapT = RepeatWrapping;
		t.repeat.set(e.opts.repeat[0], e.opts.repeat[1]);
	}
	upload(assets, [t], task);
	return t;
}
/**
* Use a decoder for one load: it is created on first use and counts as busy until release(), then, after assets._decoderIdleMs without another user, it is disposed
* and its worker goes back to the engine's budget (a game that loaded one compressed model would otherwise keep a thread for the rest of the session). The next load makes a new one.
* @returns {Promise<{ loader: any, release: () => void }>}
*/
async function hold(assets, kind) {
	const d = assets._dec[kind] ||= {
		busy: 0,
		timer: 0
	};
	d.busy++;
	clearTimeout(d.timer);
	const release = () => {
		if (--d.busy) return;
		d.timer = setTimeout(() => dropDecoder(assets, kind), assets._decoderIdleMs);
		d.timer.unref?.();
	};
	try {
		return {
			loader: await decoder(assets, kind),
			release
		};
	} catch (err) {
		release();
		throw err;
	}
}
/** Dispose an idle decoder and give its worker back (the loader is made again by the next hold) */
function dropDecoder(assets, kind) {
	assets._dec[kind].timer = 0;
	if (!assets[kind]) return;
	assets[kind].dispose();
	assets[kind] = null;
	delete assets._loaders[kind];
	assets.engine.threads?.release(kind);
	if (kind === "draco") assets.gltf.setDRACOLoader(null);
	else assets.gltf.setKTX2Loader(null);
}
/** Import and create DRACOLoader / KTX2Loader on first use. Decoders default to the ones shipped with three (vite bundles them); if createEngine({ decoders }) is set, download from there */
function decoder(assets, kind) {
	return assets._loaders[kind] ||= (async () => {
		const dir = assets.engine._decoders;
		if (kind === "draco") {
			const { DRACOLoader } = await import("./DRACOLoader-89Y_f28u.js");
			assets.draco = new DRACOLoader().setWorkerLimit(assets.engine.threads.decoder("draco"));
			if (dir) assets.draco.setDecoderPath(dir + "draco/");
			assets.gltf.setDRACOLoader(assets.draco);
			return assets.draco;
		}
		const { KTX2Loader } = await import("./KTX2Loader-CqZL7NWV.js");
		const r = assets.engine.renderer;
		await assets.engine._startRenderer();
		assets.ktx2 = new KTX2Loader().detectSupport(r).setWorkerLimit(assets.engine.threads.decoder("ktx2"));
		if (dir) assets.ktx2.setTranscoderPath(dir + "basis/");
		assets.gltf.setKTX2Loader(assets.ktx2);
		return assets.ktx2;
	})();
}
/** Download a sound file and decode it. Decoding needs no click, so the context is made here if the first click has not come yet */
async function loadAudio(assets, e, task) {
	const { audio } = assets.engine;
	audio._init();
	const { ctx } = audio;
	if (!ctx) throw new LoadError("this browser has no Web Audio", { url: e.url });
	const buf = await download(assets, e.url, task);
	task.phase("decode");
	try {
		return await ctx.decodeAudioData(buf);
	} catch (err) {
		throw new LoadError(`not a sound file this platform can decode, ogg and mp3 work everywhere; native cannot decode opus or aac (${err?.message ?? err})`, { url: e.url });
	}
}
/** FontFace descriptors an asset pack's fonts entry may carry (everything else on the entry is the asset's own: url, family, critical...) */
var FONT_DESCRIPTORS = [
	"weight",
	"style",
	"stretch",
	"unicodeRange",
	"display",
	"featureSettings",
	"variationSettings"
];
/**
* Download a font file and add it to document.fonts as a FontFace (family = entry.family, else the asset name). Downloaded with fetch
* (not the FontFace url source) so a 404 reports its HTTP status like any other asset; the face is decoded before it is added, so a
* broken file fails here instead of silently falling back to the system font. Returns the FontFace
*/
async function loadFont(assets, e, task) {
	const family = e.opts.family ?? e.name;
	if (typeof family !== "string" || /["'();\\<>]/.test(family)) throw new LoadError(`font family ${JSON.stringify(family)} must be a plain name without quotes, brackets, ';' or '\\', e.g. family: 'PixelFont'`, { url: e.url });
	const buf = await download(assets, e.url, task);
	task.phase("decode");
	const desc = Object.fromEntries(FONT_DESCRIPTORS.filter((k) => e.opts[k] != null).map((k) => [k, String(e.opts[k])]));
	const host = assets.engine.host;
	let face;
	try {
		face = await host.fonts.make(family, buf, desc);
	} catch (err) {
		throw new LoadError(`not a font the browser can read (${err.message})`, { url: e.url });
	}
	if (!task.signal.aborted) host.fonts.add(face);
	return face;
}
/** Stand-ins for a degradable asset that failed: neutral gray (hard rule 1: the engine has no art of its own) */
function placeholder(type) {
	if (type === "texture") {
		const t = new DataTexture(new Uint8Array([
			128,
			128,
			128,
			255
		]), 1, 1);
		t.needsUpdate = true;
		return t;
	}
	if (type === "model") {
		const g = new Group();
		g.add(new Mesh(new BoxGeometry(1, 1, 1).translate(0, .5, 0), neutralMaterial("default")));
		g.name = "placeholder";
		return {
			scene: g,
			animations: []
		};
	}
	return null;
}
/** Code-generated model: baked file -> dev cache -> build now (Assets.cached, internal); returns { scene, animations, geometry? } */
async function generated(assets, name, build, params, task) {
	const wrap = (v) => v.isBufferGeometry ? {
		geometry: v,
		scene: new Mesh(v, neutralMaterial("default", { vertexColors: !!v.attributes.color })),
		animations: []
	} : {
		scene: v,
		animations: v.animations ?? []
	};
	const same = JSON.stringify(params ?? null);
	const ctx = {
		palette: assets.palette,
		engine: assets.engine
	};
	const colored = Object.keys(assets.palette).length > 0;
	const baked = (await bakedIndex(assets))[name];
	task.signal.throwIfAborted();
	const bakedOk = baked && JSON.stringify(baked.params ?? null) === same && (!colored || baked.source === "file");
	const file = async (url) => wrap(fromGLTF(await loadGltf(assets, url, task)));
	if (!assets.store.dev) return bakedOk ? file(BASE + "models/baked/" + baked.file) : wrap(await build.call(ctx, params));
	const { info, why } = await assets.store.assetKey({
		name,
		src: String(build),
		params: colored ? [params ?? null, ctx.palette] : params ?? null
	});
	task.signal.throwIfAborted();
	if (!info) {
		warnOnce(coded("asset-cache", why ? fmt(CACHE_ERR, {
			name,
			why
		}) : NO_CACHE), why ? "asset-cache-err" : void 0);
		return bakedOk ? file(BASE + "models/baked/" + baked.file) : wrap(await build.call(ctx, params));
	}
	if (bakedOk) {
		if (baked.source === "file" || baked.key === info.key) return file(BASE + "models/baked/" + baked.file);
		warnOnce(coded("asset-cache", fmt(STALE, { name })));
	}
	if (info.hit) return file(assets.store.url(info.key, "glb"));
	const t0 = performance.now(), v = await build.call(ctx, params);
	if (performance.now() - t0 >= assets.store.cacheMinMs && assets.entries.get(name)?.opts.cache !== false) toGLB(v, name).then((buf) => assets.store.write(info.key, "glb", buf)).catch((err) => warnOnce(coded("asset-cache", "[cache] could not store a built model in .threedog/cache (" + err.message + "); it is built again next time")));
	return wrap(v);
}
/** Bake manifest public/models/baked/index.json (empty if missing: a 404 means nothing was baked; any other failure or a malformed file is said once) */
function bakedIndex(assets) {
	const bad = (why) => {
		warnOnce(coded("asset-cache", `[assets] the bake manifest models/baked/index.json could not be used (${why}); baked models are ignored and built again`));
		return {};
	};
	return assets._baked ||= assets.engine.host.fetch(BASE + "models/baked/index.json").then((r) => r.ok ? r.text() : r.status === 404 ? "{}" : bad("HTTP " + r.status)).then((t) => {
		try {
			const m = typeof t === "string" ? JSON.parse(t) : t;
			return m && typeof m === "object" && !Array.isArray(m) ? m : bad("the top level is not an object: " + String(t).slice(0, 20));
		} catch (e) {
			return bad(e.message);
		}
	}, (e) => bad(e.message));
}
// node_modules/threedog/core/ops/sharedPoint.js
/** The one layer table, lowest first. Who uses which: engine = the engine's own defaults and drivers, game = game code and
*  game modules (the default), effect = temporary effects (weather, bullet time), system = cutscenes, menus, photo tools, settings = the
*  player's settings menu (restrict only), debug = debug overrides and panels. Settings is above system so the player's restriction holds in a
*  cutscene too (screen shake turned off stays off there); only debug can override it. */
var LAYERS = {
	engine: 0,
	game: 200,
	effect: 300,
	system: 400,
	settings: 500,
	debug: 600
};
var NUM_OPS = [
	"set",
	"add",
	"mul",
	"clamp"
];
var LAYERED = /* @__PURE__ */ new Set(["number", "value"]);
var KINDS = [
	"number",
	"value",
	"any",
	"top",
	"one"
];
var fail = (msg) => codedError("mod-owner", msg);
/** what a value was, readable in a message: JSON.stringify turns NaN / Infinity into null, which hides the mistake */
var shown = (v) => typeof v === "number" ? String(v) : JSON.stringify(v) ?? String(v);
/**
* The one check of a number point's value, the same on engine.mod and handle.change (a NaN slipped in through either one makes the point NaN
* from then on). set / add / mul: a finite number; clamp: { min?, max? } with each given bound a finite number and min <= max.
* @param {string} op @param {any} v @param {string} call the call as the message names it
*/
function numCheck(op, v, call) {
	const bad = (expected, eg) => codedError("shared-value", `${call}: ${expected}, got ${op}: ${shown(v)}. Fix: ${eg}`);
	if (op !== "clamp") {
		if (!Number.isFinite(v)) throw bad(`${op} is a finite number`, `${op}: 0.5`);
		return;
	}
	if (!v || typeof v !== "object" || Array.isArray(v)) throw bad("clamp is { min?, max? }", "clamp: { min: 0, max: 10 }");
	const { min, max } = v;
	for (const [k, b] of [["min", min], ["max", max]]) if (b != null && !Number.isFinite(b)) throw bad(`clamp.${k} is a finite number when given (leave it out for no bound)`, `clamp: { ${k}: 10 }`);
	if (min != null && max != null && min > max) throw bad(`clamp.min must be <= clamp.max (min ${min} > max ${max})`, `clamp: { min: ${max}, max: ${min} }`);
}
/**
* freeze('x') and freeze({ owner: 'x' }) both work everywhere an owner is named
* @param {string | { owner?: string } | undefined} a @param {any} [b] @returns {{ owner: string, opts: any }}
*/
function ownerArgs(a, b, fallback = "game") {
	if (a && typeof a === "object") return {
		owner: a.owner ?? fallback,
		opts: a
	};
	return {
		owner: /** @type {string | undefined} */ a ?? fallback,
		opts: b ?? {}
	};
}
/** 'sky.flash' or 'move.speed[player]': the name a message and describe().shared use */
var label = (name, id) => id == null ? name : `${name}[${id}]`;
/** a value as describe / how-strings / the changed line print it (a rule's value may be a function; JSON.stringify(undefined) is undefined) */
var showValue = (v) => {
	if (typeof v === "number") return String(+v.toFixed(4));
	if (typeof v === "function") return "function";
	try {
		return JSON.stringify(v) ?? String(v);
	} catch {
		return String(v);
	}
};
/** One shared point. Made by engine.mod.define; games normally only call engine.mod(name, ...) and read value(). */
var Stack = class {
	/** @param {any} all the registry @param {string} name @param {any} o */
	constructor(all, name, { kind = "number", base, min = -1e400, max = 1e400, save = true, onChange = null, per = false, byKey = false, manual = null, settingsSet = false, important = false, levels = null, choices = null }) {
		if (!KINDS.includes(kind)) throw fail(`engine.mod.define('${name}', { kind }): kind is ${KINDS.join(" / ")}, got ${JSON.stringify(kind)}`);
		if (typeof important !== "boolean") throw codedError("shared-value", `engine.mod.define('${name}', { important }): important is true or false, got ${shown(important)}. Fix: { important: true }`);
		this.all = all;
		this.name = name;
		this.kind = kind;
		/** stays on the "values being changed now" line (stacks.changed) even at its base */
		this.important = important;
		this.base = base ?? (kind === "number" ? 1 : kind === "any" ? false : null);
		if (kind === "number" && !Number.isFinite(this.base)) throw codedError("shared-value", `engine.mod.define('${name}', { base }): base is a finite number, got ${shown(this.base)}. Fix: { base: 1 }`);
		for (const [k, b] of [["min", min], ["max", max]]) if (typeof b !== "number" || Number.isNaN(b)) throw codedError("shared-value", `engine.mod.define('${name}', { ${k} }): ${k} is a number (leave it out for no bound), got ${shown(b)}`);
		if (min > max) throw codedError("shared-value", `engine.mod.define('${name}', { min, max }): min must be <= max, got min ${min} > max ${max}. Fix: { min: ${max}, max: ${min} }`);
		this.min = min;
		this.max = max;
		this.save = save;
		this.per = per;
		if (levels != null && (kind !== "value" || !Array.isArray(levels) || !levels.length || levels.some((l) => typeof l !== "string"))) throw codedError("shared-value", `engine.mod.define('${name}', { levels }): levels is a non-empty list of level names on a kind 'value' point, e.g. { kind: 'value', levels: ['low', 'high'] }; got ${shown(levels)}`);
		/** @type {string[] | null} the precision levels this point takes, low to high (render/graphics.js) */ this.levels = levels ? [...levels] : null;
		if (this.levels) {
			this.base ??= this.levels[this.levels.length - 1];
			this._level(this.base, `engine.mod.define('${name}', { base })`);
		}
		if (choices != null && (kind !== "value" || typeof choices !== "function")) throw codedError("shared-value", `engine.mod.define('${name}', { choices }): choices is a function returning [{ value, why? }] on a kind 'value' point; got ${shown(choices)}`);
		/** @type {null | (() => { value: any, why?: string }[])} what the menu offers, with the reason a value is unavailable (render/graphics.js defineMethodPoints) */ this.choices = choices;
		/** the ids are names (an action, a player), not world record ids: a removed record of that name does not end them (stacks._hook) */
		this.byKey = byKey;
		/** @type {Set<(id: string | null) => void>} define's onChange is the first follower */ this._watchers = /* @__PURE__ */ new Set();
		if (onChange) this._watchers.add(onChange);
		/** the copyable "take it over on purpose" call the conflict error offers (a module's own takeover entry); default: a set on the system layer */
		this.manual = manual;
		/** the settings layer may set here (key bindings: the player's rebinding replaces the game's keys, it is not a restriction) */
		this.settingsSet = settingsSet;
		/** @type {Map<string, Map<string, any>>} id ('' when not per record) -> owner -> entry */
		this._by = /* @__PURE__ */ new Map();
		this._ver = 0;
		this._memo = /* @__PURE__ */ new Map();
	}
	/** @internal */
	_map(id, make) {
		let m = this._by.get(id ?? "");
		if (!m && make) this._by.set(id ?? "", m = /* @__PURE__ */ new Map());
		return m;
	}
	/**
	* Add or replace owner's entry (engine.mod and ctx.mod call this). number: exactly one of set / add / mul / clamp ({ min, max });
	* value: set; any / one: nothing needed (holding is the value; value is optional data); top: value (e.g. the camera focus).
	* @returns {{ owner: string, remove(): void, change(value: any): boolean }}
	*/
	take(o) {
		const { owner, layer, op, value, clock, at, priority } = this._entry(o);
		const m = this._map(o.id, true), old = m.get(owner);
		this._clash(m, owner, op, layer, at);
		const before = this._plain() ? this.value(o.id) : void 0;
		const until = o.for != null ? this.all._nowOf(clock) + o.for : null;
		m.delete(owner);
		const ent = {
			owner,
			id: o.id ?? null,
			since: this.all._at(),
			where: old ? old.where : callerAt(),
			op,
			value,
			layer,
			clock,
			until,
			priority
		};
		m.set(owner, ent);
		this.all.engine._picture?.sharedTook(this.name, ent);
		if (ent.until != null) this.all._timedDirty = true;
		this._tell(o.id, before);
		return {
			owner,
			remove: () => {
				this._drop(owner, o.id, ent);
			},
			change: (v) => this._rewrite(ent, v, at)
		};
	}
	/**
	* @internal The one check of an entry (owner, layer, the op and its value, per id, for), the same for engine.mod and for a save putting entries back (_fromSave):
	* a load that skipped it let a damaged save make a point NaN. Throws naming the call; touches nothing.
	* @returns {{ owner: string, layer: string, op: string | null, value: any, clock: string, at: string, priority: number }}
	*/
	_entry(o) {
		const { owner } = o, at = label(this.name, o.id);
		if (!owner || typeof owner !== "string") throw fail(`engine.mod('${at}', { owner }): owner is a non-empty string naming who changes it, e.g. 'my-menu', got ${JSON.stringify(owner)}`);
		const layer = o.layer ?? "game";
		if (!(layer in LAYERS)) throw codedError("shared-layer", `engine.mod('${at}', { layer }): layer is one of ${Object.keys(LAYERS).join(" < ")}, got ${JSON.stringify(layer)}`);
		let op = null, value;
		if (this.kind === "number") {
			const ops = NUM_OPS.filter((k) => o[k] !== void 0);
			if (ops.length !== 1) throw fail(`engine.mod('${at}', { owner: '${owner}', ... }): give exactly one of set / add / mul / clamp, e.g. { owner: '${owner}', mul: 0.5 }; got ${ops.length ? ops.join(" + ") : "none"}`);
			op = ops[0];
			value = o[op];
			numCheck(op, value, `engine.mod('${at}', { owner: '${owner}', ${op} })`);
		} else if (this.kind === "value") {
			if (o.set === void 0 || NUM_OPS.some((k) => k !== "set" && o[k] !== void 0)) throw fail(`engine.mod('${at}', { owner: '${owner}', set }): '${this.name}' holds a value (a color, a string, a flag), so only set works, e.g. { owner: '${owner}', set: ${JSON.stringify(this.base ?? "#88aacc")} }`);
			op = "set";
			value = o.set;
			if (this.levels) this._level(value, `engine.mod('${at}', { owner: '${owner}', set })`);
		} else value = o.value ?? (this.kind === "top" ? null : true);
		if (layer === "settings") this._restricts(op, value, `engine.mod('${at}', { owner: '${owner}', layer: 'settings', ${op}: ${JSON.stringify(value)} })`);
		if (this.per === true && o.id == null) throw fail(`engine.mod('${this.name}'): this point is per record, pass { id }, e.g. { owner: '${owner}', id: 'slime_3', ... }`);
		if (!this.per && o.id != null) throw fail(`engine.mod('${at}'): '${this.name}' is not per record, so { id } would be kept but never read; define it as { per: 'optional' } to hold one value per id, or drop the id`);
		const clock = o.clock ?? "real";
		if (o.for != null && !(o.for >= 0 && Number.isFinite(o.for))) throw fail(`engine.mod('${at}', { for }): for is seconds >= 0 on clock '${clock}', got ${JSON.stringify(o.for)}`);
		if (this.kind === "top" && o.priority !== void 0 && (typeof o.priority !== "number" || Number.isNaN(o.priority))) throw fail(`engine.mod('${at}', { priority }): priority is a number (Infinity allowed), got ${shown(o.priority)}`);
		const priority = this.kind === "top" ? o.priority ?? 0 : 0;
		return {
			owner,
			layer,
			op,
			value,
			clock,
			at,
			priority
		};
	}
	/**
	* @internal A saved list of entries ({ owner, id, op, value, layer, clock, left }) checked as engine.mod would take them, one after another: each entry by _entry,
	* and the list by the conflict rule (two owners setting one layer). Why the list on its own: the entries a load keeps (system / settings / debug) are on other
	* layers than the saved ones, so they cannot clash with them. Throws on the first bad entry and touches nothing (the caller keeps what the point had).
	* @param {any} list @param {(layer: any) => string} layerOf how the registry files a saved layer @returns {any[]} the entries, normalized
	*/
	_fromSave(list, layerOf) {
		if (!Array.isArray(list)) throw fail(`'${this.name}': a list of entries, got ${shown(list)}`);
		const seen = /* @__PURE__ */ new Map();
		const stale = !this.per && list.some((e) => e && typeof e === "object" && e.id != null);
		if (stale) warnOnce(`'${this.name}': a saved entry carried an id although the point is not per record; it never changed the value and was dropped. Define the point as { per: 'optional' } if the id matters.`);
		return (stale ? list.filter((e) => !(e && typeof e === "object" && e.id != null)) : list).map((e) => {
			if (!e || typeof e !== "object") throw fail(`'${this.name}': an entry is an object, got ${shown(e)}`);
			const op = e.op, left = e.left == null ? void 0 : Math.max(0, e.left);
			const o = {
				owner: e.owner,
				id: e.id ?? void 0,
				layer: layerOf(e.layer),
				clock: e.clock ?? "real",
				for: left,
				...NUM_OPS.includes(op) ? { [op]: e.value } : {}
			};
			const c = this._entry(o), m = seen.get(o.id ?? "") ?? /* @__PURE__ */ new Map();
			seen.set(o.id ?? "", m);
			this._clash(m, c.owner, c.op, c.layer, c.at);
			m.set(c.owner, {
				owner: c.owner,
				op: c.op,
				layer: c.layer,
				where: null
			});
			return {
				owner: c.owner,
				id: o.id ?? null,
				op: c.op,
				value: c.value,
				layer: c.layer,
				clock: c.clock,
				left: left ?? null
			};
		});
	}
	/** @internal the settings layer only restricts: a number goes down (mul 0..1, clamp with only a max), a value point goes off (set false).
	*  Checked on take and on handle.change, so a settings entry cannot be raised afterwards either */
	_restricts(op, value, call) {
		if (!LAYERED.has(this.kind) || this.settingsSet) return;
		if (this.kind === "number" ? op === "mul" && value >= 0 && value <= 1 || op === "clamp" && value.min == null && value.max != null : value === false) return;
		const fix = this.kind !== "number" ? `{ layer: 'settings', set: false } to switch it off, or leave it out to allow what the scene chose` : op === "mul" ? `a factor from 0 to 1, e.g. { layer: 'settings', mul: 0.5 }; a value above 1 raises it: write that on the game layer instead` : op === "clamp" ? `only a ceiling, e.g. { layer: 'settings', clamp: { max: ${JSON.stringify(value.max ?? value.min)} } }; a floor (min) raises the value: write it on the game layer instead` : `a ceiling { layer: 'settings', clamp: { max: ${JSON.stringify(value)} } } or a factor { layer: 'settings', mul: 0.5 }`;
		throw codedError("shared-settings", `${call}: the settings layer only restricts (it can turn things down or off, never up or on). Fix: ${fix}`);
	}
	/**
	* @internal handle.change(v): the entry's value rewritten in place (same op, layer, owner, position), so a per-frame contribution is one entry
	* for its whole life and one tracked handle (ctx.mod), not a new entry and a new cleanup handle every frame. A stale or removed handle changes
	* nothing (false), like its remove(). An object value is always taken as changed (the caller may have mutated the same object).
	*/
	_rewrite(ent, v, at) {
		const m = this._map(ent.id);
		if (!m || m.get(ent.owner) !== ent) return false;
		if (this.kind === "number") numCheck(ent.op, v, `handle.change() on '${at}' (owner '${ent.owner}', ${ent.op})`);
		else if (this.kind === "value" && v === void 0) throw fail(`handle.change() on '${at}': a value point needs a value, got undefined`);
		if (ent.layer === "settings") this._restricts(ent.op, v, `handle.change(${JSON.stringify(v)}) on '${at}' (settings layer, ${ent.op})`);
		if (ent.value === v && (v === null || typeof v !== "object")) return true;
		ent.value = v;
		this._changed(ent.id ?? void 0);
		return true;
	}
	/** @internal the conflict rule: another owner's set on the same layer, or another holder of an exclusive slot. The engine never picks silently:
	*  every build (development and release alike) throws naming both sides with copyable fixes; the earlier entry stays. */
	_clash(m, owner, op, layer, at) {
		const slot = this.kind === "one";
		if (!slot && op !== "set") return;
		for (const e of m.values()) {
			if (e.owner === owner || !slot && (e.op !== "set" || e.layer !== layer)) continue;
			const side = (n, w) => `'${n}'${w ? ` (${w})` : ""}`, both = `${side(e.owner, e.where)} and ${side(owner, callerAt())}`;
			const msg = slot ? `'${at}' is an exclusive slot: ${both} both provide it. Rule: only one owner may hold an exclusive slot. Fix: engine.use(yourModule(), { replaces: '${this.name}' }) (unloads '${e.owner}' cleanly, its changes go with it), or install only one of them` : `'${at}': two owners set it on layer '${layer}': ${both}. Rule: on each layer only one owner sets a value; add / mul cooperate. Fix, one of: ` + (this.kind === "number" ? `(1) contribute instead of deciding: engine.mod('${this.name}', { owner: '${owner}', mul: 0.5 }); ` : `(1) end the other first (its handle's remove()); `) + `(2) decide on another layer: engine.mod('${this.name}', { owner: '${owner}', set: ..., layer: '${layer === "game" ? "effect" : "game"}' }); (3) take it over on purpose: ${this.manual ?? `engine.mod('${this.name}', { owner: '${owner}', set: ..., layer: 'system' }) (hides every layer below)`}`;
			throw codedError(slot ? "shared-taken" : "shared-conflict", msg);
		}
	}
	/** @internal remove owner's entry (only `ent` when given: a stale handle removes nothing) */
	_drop(owner, id, ent) {
		const m = this._map(id), before = this._plain() ? this.value(id) : void 0;
		if (!m || ent && m.get(owner) !== ent || !m.delete(owner)) return false;
		if (!m.size && (id ?? "") !== "") this._by.delete(id);
		this._tell(id, before);
		return true;
	}
	/** @internal whose value is a plain number or value, compared before and after a change (any / one / top: the holders are the value, always news) */
	_plain() {
		return this.kind === "number" || this.kind === "value";
	}
	/**
	* @internal entries changed: followers hear it only when the value did (a preset writing the level that already runs, a hold ending under a higher one),
	* so a watcher that rebuilds never runs for nothing. An object value is always news (the caller may have changed the same object).
	* @param {string | null | undefined} id @param {any} before the value before, undefined for the holder kinds
	*/
	_tell(id, before) {
		this._ver++;
		if (this._plain() && Object.is(before, this.value(id ?? void 0)) && (typeof before !== "object" || before === null)) this.all._version++;
		else this._changed(id);
	}
	/** @internal */
	_changed(id) {
		this._ver++;
		this.all._version++;
		for (const fn of [...this._watchers]) fn(id ?? null);
	}
	/** @internal Follow every change, in registration order: several parts follow one point (the tier: lights, post chain, cascades, terrain, weather) @param {(id: string | null) => void} fn @returns {{ remove(): void }} */
	watch(fn) {
		this._watchers.add(fn);
		return { remove: () => {
			this._watchers.delete(fn);
		} };
	}
	/** @internal The one way to change the base: it tells the followers, which a bare write to .base did not @param {any} v */
	setBase(v) {
		if (Object.is(this.base, v)) return;
		if (this.kind === "number" && !Number.isFinite(v)) throw codedError("shared-value", `engine.mod.get('${this.name}').setBase(v): v is a finite number, got ${shown(v)}. Fix: setBase(1)`);
		if (this.levels) this._level(v, `engine.mod.get('${this.name}').setBase(v)`);
		this.base = v;
		this._changed();
	}
	/** @internal a level point's value is one of its levels @param {any} v @param {string} call */
	_level(v, call) {
		if (!this.levels.includes(v)) throw codedError("shared-value", `${call}: '${this.name}' takes one of its levels ${this.levels.map((l) => `'${l}'`).join(" | ")}, got ${shown(v)}`);
	}
	/** @internal End owner's entry by name (engine holds: the halt handle); games end theirs with the handle's remove(). false when it held none @param {string} owner @param {{ id?: string }} [o] */
	release(owner, { id } = {}) {
		return this._drop(owner, id);
	}
	/** Drop every entry for record id (world.remove does it, so no orphan entries) @param {string} id */
	dropId(id) {
		this._memo.delete(id);
		if (!this._by.get(id)) return;
		this._by.delete(id);
		this._changed(id);
	}
	/** @param {string} owner @param {string} [id] */
	has(owner, id) {
		return !!this._map(id)?.has(owner);
	}
	/** Number of entries (for id, or the global ones) */
	size(id) {
		return this._map(id)?.size ?? 0;
	}
	/** Owner names in the order they took it @param {string} [id] */
	names(id) {
		return [...this._map(id)?.keys() ?? []];
	}
	/**
	* The current value: always equal to recomputing from base + the entries now present.
	* number / value: the layered result; any: true while anyone holds it; top: the value of the holder in charge (highest priority, latest among equals; or base); one: the holder's owner name or null.
	* base: a base kept elsewhere (a character's own speed: the game writes player.speed, the point only holds the modifiers), default the point's.
	* per: 'optional' points combine the entries without an id (every record) with the record's own, the record's after, so its set wins a tie.
	* @param {string} [id] @param {any} [base]
	*/
	value(id, base = this.base) {
		const m = this._map(id), all = this.per === "optional" && id != null ? this._map(void 0) : null;
		if (this.kind === "any") return m?.size || all?.size ? true : base;
		if (this.kind === "top") {
			const t = this.top(id);
			return t ? t.value : base;
		}
		if (this.kind === "one") return this.top(id)?.owner ?? null;
		const num = this.kind === "number", fit = (v) => num ? Math.min(this.max, Math.max(this.min, v)) : v;
		if (!m?.size && !all?.size) return fit(base);
		const k = id ?? "", c = this._memo.get(k);
		if (c && c.ver === this._ver && Object.is(c.base, base)) return c.v;
		const list = this._list(m, all), v = fit(this._combine(list, base));
		if (c) {
			c.ver = this._ver;
			c.base = base;
			c.v = v;
		} else this._memo.set(k, {
			ver: this._ver,
			base,
			v
		});
		if (DEV) this._hint(list, v, id);
		return v;
	}
	/** @internal dev, once per point and owner: a game-layer set is shown as another number because effects above changed it. Not a warning
	*  (that is the rule: effects apply on top of what the game set); it says why the screen differs and how to lock the number.
	*  A switch is a warning instead: the lower layer's set loses outright, so it names the holder and its layer. */
	_hint(list, v, id) {
		let lead = null;
		for (const e of list) if (e.op === "set" && (!lead || LAYERS[e.layer] >= LAYERS[lead.layer])) lead = e;
		if (typeof v === "boolean") {
			if (lead) {
				for (const e of list) if (e.op === "set" && e.value !== v && LAYERS[e.layer] < LAYERS[lead.layer]) warnOnce(`'${e.owner}' set ${label(this.name, id)} ${e.value} (${e.layer} layer), but '${lead.owner}' holds it ${lead.value} on the ${lead.layer} layer, which wins; the shown value is ${v}. Lift that hold, or set it from a layer above ${lead.layer}, if ${e.value} is wanted.`, `shared-hint:${this.name}:${e.owner}`);
			}
			return;
		}
		if (!lead || lead.layer !== "game" || typeof v !== "number" || Math.abs(v - lead.value) < 1e-9) return;
		if (!list.filter((e) => LAYERS[e.layer] > LAYERS.game).length) return;
		note(`'${lead.owner}' set ${label(this.name, id)} ${lead.value}, shown ${+v.toFixed(4)} = ${this._how(list, lead, LAYERS.game)}. That is the rule (effects apply on top of what the game set). To lock the number: ${this.manual ?? `engine.mod('${this.name}', { owner: '${lead.owner}', set: ${lead.value}, layer: 'system' })`}`, `shared-hint:${this.name}:${lead.owner}`);
	}
	/** @internal the entries that apply to one id, in take order */
	_list(m, all) {
		return all?.size ? [...all.values(), ...m?.values() ?? []] : [...m?.values() ?? []];
	}
	/** @internal the layered combine (the rules in the header), lowest layer first */
	_combine(list, base) {
		let v = base;
		for (const L of Object.values(LAYERS)) {
			const es = list.filter((e) => LAYERS[e.layer] === L);
			if (!es.length) continue;
			for (const e of es) if (e.op === "set") v = e.value;
			for (const e of es) if (e.op === "add") v += e.value;
			for (const e of es) if (e.op === "mul") v *= e.value;
			for (const e of es) if (e.op === "clamp") v = Math.min(e.value.max ?? 1e400, Math.max(e.value.min ?? -1e400, v));
		}
		return v;
	}
	/** Each holder's value in take order: [{ owner, value }] (the data an 'any' holder gave, e.g. a freeze's kind) @param {string} [id] */
	entries(id) {
		return [...this._map(id)?.values() ?? []].map((e) => ({
			owner: e.owner,
			value: e.value
		}));
	}
	/** Visit each holder's value in take order without allocating an array or wrapper objects @param {(value: any, owner: string) => void} fn @param {string} [id] */
	forEachValue(fn, id) {
		const m = this._map(id);
		if (m) for (const e of m.values()) fn(e.value, e.owner);
	}
	/** The holder in charge ({ owner, value }) or null: the highest priority, the latest among equals (a 'one' slot has one entry, priority 0) @param {string} [id] */
	top(id) {
		let t = null;
		const m = this._map(id);
		if (m) {
			for (const e of m.values()) if (!t || e.priority >= t.priority) t = e;
		}
		return t;
	}
	/** What describe().holds shows per entry: [{ owner, op?, value?, layer?, left?, clock?, at? }] @param {string} [id] */
	holders(id) {
		return [...this._map(id)?.values() ?? []].map((e) => this._show(e));
	}
	/** @internal one entry for describe: at = its code line (dev), left = seconds still to run */
	_show(e) {
		/** @type {{ owner: string, layer?: string, op?: string, value?: any, left?: number, clock?: string, at?: string, hidden?: boolean, priority?: number }} */
		const h = { owner: e.owner };
		if (LAYERED.has(this.kind)) Object.assign(h, {
			layer: e.layer,
			op: e.op,
			value: e.value
		});
		else if (this.kind === "any" && e.value !== true) h.value = e.value;
		if (e.until != null) Object.assign(h, {
			left: Math.max(0, e.until - this.all._nowOf(e.clock)),
			clock: e.clock
		});
		if (e.where) h.at = e.where;
		if (e.priority) h.priority = e.priority;
		return h;
	}
	/**
	* The describe().shared row for one id: { value, writer, layer?, at?, also: [...] }. writer = the owner whose value the rest acts on (the set in
	* charge, the slot's holder, the camera's latest holder; 'default' when none); also = every other entry, hidden: true when a set above hides it.
	* @param {string} [id]
	*/
	row(id) {
		const m = this._map(id), list = this._list(m, this.per === "optional" && id != null ? this._map(void 0) : null);
		let lead = null;
		if (LAYERED.has(this.kind)) {
			for (const e of list) if (e.op === "set" && (!lead || LAYERS[e.layer] >= LAYERS[lead.layer])) lead = e;
		} else lead = this.kind === "any" ? list[0] : list.at(-1);
		const base = this._memo.has(id ?? "") ? this._memo.get(id ?? "").base : this.base;
		/** @type {{ value: any, base: any, writer: string, layer?: string, at?: string, also?: object[], how?: string }} */
		const r = {
			value: this.value(id ?? void 0, base),
			base,
			writer: lead ? lead.owner : "default"
		};
		if (lead?.layer && LAYERED.has(this.kind)) r.layer = lead.layer;
		if (lead?.where) r.at = lead.where;
		const hiddenBelow = lead && LAYERED.has(this.kind) ? LAYERS[lead.layer] : -1e400;
		r.also = list.filter((e) => e !== lead).map((e) => {
			const h = this._show(e);
			if (LAYERED.has(this.kind) ? LAYERS[e.layer] < hiddenBelow : this.kind === "top") h.hidden = true;
			return h;
		});
		if (LAYERED.has(this.kind)) r.how = this._how(list, lead, hiddenBelow, base);
		return r;
	}
	/** @internal how the value was combined, in the order it was: "cave 180 × storm 0.6" (layer order, then set / add / mul / clamp) */
	_how(list, lead, from, base = this.base) {
		const show = showValue;
		const parts = lead ? [] : [`default ${show(base)}`];
		for (const L of Object.values(LAYERS)) {
			if (L < from) continue;
			const es = list.filter((e) => LAYERS[e.layer] === L);
			for (const e of es) if (e.op === "set") parts.push(e === lead || !parts.length ? `${e.owner} ${show(e.value)}` : `then ${e.owner} ${show(e.value)}`);
			for (const e of es) if (e.op === "add") parts.push(`+ ${e.owner} ${show(e.value)}`);
			for (const e of es) if (e.op === "mul") parts.push(`× ${e.owner} ${show(e.value)}`);
			for (const e of es) if (e.op === "clamp") parts.push(`clamp ${e.owner} ${e.value.min ?? ""}..${e.value.max ?? ""}`);
		}
		return parts.join(" ");
	}
	/** The ids that have entries (per-record points) */
	ids() {
		return [...this._by.keys()].filter((k) => k !== "");
	}
	/** Drop every entry */
	clear() {
		this._memo.clear();
		if (!this._by.size) return;
		const ids = [...this._by.keys()];
		this._by.clear();
		for (const id of ids) this._changed(id || null);
	}
};
// node_modules/threedog/core/ops/players.js
/** The id a player gets by default, and the id readers fall back to while no player was added */
var DEFAULT_PLAYER_ID = "player";
var ADD_PARAMS = keysSchema([
	"id",
	"input",
	"body",
	"drive"
]);
var POSSESS_PARAMS = keysSchema(["drive"]);
/** One player. The fields are the only public state; the rest is the Players class's bookkeeping */
var Player = class {
	/** @internal */
	constructor(players, id, input, drive) {
		/** @internal */ this._players = players;
		/** The player's id: also the id of its bag (inventory.of(player)) and what ops see as ctx.actor @readonly @type {string} */ this.id = id;
		/** The input source: engine.input, or a seat from engine.input.addSeat() @readonly */ this.input = input;
		/** The body this player started in (what a new game returns to; to leave a boat: possess(me.home)) @readonly @type {string | null} */ this.home = null;
		/** @internal */ this._body = null;
		/** @internal (body, input, dt) => intent; null = the characters module's walk */ this._drive = drive ?? null;
		/** @internal the body's hold: { remove() } while a character body is driven by the keys */ this._hold = null;
		/** @internal body ids this player made (add with an object body): removed with the player */ this._made = null;
		/** @internal body id -> the drive it had, so a load that returns to a body drives it with that drive */ this._drives = /* @__PURE__ */ new Map();
		/** @internal the vehicle a non-character body is, driven from the fixed step */ this._ride = null;
		/** @internal the stream source at the body (loads and simulates around it); null while there is no body */ this._src = null;
		/** @internal the camera the vehicle asks for (vehicle.camera), added while this player drives it */ this._rideCam = null;
	}
	/** @internal The object of the vehicle this player's body is (a vehicle record), null otherwise: what a camera of this player follows */
	get rideObject() {
		return this._ride?.object ?? null;
	}
	/** The body: a world record id, or null (no body) @type {string | null} */
	get body() {
		return this._body;
	}
	/** The Character that is the body now, or null when the body is no character (a boat) or there is none @type {import('../../types/gameplay').Character | null} */
	get character() {
		return this._body == null ? null : this._players.engine.control.characterOf(this._body);
	}
	/**
	* Take another body. The keys and the camera move to it; the bag stays. Returns { remove() }: it goes back to the body before, unless something else
	* took this player since.
	* drive: (body, input, dt) => intent for that body (a character: { x, z, run? } | null; a vehicle: { throttle, steer, brake? }); left out, the drive the
	* player had, else walking.
	* @param {string | null} body a world record id, or null to let go of the body
	* @param {{ drive?: (body: any, input: any, dt: number) => any }} [o]
	* @returns {{ remove(): void }}
	* @example const h = me.possess('boat_1', { drive: (boat, i) => ({ throttle: i.axis.y, steer: i.axis.x }) });   // later: h.remove()
	*/
	possess(body, o = {}) {
		return this._players._possess(this, body, o);
	}
	/** Take the player out: its keys and body hold go, a body it made is removed with its world record; a body that was already there stays */
	remove() {
		this._players._remove(this);
	}
};
var Players = class {
	/** @param {any} engine */
	constructor(engine) {
		/** @internal */ this.engine = engine;
		/** @type {Map<string, Player>} */ this._by = /* @__PURE__ */ new Map();
		/** @internal what the characters module makes bodies with */ this._maker = null;
		this._part = null;
		this._ridesHook = null;
	}
	/**
	* Add a player. body: an object makes a character (the characters module: presets.player.thirdPerson and the other Character options, spawn);
	* a string is a world record that exists; null is no body. input: engine.input (default) or a seat. drive: (body, input, dt) => intent, how the input
	* moves the body; default walking (movement keys, jump, leaving a vehicle), so a game with other controls passes its own and owns jump too.
	* An id that is already a player is replaced.
	* @param {{ id?: string, input?: any, body: object | string | null, drive?: (body: any, input: any, dt: number) => any }} opts
	* @returns {Player}
	* @example const me = engine.players.add({ id: 'player', body: { ...presets.player.thirdPerson, spawn: engine.characters.findSpawn() } })
	* @example engine.players.add({ id: 'p1', body: 'car1', drive: (car, i) => ({ throttle: i.axis.y, steer: i.axis.x }) })
	*/
	add(opts = {}) {
		const e = this.engine;
		readParams("players.add()", ADD_PARAMS, opts);
		const { id = DEFAULT_PLAYER_ID, input = e.input, body, drive } = opts;
		if (typeof id !== "string" || !id) throw codedError("player-add", `players.add({ id }): id is a non-empty string like 'player' or 'p1', got ${JSON.stringify(id)}`);
		if (body === void 0) throw codedError("player-add", `players.add({ body }): body is required. An object makes a character ({ ...presets.player.thirdPerson, spawn }), a string is the id of a world record, null is no body (a strategy view)`);
		if (body !== null && typeof body !== "string" && (typeof body !== "object" || Array.isArray(body))) throw codedError("player-add", `players.add({ body }): body is an object (a new character), a world record id or null, got ${typeof body}`);
		if (input !== e.input && !e.input.seats.includes(input)) throw codedError("input-seat", "players.add(): input is engine.input or a seat from engine.input.addSeat({ pad, keys })");
		if (drive !== void 0 && typeof drive !== "function") throw codedError("player-add", `players.add({ drive }): drive is (body, input, dt) => intent, got ${typeof drive}`);
		for (const [other, q] of this._by) if (other !== id && q.input === input && input !== e.input) throw codedError("input-seat", `players.add(): this seat already drives player '${other}'`);
		if (body !== null && typeof body === "object") this._maker?.check(body);
		this._by.get(id)?.remove();
		const p = new Player(this, id, input, drive);
		this._by.set(id, p);
		try {
			if (body !== null && typeof body === "object") {
				if (!this._maker) throw codedError("module-needs", "players.add({ body: { ... } }) makes a character: install characters() (openWorld() does), or pass the id of a world record");
				const id2 = body.id ?? id;
				p._made = id2;
				p._body = id2;
				this._maker.make(p, body, id2);
			} else {
				p._body = body;
				if (typeof body === "string" && !this._exists(body)) throw codedError("player-body", `players.add({ body: '${body}' }): no world record or character has that id. Add it first (engine.world.add), or pass an object to make a character`);
			}
		} catch (err) {
			this._by.delete(id);
			throw err;
		}
		p.home = p._body;
		this._defineSave();
		this._bind(p);
		return p;
	}
	/** The first player: the one whose input is the local user's; null when there is none @type {Player | null} */
	get local() {
		return this._by.values().next().value ?? null;
	}
	/** The id actions and bags default to: the first player's, or 'player' while there is none (readers that need an id and not a Player) @internal */
	get localId() {
		return this.local?.id ?? "player";
	}
	/** A player by id, or undefined @param {string} id @returns {Player | undefined} */
	get(id) {
		return this._by.get(id);
	}
	/** Every player, in the order they were added @returns {Player[]} */
	list() {
		return [...this._by.values()];
	}
	/** @internal The characters module says how a character body is made, held and driven; null when it goes (the keys let go of every body) @param {{ check: Function, make: Function, hold: Function, follow: (p, vehicle) => ({ remove(): void } | null), vehicle: Function, drive: Function, dispose: Function } | null} maker */
	makeWith(maker) {
		if (!maker) for (const p of this._by.values()) this._unbind(p);
		this._maker = maker;
		if (maker) {
			for (const p of this._by.values()) if (!p._hold && p._body != null) this._bind(p);
		}
	}
	/** @internal Is there something to be: a character (live model or not) or any record */
	_exists(id) {
		return !!(this.engine.control.characterOf(id) || this.engine._things.source(id));
	}
	/** Give the keys to the body: a hold on a character, the vehicle step on a vehicle, nothing on a record that moves by itself */
	_bind(p) {
		const e = this.engine, body = p._body;
		this._unbind(p);
		this._source(p);
		if (body == null) return;
		const ch = e.control.characterOf(body);
		if (ch && this._maker) p._hold = this._maker.hold(p, ch);
		else if (this._maker) {
			const v = this._maker.vehicle(body);
			if (v) {
				p._ride = v;
				this._startRides();
				if (this._isLocal(p)) p._rideCam = this._maker.follow(p, v);
			}
		}
	}
	/** The body is a stream source: the world loads (models, colliders) and simulates around it, whatever it is (character, boat). No body, no source: the player's camera stands in (core/scene/cameras.js) */
	_source(p) {
		if (p._body == null) {
			p._src?.remove();
			p._src = null;
			return;
		}
		p._src ??= this.engine.stream._addSource(() => this.engine.control.position(p.id) ?? this.engine.view.focus, {
			name: `player:${p.id}`,
			simulate: true
		});
	}
	_unbind(p) {
		p._hold?.remove();
		p._hold = null;
		p._ride = null;
		p._rideCam?.remove();
		p._rideCam = null;
	}
	_isLocal(p) {
		return this.local === p;
	}
	/** Vehicles driven by the keys: one fixed hook for all players, made on the first need */
	_startRides() {
		if (this._ridesHook) return;
		const e = this.engine;
		this._ridesHook = e.onFixed(() => {
			for (const p of this._by.values()) {
				const v = p._ride;
				if (!v) continue;
				const out = (p._drive ?? this._maker.drive)(v, p.input, e.time.dt("player", p.id));
				if (out && typeof out === "object" && ("throttle" in out || "steer" in out)) v.drive(out.throttle ?? 0, out.steer ?? 0, out.brake ?? 0);
			}
		}, { phase: "late" });
	}
	_possess(p, body, o) {
		readParams("player.possess()", POSSESS_PARAMS, o);
		if (this._by.get(p.id) !== p) throw codedError("player-add", `player '${p.id}' was removed: it cannot possess`);
		if (body !== null && typeof body !== "string") throw codedError("player-body", `player.possess(body): body is a world record id or null, got ${typeof body}`);
		if (typeof body === "string" && !this._exists(body)) throw codedError("player-body", `player.possess('${body}'): no world record or character has that id`);
		if (o.drive !== void 0 && typeof o.drive !== "function") throw codedError("player-add", `player.possess(body, { drive }): drive is (body, input, dt) => intent, got ${typeof o.drive}`);
		const before = p._body, beforeDrive = p._drive;
		this._switch(p, body, o.drive);
		const to = p._body;
		return { remove: () => {
			if (this._by.get(p.id) === p && p._body === to && before !== to) this._switch(p, this._exists(before) ? before : p.home, beforeDrive);
		} };
	}
	/** Move player p to body, with the drive (undefined: the one it had for that body, else the one it has) */
	_switch(p, body, drive) {
		if (p._body != null) p._drives.set(p._body, p._drive);
		p._drive = drive !== void 0 ? drive : p._drives.get(body) ?? p._drive;
		if (p._body === body) {
			this._bind(p);
			return;
		}
		p._body = body;
		this._bind(p);
	}
	_remove(p) {
		if (this._by.get(p.id) !== p) return;
		this._unbind(p);
		p._src?.remove();
		p._src = null;
		this._by.delete(p.id);
		if (p._made) this._maker?.dispose(p._made);
		p._body = null;
	}
	/** The part 'players': the local players' body and home. Defined by the first player, so it loads after the world records the bodies are in */
	_defineSave() {
		if (this._part) return;
		this._part = this.engine.saves.define("players", {
			scope: "local",
			atomic: true,
			version: 1,
			save: () => Object.fromEntries(this.list().map((p) => [p.id, {
				body: p._body,
				home: p.home
			}])),
			load: (d) => {
				for (const p of this._by.values()) {
					const s = d?.[p.id];
					if (!s || s.body === p._body) continue;
					const gone = s.body != null && !this._exists(s.body);
					if (gone) warnOnce(coded("possess-gone", `player '${p.id}' was saved in '${s.body}', which does not exist now: back in its home '${p.home}'`));
					this._switch(p, gone ? p.home : s.body);
				}
			}
		});
	}
};
// node_modules/threedog/core/base/heap.js
var Heap = class {
	/** @param {(a: any, b: any) => boolean} before */
	constructor(before) {
		this.a = [];
		this.before = before;
	}
	get size() {
		return this.a.length;
	}
	/** The item that comes out first (undefined when empty) */
	top() {
		return this.a[0];
	}
	push(x) {
		x.hi = this.a.length;
		this.a.push(x);
		this._up(x.hi);
	}
	/** Take the first item out */
	pop() {
		const x = this.a[0];
		if (x) this.remove(x);
		return x;
	}
	/** Take x out wherever it is (no-op when it is not in this heap) */
	remove(x) {
		const a = this.a, i = x.hi;
		if (a[i] !== x) return;
		const last = a.pop();
		x.hi = -1;
		if (i === a.length) return;
		a[i] = last;
		last.hi = i;
		this._down(i);
		this._up(last.hi);
	}
	clear() {
		for (const x of this.a) x.hi = -1;
		this.a.length = 0;
	}
	_up(i) {
		const a = this.a, b = this.before;
		while (i > 0) {
			const p = i - 1 >> 1;
			if (!b(a[i], a[p])) break;
			this._swap(i, p);
			i = p;
		}
	}
	_down(i) {
		const a = this.a, b = this.before, n = a.length;
		for (;;) {
			const l = 2 * i + 1, r = l + 1;
			let m = i;
			if (l < n && b(a[l], a[m])) m = l;
			if (r < n && b(a[r], a[m])) m = r;
			if (m === i) return;
			this._swap(i, m);
			i = m;
		}
	}
	_swap(i, j) {
		const a = this.a, x = a[i];
		a[i] = a[j];
		a[j] = x;
		a[i].hi = i;
		a[j].hi = j;
	}
};
// node_modules/threedog/core/ops/holds.js
var FREEZE_KEYS = keysSchema([
	"owner",
	"kind",
	"still"
]);
function handle(owner, remove) {
	return {
		owner,
		remove
	};
}
/**
* The three hold stacks: 'freeze' and 'halt' (kind any), 'camera' (kind top). services.js and the test engines call this, so both get the same stacks.
* The halt stack does the loop side effect itself (onChange), not engine.dev.halt(): engine.mod('halt', { owner }), engine.dev.halt(owner), the handle's
* remove() and _unhalt(owner) are then one behavior. Making mod('halt') throw instead would leave a quantity that engine.mod names in describe
* but refuses to change, a special case to remember; with onChange there is no path that holds the stack without stopping the loop.
* @param {any} engine
*/
function defineHoldStacks(engine) {
	engine.mod.define("freeze", {
		kind: "any",
		save: false,
		onChange: () => engine.input?._kbSync?.()
	});
	engine.mod.define("halt", {
		kind: "any",
		save: false,
		onChange: () => {
			const P = engine.mod.get("halt");
			const dev = engine.dev;
			if (P.size()) {
				if (!dev.halted) engine._haltBase = false;
				else engine._haltBase ??= true;
				dev.halted = true;
				engine.saves?._endLive(false);
			} else if (engine.phase !== "disposed") {
				dev.halted = engine._haltBase ?? false;
				engine._haltBase = null;
				if (!dev.halted && engine.phase !== "constructed") engine._loop();
			}
			engine.page._sync();
		}
	});
	engine.mod.define("camera", {
		kind: "top",
		per: true,
		byKey: true,
		save: false
	});
}
/**
* freeze / frozen / still: mixed into Time (core/time/time.js), so they are engine.time.freeze / frozen / still. They live in this file
* next to the hold stacks they read; "stopped" is a state of time, so the public name is under engine.time.
*/
var freezeMethods = {
	/**
	* Freeze gameplay for owner (default 'game'; freeze({ owner, kind }) works too). kind 'title' marks a title screen waiting for start (runState 'title-frozen').
	* Ambient motion (uniforms.uTime: wind, water, clouds), skeletal animation and particles keep moving behind the freeze, as behind a pause menu; still: true stops them too
	* (a photo, a cutscene still; the page's own hold).. UI and the camera stay live.
	* Returns a handle whose remove() releases this owner's freeze. Same as engine.mod('freeze', { owner }) plus the kind.
	* @param {string | { owner?: string, kind?: 'title', still?: boolean }} [owner] @param {{ kind?: 'title', still?: boolean }} [opts]
	* @returns {{ owner: string, remove(): void }}
	*/
	freeze(owner, opts) {
		const a = ownerArgs(owner, opts);
		readParams("engine.time.freeze()", FREEZE_KEYS, a.opts);
		const h = this.engine.mod.get("freeze").take({
			owner: a.owner,
			value: {
				kind: a.opts.kind ?? null,
				still: !!a.opts.still
			}
		});
		return handle(a.owner, h.remove);
	},
	/** True while someone has frozen gameplay */
	get frozen() {
		return this.engine.mod.get("freeze").value();
	},
	/** True while a freeze asked for a full still (freeze(owner, { still: true })): code that moves things on frame dt reads this, as animation and particles do */
	get still() {
		const F = this.engine.mod.get("freeze");
		return F.size() > 0 && F.entries().some((h) => h.value?.still);
	}
};
var HOLD_STACKS = {
	halt: "halt",
	freeze: "freeze",
	debugView: "debug.view"
};
/**
* Everyone who holds something, in one place (empty parts left out): halt / freeze / camera / debugView [{ owner, at, priority? }]; input [{ context, owner,
* pass }] (pushed input contexts); gates { action: [owners] } (input.gate); shadowed { action: [causes] } (input.blockedBy). Every other shared value is in describe().shared (core/ops/stacks.js).
* Lives here, next to the hold stacks it reads, so describe() and the input-holds test use the same function (no second copy).
* "Why can't I move / why is time slow" is answered here without knowing which module did it.
*/
function describeHolds(e) {
	const out = {};
	for (const [k, n] of Object.entries(HOLD_STACKS)) {
		const h = e.mod.has(n) ? e.mod.get(n).holders() : [];
		if (h.length) out[k] = h;
	}
	if (e.mod.has("camera")) {
		const cam = e.mod.get("camera"), local = e.players?.localId ?? "player";
		for (const id of cam.ids()) {
			const h = cam.holders(id);
			if (h.length) out[id === local ? "camera" : `camera[${id}]`] = h;
		}
	}
	const inp = e.input.holders;
	if (inp.length) out.input = inp;
	const g = e.mod.has("input.gate") ? e.mod.get("input.gate") : null, gates = {};
	for (const id of g?.ids() ?? []) if (g.size(id)) gates[id] = g.names(id);
	if (Object.keys(gates).length) out.gates = gates;
	const shadowed = {};
	for (const a of e.input.actions.keys()) {
		const why = e.input.blockedBy(a);
		if (why.some((w) => w.startsWith("shadowed-by:"))) shadowed[a] = why;
	}
	if (Object.keys(shadowed).length) out.shadowed = shadowed;
	return out;
}
// node_modules/threedog/core/time/dayTime.js
var DEG = Math.PI / 180;
/** 'HH:MM' or 0-1 (a number, or text such as '0.25' from a URL) -> fraction of a day, 0-1 (hoursPerDay = hours in a day, default 24) */
function parseClock(v, hoursPerDay = 24) {
	let t;
	if (typeof v === "number" || !String(v).includes(":")) t = typeof v === "string" && !v.trim() ? NaN : +v;
	else {
		const [h, m = 0] = String(v).split(":").map(Number);
		t = (h + m / 60) / hoursPerDay;
	}
	if (!Number.isFinite(t) || t < 0) throw codedError("clock-time", `clock time ${JSON.stringify(v)} is not a time of day: write 'HH:MM' ('18:30') or a fraction of the day 0-1 (0.75)`);
	return t;
}
/** Is time t (0-1) inside the window [from, to)? (from and to are 'HH:MM' or 0-1; from > to wraps past midnight). calendar.add({ between }) and the audio rule condition { time: [from, to] } both use it */
function inRange(t, from, to, hoursPerDay = 24) {
	return inFrac(t, parseClock(from, hoursPerDay), parseClock(to, hoursPerDay));
}
var inFrac = (t, a, b) => a <= b ? t >= a && t < b : t >= a || t < b;
/** Where the sun is on its circle at time t (0-1), radians: 0 at 06:00, PI / 2 at noon */
var sunAngle = (t) => (t - .25) * Math.PI * 2;
/**
* The one sun height: sine of the sun's elevation at time of day t (0-1): -1 at midnight, 0 on the horizon, 1 at noon (the sun is due south / north at t = 0.5).
* The calendar's daylight and isDay (gameplay) and the sky's sun both read it, so what is drawn and what the game rules see never disagree.
* latitude: degrees, -90 to 90 (0 = the equator); axisTilt: degrees, how far the sun's declination swings over the year (0 = no seasons in the sun);
* year: the fraction of the year, 0-1, from the equinox that starts the first season (the summer solstice of the northern hemisphere is at 0.25, the winter one at 0.75).
* The defaults (the equator at the equinox, 06:00 sunrise and 18:00 sunset on every day) give exactly the old sine of the day, bit for bit.
*/
function sunHeightAt(t, latitude = 0, axisTilt = 0, year = 0) {
	const lat = latitude * DEG, dec = axisTilt * DEG * Math.sin(year * Math.PI * 2);
	return Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.sin(sunAngle(t));
}
/** Fraction of a day 0-1 -> 'HH:MM' */
function formatClock(t, hoursPerDay = 24) {
	const all = Math.floor(t * hoursPerDay * 60 + 1e-6), h = Math.floor(all / 60), m = all % 60;
	return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}
// node_modules/threedog/core/time/skip.js
var NUDGE = 1e-6;
var MAX_SEGMENTS = 1e5;
var STRINGS$1 = {
	amount: "engine.time.skip(): pass { to: \"06:00\" } (until the calendar clock next reads 06:00) or { seconds: 600 } (calendar seconds, > 0); got {got}",
	noSkip: "engine.time.skip(): module '{name}' has a fixed hook but no skip hook and no skipKind, so the skipped time does not advance it (its own timers and cooldowns stay behind). Add skip(dt, e, done), or skipKind: 'none' if it should not move",
	dataSkip: "engine.time.skip(): data world system(s) {names} have no skip hook, so a skip does not advance them (they integrate step by step, and one step of hours of dt would compute wrong). Add skip(dt, done) to world.system(name, { ..., skip }) that catches the columns up from dt, or step instead of skipping",
	noCalendar: "engine.time.skip({ to }) needs the calendar module (it reads the calendar clock: engine.use(calendar({ dayLength: 360 }))); without one pass { seconds } (calendar seconds)",
	fixedDay: "engine.time.skip({ to }): the calendar time of day never moves (calendar({ dayLength: Infinity })), so the clock never reads that time; pass { seconds } (calendar seconds)",
	hook: "skip hook of module {name}",
	dataHook: "skip hook of the data world"
};
/** Calendar seconds to skip for opts ({ seconds } or { to } = the next time the calendar clock reads that time; the current time itself means a full day) */
function amount(e, o) {
	const bad = () => codedError("skip-amount", fmt(STRINGS$1.amount, { got: String(JSON.stringify(o)) }));
	if (o.seconds != null) {
		if (!(o.seconds > 0) || !Number.isFinite(o.seconds) || o.seconds > 1e12) throw bad();
		return o.seconds;
	}
	if (o.to == null) throw bad();
	const cal = e.usable("calendar") ? e.calendar : null;
	if (!cal) throw codedError("skip-amount", STRINGS$1.noCalendar);
	if (!Number.isFinite(cal.dayLength)) throw codedError("skip-amount", STRINGS$1.fixedDay);
	const f = parseClock(o.to, cal.hoursPerDay) % 1;
	if (!Number.isFinite(f)) throw bad();
	return (((f - cal.timeOfDay) % 1 + 1) % 1 || 1) * cal.dayLength + NUDGE;
}
/**
* Advance calendar seconds in segments (see the top of the file), yielding after each one; returns what skip() resolves with (null when the playthrough ended mid-skip).
* @returns {Generator<void, { seconds: number, clock: string | null, day: number | null } | null>}
*/
function* jumpSteps(e, seconds) {
	const cal = e.usable("calendar") ? e.calendar : null, time = e.time;
	let left = seconds, ended = false;
	const generation = e.saves.generation;
	for (const h of e._hooks.fixed) if (!h.mod.skip && !h.mod.skipKind && !h.mod.noSkip) warnOnce(fmt(STRINGS$1.noSkip, { name: h.name }));
	const bare = e.data?.describe().systems.filter((s) => !s.skip).map((s) => s.name);
	if (bare?.length) warnOnce(fmt(STRINGS$1.dataSkip, { names: bare.join(", ") }));
	const off = e.events.on("session:end", () => {
		ended = true;
	});
	try {
		let segs = 0;
		while (left > 0 && !ended && e.phase !== "disposed") {
			if (e.saves.generation !== generation) {
				ended = true;
				break;
			}
			const r = time.speed, ts = r > 0 ? r : 1;
			const minStep = Math.max(NUDGE, left * Number.EPSILON * 4);
			let seg = Math.min(left, Math.max(minStep, Math.min(cal ? cal.untilMark() + NUDGE : 1e400, time._untilNext(ts) + NUDGE)));
			if (++segs >= MAX_SEGMENTS) seg = left;
			left -= seg;
			if (left < NUDGE) {
				seg += left;
				left = 0;
			}
			const dt = seg / ts, done = left === 0;
			time.jumping = true;
			try {
				for (const h of [...e._hooks.skip]) {
					if (e.phase === "disposed") break;
					if (!e._hooks.skip.includes(h)) continue;
					try {
						asModule(e, h.mod, () => h.fn(dt, e, done));
					} catch (err) {
						reportError(e, err, fmt(STRINGS$1.hook, { name: h.name }), { module: h.mod });
					}
				}
				if (e.data) try {
					e.data.skip(dt, done);
				} catch (err) {
					reportError(e, err, STRINGS$1.dataHook);
				}
				if (e.phase === "disposed") break;
				time._skip(dt, seg);
			} finally {
				time.jumping = false;
			}
			if (!done) yield;
		}
	} finally {
		off.remove();
	}
	if (ended || e.saves.generation !== generation || e.phase === "disposed") return null;
	e.events.emit("time:skip", { seconds });
	return {
		seconds,
		clock: cal?.clock ?? null,
		day: cal?.day ?? null
	};
}
/** Register the op behind engine.time.skip (called once by the Engine constructor) */
function defineSkipOp(e) {
	e.ops.define("time.skip", {
		desc: "Skip game time forward by that many calendar seconds (timers, calendar clock events and world far simulation catch up in order); sliced: true spreads it over frames as an engine.jobs job and returns a Promise",
		args: {
			seconds: "number",
			sliced: "bool?"
		},
		can: (_, a) => a.seconds > 0 ? true : "notForward",
		run: (eng, a) => a.sliced ? eng.ops.allow(() => eng.jobs.add(function* skipTime() {
			return yield* jumpSteps(eng, a.seconds);
		})) : runToEnd(jumpSteps(eng, a.seconds)),
		reasons: { notForward: "seconds must be > 0 (time only skips forward)" }
	});
}
var skipMethods = { 
/**
* Skip game time forward (sleep until morning, wait an hour) without stepping every fixed step.
* Timers fire in time order as if stepped: time.after / every, calendar.add, day:start, season:change (each crossing once; catchUp does not apply).
* World records with far catch up the whole span in one far(rec, dt) (dt in fixed seconds = calendar seconds / (time.rate x world speed)); growth and respawns measured with time.now('calendar') are exact.
* Not run while skipping: onFixed, module fixed hooks, physics, near simulation. Input is blocked (an opaque 'skip' input context) and gameplay frozen for the whole skip; emits time:skip { seconds } after the jump.
* With fade 0 (default) the time has already moved when skip returns; with fade > 0 it fades out, jumps (spread over frames as a job, behind the black), (saves), fades in (through flow.transition when flow is installed),
* and the Promise resolves after the fade in, which needs frames: in a paused test keep calling engine.dev.step while waiting.
* @example await engine.time.skip({ to: '06:00' });                        // sleep: until the calendar clock next reads 06:00
* @example engine.time.skip({ seconds: 600 });                             // wait 600 calendar seconds
* @example await engine.time.skip({ to: '06:00', fade: 0.6, save: true }); // fade to black, jump, autosave into saves.autoSlot(), fade in
* Bad arguments throw at the call, before any fade (`[skip-amount]`, `[module-params]`); a skip already under way rejects.
* @param {{ to?: string | number, seconds?: number, fade?: number, save?: string | boolean }} opts
* Cancelled cleanly by session.newGame / load / quit and by saves.load (the skip resolves null and time stays where the new playthrough put it).
* @returns {Promise<{ seconds: number, clock: string | null, day: number | null } | null>}
*/
skip(opts) {
	const e = this.engine;
	opts ??= {};
	readParams("engine.time.skip()", keysSchema([
		"to",
		"seconds",
		"fade",
		"save"
	]), opts);
	const { fade = 0, save = null } = opts;
	amount(e, opts);
	if (this._skipping) return Promise.reject(codedError("skip-busy", "engine.time.skip(): a skip is already under way; await the first one, then skip again"));
	this._skipping = true;
	let out = null, ended = false;
	const generation = e.saves.generation;
	const go = (sliced) => {
		if (ended || e.saves.generation !== generation) return;
		const r = e.ops.run("time.skip", {
			seconds: amount(e, opts),
			...sliced ? { sliced } : null
		});
		if (!r.ok) throw codedError("skip-amount", `engine.time.skip(): the time.skip op was refused (${r.code}); read it with engine.ops.can('time.skip', { seconds })`);
		const done = (v) => {
			out = v;
			if (save && out) e.saves.save(save === true ? e.saves.autoSlot() : save);
		};
		return sliced ? r.value.then(done) : done(r.value);
	};
	const ctx = e.input.pushOwn("skip");
	const fz = this.freeze("skip");
	const off = e.events.on("session:end", () => {
		ended = true;
	});
	const end = () => {
		this._skipping = false;
		ctx.remove();
		fz.remove();
		off.remove();
	};
	if (!(fade > 0)) {
		try {
			go(false);
		} finally {
			end();
		}
		return Promise.resolve(out);
	}
	return (e.usable("flow") ? e.flow.transition(() => go(true), {
		fade,
		autosave: false,
		music: false
	}) : (async () => {
		try {
			await e.host.ui.fadeScreen(e, 1, {
				seconds: fade,
				owner: "skip"
			});
			await go(true);
		} finally {
			await e.host.ui.fadeScreen(e, 0, {
				seconds: fade,
				owner: "skip"
			});
		}
	})()).finally(end).then(() => out);
} };
// node_modules/threedog/core/time/timerQueue.js
var earlier = (a, b) => a.due < b.due || a.due === b.due && a.seq < b.seq;
/** A function every only counts: time.skip catches it up by arithmetic instead of cutting a segment at each of its turns */
var counts = (t) => t.every > 0 && !t.event;
var TimerQueue = class {
	constructor() {
		this._h = /* @__PURE__ */ new Map();
		this._seq = 0;
		this._n = 0;
	}
	get size() {
		return this._n;
	}
	_heap(t, make) {
		const key = counts(t) ? t.ch + "\0count" : t.ch;
		let h = this._h.get(key);
		if (!h && make) this._h.set(key, h = new Heap(earlier));
		return h;
	}
	/** Queue t (a timer that is queued already is left alone) */
	add(t) {
		if (t.hi >= 0 && this._heap(t)?.a[t.hi] === t) return;
		t.seq ??= this._seq++;
		this._heap(t, true).push(t);
		this._n++;
	}
	/** Take t out (no-op when it is not queued) */
	remove(t) {
		const h = this._heap(t);
		if (h?.a[t.hi] === t) {
			h.remove(t);
			this._n--;
		}
	}
	/** t.due changed: put it back in order */
	retime(t) {
		const h = this._heap(t);
		if (h?.a[t.hi] === t) {
			h.remove(t);
			h.push(t);
		}
	}
	/** Every queued timer, in the order they were made (what a save and a new game's snapshot read) */
	all() {
		const out = [];
		for (const h of this._h.values()) out.push(...h.a);
		return out.sort((a, b) => a.seq - b.seq);
	}
	clear() {
		for (const h of this._h.values()) h.clear();
		this._h.clear();
		this._n = 0;
	}
	/** Is a timer of view ch due at `at` (in that view's seconds)? */
	anyDue(ch, at) {
		const a = this._h.get(ch)?.top(), b = this._h.get(ch + "\0count")?.top();
		return a !== void 0 && a.due <= at || b !== void 0 && b.due <= at;
	}
	/** Take out every timer of view ch due at `at`, in due order, into out (a function every is taken out too: the caller puts it back with its next due) */
	takeDue(ch, at, out) {
		const mark = out.length;
		for (const key of [ch, ch + "\0count"]) {
			const h = this._h.get(key);
			while (h?.size && h.top().due <= at) {
				out.push(h.pop());
				this._n--;
			}
		}
		if (out.length - mark > 1) out.sort((a, b) => earlier(a, b) ? -1 : earlier(b, a) ? 1 : 0);
	}
	/** The function every of view ch that is due first (undefined when none) */
	topCount(ch) {
		return this._h.get(ch + "\0count")?.top();
	}
	/** Smallest `due` among the timers of view ch that decide a skip segment's end (Infinity when none) */
	nextCut(ch) {
		return this._h.get(ch)?.top()?.due ?? 1e400;
	}
	/** Views that have timers (their names) */
	views() {
		const out = /* @__PURE__ */ new Set();
		for (const k of this._h.keys()) out.add(k.split("\0")[0]);
		return out;
	}
};
// node_modules/threedog/core/time/time.js
var STEP = 1 / 60;
var AFTER_KEYS = [
	"data",
	"channel",
	"name"
];
var EVERY_KEYS = ["channel"];
var STRINGS = {
	where: "time timer",
	onMove: "time.onMove listener",
	after: "time.after(seconds): seconds must be a finite number of {unit} seconds, got {got}",
	every: "time.every(seconds): seconds must be a finite number of {unit} seconds >= 0.0001, got {got}; for every fixed step use engine.onFixed(dt => ...)"
};
var EPS = 1e-9;
var MIN_EVERY = 1e-4;
var MAX_FIRES_PER_STEP = 1e3;
var SKIP_TIE = 15e-7;
var MAX_FIRES_PER_SKIP = 1e6;
var Time = class {
	constructor(engine) {
		this.engine = engine;
		/** How far the drawn frame is from the last fixed step to the next, 0-1 (real loop); 1 after step(). Holds still while frozen. For drawing fixed-step state smoothly: prev + (now - prev) * stepBlend */
		this.stepBlend = 1;
		/** @internal a time.skip is under way (one at a time) */ this._skipping = false;
		/** @internal a time.skip segment is catching up (core/time/skip.js): no fixed step comes before it returns, so a result that waits for one is asked to answer at once (far routes: modules/characters/routeWalk.js) */ this.jumping = false;
		/** @internal whole fixed steps (public: tick) */ this._tick = 0;
		/** @internal real seconds a skip moved past the last whole step (< STEP): kept so real stays exact after a skip */ this._carry = 0;
		/** @internal ambient seconds at the last fixed step (public: now('ambient')) */ this._amb = 0;
		/** @type {Map<string, { name: string, parent: string | null, now: number, stack: string }>} */
		this._ch = /* @__PURE__ */ new Map();
		/** @internal cached channel list for zero-GC stepping */ this._chList = [];
		/** @internal reusable scale buffer for _move() */ this._scales = /* @__PURE__ */ new Float64Array(8);
		/** @internal cached fire order for _runTimers() */ this._order = null;
		/** @internal reusable due timer scratch array */ this._due = [];
		/** @internal re-entrancy guard for this._due */ this._dueBusy = false;
		/** @internal listeners of onMove (copy-on-write on add/remove) */ this._onMove = [];
		/** @internal the one timer queue (core/time/timerQueue.js): timers { ch, due, fn?, event?, data?, every?, dead? }, due in that channel's seconds */ this._q = new TimerQueue();
		/** @internal saved now of channels the game has not defined yet (a load before channel()): applied when it does */ this._pending = {};
		this._local = engine.mod.define("time.local", {
			per: true,
			min: 0
		}).point;
		engine.mod._nowOf = (name) => this.now(name);
		this.channel("world", { parent: null });
		this.channel("player");
		this.channel("calendar", { stack: "time.rate" });
		engine.saves.define("time", {
			notAtomic: "time goes on through a failed op: going back would run timers twice",
			version: 2,
			migrate: { 1: (d, save) => {
				const c = save?.parts?.clock ?? {};
				return {
					channels: {
						...d?.channels ?? {},
						calendar: c.now ?? 0
					},
					timers: [...d?.timers ?? [], ...(Array.isArray(c.timers) ? c.timers : []).map((t) => ({
						...t,
						channel: "calendar"
					}))]
				};
			} },
			save: () => ({
				channels: {
					...this._pending,
					...Object.fromEntries([...this._ch.values()].map((c) => [c.name, c.now]))
				},
				real: this.now("real"),
				timers: this._q.all().filter((t) => t.event && !t.dead).map(({ ch, due, event, data, every, name }) => ({
					channel: ch,
					due,
					event,
					data,
					...every ? { every } : null,
					...name ? { name } : null
				}))
			}),
			load: (d) => this._load(d)
		});
	}
	/** @internal the save part: channel seconds and event timers come from the save; function timers (not saveable) keep their time left */
	_load(d) {
		const v = saveValues("time"), chans = {};
		for (const [name, now] of Object.entries(d?.channels ?? {})) chans[name] = v.num(now, `channels.${name}`, {
			min: 0,
			max: SAVE_MAX_SECONDS,
			fallback: 0
		});
		const timers = (Array.isArray(d?.timers) ? d.timers : []).filter((t) => {
			if (Number.isFinite(t?.due) && t.due >= 0 && t.due <= 1e12 && typeof t.event === "string" && typeof t.channel === "string" && (t.name == null || typeof t.name === "string") && (t.every == null || t.every === 0 || Number.isFinite(t.every) && t.every >= MIN_EVERY)) return true;
			v.drop("timers[]", t);
			return false;
		});
		v.done();
		this._pending = {};
		for (const [name, now] of Object.entries(chans)) if (!this._ch.has(name)) this._pending[name] = now;
		const delta = {};
		for (const c of this._ch.values()) {
			const now = chans[c.name] ?? 0;
			delta[c.name] = now - c.now;
			c.now = now;
			this.engine.mod._rebase(c.name, delta[c.name]);
		}
		const fn = this._q.all().filter((t) => !t.event && !t.dead);
		this._q.clear();
		for (const t of fn) {
			t.due += delta[t.ch] ?? 0;
			this._q.add(t);
		}
		const shift = Number.isFinite(d?.real) ? this.now("real") - d.real : 0;
		for (const { channel, due, event, data, every, name } of timers) this._q.add({
			ch: channel,
			due: channel === "real" ? due + shift : due,
			event,
			data,
			every: every > 0 ? every : 0,
			name
		});
	}
	/**
	* Define a channel (its speed stack is 'time.<name>'). parent: the channel whose speed it multiplies (default 'world').
	* @param {string} name @param {{ parent?: string | null, stack?: string }} [o]
	* @example engine.time.channel('enemies');  engine.mod('time.enemies', { owner: 'bullet-time', mul: 0.35, for: 2 });
	*/
	channel(name, { parent = "world", stack = "time." + name } = {}) {
		if (this._ch.has(name)) return this;
		if (name === "real" || name === "ambient") throw codedError("unknown-name", `engine.time.channel('${name}'): '${name}' is a built-in view of the time source, pick another name`);
		if (parent != null && !this._ch.has(parent)) throw codedError("unknown-name", `engine.time.channel('${name}', { parent: '${parent}' }): no channel '${parent}'. Channels: ${this.channels().join(", ")}`);
		const saved = this._pending[name];
		delete this._pending[name];
		const ch = {
			name,
			parent,
			now: saved ?? 0,
			stack
		};
		this._ch.set(name, ch);
		this._chList.push(ch);
		if (this._chList.length > this._scales.length) this._scales = new Float64Array(this._chList.length * 2);
		this._order = null;
		this.engine.mod.define(stack, { min: 0 });
		return this;
	}
	/**
	* Call fn() right after the channels moved (each fixed step, each engine.time.skip segment; not while frozen), before timed mods end and timers fire.
	* For views derived from a channel: the calendar's day and time of day are read from the 'calendar' channel, and its day:start fires here.
	* @param {() => void} fn
	* @returns {{ remove(): void }}
	* @example ctx.track(engine.time.onMove(() => { if (engine.time.now('calendar') > nextTide) tide.turn(); }))
	*/
	onMove(fn) {
		this._onMove = [...this._onMove, fn];
		return { remove: () => {
			const i = this._onMove.indexOf(fn);
			if (i >= 0) {
				const next = this._onMove.slice();
				next.splice(i, 1);
				this._onMove = next;
			}
		} };
	}
	/** Channel names */
	channels() {
		return [...this._ch.keys()];
	}
	/** @internal */
	_get(name) {
		const c = this._ch.get(name);
		if (!c) throw codedError("unknown-name", `engine.time: no channel '${name}'. Channels: real, ambient, ${this.channels().join(", ")}; add one with engine.time.channel('${name}')`);
		return c;
	}
	/**
	* The effective speed of a channel (parent x its own stack), times the record's own stack when id is given. Read-only: change it with engine.mod.
	* @param {string} name @param {string} [id]
	*/
	scale(name, id) {
		if (name === "real" || name === "ambient") return 1;
		const c = this._get(name);
		let s = (c.parent ? this.scale(c.parent) : 1) * this.engine.mod.get(c.stack).value();
		if (id != null) s *= this._local.value(id);
		return s;
	}
	/** Fixed steps run since the start of this playthrough (the one counter; read-only) */
	get tick() {
		return this._tick;
	}
	/** Seconds on a view: 'real', 'ambient', 'calendar' or a channel @param {string} name */
	now(name) {
		if (name === "real") return this._tick * STEP + this._carry;
		if (name === "ambient") return this._amb;
		return this._get(name).now;
	}
	/** This fixed step's dt on a channel (STEP x scale), for a record when id is given @param {string} name @param {string} [id] */
	dt(name, id) {
		return STEP * this.scale(name, id);
	}
	/** Calendar seconds per world-channel second (default 1; 0 stops the calendar). Read-only: engine.mod('time.rate', { owner, set }) changes it */
	get rate() {
		return this.engine.mod.get("time.rate").value();
	}
	/** @internal writing rate must go through mod (several owners stack without overwriting each other); a direct assignment gets the new form instead of an opaque TypeError */
	set rate(v) {
		throw codedError("mod-owner", `engine.time.rate is read-only: engine.mod('time.rate', { owner, set: ${v} }) changes it (h.remove() gives it back)`);
	}
	/** Calendar seconds per real second right now = rate x the world channel's speed (the calendar and far NPCs advance by it) */
	get speed() {
		return this.scale("calendar");
	}
	/**
	* Call fn after `seconds` calendar seconds; when fnOrEvent is an event name, emit that event (with { data }) when due, which can be saved.
	* { channel } counts that view instead: a time channel ('enemies': slows down in bullet time) or 'real'. Returns { left, remove() }; a removed timer never fires, not even later in the same step.
	* { name }: one timer per name, adding the same name again restarts it (the old one is removed); engine.time.left(name) reads the seconds left, so a cooldown is "left(name) === 0".
	* A named event timer is saved with its name, so the cooldown survives save, load and time.skip.
	* A timer callback that throws is a gameplay error (errors.js: frozen with engine.dev.error in dev); the other timers still run.
	* @example engine.time.after(60, 'trap:ready', { name: 'chest-1/trigger' })
	* @param {number} seconds @param {string | (() => void)} fnOrEvent @param {{ data?: any, channel?: string, name?: string }} [opts]
	*/
	after(seconds, fnOrEvent, opts = {}) {
		readParams("time.after()", keysSchema(AFTER_KEYS), opts);
		const { data, channel = "calendar", name } = opts;
		if (!Number.isFinite(seconds)) throw codedError("time-interval", fmt(STRINGS.after, {
			unit: channel,
			got: String(seconds)
		}));
		if (name != null && (typeof name !== "string" || !name)) throw codedError("time-interval", `engine.time.after(): name is a non-empty string (the timer's one name), got ${JSON.stringify(name)}`, TypeError);
		if (name != null) this._byName(name)?.remove();
		const h = this.schedule(channel, seconds, fnOrEvent, data);
		h._timer.name = name;
		return typeof fnOrEvent === "function" ? this._scoped(h) : h;
	}
	/** Seconds left on the timer called `name` (made with time.after({ name })), 0 when there is none or it has fired. On the timer's own channel's seconds @param {string} name */
	left(name) {
		return this._byName(name)?.left ?? 0;
	}
	/** @internal the live timer handle with this name; the handle form is { left, remove() } */
	_byName(name) {
		const t = this._q.all().find((x) => x.name === name && !x.dead);
		return t && this._handle(t);
	}
	/** Call fn every `seconds` calendar seconds (seconds >= 1e-4); { channel } as in after @param {number} seconds @param {() => void} fn @param {{ channel?: string }} [opts] */
	every(seconds, fn, opts = {}) {
		readParams("time.every()", keysSchema(EVERY_KEYS), opts);
		const { channel = "calendar" } = opts;
		if (!(seconds >= MIN_EVERY) || !Number.isFinite(seconds)) throw codedError("time-interval", fmt(STRINGS.every, {
			unit: channel,
			got: String(seconds)
		}));
		return this._scoped(this.schedule(channel, seconds, fn, void 0, seconds));
	}
	/**
	* @internal A function timer from the public door belongs to the playthrough when made outside boot (session.js scope): a state replacement removes it, a quick load too.
	* Made in boot it is part of the game's set-up: it comes back with its original delay at every new game. It leaves the scope when it ends by itself or is removed
	*/
	_scoped(h) {
		const S = this.engine.session, t = h._timer;
		const fn = t.fn;
		if (!S.adopt(h)) {
			S._keepTimer(t);
			return h;
		}
		if (!t.every) t.fn = () => {
			S.release(h);
			fn();
		};
		return h;
	}
	/**
	* @internal Add a timer on a view ('real', a channel, 'calendar'), belonging to no playthrough (after / every are the doors that adopt it into the scope: a module's own wait uses this one). Returns { remove() }.
	* Why remove() marks the timer dead as well as dropping it: the step that fires timers takes its due list first, so a timer removed by an
	* earlier callback in that same list would fire anyway. A dead timer never fires, whatever list it is in.
	*/
	schedule(ch, seconds, fnOrEvent, data, every = 0) {
		if (ch !== "real") this._get(ch);
		const t = typeof fnOrEvent === "string" ? {
			ch,
			due: this.now(ch) + seconds,
			event: fnOrEvent,
			data,
			every,
			dead: false
		} : {
			ch,
			due: this.now(ch) + seconds,
			fn: fnOrEvent,
			every,
			dead: false
		};
		this._q.add(t);
		return this._handle(t);
	}
	/** @internal one handle per timer shape: left = seconds to go on its channel (0 once it fired or was removed); _timer: ctx.track files it with its module (Session._keepTimer) */
	_handle(t) {
		const time = this;
		return t.handle ??= {
			_timer: t,
			get left() {
				return t.dead ? 0 : Math.max(0, t.due - time.now(t.ch));
			},
			remove: () => {
				t.dead = true;
				this._q.remove(t);
				this.engine.session._dropTimer(t);
			}
		};
	}
	/** Timers in the queue (engine.dev.counts) */
	get size() {
		return this._q.size;
	}
	/** @internal timers fire per view in this order: real, the channels as defined, the calendar last (calendar timers see this step's channel results) */
	_fireOrder() {
		if (!this._order) {
			const out = ["real"];
			for (let i = 0; i < this._chList.length; i++) {
				const n = this._chList[i].name;
				if (n !== "calendar") out.push(n);
			}
			out.push("calendar");
			this._order = out;
		}
		return this._order;
	}
	/** @internal */
	_runTimers(cap = MAX_FIRES_PER_STEP) {
		const q = this._q;
		if (!q.size) return;
		const order = this._fireOrder();
		let anyDue = false;
		for (let oi = 0; oi < order.length && !anyDue; oi++) {
			const ch = order[oi];
			anyDue = (ch === "real" || this._ch.has(ch)) && q.anyDue(ch, this.now(ch) + EPS);
		}
		if (!anyDue) return;
		const due = this._dueBusy ? [] : this._due;
		if (due === this._due) this._dueBusy = true;
		try {
			for (let oi = 0; oi < order.length; oi++) {
				const ch = order[oi], at = this.now(ch) + EPS;
				due.length = 0;
				q.takeDue(ch, at, due);
				for (let i = 0; i < due.length; i++) {
					if (this.engine.phase === "disposed") return;
					const t = due[i];
					if (t.dead) continue;
					if (!t.every) {
						t.dead = true;
						this._call(t);
						continue;
					}
					this._turns(t, at, cap);
				}
			}
		} finally {
			due.length = 0;
			if (due === this._due) this._dueBusy = false;
		}
	}
	/**
	* @internal Fire the turns of the every timer t (taken out of the queue) that are due at `at`, at most cap. How many turns are owed is worked out at once (a long skip owes
	* thousands), the next due is queued before the first call so a callback sees it (and h.remove() still works), and a callback that removes the timer ends the rest.
	* Returns whether turns are still owed (the cap was hit)
	*/
	_turns(t, at, cap) {
		const n = Math.min(this._owed(t, at), cap);
		if (n === 0) {
			t.dead = true;
			return false;
		}
		t.due += n * t.every;
		this._q.add(t);
		for (let k = 0; k < n && !t.dead; k++) this._call(t);
		return !t.dead && t.due <= at;
	}
	/**
	* @internal A skip segment: the turns of function every timers that fall before the segment's end happen before the marks and timers at that end, in time order
	* across the everys (two of them alternate as a stepped run does: the one due first runs its turns up to the other's due, then the other). Turns at the end itself
	* are left to _runTimers, which comes after the marks
	*/
	_catchUpCounts() {
		const q = this._q, order = this._fireOrder(), ts = this.speed > 0 ? this.speed : 1;
		for (let oi = 0; oi < order.length; oi++) {
			const ch = order[oi];
			if (ch !== "real" && !this._ch.has(ch)) continue;
			const bound = this.now(ch) - SKIP_TIE / ts * this.scale(ch);
			for (let t; (t = q.topCount(ch)) && t.due <= bound;) {
				if (this.engine.phase === "disposed") return;
				q.remove(t);
				const other = q.topCount(ch);
				if (this._turns(t, other && other.due < bound ? other.due : bound, MAX_FIRES_PER_SKIP)) break;
			}
		}
	}
	/** @internal How many turns of the every timer t are due at `at` (view seconds): arithmetic, not a loop of additions. 0 when its interval is lost in float rounding at this due */
	_owed(t, at) {
		if (!(t.due + t.every > t.due)) return 0;
		let n = Math.floor((at - t.due) / t.every) + 1;
		while (n > 1 && t.due + (n - 1) * t.every > at) n--;
		while (t.due + n * t.every <= at) n++;
		return n;
	}
	/** @internal a callback that throws is a gameplay error; the other timers still run */
	_call(t) {
		if (t.event) {
			this.engine.events.emit(t.event, t.data);
			return;
		}
		try {
			t.fn();
		} catch (err) {
			reportError(this.engine, err, STRINGS.where);
		}
	}
	/** @internal engine.session: the function timers now, each with its time left (what a new playthrough starts with: Session._capture) @returns {{ t: any, rem: number }[]} */
	_snapshotFn() {
		return this._q.all().filter((t) => !t.event && !t.dead).map((t) => ({
			t,
			rem: t.due - this.now(t.ch)
		}));
	}
	/** @internal engine.session: put back the snapshotted function timers `list` with their original delay; event timers (they came with the save) and the function timers made since stay (the ones made in play ended with the scope) */
	_restoreFn(list) {
		const gone = new Set(list.map((x) => x.t));
		for (const t of this._q.all()) if (!t.event && gone.has(t)) this._q.remove(t);
		for (const { t, rem } of list) {
			this._q.remove(t);
			Object.assign(t, {
				due: this.now(t.ch) + rem,
				dead: false
			});
			this._q.add(t);
		}
	}
	/** @internal loop.js, at the start of a fixed step: count it, so this step's commits, ops and input records carry the new tick */
	_beginStep() {
		this._tick++;
	}
	/** @internal loop.js, after the step's gameplay: everything else moves by one step (real already moved with the tick) */
	_endStep() {
		this._move(STEP, null);
	}
	/** @internal loop.js, a frozen step: only ambient moves (and not even that while a freezer holds ambient) */
	_frozenStep(ambient) {
		if (ambient) this._setAmbient(this._amb + STEP);
	}
	/**
	* @internal engine.time.skip, one segment: `fixed` fixed seconds as if stepped (tick and real too, so skip and stepping agree on every view);
	* calendar = the calendar seconds of the segment when skip measured it itself (exact segment ends; a stopped calendar skips as if at 1x).
	*/
	_skip(fixed, calendar) {
		const c = this._carry + fixed, n = Math.floor(c / STEP + EPS);
		this._tick += n;
		this._carry = Math.max(0, c - n * STEP);
		this._move(fixed, calendar, true);
	}
	/**
	* @internal engine.session (new game / load / quit): tick, real and ambient start from 0 like a fresh page (channels and the calendar come
	* from the save part). Returns undo(): a refused or rolled-back load puts them back, else 'real' mods and shader time restart mid-play.
	*/
	_restart() {
		const was = [
			this._tick,
			this._carry,
			this._amb
		], real = this.now("real"), S = this.engine.mod;
		this._tick = 0;
		this._carry = 0;
		this._setAmbient(0);
		this.engine.events._fired = null;
		S._rebase("real", -real);
		return () => {
			[this._tick, this._carry] = was;
			this._setAmbient(was[2]);
			S._rebase("real", real);
		};
	}
	/** @internal engine.dev.checkSkip: returns undo(), which puts real back where it is now. A load cannot: no save restores this clock, it only shifts 'real' timers by what moved */
	_mark() {
		const was = [this._tick, this._carry];
		return () => {
			[this._tick, this._carry] = was;
		};
	}
	/** @internal */
	_setAmbient(v, blend = 0) {
		this._amb = v;
		const u = this.engine.gfx?.uniforms?.uTime;
		if (u) u.value = v + blend * STEP;
	}
	/**
	* @internal loop.js, once the frame's fixed steps ran: show ambient time between steps. `blend` is the real time left over after the last step, in steps
	* (acc / STEP): ambient + blend * STEP is the real time of the frame, so wind and clouds move every frame instead of 60 times a second.
	*/
	_present(blend) {
		this._setAmbient(this._amb, blend);
	}
	/**
	* @internal Move ambient, channels and the calendar by `fixed` fixed seconds, end timed mods, fire timers.
	* Speeds are read once before anything moves, so every channel advances with the scales this step's gameplay saw; then timed mods end
	* (earliest first, mod:end each), then timers fire.
	*/
	_move(fixed, calendar, skipping = false) {
		const list = this._chList, scales = this._scales, n = list.length;
		for (let i = 0; i < n; i++) scales[i] = this.scale(list[i].name);
		this._setAmbient(this._amb + fixed);
		for (let i = 0; i < n; i++) {
			const c = list[i];
			c.now += c.name === "calendar" && calendar != null ? calendar : fixed * scales[i];
		}
		if (skipping) this._catchUpCounts();
		const moves = this._onMove;
		for (let i = 0; i < moves.length; i++) {
			const fn = moves[i];
			if (this._onMove !== moves && !this._onMove.includes(fn)) continue;
			try {
				fn();
			} catch (err) {
				reportError(this.engine, err, STRINGS.onMove);
			}
		}
		if (this.engine.phase === "disposed") return;
		this.engine.mod._expire();
		this._runTimers(skipping ? MAX_FIRES_PER_SKIP : MAX_FIRES_PER_STEP);
	}
	/**
	* @internal engine.time.skip: calendar seconds until the next timer or timed mod is due, at the current speeds (a segment ends there so they fire in
	* the same order as when stepping). gamePerFixed = calendar seconds per fixed second of the skip.
	*/
	_untilNext(gamePerFixed) {
		const toGame = (ch, left) => {
			if (ch === "calendar") return left;
			const s = this.scale(ch);
			return s > 0 ? left / s * gamePerFixed : 1e400;
		};
		let best = 1e400;
		for (const ch of this._q.views()) if (ch === "real" || this._ch.has(ch)) best = Math.min(best, toGame(ch, Math.max(0, this._q.nextCut(ch) - this.now(ch))));
		return Math.min(best, this.engine.mod._untilNext(toGame));
	}
	/** describe().time.channels: { name: { scale, now, holders? } } */
	describe() {
		const out = {};
		for (const c of this._ch.values()) {
			const h = this.engine.mod.get(c.stack).holders();
			out[c.name] = {
				scale: Math.round(this.scale(c.name) * 1e3) / 1e3,
				now: Math.round(c.now * 100) / 100,
				...h.length ? { holders: h } : {}
			};
		}
		return out;
	}
	/** Clear all timers and move listeners (engine.dispose) */
	dispose() {
		for (const t of this._q.all()) t.dead = true;
		this._q.clear();
		this._onMove = [];
	}
};
for (const part of [freezeMethods, skipMethods]) Object.defineProperties(Time.prototype, Object.getOwnPropertyDescriptors(part));
// node_modules/threedog/render/daylight.js
var DUSK = .3;
/** Daylight 0..1 from the 'daylight' measure (engine.audio.measure): the calendar registers it (gameplay day / night), the sky only when no
* calendar did (the drawn sun). Read through the measure, not e.calendar / e.gfx.sky, so render/ names no module and a game's own clock module counts
* the same by registering the measure. null when nothing tells day from night */
var daylightOf = (e) => {
	const d = e.audio?.measures.get("daylight")?.(e);
	return typeof d === "number" ? d : null;
};
/**
* 0 by day, 1 at night for one dusk (daylight below which it fades in); null daylight -> 0 (the day value is kept). dusk 0 has no fade:
* on only while daylight is 0 (a cave mushroom that glows only in full dark); the d / dusk curve would divide by zero there
*/
function nightOf(d, dusk) {
	if (d === null) return 0;
	if (dusk === 0) return d > 0 ? 0 : 1;
	const t = Math.min(1, Math.max(0, d / dusk));
	return 1 - t * t * (3 - 2 * t);
}
/** Time of day 0..1 from the 'timeOfDay' measure: the calendar registers it (the game clock), the sky only when no calendar did (its fixed time).
* null when nothing owns a time of day (the uniform keeps its default) */
var timeOfDayOf = (e) => {
	const t = e.audio?.measures.get("timeOfDay")?.(e);
	return typeof t === "number" ? t : null;
};
/**
* Twice per frame, before the modules' frame hooks (an onFrame reads this frame's signal) and again just before drawing (a time jump in a hook reaches the picture
* in the same frame as uSunDir): the one writer of uDaylight and uTimeOfDay. They come from the measures, so whoever owns game
* time (the calendar, else the sky's fixed time) decides them, and a game with no sky() still has them moving. The sky writes neither.
* @internal core/engine/loop.js
* @param {any} e
*/
function writeDaylight(e) {
	const d = daylightOf(e), t = timeOfDayOf(e), w = e._daySignals ??= signalWatch(e, {
		uDaylight: "engine.audio.measure('daylight', () => value)",
		uTimeOfDay: "engine.audio.measure('timeOfDay', () => value)"
	});
	w.check();
	if (d !== null) e.gfx.uniforms.uNight.value = nightOf(d, DUSK);
	if (d !== null) e.gfx.uniforms.uDaylight.value = d;
	if (t !== null) e.gfx.uniforms.uTimeOfDay.value = t;
	if (d !== null) {
		e._daySeen = true;
		e._dayGone = 0;
	} else if (e._daySeen && ++e._dayGone >= 2) {
		resetSignals(e, [
			"uNight",
			"uDaylight",
			"uTimeOfDay"
		]);
		e._daySeen = false;
	}
	w.mark();
}
/**
* Dev: signals with one writer that rewrites them every frame. These have an entry of their own, so they are not owned values (a write has somewhere better to go),
* but a direct write used to vanish without a word, the bug core/ops/owned.js exists to prevent: warn once with the entry. Release builds do nothing.
* @internal @param {any} e @param {Record<string, string>} exits signal name -> the line that changes it
*/
function signalWatch(e, exits) {
	const names = Object.keys(exits), last = /* @__PURE__ */ new Map(), read = (n) => {
		const v = e.gfx.uniforms[n].value;
		return v?.isColor ? v.getHex() : v;
	};
	const remember = () => {
		for (const n of names) last.set(n, read(n));
	};
	let hooked = false;
	return {
		check() {
			if (DEV) {
				for (const n of names) if (last.has(n) && last.get(n) !== read(n)) warnOnce(coded("signal-overwritten", `engine.gfx.uniforms.${n} was written directly, and the engine rewrites it every frame, so the write is lost. Use: ${exits[n]}`), `signal-overwritten:${n}`);
			}
		},
		mark() {
			if (!DEV) return;
			remember();
			if (!hooked && e.onBeforeDraw) {
				hooked = true;
				e.onBeforeDraw(remember, { late: true });
			}
		}
	};
}
// node_modules/threedog/core/stream/chunkStream.js
var BUILD_S = .5;
var REACH_SPEED = 60;
var VIEW_MARGIN = .3;
/** Rings of chunks (size m) a view distance in metres needs @param {number} meters @param {number} size */
var ringsFor = (meters, size) => Math.max(1, Math.ceil(meters / size + VIEW_MARGIN - 1e-9));
/**
* Seconds until a chunk in this ring (chunks of `size` m) counts for collision: the worker's build time, but no later than the nearest edge of the chunk
* ((ring - 1) chunks away at least, one for the rings beside the source) is reached at REACH_SPEED. A chunk this near is only booked fresh at start or after a teleport, which the stream's ready check waits for.
* @param {number} ring @param {number} size
*/
var colliderLagSeconds = (ring, size) => Math.min(BUILD_S * (1 + ring), Math.max(1, ring - 1) * size / REACH_SPEED);
/** Fixed steps (each `step` seconds, rounded down: never later than the reach time) until collision of a chunk in this ring counts: 0 for the ring the loading screen waits for, else colliderLagSeconds @param {any} table @param {number} ring @param {number} [step] */
var colliderLag = (table, ring, step = STEP) => !table.engine.ready && ring <= 1 ? 0 : Math.floor(colliderLagSeconds(ring, table.chunkMeters) / step + 1e-9);
/**
* Book the tick a queued chunk's collision takes effect (engine._commits): set from gameplay alone, so machine speed never changes it. Ring 1, which the
* loading screen waits for, counts the moment play starts. A table gives gen (bumped on a rebuild), so a ticket of a replaced chunk does nothing.
* @param {any} table @param {any} c @param {number} ring @param {{ apply: Function, fallback: Function }} steps
*/
function bookCollision(table, c, ring, { apply, fallback }) {
	c.ticket = table.engine._commits.request({
		lag: colliderLag(table, ring),
		apply,
		fallback,
		valid: () => table.chunks.get(c.key) === c && c.gen === table.gen
	});
}
/** fn(chunk or undefined) for every chunk a circle of this range around (x, z) touches @param {Map<string, any>} chunks @param {number} size chunk size */
function chunksNear(chunks, size, x, z, range, fn) {
	const x0 = Math.floor((x - range) / size), x1 = Math.floor((x + range) / size), z0 = Math.floor((z - range) / size), z1 = Math.floor((z + range) / size);
	for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) fn(chunks.get(cx + "," + cz));
}
/**
* Collision circles of solid chunks near (x, z): fn(cx, cz, r, height). `height` is the species' trunk height in metres when `heightOf(speciesName)` is given and knows it (the
* plants of a chunk are grouped by species), else undefined: a circle of some other source (a building) has none. @param {Map<string, any>} chunks @param {number} size chunk size
* @param {(name: string) => number | undefined} [heightOf]
*/
function collidersNear(chunks, size, x, z, range, fn, heightOf) {
	chunksNear(chunks, size, x, z, range, (c) => {
		if (!c?.solid) return;
		for (const n in c.colliders) {
			const k = c.colliders[n], h = heightOf?.(n);
			for (let i = 0; i < k.length; i += 3) {
				const dx = k[i] - x, dz = k[i + 1] - z, rr = range + k[i + 2];
				if (dx * dx + dz * dz < rr * rr) fn(k[i], k[i + 1], k[i + 2], h);
			}
		}
	});
}
/**
* A list of tokens that changes when the tree colliders collidersNear would give for this circle change: per chunk its tree token (vegetation sets a new one when it places, fells or
* regrows trees), counted once the chunk is solid. A chunk with no trees reads null solid or not. A consumer of the colliders (the nav tiles) keeps the list with what it built and
* compares it item by item (sameStamp), so it needs no event. @param {Map<string, any>} chunks @param {number} size chunk size
*/
function collidersStamp(chunks, size, x, z, range) {
	const out = [];
	chunksNear(chunks, size, x, z, range, (c) => out.push(c?.solid && c.treeToken ? c.treeToken : null));
	return out;
}
/** Are two stamps the same list of tokens? */
var sameStamp = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
/** Does ok(chunk or undefined, cx, cz) hold for every chunk within `rings` rings of a position? @param {Map<string, any>} chunks @param {number} size chunk size */
function ringsReady(chunks, size, position, rings, ok) {
	const [x, z] = xzOf(position), pcx = Math.floor(x / size), pcz = Math.floor(z / size);
	for (let cz = pcz - rings; cz <= pcz + rings; cz++) for (let cx = pcx - rings; cx <= pcx + rings; cx++) if (!ok(chunks.get(cx + "," + cz), cx, cz)) return false;
	return true;
}
/** @internal Shared viewDistance (metres) / density accessor definitions for chunk tables (terrain & ground vegetation). A table has chunkMeters; _viewChunks is the rings the distance needs */
function defineChunkSettings(proto, { onView, onDensity }) {
	Object.defineProperties(proto, {
		viewDistance: {
			get() {
				return this._viewDistance;
			},
			set(m) {
				this._viewDistance = m;
				this._viewChunks = ringsFor(m, this.chunkMeters);
				onView.call(this, m);
			},
			configurable: true
		},
		density: {
			get() {
				return this._density;
			},
			set(d) {
				this._density = d;
				onDensity.call(this, d);
			},
			configurable: true
		}
	});
}
/** @internal Sync near-only species visibility on one chunk when its LOD ring changes */
function syncChunkLevel(c, ring, list, onEnter, onLeave, onRing) {
	if (c.level === ring) return;
	c.level = ring;
	for (const sp of list) {
		if (!sp.nearOnly) continue;
		const has = !!c.plants[sp.name];
		if (ring <= sp.maxRing && !has) onEnter(sp);
		else if (ring > sp.maxRing + 1 && has) onLeave(sp);
	}
	onRing?.(c, ring);
}
var ChunkStream = class {
	/** @param {any} table @param {{ show: Function, level: Function, count: Function, inArea?: Function }} hooks */
	constructor(table, hooks) {
		this.table = table;
		this.hooks = hooks;
		/** stream sources in chunk units: { cx, cz, R, simple }, reused objects (set by follow) */ this.centers = [];
		this._for = [NaN, NaN];
		this.ver = 0;
		this._frustum = new Frustum();
		this._d2 = (c) => {
			let m = 1e400;
			for (const s of this.centers) m = Math.min(m, (c.cx - s.cx) ** 2 + (c.cz - s.cz) ** 2);
			return m;
		};
		this._byDist = (a, b) => this._d2(a) - this._d2(b);
	}
	/**
	* Main-thread work for chunk c as one engine.jobs step, in the one near-to-far order every loader shares: the priority is minus the distance to the
	* nearest source over the view distance, the same ruler as a stream entry's (its priority minus distance / radius), so a house beside the player is
	* built before a far chunk's plants and the jobs heap does the ordering. what names the work in an error report.
	*/
	step(c, fn, what) {
		const T = this.table;
		T.engine.jobs.add(fn, { priority: this.priority(c) }).catch((err) => reportError(T.engine, err, what, { soft: true }));
	}
	/** The jobs priority of work for chunk c: step() uses it, and a table that starts background work for the chunk (a generator instance) hands it on, so that work keeps the same order */
	priority(c) {
		return -Math.sqrt(this._d2(c)) / Math.max(1, this.table._viewChunks);
	}
	/** Ring of a chunk from the nearest source; a 'simple' source counts as the outer ring (far picture, no near detail) */
	ring(c) {
		let r = 1e400;
		for (const s of this.centers) r = Math.min(r, Math.max(Math.abs(c.cx - s.cx), Math.abs(c.cz - s.cz), s.simple ? this.table._viewChunks : 0));
		return r;
	}
	/**
	* Follow the sources: centers are reused and compared field by field, so a quiet frame allocates nothing. When a source changed chunk (or
	* the view distance / table changed) queue the chunks any source needs and release those far from all. Returns whether it planned.
	*/
	follow(sources, chunkSize, viewChunks) {
		const C = this.centers, V = viewChunks, T = this.table;
		let changed = C.length !== sources.length || this._for[0] !== V || this._for[1] !== this.ver;
		C.length = sources.length;
		for (let i = 0; i < sources.length; i++) {
			const s = sources[i], cx = Math.floor(s.x / chunkSize), cz = Math.floor(s.z / chunkSize), simple = s.detail === "simple";
			const R = s.radius == null ? V : Math.min(V, Math.max(1, Math.ceil(s.radius / chunkSize))), c = C[i] ??= {
				cx: NaN,
				cz: 0,
				R: 0,
				simple: false
			};
			if (c.cx !== cx || c.cz !== cz || c.R !== R || c.simple !== simple) {
				c.cx = cx;
				c.cz = cz;
				c.R = R;
				c.simple = simple;
				changed = true;
			}
		}
		if (!changed) return false;
		this._for[0] = V;
		this._for[1] = this.ver;
		const fresh = [], inArea = this.hooks.inArea;
		for (const s of C) {
			const R = s.R, lim = R * R + R;
			for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
				const cx = s.cx + dx, cz = s.cz + dz, key = cx + "," + cz;
				if (dx * dx + dz * dz <= lim && !T.chunks.has(key) && (!inArea || inArea(cx, cz))) fresh.push(T._queue(cx, cz, key));
			}
		}
		const kept = (c) => C.some((s) => (c.cx - s.cx) ** 2 + (c.cz - s.cz) ** 2 <= (s.R + 1) * (s.R + 1) + s.R + 1);
		for (const [key, c] of T.chunks) if (!kept(c)) {
			c.ticket?.remove();
			T._release?.(c);
			T.chunks.delete(key);
			T.engine.jobs.add(() => T._dispose(c), { release: true }).catch((err) => reportError(T.engine, err, "chunk release", { soft: true }));
		}
		T._want = T._want.filter((c) => (c.state === "queued" || c.remesh) && T.chunks.get(c.key) === c).concat(fresh).sort(this._byDist);
		return true;
	}
	/** @internal Sort a list of chunks nearest source first, the order the wanted list keeps (a table adding to it between plans) */
	order(list) {
		return list.sort(this._byDist);
	}
	/** Drop every chunk (before(c) first for a table's own cleanup); the next follow() places them again around the sources */
	drop(before) {
		const T = this.table;
		for (const c of T.chunks.values()) {
			c.ticket?.remove();
			before?.(c);
			T._release?.(c);
			T._dispose(c);
		}
		T.chunks.clear();
		T._want = [];
		this.ver++;
	}
	/**
	* LOD + frustum over ready chunks: level(c, ring) each, the optional detail(c) each (a table's own per-chunk choice by camera distance, such as
	* the terrain's mesh lod), show(c, visible) when it changes. Returns { visible, instances } (reused object)
	*/
	cull(camera) {
		camera.updateMatrixWorld();
		cameraFrustum(camera, this._frustum);
		const H = this.hooks, out = this._out ??= {
			visible: 0,
			instances: 0
		};
		out.visible = 0;
		out.instances = 0;
		for (const c of this.table.chunks.values()) {
			if (c.state !== "ready") continue;
			const ring = this.ring(c);
			H.level(c, ring);
			H.detail?.(c);
			const v = ring <= 1 || this._frustum.intersectsSphere(c.sphere);
			if (v !== c.inView) {
				c.inView = v;
				H.show(c, v);
			}
			if (v) {
				out.visible++;
				out.instances += H.count(c, ring);
			}
		}
		return out;
	}
};
export { Players as A, loadFont as B, parseClock as C, describeHolds as D, defineHoldStacks as E, LoadError as F, neutralMaterial as G, loadTexture as H, bakedIndex as I, reportListenerError as J, removeEach as K, generated as L, ownerArgs as M, showValue as N, Heap as O, BASE as P, hold as R, inRange as S, sunHeightAt as T, placeholder as U, loadGltf as V, Prepare as W, watchRejections as Y, STEP as _, collidersStamp as a, formatClock as b, ringsReady as c, DUSK as d, daylightOf as f, writeDaylight as g, timeOfDayOf as h, collidersNear as i, Stack as j, DEFAULT_PLAYER_ID as k, sameStamp as l, signalWatch as m, bookCollision as n, defineChunkSettings as o, nightOf as p, reportError as q, colliderLag as r, ringsFor as s, ChunkStream as t, syncChunkLevel as u, Time as v, sunAngle as w, inFrac as x, defineSkipOp as y, loadAudio as z };
