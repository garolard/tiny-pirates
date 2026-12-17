import { Fo as Sphere, Ls as Vector3, xo as SRGBColorSpace } from "./three.core-o2tAhsiZ.js";
import { E as warnOnce, I as isShown, O as closest, g as goodPos, k as sanitize, n as coded, r as codedError, s as DEV, u as PROD } from "./layers-BLODwVDe.js";
import { C as onSceneRoot, Cn as programCount, P as isEngineMade, S as thawContent, Sn as ownMsaa, ar as unsavedWhy, cn as drawnAFrame, dt as mats, er as Things, ft as raysOwnIndirect, hn as lightKeyChanges, ir as snap, nn as backendFacts, or as write, qn as fogNodeColorInput, r as litTwice, rn as backendName, rr as moduleOwnerOf, t as bakeSeenScene, w as reenter, wr as rv, xn as nodeProgram, yr as cameraFrustum } from "./probes-BYIxXDJ9.js";
// node_modules/threedog/core/assets/assetReport.js
var COLOR_SLOTS = [
	"map",
	"emissiveMap",
	"specularColorMap",
	"sheenColorMap"
];
var DATA_SLOTS = [
	"normalMap",
	"roughnessMap",
	"metalnessMap",
	"aoMap",
	"bumpMap",
	"alphaMap",
	"displacementMap",
	"specularMap",
	"specularIntensityMap",
	"clearcoatMap",
	"clearcoatNormalMap",
	"clearcoatRoughnessMap",
	"transmissionMap",
	"thicknessMap",
	"iridescenceMap",
	"anisotropyMap",
	"sheenRoughnessMap"
];
var SRGB = SRGBColorSpace;
var LINEAR = "";
/** Color-space problems of one texture used in the given slots: [] when fine */
function colorSpaceIssues(tex, slots) {
	const out = [], cs = tex.colorSpace || LINEAR;
	const color = slots.filter((s) => COLOR_SLOTS.includes(s)), data = slots.filter((s) => DATA_SLOTS.includes(s));
	if (color.length && data.length) out.push(`used as both color (${color}) and data (${data}): one texture has one color space`);
	else if (color.length && cs !== SRGB) out.push(`color texture (${slots}) is "${cs || "none"}", should be srgb (it looks washed out or too dark); set texture.colorSpace = THREE.SRGBColorSpace, or fetch it with engine.assets.texture() (sRGB by default)`);
	else if (data.length && cs === SRGB) out.push(`data texture (${slots}) is srgb, should be linear: the shader would decode it as color. Fetch it with { color: false }`);
	return out;
}
/**
* @param {{ scene: any, animations?: any[], parser?: any }} gltf a GLTFLoader result (or an object with the same fields)
* @param {{ name?: string, url?: string, opts?: any }} [entry] asset entry (opts.animation.states is the clip mapping)
* @param {any} [root] a model copy to check instead of the template scene (what the game actually shows)
* @param {{ outputColorSpace?: string }} [renderer]
*/
function reportGltf(gltf, entry = {}, root = gltf.scene, renderer) {
	const json = gltf.parser?.json ?? null, issues = [], flag = (severity, code, msg) => issues.push({
		severity,
		code,
		msg
	});
	const materials = /* @__PURE__ */ new Set(), textures = /* @__PURE__ */ new Map(), nodes = [], colliders = [], templates = [];
	root.traverse((o) => {
		if (o !== root) nodes.push(o.name);
		if (/^col_/i.test(o.name) || o.userData?.collider != null) colliders.push(o.name);
		if (o.userData?.template != null || o.userData?.id != null) templates.push({
			node: o.name,
			...o.userData.template != null && { template: String(o.userData.template) },
			...o.userData.id != null && { id: o.userData.id }
		});
		for (const m of [].concat(o.material || [])) materials.add(m);
	});
	const mats = [...materials].map((m) => {
		const maps = {};
		for (const k of [
			...COLOR_SLOTS,
			...DATA_SLOTS,
			"lightMap"
		]) if (m[k]?.isTexture) {
			maps[k] = m[k].colorSpace || "none";
			const t = textures.get(m[k]) ?? textures.set(m[k], {
				name: m[k].name || "(unnamed)",
				slots: []
			}).get(m[k]);
			if (!t.slots.includes(k)) t.slots.push(k);
		}
		return {
			name: m.name || "(unnamed)",
			type: m.type,
			maps,
			flatShading: !!m.flatShading,
			vertexColors: !!m.vertexColors,
			madeByEngine: !!m.userData?.purpose
		};
	});
	const texList = [...textures].map(([t, v]) => ({
		...v,
		colorSpace: t.colorSpace || LINEAR,
		problems: colorSpaceIssues(t, v.slots)
	}));
	for (const t of texList) for (const p of t.problems) flag("warn", "color-space", `texture ${t.name}: ${p}`);
	if (renderer?.outputColorSpace && renderer.outputColorSpace !== SRGB) flag("warn", "output-color-space", `renderer output color space is "${renderer.outputColorSpace}", not srgb: every color on screen is encoded wrongly. Leave renderer.outputColorSpace at its default`);
	const clips = (gltf.animations || []).map((a) => ({
		name: a.name,
		seconds: +a.duration.toFixed(2),
		tracks: a.tracks.length
	}));
	if (json) {
		for (const fm of json.materials || []) {
			const live = mats.find((m) => m.name === (fm.name || "(unnamed)"));
			if (!live) {
				if (fm.name) flag("warn", "material-replaced", `file material "${fm.name}" is not in the scene: a path replaced it (the painted look is gone)`);
				continue;
			}
			if (fm.normalTexture && !live.maps.normalMap) flag("warn", "normal-map-lost", `material "${live.name}" has a normal map in the file but none in the scene`);
			if (fm.pbrMetallicRoughness?.baseColorTexture && !live.maps.map) flag("warn", "base-color-lost", `material "${live.name}" has a base color texture in the file but none in the scene`);
			if (fm.pbrMetallicRoughness?.metallicRoughnessTexture && !live.maps.roughnessMap && !live.maps.metalnessMap) flag("warn", "metal-rough-lost", `material "${live.name}" has a metallic-roughness texture in the file but none in the scene`);
			if (live.flatShading) flag("warn", "flat-shading", `material "${live.name}" is flat shaded; the file asks for smooth normals`);
			if (live.madeByEngine) flag("warn", "material-replaced", `material "${live.name}" was made by the engine, not read from the file`);
		}
		for (const a of json.animations || []) if (!clips.some((c) => c.name === a.name)) flag("warn", "clip-lost", `file clip "${a.name}" did not load`);
		const names = new Set(nodes.map(sanitize)), gone = (json.nodes || []).map((n) => sanitize(n.name)).filter((n) => n && !names.has(n));
		if (root === gltf.scene && gone.length) flag("warn", "node-lost", `file nodes missing from the scene: ${gone.slice(0, 8).join(", ")}${gone.length > 8 ? ", ..." : ""}`);
	}
	const states = entry.opts?.animation?.states ?? {}, mapped = new Set(Object.values(states).map((s) => s?.clip).filter(Boolean));
	for (const [state, s] of Object.entries(states)) if (s?.clip && clips.length && !clips.some((c) => c.name === s.clip)) flag("warn", "clip-unmapped", `state "${state}" maps clip "${s.clip}", which the file does not have (clips: ${clips.map((c) => c.name).join(", ") || "none"})`);
	if (mapped.size) {
		for (const c of clips) if (!mapped.has(c.name)) flag("info", "clip-unused", `clip "${c.name}" is in the file but no animation state uses it`);
	}
	return {
		name: entry.name ?? null,
		url: entry.url ?? null,
		fromFile: !!json,
		counts: {
			nodes: nodes.length,
			materials: mats.length,
			textures: texList.length,
			normalMaps: mats.filter((m) => m.maps.normalMap).length,
			clips: clips.length,
			colliders: colliders.length,
			templates: templates.length
		},
		materials: mats,
		textures: texList,
		clips,
		colliders,
		templates,
		issues
	};
}
// node_modules/threedog/core/inspect/textureBytes.js
var PER_CHANNEL = {
	1009: 1,
	1010: 1,
	1011: 2,
	1012: 2,
	1013: 4,
	1014: 4,
	1015: 4,
	1016: 2,
	1020: 4
};
var CHANNELS = {
	1021: 1,
	1022: 3,
	1023: 4,
	1024: 1,
	1025: 2,
	1026: 1,
	1027: 1,
	1028: 1,
	1030: 2,
	1033: 4
};
/** @param {any} t a THREE.Texture @returns {number} estimated bytes on the GPU (0 when unknown) */
function textureBytes(t) {
	if (!t) return 0;
	if (t.isCompressedTexture) return (t.mipmaps || []).reduce((s, m) => s + (m?.data?.byteLength ?? 0), 0) * (t.isCubeTexture ? 6 : 1);
	const faces = Array.isArray(t.image) ? t.image : [t.image];
	const i = faces[0];
	if (!i) return 0;
	const w = i.width ?? i.videoWidth ?? 0, h = i.height ?? i.videoHeight ?? 0, d = i.depth ?? 1;
	const texel = (PER_CHANNEL[t.type] ?? 1) * (CHANNELS[t.format] ?? 4);
	const mips = t.generateMipmaps !== false && t.minFilter !== 1006 && t.minFilter !== 1003 ? 4 / 3 : 1;
	return Math.round(w * h * d * texel * mips * faces.length);
}
/**
* Estimated bytes of the shadow maps of the scene's lights (color and depth). Why here: on WebGLRenderer three counts no bytes, and a shadow map is often the biggest
* texture a game has while no material slot holds it, so a scene of procedural materials read 0 MB with 2048x2048 maps in memory @param {any} scene
*/
function shadowMapBytes(scene) {
	let b = 0;
	scene.traverse((o) => {
		const m = o.isLight && o.castShadow ? o.shadow?.map : null;
		if (m) b += textureBytes(m.texture) + textureBytes(m.depthTexture);
	});
	return b;
}
/** Bytes as a short MB / KB string @param {number} b */
var mb = (b) => b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`;
// node_modules/threedog/core/scene/pixelRatio.js
/** Device pixels per CSS pixel, from the host @param {any} e */
var dpr = (e) => e.host.surface.ratio();
/** Does pixelSize decide the ratio now: for modules whose rows or tools would otherwise ask for one @param {any} e */
var pixelSizeOn = (e) => e._pixelSize != null;
/** The whole of the device's ratio: its display scale up to 1.5. A preset's renderScale is a share of this (adaptive.base mirrors it) @param {any} e */
var wholeRatio = (e) => Math.min(dpr(e), 1.5);
/** The device's default ratio: the whole, times the share the running preset (render/graphics.js) gives renderScale. A weak device runs 'low', so it starts below the whole @param {any} e */
var presetRatio = (e) => +(wholeRatio(e) * e.gfx.quality.shareOf("renderScale")).toFixed(2);
/** The ratio a renderer starts with, before the engine's owned rows exist @param {any} e @param {any} r @param {number} [pixelRatio] */
function firstRatio(e, r, pixelRatio) {
	r.setPixelRatio(pixelRatio ?? presetRatio(e));
}
/**
* The one write in ratio mode; re-reading it after keeps this from counting as an outside write. Skips an equal value because three's setPixelRatio resizes
* the canvas, which clears the drawing buffer. Does nothing under pixelSize, so a caller that missed the mode still cannot move the art pixels.
* @param {any} e @param {number} p
*/
function writeRatio(e, p) {
	if (e._pixelSize != null) return;
	const how = e.gfx.post._upscaleHow(), ad = e.view.adaptive;
	const top = ad?.base != null ? Math.max(ad.base, ad.max ?? 0) : null;
	const split = (how === "easu" || how === "taau") && top != null && p < top - .001;
	const B = split ? top : p;
	if (Math.abs(e.renderer.getPixelRatio() - B) > .001) e.renderer.setPixelRatio(B);
	e._oPixelRatio.mark();
	e.gfx.post.setSceneScale(split ? p / B : 1);
}
/** The ratio the scene is really drawn at, B x s: what every reader of "how many pixels does the picture have" reads, not renderer.getPixelRatio() @param {any} e */
var renderRatio = (e) => e.renderer.getPixelRatio() * e.gfx.post.sceneScale;
/** The scene pass's size in real pixels (the drawing buffer times s, floored as three's PassNode floors it) @param {any} e @param {any} target a THREE.Vector2 */
function renderSize(e, target) {
	const s = e.gfx.post.sceneScale;
	e.renderer.getDrawingBufferSize(target);
	return target.set(Math.max(1, Math.floor(target.x * s)), Math.max(1, Math.floor(target.y * s)));
}
/**
* The scene scale back to 1, for the three bypasses that cannot upscale: pixelSize (fitPixelSize sets the buffer), a ratio the game wrote straight to the renderer
* (the buffer is the game's), post.take() (no engine chain to upscale in; the buffer becomes p). Each of them also makes post._upscaleHow() null, so a later
* writeRatio keeps s at 1 until the bypass ends.
* @param {any} e
*/
function unscale(e) {
	const post = e.gfx.post, s = post.sceneScale;
	if (s === 1) return;
	if (e._pixelSize != null || !e._oPixelRatio.on) {
		post.setSceneScale(1);
		return;
	}
	writeRatio(e, e.renderer.getPixelRatio() * s);
}
/** The ceiling at its top again: adaptive resolution starts over from it (the ceiling moved, or the player turned adaptive off) @param {any} e */
function topRatio(e) {
	if (e._pixelSize != null) return;
	writeRatio(e, e.view.adaptive.max);
	Object.assign(e.view.adaptive, {
		lowered: false,
		from: null,
		good: 0
	});
}
/** render.pixelRatio, made with engine.view.adaptive: its max follows the value (under pixelSize only that, for when pixelSize ends) @param {any} e */
function defineRatio(e) {
	const { point } = e.mod.define("render.pixelRatio", {
		base: e.renderer.getPixelRatio(),
		save: false,
		manual: "the settings entry is the player's ceiling: the game's ratio stays under it while the player keeps that choice"
	});
	point.watch(() => {
		e.view.adaptive.max = point.value();
		topRatio(e);
	});
	rebaseRatio(e);
	e.mod.get("render.adaptive").watch(() => {
		if (!e.view.adaptive.on) topRatio(e);
	});
}
/** engine.view.setPixelRatio, a game-layer set: written even when the game took the ratio (the named entry stays where the raw three.js call is) @param {any} e @param {number} p */
function askRatio(e, p) {
	if (e._pixelSize != null) throw codedError("pixel-conflict", `engine.view.setPixelRatio(${p}): pixelSize ${e._pixelSize} decides the ratio now. Keep pixelSize and drop this call, or call engine.view.setPixelSize(null) first`);
	e.mod.get("render.pixelRatio").take({
		owner: "game",
		set: p
	});
}
/**
* The player's settings choice; null hands the ratio back to the game (settings.reset). It stands in for the device default (engine layer: the player may
* pick above it). Under the default it is also a ceiling on the game (settings layer, which only restricts); at or above it (a 'high' preset is a share of 1)
* it limits nothing, so a full-quality choice never pulls the game's higher ratio down. Two entries, so their order does not change the result.
* @param {any} e @param {number | null} p
*/
function chooseRatio(e, p) {
	const point = e.mod.get("render.pixelRatio");
	if (p == null || p >= e.view.adaptive.base) point.release("settings");
	else point.take({
		owner: "settings",
		layer: "settings",
		clamp: { max: p }
	});
	if (p == null) point.release("settings.default");
	else point.take({
		owner: "settings.default",
		layer: "engine",
		set: p
	});
}
/**
* The device's preset decides the base of render.pixelRatio (GfxQuality.rebase calls this when start() learns the GPU or settings hands in the game's table).
* The entries stay on top, so a game's setPixelRatio and the player's renderScale still win over the base. Not touched when the game chose a ratio at creation or
* owns the renderer. engine.view.adaptive.base is the whole ratio, not the preset's: the player's renderScale shares are of the whole.
* @param {any} e
*/
function rebaseRatio(e) {
	if (!e._ownsRenderer && e.host.canAdaptResolution() || e._createParams.pixelRatio != null) return;
	e.view.adaptive.base = wholeRatio(e);
	e.mod.get("render.pixelRatio").setBase(presetRatio(e));
}
/**
* A ratio for one synchronous draw (a photo at a higher resolution). Returns the call that puts the ratio back. check() first: an outside write not noticed
* yet would otherwise be marked as the engine's on the way back. Under pixelSize the ratio stays, because a finer buffer draws a picture without the art
* pixels the game chose.
* @param {any} e @param {number} p @returns {() => void}
*/
function borrowRatio(e, p) {
	if (e._pixelSize != null) return () => {};
	e._oPixelRatio.check();
	const back = renderRatio(e), B = p / e.gfx.post.sceneScale;
	if (Math.abs(e.renderer.getPixelRatio() - B) > .001) e.renderer.setPixelRatio(B);
	e._oPixelRatio.mark();
	return () => writeRatio(e, back);
}
/** Note the canvas's size in real screen pixels from a ResizeObserver entry; browsers without devicePixelContentBoxSize leave it unknown @param {any} e @param {ResizeObserverEntry} entry */
function noteDeviceBox(e, entry) {
	const s = entry.devicePixelContentBoxSize?.[0];
	if (s) e._deviceBox = {
		w: s.inlineSize,
		h: s.blockSize
	};
}
/**
* The canvas's box in real screen pixels, measured by the browser. CSS size times the ratio is only the fallback: at 150% the CSS size is already rounded, and
* that error is what makes art pixels uneven. The measured box excludes the padding fitPixelSize added, so it is put back here. Device emulation (DevTools, Playwright's
* deviceScaleFactor) reports the box unscaled, so a measure far from the CSS size is not used.
* @param {any} e @param {number} w CSS width @param {number} h CSS height @param {number} s device pixel ratio
*/
function deviceBox(e, w, h, s) {
	const b = e._deviceBox, st = e.renderer.domElement.style;
	const dw = b && b.w + Math.round((parseFloat(st.paddingRight) || 0) * s), dh = b && b.h + Math.round((parseFloat(st.paddingBottom) || 0) * s);
	if (b && Math.abs(dw - w * s) <= s + 1 && Math.abs(dh - h * s) <= s + 1) return {
		w: dw,
		h: dh
	};
	return {
		w: Math.round(w * s),
		h: Math.round(h * s)
	};
}
var padCanvas = (st, right, bottom) => {
	st.paddingRight = right ? right + "px" : "";
	st.paddingBottom = bottom ? bottom + "px" : "";
};
/** Take off what pixelSize put on the canvas: setPixelSize(null), and dispose, because the page may hand the same canvas to the next engine @param {any} e @param {any} st */
var plainCanvas = (e, st) => {
	padCanvas(st, 0, 0);
	Object.assign(st, e._pixelCss);
};
/**
* Resize under pixelSize. A whole number of art pixels rarely fills the canvas: stretching the buffer over the rest would make some art pixels wider, so the
* last few real pixels (fewer than k) stay padding instead; the box the page laid out does not change. The renderer's size is the buffer in CSS units and the
* small addition keeps three's floor(size * ratio) on the buffer size when the division comes out just under it.
* @param {any} e @param {number} w CSS width @param {number} h CSS height @returns {boolean} false: not this mode, the plain resize applies
*/
function fitPixelSize(e, w, h) {
	const k = e._pixelSize, r = e.renderer, c = r.domElement, o = e._oPixelRatio;
	if (k == null) return false;
	o.check();
	if (!o.on) {
		padCanvas(c.style, 0, 0);
		return false;
	}
	unscale(e);
	const s = dpr(e), dev = deviceBox(e, w, h, s), bw = Math.max(1, Math.floor(dev.w / k)), bh = Math.max(1, Math.floor(dev.h / k)), pr = s / k;
	padCanvas(c.style, (dev.w - bw * k) / s, (dev.h - bh * k) / s);
	if (e._autoSize) {
		c.style.width = w + "px";
		c.style.height = h + "px";
	}
	if (c.width !== bw || c.height !== bh || r.getPixelRatio() !== pr) {
		r.setDrawingBufferSize((bw + 1e-7) / pr, (bh + 1e-7) / pr, pr);
		e._oAspect.drive(bw / bh);
	}
	o.mark();
	return true;
}
/**
* A window moved to another display or a page zoom changes devicePixelRatio. A resolution query matches one value only, so each change registers the next
* one. Armed once: a watch left from before setPixelSize(null) keeps its query, which is still the current value.
* @param {any} e
*/
function watchDisplay(e) {
	const q = e._displayWatch ? null : e.host.surface.media(`(resolution: ${dpr(e)}dppx)`);
	if (!q) return;
	e._displayWatch = true;
	q.onChange(() => {
		e._displayWatch = false;
		if (e._pixelSize == null) return;
		watchDisplay(e);
		e._resize();
	}, {
		once: true,
		signal: e.signal
	});
}
/**
* engine.view.setPixelSize. A direct renderer.setPixelRatio before this call is over: the call is the newer, named request. view.manual('pixelRatio') is a claim
* on purpose, so it conflicts.
* @param {any} e @param {number | null} k
*/
function askPixelSize(e, k) {
	if (k !== null && !(Number.isInteger(k) && k > 0)) throw codedError("engine-misuse", `engine.view.setPixelSize(k): k is how many real screen pixels make one art pixel, a whole number from 1 up (null turns it off); got ${JSON.stringify(k)}`);
	const o = e._oPixelRatio, was = e._pixelSize, st = e.renderer.domElement.style;
	o.check();
	if (k === null) {
		if (was == null) return;
		e._pixelSize = null;
		plainCanvas(e, st);
		if (o.on) writeRatio(e, e.view.adaptive.max);
		e._resize();
		return;
	}
	if (o.mode === "manual") throw codedError("pixel-conflict", `engine.view.setPixelSize(${k}): the game took the pixel ratio with engine.view.manual('pixelRatio'). Keep one: hand it back with engine.view.manual('pixelRatio', false), or drop this call`);
	if (o.mode === "yielded") o.manual(false);
	if (was == null) {
		if (!e._pixelCss) e.signal.addEventListener("abort", () => plainCanvas(e, st), { once: true });
		e._pixelCss = {
			imageRendering: st.imageRendering,
			boxSizing: st.boxSizing
		};
		Object.assign(st, {
			imageRendering: "pixelated",
			boxSizing: "border-box"
		});
		Object.assign(e.view.adaptive, {
			lowered: false,
			from: null,
			good: 0
		});
	}
	e._pixelSize = k;
	unscale(e);
	if (DEV && (e.gfx.post.antialias !== "off" || ownMsaa(e.renderer))) warnOnce(coded("pixel-conflict", `pixelSize ${k} with antialias on: the edges of art pixels come out blended. It can only be set at creation: createEngine({ antialias: false })`));
	watchDisplay(e);
	e._resize();
}
// node_modules/threedog/core/scene/adaptive.js
var GRACE = 1.5;
var WINDOW = 1;
var HEAVY = .85;
var LIGHT = .6;
var RAISE_AFTER = 4;
var LOCK_TOL = .08;
var MAX_REFRESH_GAP = 36;
var FLAP = 20;
var WAIT = 15;
var HELD = coded("pixel-conflict", "engine.view.adaptive.on = true does nothing while pixelSize is on; it comes back with engine.view.setPixelSize(null)");
var STEP_FORMS = "'resolution', a module's registered step by its name ('gi.bake') or { name, down(), up() } (down returns false when it cannot go lower)";
/** The groups a registered step sits in, in the default ladder's order; the resolution comes between 'lighting' and 'shadows' */
var STEP_GROUPS = [
	"post",
	"effects",
	"lighting",
	"shadows"
];
/** Adaptive resolution lowered the render scale and it has not climbed back to its top: describe().render.scale's answer
* @param {any} e @returns {boolean} */
function autoLowered(e) {
	const a = e.view.adaptive, cur = renderRatio(e);
	return !!a?.lowered && e._oPixelRatio.on && cur < (a.max ?? cur) - .01;
}
/** What the ladder holds lowered now, in one clause, or null: the one report, read by engine.dev.budget.notice() (shot, verify, describe text print it)
* @param {any} e @returns {string | null} */
function loweredText(e) {
	const a = e.view.adaptive;
	if (!a) return null;
	const hostRes = e.host.canAdaptResolution() ? null : stepOf(e, "resolution");
	const parts = [
		...autoLowered(e) ? [`resolution ${a.max} -> ${Math.round(renderRatio(e) * 100) / 100}`] : [],
		...hostRes?.lowered() ? [hostRes.text?.() ?? "resolution"] : [],
		...[...a.held.values()].map((s) => s.text())
	];
	return parts.length ? `lowered automatically: ${parts.join(", ")} (${a.reason})` : null;
}
/** @param {any} v */
function checkSteps(v) {
	if (v === null) return v;
	const bad = !Array.isArray(v) ? [v] : v.filter((s) => !(s === "resolution" || typeof s === "string" && /^[a-zA-Z]\w*\.[\w.]+$/.test(s) || s && typeof s === "object" && typeof s.name === "string" && typeof s.down === "function" && typeof s.up === "function"));
	if (bad.length) throw codedError("engine-misuse", `engine.view.adaptive.steps: a list (first lowered first) of ${STEP_FORMS}; null = the default ladder; got ${JSON.stringify(bad[0]) ?? String(bad[0])}`);
	const keys = v.map(keyOf), twice = keys.find((k, i) => keys.indexOf(k) !== i);
	if (twice) throw codedError("engine-misuse", `engine.view.adaptive.steps: '${twice}' is listed twice; each step once, in the order it is lowered`);
	return v.slice();
}
var keyOf = (s) => typeof s === "string" ? s : `game.${s.name}`;
/** The game's knob or a module's registered step under key: each notch down is undone by one up() @param {Map<string, any>} held @param {string} key @param {any} s */
function knobStep(held, key, s) {
	return {
		key,
		lowered: () => held.has(key),
		up: () => held.get(key)?.undo(),
		down() {
			if (s.down() === false) return false;
			const st = held.get(key) ?? {
				n: 0,
				step: s,
				text: () => st.n > 1 ? `${s.name} x${st.n}` : s.name,
				undo: () => {
					s.up();
					if (--st.n <= 0) held.delete(key);
				}
			};
			st.n++;
			held.set(key, st);
			return true;
		}
	};
}
/**
* The engine.view.adaptive state object: the public fields (on, target, min, max, base, lowered, from, steps; max follows the shared value render.pixelRatio and base mirrors its base,
* the device default the settings presets take shares of) plus the
* controller's own counters. on is an accessor because every reader (the loop's GPU timer, describe, settings) must see false under pixelSize; what was asked for stays and returns with setPixelSize(null).
* held: what the ladder lowers now besides the resolution, key -> { text, undo }; the resolution needs no entry (renderer ratio against max says it).
* @param {{ point: any, target: number, max: number, held: () => boolean }} o point: the shared value render.pixelRatio's neighbour render.adaptive (the game's `on` write is its game-layer entry, the player's switch a settings-layer one); held: pixelSize decides the ratio now
*/
function createAdaptive({ point, target, max, held }) {
	let steps = null;
	/** name -> { step, at }: the modules' own steps (register) */
	const registered = /* @__PURE__ */ new Map();
	return {
		get on() {
			return !!point.value() && !held();
		},
		registered,
		/**
		* A module's own step on the ladder until the handle is removed: { name: '<module>.<name>', down(), up() } in group at (STEP_GROUPS: 'post' | 'effects' |
		* 'lighting' come before the resolution, 'shadows' after it). One step per name: a second register of a name replaces the first (its holds are put back by the ladder).
		* @param {{ name: string, down(): boolean | void, up(): void }} step @param {{ at: 'post' | 'effects' | 'lighting' | 'shadows' }} o @returns {{ remove(): void }}
		*/
		register(step, { at } = {}) {
			if (!step || !/^[a-zA-Z]\w*\.[\w.]+$/.test(step.name ?? "") || /^(post|gfx)\./.test(step.name) || typeof step.down !== "function" || typeof step.up !== "function") throw codedError("engine-misuse", `engine.view.adaptive.register: a step { name: '<module>.<name>', down(), up() } (down returns false at its floor); got ${step?.name ?? String(step)}`);
			if (!STEP_GROUPS.includes(at)) throw codedError("engine-misuse", `engine.view.adaptive.register('${step.name}', { at }): at is the step's group, ${STEP_GROUPS.map((g) => `'${g}'`).join(" | ")} (the resolution comes before 'shadows'); got ${String(at)}`);
			const entry = {
				step,
				at
			};
			registered.set(step.name, entry);
			return { remove: () => {
				if (registered.get(step.name) !== entry) return;
				registered.delete(step.name);
				drop(this.held, step.name);
			} };
		},
		set on(v) {
			point.take({
				owner: "game",
				layer: "game",
				set: !!v
			});
			if (DEV && v && held()) warnOnce(HELD);
		},
		get steps() {
			return steps;
		},
		set steps(v) {
			steps = checkSteps(v);
		},
		target,
		min: .6,
		max,
		base: max,
		t: 0,
		good: 0,
		cooldown: 0,
		lowered: false,
		from: null,
		age: 0,
		costs: [],
		gaps: [],
		refresh: 1e400,
		reason: null,
		held: /* @__PURE__ */ new Map(),
		raisedAt: {},
		wait: {},
		notBefore: {},
		warned: false
	};
}
var median = (a) => {
	const s = a.slice().sort((x, y) => x - y);
	return s.length ? s[s.length >> 1] : 0;
};
/** The default ladder: the registered steps group by group (STEP_GROUPS), the resolution before 'shadows' @param {any} e */
function defaultSteps(e) {
	const reg = (at) => [...e.view.adaptive.registered].filter(([, r]) => r.at === at).map(([k]) => k);
	return [
		...reg("post"),
		...reg("effects"),
		...reg("lighting"),
		"resolution",
		...reg("shadows")
	];
}
/**
* One step as { key, down(), lowered(), up() }. down() lowers one notch and says whether it did; up() raises one notch. Every lowered step but the
* resolution keeps an entry in a.held with its undo, so turning the controller off, a step leaving the list or its effect going away puts it back.
* @param {any} e @param {any} s
*/
function stepOf(e, s) {
	const a = e.view.adaptive, held = a.held, key = keyOf(s), pr = () => renderRatio(e);
	if (s === "resolution" && !e.host.canAdaptResolution()) return {
		key,
		...e.host.resolutionStep?.() ?? {
			lowered: () => false,
			up() {},
			down: () => false
		}
	};
	if (s === "resolution") return {
		key,
		down() {
			const p = pr();
			if (!e._oPixelRatio.on || p <= a.min + .01) return false;
			if (!a.lowered) {
				a.lowered = true;
				a.from = p;
			}
			writeRatio(e, Math.max(a.min, +(p - .1).toFixed(2)));
			return true;
		},
		lowered: () => e._oPixelRatio.on && pr() < a.max - .01,
		up() {
			writeRatio(e, Math.min(a.max, +(pr() + .05).toFixed(2)));
		}
	};
	if (typeof s === "object") return knobStep(held, key, s);
	const r = a.registered.get(s);
	if (r) return knobStep(held, key, r.step);
	if (DEV) warnOnce(`engine.view.adaptive.steps: '${s}' is not a registered step (installed modules register theirs: ${[...a.registered.keys()].join(", ") || "none"}); it is skipped`, `adaptive-unknown-${s}`);
	return {
		key,
		lowered: () => false,
		up() {},
		down: () => false
	};
}
/**
* The steps now, and anything held by a step that left the list, whose effect was removed, or that was replaced by another of that name (an effect or a
* game step: same key, other object) put back, with the old one's own undo, before the new one lowers anything @param {any} e
*/
function ladder(e) {
	const a = e.view.adaptive, given = a.steps ?? defaultSteps(e), list = given.map((s) => stepOf(e, s)), now = new Map(given.map((s) => [keyOf(s), s]));
	const stepAt = (k) => {
		const s = now.get(k);
		return typeof s === "string" ? a.registered.get(s)?.step : s;
	};
	for (const [k, st] of [...a.held]) if (!now.has(k) || stepAt(k) !== st.step) drop(a.held, k);
	return list;
}
/** Every notch of one held step undone (a game step lowered three times is raised three times) @param {Map<string, any>} held @param {string} k */
function drop(held, k) {
	while (held.has(k)) held.get(k).undo();
}
/** Put back everything the ladder holds (the controller turned off, pixelSize on). The resolution stays where it is: the settings' renderScale row and setPixelRatio own that write @param {any} e */
function releaseAll(e) {
	for (const k of [...e.view.adaptive.held.keys()]) drop(e.view.adaptive.held, k);
}
/**
* One frame's sample. dt in s (the requestAnimationFrame interval), cost in ms (max of cpu and gpu), compiled: this frame compiled shaders.
* gpuKnown: cost includes measured GPU time, so a slow interval with a cheap cost is never our overload.
*/
function adapt(e, dt, cost, compiled, gpuKnown) {
	const a = e.view.adaptive;
	if (!a.on) {
		if (a.held.size) releaseAll(e);
		return;
	}
	if (!e.ready) return;
	a.age += dt;
	a.t += dt;
	a.cooldown -= dt;
	if (!compiled) {
		a.costs.push(cost);
		a.gaps.push(dt * 1e3);
	}
	if (a.t < WINDOW) return;
	const costs = a.costs, gaps = a.gaps;
	a.t = 0;
	a.costs = [];
	a.gaps = [];
	e._oPixelRatio.check();
	if (!gaps.length) return;
	const gap = median(gaps), clustered = gaps.filter((g) => Math.abs(g - gap) <= gap * LOCK_TOL).length >= gaps.length * .7;
	if (clustered) a.refresh = Math.min(a.refresh, gap);
	if (a.age < GRACE) return;
	const c = median(costs), budget = 1e3 / a.target;
	const heavy = c > budget * HEAVY;
	const slow = gap > 1e3 / Math.max(a.target - 5, a.target * .8);
	const locked = clustered && gap <= MAX_REFRESH_GAP && Math.abs(gap - a.refresh) <= a.refresh * LOCK_TOL && c < gap * .8;
	const overload = heavy || !gpuKnown && slow && !locked;
	const steps = ladder(e);
	if (overload) {
		a.good = 0;
		const s = steps.find((x) => x.down());
		if (!s) return;
		a.reason = heavy ? `frames cost ${c.toFixed(1)} ms of a ${budget.toFixed(1)} ms budget (target ${a.target} fps)` : `fps ${(1e3 / gap).toFixed(0)} is under ${a.target}`;
		a.cooldown = 5;
		if (s.key !== "resolution") {
			const up = a.age - (a.raisedAt[s.key] ?? -1e400);
			if (up < FLAP) {
				a.wait[s.key] = (a.wait[s.key] ?? WAIT / 2) * 2;
				a.notBefore[s.key] = a.age + a.wait[s.key];
			} else if (up > 80) delete a.wait[s.key];
		}
		if (DEV && !a.warned) {
			a.warned = true;
			warnOnce(`${loweredText(e)}; adaptive quality lowers engine.view.adaptive.steps in order (resolution down to ${a.min}). Turn off with createEngine({ adaptiveResolution: false }) or engine.view.adaptive.on = false; engine.dev.budget.notice() says what is lowered`);
		}
	} else if (c < budget * LIGHT && a.cooldown <= 0) {
		const s = steps.findLast((x) => x.lowered());
		if (!s || a.age < (a.notBefore[s.key] ?? 0)) {
			a.good = 0;
			return;
		}
		if (++a.good >= RAISE_AFTER) {
			s.up();
			a.good = 0;
			if (s.key !== "resolution") a.raisedAt[s.key] = a.age;
		}
	} else a.good = 0;
}
/**
* GPU time on WebGPURenderer (WebGPU and its WebGL2 backend) via three's trackTimestamp + resolveTimestampsAsync.
* Polls every 4 frames without awaiting so a frame never stalls; ms stays null when the device lacks timestamp-query.
* end(): the frame's render passes, for adaptive resolution. computeFrame(): each compute pass by name, for describe().perf.compute and inspect perf.
* Why compute is timed on its own: three keeps compute queries in a pool of their own, and the frame total adaptive resolution reads is render only.
*/
var WebGpuTimer = class {
	constructor(renderer) {
		this.r = renderer;
		this.ms = null;
		this.n = 0;
		this.busy = false;
		/** compute node id -> name: the passes a module named with track(); an untracked pass is listed as compute#<id> */
		this.names = /* @__PURE__ */ new Map();
		/** name -> GPU ms of the last frames polled (mean over the frames in one poll); empty until a tracked or untracked pass ran with timestamps on */
		this.compute = {};
		this.nc = 0;
		this.busyC = false;
	}
	begin() {}
	end() {
		if (!this.r?.initialized || !this.r.backend?.trackTimestamp || this.busy || ++this.n < 4) return;
		this.n = 0;
		this.busy = true;
		this.r.resolveTimestampsAsync("render").then((ms) => {
			if (this.r && typeof ms === "number") this.ms = ms;
		}, () => {}).finally(() => {
			this.busy = false;
		});
	}
	/**
	* Name a compute node's GPU time (its node.name, else `name`) until the handle is removed.
	* @param {any} node a three ComputeNode @param {string} [name] @returns {{ remove(): void }}
	*/
	track(node, name = node.name) {
		this.names.set(node.id, name);
		return { remove: () => {
			if (this.names.get(node.id) === name) this.names.delete(node.id);
		} };
	}
	/** Every 4 frames: three's compute timestamps by pass. Its pool is cleared first: a poll that finds no new query leaves the table as it was, and old values would read as new */
	computeFrame() {
		const pool = this.r?.backend?.timestampQueryPool?.compute;
		if (!pool || !this.r.initialized || this.busyC || ++this.nc < 4) return;
		this.nc = 0;
		this.busyC = true;
		pool.timestamps.clear();
		this.r.resolveTimestampsAsync("compute").then(() => {
			const sum = {}, frames = {};
			for (const [uid, ms] of pool.timestamps) {
				const [, , ids, f] = uid.split(":"), name = ids.split(",").map((id) => this.names.get(+id) ?? `compute#${id}`).join("+");
				sum[name] = (sum[name] ?? 0) + ms;
				(frames[name] ??= /* @__PURE__ */ new Set()).add(f);
			}
			this.compute = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.round(v / frames[k].size * 1e3) / 1e3]));
		}, () => {}).finally(() => {
			this.busyC = false;
		});
	}
	reset() {
		this.ms = null;
		this.n = 0;
		this.compute = {};
	}
	dispose() {
		this.r = null;
		this.ms = null;
		this.compute = {};
		this.names.clear();
	}
};
// node_modules/threedog/render/shadowTypes.js
var SHADOW_TYPES = {
	basic: {
		three: 0,
		cost: .8
	},
	pcf: {
		three: 1,
		cost: 1
	},
	vsm: {
		three: 3,
		cost: 1.6
	}
};
// node_modules/threedog/core/inspect/MaterialInfo.js
/** A three.js color as '#rrggbb' @param {any} c */
var hex$1 = (c) => "#" + c.getHexString();
var MAPS = [
	"map",
	"normalMap",
	"bumpMap",
	"roughnessMap",
	"metalnessMap",
	"emissiveMap",
	"alphaMap",
	"aoMap",
	"lightMap",
	"gradientMap"
];
var SIDES = [
	"front",
	"back",
	"double"
];
/**
* Textures a node material (TSL) reads through its nodes: [slot label, texture]. A node graph is code, not data, so this walks the graph three itself
* keeps (Node.traverse) and reports what it finds. A custom node whose walk throws is skipped: the list is then what could be read, never invented
* @param {any} m
* @returns {[string, any][]}
*/
function nodeTextures(m) {
	const found = [];
	if (!m?.isNodeMaterial) return found;
	for (const [k, n] of Object.entries(m)) {
		if (!n?.isNode) continue;
		try {
			n.traverse((c) => {
				if (c.value?.isTexture && !found.some(([, t]) => t === c.value)) found.push([`node ${k}`, c.value]);
			});
		} catch {}
	}
	return found;
}
/**
* @param {any} m a three.js material
* @param {any} [o] the mesh that uses it (its userData.purpose is the fallback role)
*/
function materialInfo(m, o) {
	const white = !m.color || m.color.getHex() === 0xffffff;
	const maps = MAPS.filter((k) => m[k]).map((k) => k === "map" ? "map (base colour)" : k === "normalMap" || k === "bumpMap" ? `${k} (detail, no colour)` : k);
	const vc = !!m.vertexColors, hasMap = !!m.map;
	const node = m.isNodeMaterial && m.colorNode;
	const colorPath = `${node ? "node material, colour from colorNode (a TSL graph: map and color may not apply; its textures are in inspect.materials)" : hasMap ? white ? "map" : `map x color ${hex$1(m.color)}` : m.color ? `color ${hex$1(m.color)}` : "no color"} (vertexColors ${vc ? "on: also multiplied by the geometry color attribute" : "off"})`;
	const notes = [];
	if (!node && hasMap && !white) notes.push(`map already carries colour and color ${hex$1(m.color)} is not white: the result is map x color (fine when it is a tint)`);
	if (vc && o?.geometry && !o.geometry.attributes?.color) notes.push("vertexColors is on but the geometry has no color attribute: it renders black");
	return {
		role: m.userData?.purpose ?? o?.userData?.purpose ?? null,
		from: isEngineMade(m) ? "engine" : "game",
		type: m.type,
		color: m.color ? hex$1(m.color) : null,
		maps,
		vertexColors: vc,
		side: SIDES[m.side] ?? m.side,
		transparent: !!m.transparent,
		opacity: m.opacity,
		colorPath,
		...notes.length && { notes }
	};
}
/** One-line text of materialInfo for a list */
var infoLine = (i) => `${i.role ?? "-"} from ${i.from} · ${i.type} ${i.color ?? ""} · ${i.colorPath}${i.maps.length ? " · " + i.maps.join(", ") : ""}${i.side !== "front" ? " · side " + i.side : ""}${i.transparent || i.opacity < 1 ? ` · transparent=${i.transparent} opacity ${i.opacity}` : ""}` + (i.notes ? "\n      note: " + i.notes.join("; ") : "");
// node_modules/threedog/core/scene/thingOps.js
/** Apply a thing.set patch: a move counts as leaving and entering the scene (sceneDelta.js reenter), so what follows the static world (the GI cover) redraws where
*  the object was and where it is @template R @param {any} obj @param {any} p @param {() => R} fn @returns {R} */
function moved(obj, p, fn) {
	if (!(p.position || p.rotation || p.scale)) return fn();
	let out;
	reenter(obj, () => {
		out = fn();
	});
	return out;
}
var NOTHING_TO_UNDO = { code: "nothingToUndo" };
var SAY = {
	record: {
		keeps: ["record fields and position (world save part)"],
		loses: ["the built model itself: it is rebuilt from its template / present after a load"]
	},
	code: {
		keeps: ["position, rotation, scale, visibility and removal made with thing.set / thing.remove (scene save part)"],
		loses: [
			"geometry and material changes",
			"children added later",
			"userData",
			"closure state (onFrame callbacks)",
			"changes written directly (mesh.position.x = 3)"
		]
	},
	session: {
		keeps: [],
		loses: ["everything: it exists only in this session and does not come back after a load"]
	},
	engine: {
		keeps: [],
		loses: ["changes written directly: the engine module that owns it rewrites them"]
	}
};
/** How to change it for good, one line */
function editText(en, tier, rec) {
	if (tier === "record") return `${rec ?? "world record"} · thing.set turns into world.set / world.move`;
	const at = en.at ? ` at ${en.at}` : "";
	if (tier === "engine") return `managed by ${en.owner}: change it through that module, not directly`;
	if (tier === "code") return `added by code${at} (id '${en.id}'): to change it for good edit that line; thing.set changes are saved as overrides`;
	if (!en.stable) return `added by code${at} without an id: give it one at setup (engine.add(obj, { id: 'name' })) to save thing.set changes; now they last this session only`;
	return `made during play${en.op ? ` by op ${en.op}` : ""}${at}: to keep it, make it a template and create it inside the op with engine.content.spawn(name, at)`;
}
/** A registered plain object as a thing (same shape as hit.thing); `object` is a non-enumerable getter so the result stays JSON-able */
function nativeThing(e, en, root) {
	const tier = e._things.tier(en), say = SAY[tier];
	const out = {
		id: en.id,
		kind: root.type,
		owner: en.owner,
		at: en.at,
		phase: en.phase,
		...en.op && {
			op: en.op,
			tick: en.tick
		},
		saved: tier,
		keeps: say.keeps,
		loses: say.loses,
		edit: editText(en, tier),
		removed: e._things.gone.has(en.id),
		template: null,
		definedAt: null,
		model: null,
		fields: {}
	};
	return Object.defineProperty(out, "object", {
		get: () => root,
		enumerable: false
	});
}
/**
* The thing for a record id (from a source, see Things.addSource), a registered id / name, or any Object3D (its
* registered ancestor). null when nothing matches.
* @internal
*/
function findThing(e, q) {
	const T = e._things;
	if (typeof q === "string") {
		if (T.source(q)) return recordAsThing(e, q);
		const o = T.live(q) ?? e.scene.getObjectByName(q);
		return native(e, o && T.entryOf(o));
	}
	if (!q?.isObject3D) return null;
	const id = T.idOf(q);
	return id ? recordAsThing(e, id) : native(e, T.entryOf(q));
}
/** A world-owned entry that world no longer answers for is a torn-down model (template models are only detached): not a thing */
var native = (e, hit) => hit && hit[0].owner !== "world" ? nativeThing(e, hit[0], hit[1]) : null;
function recordAsThing(e, id) {
	const src = e._things.source(id), r = src.explain(id);
	const out = {
		...r,
		owner: "world",
		at: r.definedAt ?? null,
		phase: r.spawned ? "play" : "setup",
		saved: "record",
		...SAY.record,
		edit: editText(null, "record", r.edit)
	};
	return Object.defineProperty(out, "object", {
		get: () => src.view(id),
		enumerable: false
	});
}
/** Every id engine.thing knows (for "did you mean") */
function thingIds(e) {
	return [...e._things.recordIds(), ...e._things.byId.keys()];
}
var hintThing = (e, id) => {
	const c = closest(String(id), thingIds(e));
	return c ? ` (did you mean '${c}'?)` : "";
};
/** Normalise thing.set args into a patch of arrays (rotation as a number = yaw; scale as a number = uniform) */
function patchOf(o, a) {
	const p = {};
	if (a.position) p.position = Array.isArray(a.position) ? [...a.position] : [
		a.position.x,
		a.position.y ?? o.position.y,
		a.position.z
	];
	if (a.rotation != null) p.rotation = typeof a.rotation === "number" ? [
		o.rotation.x,
		a.rotation,
		o.rotation.z
	] : [...a.rotation];
	if (a.scale != null) p.scale = typeof a.scale === "number" ? [
		a.scale,
		a.scale,
		a.scale
	] : [...a.scale];
	if (a.visible != null) p.visible = a.visible;
	return p;
}
var xyz = (p) => Array.isArray(p) ? {
	x: p[0],
	y: p[1],
	z: p[2]
} : p;
/** thing.set args as a record patch. rotation and scale pass as given, a number or [x, y, z], as the record's rot and scale read them */
var recordPatch = (a) => ({
	...a.position && { position: xyz(a.position) },
	...a.rotation != null && { rot: a.rotation },
	...a.scale != null && { scale: a.scale }
});
/** Register the registry, engine.thing's ops, the 'scene' save part and the session:start setup window (called once by the Engine constructor) */
function installThings(e) {
	const T = e._things = new Things(e);
	e._adoptAdds = onSceneRoot(e.scene, (o) => {
		if (T.byObj.has(o)) return;
		const owner = moduleOwnerOf(o);
		let stack = null;
		if (DEV && !owner && T.wantStack()) {
			const lim = Error.stackTraceLimit;
			Error.stackTraceLimit = 4;
			try {
				stack = /* @__PURE__ */ new Error();
			} finally {
				Error.stackTraceLimit = lim;
			}
		}
		T.add(o, owner ? { owner } : null, stack);
	}, (o) => {
		thawContent(o);
		const en = T.byObj.get(o);
		if (!en || en.stable || T.gone.has(en.id) || !(en.owner === "game" || en.owner.startsWith("engine:"))) return;
		queueMicrotask(() => {
			let r = o;
			while (r.parent) r = r.parent;
			if (r !== e.scene && T.byObj.get(o) === en) T.forget(o);
		});
	});
	for (const o of e.scene.children) {
		const owner = moduleOwnerOf(o);
		if (owner && !T.byObj.has(o)) T.add(o, { owner }, null);
	}
	T.explainers = [];
	/**
	* Add a contribution to engine.explain({ thing: id }): fn(engine, thing, out) may fill out.state / out.rules (or add keys) for the things its module owns.
	* For module authors: core never reads another module's record or template shape, the module hands it over here. A throwing fn is skipped.
	* @param {(e: any, t: any, out: any) => void} fn
	* @example engine.explainWith((e, t, out) => { const r = e.myRecords.get(t.id); if (r) out.state = { ...r }; });
	*/
	e.explainWith = (fn) => {
		T.explainers.push(fn);
		return { remove: () => {
			T.explainers = T.explainers.filter((x) => x !== fn);
		} };
	};
	e.saves.define("scene", {
		atomic: true,
		save: () => T.save(),
		load: (d) => T.load(d)
	});
	const kindOf = (id) => T.source(id) ? "record" : T.live(id) ? T.tier(T.byObj.get(T.live(id))) : null;
	const reasons = {
		noThing: "no world record or engine.add object has this id (engine.thing(id) suggests the closest one)",
		engineOwned: "an engine module manages this object (water, particles, physics…); change it through that module",
		recordVisible: "a world record has no visible flag: hide its model with present({ show: rec => … }) and a field set by world.set",
		badPosition: "position takes [x, y, z] or { x, y, z } with finite numbers (y may be left out of the object)",
		badRotation: "rotation takes a yaw number or [x, y, z] radians with finite numbers",
		badScale: "scale takes a number or [x, y, z] with finite numbers",
		ownerRefuses: "what owns this record cannot apply the change (facts.why says why and what to do instead)"
	};
	e.ops.define("thing.set", {
		targets: "*",
		desc: "Move / turn / scale / show or hide a thing: a world record (via world.set / move; a live character or a body gets it through its owner) or an engine.add object (saved as an override when it has an id)",
		args: {
			id: "string",
			position: "any?",
			rotation: "any?",
			scale: "any?",
			visible: "bool?"
		},
		can: (_, a) => {
			const k = kindOf(a.id);
			if (!k || k === "engine") return k ? "engineOwned" : "noThing";
			if (k === "record" && a.visible != null) return "recordVisible";
			if (a.position != null && !goodPos(a.position)) return "badPosition";
			const num3 = (v) => Number.isFinite(v) || Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
			if (a.rotation != null && !num3(a.rotation)) return "badRotation";
			if (a.scale != null && !num3(a.scale)) return "badScale";
			const why = k === "record" && T.source(a.id).refuses(a.id, recordPatch(a));
			return why ? {
				code: "ownerRefuses",
				facts: { why }
			} : true;
		},
		run(eng, a) {
			if (kindOf(a.id) === "record") return {
				record: true,
				before: T.source(a.id).set(a.id, recordPatch(a))
			};
			const obj = T.live(a.id), p = patchOf(obj, a);
			if (T.tier(T.byObj.get(obj)) === "code") return moved(obj, p, () => T.override(a.id, obj, p));
			const before = {
				patch: Object.fromEntries(Object.keys(p).map((k) => [k, snap(obj)[k]])),
				had: true,
				session: true
			};
			moved(obj, p, () => write(obj, p));
			return before;
		},
		canUndo(_, a, v) {
			if (!v) return NOTHING_TO_UNDO;
			const why = v.record && T.source(a.id)?.refusesUndo(a.id, v.before);
			return why ? {
				code: "ownerRefuses",
				facts: { why }
			} : true;
		},
		undo(eng, a, v) {
			if (v.record) {
				T.source(a.id).set(a.id, v.before);
				return;
			}
			const obj = T.live(a.id);
			if (!obj) return;
			moved(obj, v.patch, () => write(obj, v.patch));
			if (v.session) return;
			if (!v.had) T.over.delete(a.id);
			else Object.assign(T.over.get(a.id)?.cur ?? {}, v.patch);
		},
		reasons
	});
	e.ops.define("thing.remove", {
		targets: "*",
		desc: "Remove a thing (undoable): a world record via world.remove, or an engine.add object (detached and kept; saved when it has an id)",
		args: { id: "string" },
		can: (_, a) => {
			const k = kindOf(a.id);
			return !k || T.gone.has(a.id) ? "noThing" : k === "engine" ? "engineOwned" : true;
		},
		run(eng, a) {
			if (kindOf(a.id) === "record") {
				const src = T.source(a.id);
				return {
					record: src.remove(a.id),
					src
				};
			}
			T.hide(a.id, T.live(a.id), T.tier(T.byObj.get(T.live(a.id))) === "code");
			return {};
		},
		canUndo: (_, a, v) => v ? true : NOTHING_TO_UNDO,
		undo(eng, a, v) {
			if (!v.record) {
				T.unhide(a.id);
				return;
			}
			v.src.restore(v.record);
		},
		reasons
	});
}
/** describe().scene: counts by owner and save tier, plus the problems (never the full list: describe.text({ path: 'scene' }) is the same object) */
function describeScene(e) {
	const T = e._things, n = {
		game: 0,
		code: 0,
		session: 0,
		world: 0,
		engine: 0
	};
	for (const id of [...T.byId.keys()]) {
		const o = T.live(id);
		if (!o) continue;
		const en = T.byObj.get(o), tier = T.tier(en);
		if (en.owner === "game") {
			n.game++;
			n[tier]++;
		} else if (!o.parent) continue;
		else if (tier === "record") n.world++;
		else n.engine++;
	}
	const ov = e.dev.overrides();
	const out = {
		...n,
		...ov.length && {
			overrides: ov,
			overridesNote: "diagnostic: the screen differs from the real state until engine.dev.clear(owner)"
		},
		unsaved: T.lost().map((en) => `${en.id} (${en.at ? en.at + ", " : ""}${unsavedWhy(en)}${en.op ? ` by op ${en.op}` : ""})`),
		conflicts: [...T.conflicts],
		orphans: T.orphans()
	};
	if (T.atCapped) out.atCapped = true;
	return out;
}
/** engine.thing(idOrObj): throws with the closest id when nothing matches @internal */
function thing(e, q) {
	const t = findThing(e, q);
	if (t) return t;
	const what = typeof q === "string" ? `'${q}'` : q?.isObject3D ? `an unregistered ${q.type}` : JSON.stringify(q);
	throw codedError("thing-id", `engine.thing(${what}): nothing has this id or name${typeof q === "string" ? hintThing(e, q) : ""}. Pass a world record id, the id given to engine.add(obj, { id }), an object name or any Object3D in engine.scene (scene.add and engine.add both register; an object not in the scene is not)`);
}
// node_modules/threedog/core/scene/pictureSlots.js
var row = (what, ...values) => Object.freeze({
	what,
	values: Object.freeze(values)
});
var PICTURE_SLOTS = Object.freeze({
	sky: row("the sky drawn behind everything: a dome, a skybox"),
	fog: row("scene.fog, scene.fogNode and the values of scene.fog", "scene.fog", "scene.fogNode", "fog."),
	tone: row("tone mapping and exposure", "renderer.toneMapping", "renderer.toneMappingExposure"),
	environment: row("the environment map and its strength", "scene.environment", "scene.environmentIntensity"),
	background: row("scene.background and its strength", "scene.background", "scene.backgroundIntensity"),
	sun: row("the main light: the light named 'sun'", "light:sun.")
});
/** The slot a writers value name belongs to, or null ('fog.far' -> 'fog', 'light:lamp.color' -> null) @param {string} label */
function slotOfValue(label) {
	for (const slot in PICTURE_SLOTS) for (const v of PICTURE_SLOTS[slot].values) if (v.endsWith(".") ? label.startsWith(v) : label === v) return slot;
	return null;
}
/** Who holds a slot now, or null. A name the game defined as a shared value of another kind is no slot @param {any} e @param {string} slot */
function slotHolder(e, slot) {
	if (!e.mod.has(slot)) return null;
	const s = e.mod.get(slot);
	return s.kind === "one" ? s.value() ?? null : null;
}
/** describe('picture').picture.slots: slot -> the module holding it, or null @param {any} e */
var slotHolders = (e) => Object.fromEntries(Object.keys(PICTURE_SLOTS).map((slot) => [slot, slotHolder(e, slot)]));
// node_modules/threedog/render/fogLook.js
/**
* The fog the renderer draws: scene.fogNode when set, else scene.fog. A fogNode that carries its colour as .fogColor (a THREE.Color kept current) comes back with it; any other as
* { color, isNode: true } read from fog(color, factor) when color is a THREE.Color or a color() / uniform(Color) node (the first argument of the
* call, kept in rawInputs), falling back to scene.fog.color when set alongside a computed fogNode (so directional sun scatter keeps a known horizon
* color). With neither, parts get color null and the game is told once. A node's range is not read (fog() takes any factor node).
* @param {any} scene
* @returns {{ color: any, near?: number, far?: number, density?: number, isFog?: boolean, isFogExp2?: boolean, isNode?: boolean } | null}
*/
function fogLook(scene) {
	const n = scene.fogNode;
	if (!n) return scene.fog || null;
	if (n.fogColor?.isColor) return {
		color: n.fogColor,
		isNode: true
	};
	const c = fogNodeColorInput(n), v = c?.isColor ? c : c?.value ?? scene.fog?.color;
	if (v?.isColor) return {
		color: v,
		isNode: true
	};
	warnOnce(coded("fog-fallback", "scene.fogNode: its color is not a THREE.Color, color(..) or uniform(Color) (as in fog(color(0xaabbcc), factor)), so the sky dome's fog band, the water's grazing colour and the horizon check cannot match your fog and leave it out"), "fog-node-unread");
	return {
		color: null,
		isNode: true
	};
}
// node_modules/threedog/core/inspect/pictureChecks.js
/** An object by its name, else its type and id: how a picture message names an object */
var nameOf = (o) => o.name || `${o.type} ${o.id}`;
var hex = (c) => "#" + c.getHexString(SRGBColorSpace);
var note = (out, id, text) => out.push({
	id,
	kind: "note",
	text
});
/** Metal with no environment map has only the direct lights to reflect. A note: half metal keeps a diffuse color, an emissive one glows by itself */
function metalNoEnv(e, out) {
	const s = e.scene;
	if (s.environment || s.environmentNode) return;
	const metal = /* @__PURE__ */ new Set();
	s.traverseVisible((o) => {
		if (!o.isMesh) return;
		for (const m of mats(o)) if ((m?.isMeshStandardMaterial || m?.isMeshStandardNodeMaterial) && m.metalness >= .5 && !m.metalnessNode && !m.metalnessMap && !m.envMap && !m.envNode) metal.add(nameOf(o));
	});
	if (!metal.size) return;
	const bg = s.background?.isTexture ? " (scene.background is not one: it lights nothing)" : "";
	note(out, "metal-no-env", `no environment reflection on ${metal.size} metal mesh(es) (${[...metal][0]}): what metal reflects comes from scene.environment or material.envMap, and neither is set${bg}.`);
}
/**
* A glow that runs before the exposure the screen applies after it: its threshold acts on light the screen shows scaled. A note: how much of the picture passes the
* threshold depends on the light in view, which only the pixels say. Effects are found by what they declare (about.acts, @threedog/post-effects
* about.js), never by name, in the order that runs now (held effects are off). bloom() orders itself after the auto exposure; this fires when the game moved it before
* (order below the exposure's, or the scene slot), or when there is no exposure effect and renderer.toneMappingExposure alone scales the picture.
*/
function bloomBeforeExposure(e, out) {
	const r = e.renderer, on = e.gfx.post?._sorted().filter((h) => h.enabled) ?? [], acts = (h, a) => h._def?.about?.acts === a;
	const b = on.find((h) => acts(h, "glow") && (h.slot === "scene" || h.slot === "hdr")), t = b?.params?.threshold;
	if (!b || !(b.params.strength > 0) || typeof t !== "number") return;
	const meter = on.find((h) => acts(h, "exposure"));
	if (meter) {
		if (on.indexOf(b) > on.indexOf(meter)) return;
		note(out, "bloom-before-exposure", `${b.name} runs before ${meter.name} (order ${b.order} against ${meter.order}): its threshold ${+t.toFixed(2)} cuts at an absolute scene luminance, so a bright field lights up everywhere and a dark room not at all; order it after the exposure (bloom's default is 810).`);
		return;
	}
	const ex = r.toneMappingExposure;
	if (r.toneMapping === 0 || on.some((h) => h.slot === "tone") || !(ex < 1)) return;
	if (t * ex > .5) return;
	note(out, "bloom-before-exposure", `${b.name} runs before exposure ${+ex.toFixed(2)}: its threshold ${+t.toFixed(2)} acts like ${+(t * ex).toFixed(2)} of the screen's white, so more than highlights can glow; threshold ${+(t / ex).toFixed(2)} would keep the cut where it shows.`);
}
/** A visible inside-out mesh around the camera (a sky dome or box, three's Sky addon too): the background color is not what shows behind the world */
function skyAround(e) {
	const at = e.camera.getWorldPosition(new Vector3()), sphere = new Sphere();
	let found = false;
	e.scene.traverseVisible((o) => {
		if (found || !o.isMesh || !mats(o).some((m) => m?.side === 1 || m?.side === 2)) return;
		if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
		found = sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld).containsPoint(at);
	});
	return found;
}
/** Far things fade to the fog color; where they meet a visible flat background a band shows. A note: a top-down view may never show the background */
function fogHorizon(e, out) {
	const s = e.scene, f = fogLook(s), bg = s.background;
	if (!f?.color || !bg?.isColor || s.backgroundNode) return;
	if (f.isFog ? f.near >= e.camera.far : f.isFogExp2 && !(f.density > 0)) return;
	if (skyAround(e)) return;
	const a = f.color.getRGB({
		r: 0,
		g: 0,
		b: 0
	}, SRGBColorSpace), c = bg.getRGB({
		r: 0,
		g: 0,
		b: 0
	}, SRGBColorSpace);
	if (Math.max(Math.abs(a.r - c.r), Math.abs(a.g - c.g), Math.abs(a.b - c.b)) < .25) return;
	note(out, "fog-horizon", `fog color ${hex(f.color)} differs from the background ${hex(bg)}: where fogged far things meet visible background, a band shows (none if the background is never in view).`);
}
/** The shadow caster nearest the camera outside every shadow box: it casts no shadow. A note: a light may cover only part of the scene on purpose */
function shadowBox(e, out) {
	const r = e.renderer, cam = e.camera;
	if (!r.shadowMap?.enabled || e.gfx.shadows?.csm) return;
	const lights = [];
	let unknown = false;
	e.scene.traverseVisible((l) => {
		if (l.isLight && l.castShadow) {
			if (l.isPointLight) unknown = true;
			else if (l.isDirectionalLight || l.isSpotLight) lights.push(l);
		}
	});
	if (unknown || !lights.some((l) => l.isDirectionalLight)) return;
	cam.updateMatrixWorld();
	const view = cameraFrustum(cam);
	const sphere = new Sphere(), casters = [];
	e.scene.traverseVisible((o) => {
		if (!o.isMesh || !o.castShadow || o.isInstancedMesh || o.isSkinnedMesh) return;
		if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
		sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
		if (view.intersectsSphere(sphere)) casters.push({
			o,
			s: sphere.clone(),
			d: sphere.center.distanceTo(cam.position)
		});
	});
	if (!casters.length) return;
	casters.sort((a, b) => a.d - b.d);
	const boxes = lights.map((l) => {
		const s = new l.shadow.constructor().copy(l.shadow);
		s.updateMatrices(l);
		return s.getFrustum();
	});
	const outside = casters.filter((c) => !boxes.some((b) => b.intersectsSphere(c.s)));
	if (outside[0] !== casters[0]) return;
	note(out, "shadow-box", `${nameOf(casters[0].o)}, the shadow caster nearest the camera, is outside every shadow box (${lights.map(nameOf).join(", ")}; ${outside.length} of ${casters.length} casters in view are), so it casts no shadow.`);
}
/**
* Every combination check, in order. @param {any} e @returns {{ id: string, kind: 'mistake' | 'note', text: string }[]}
*/
function pictureChecks(e) {
	const out = [];
	if (!drawnAFrame(e.renderer)) return out;
	const twice = litTwice(e);
	if (twice) out.push({
		id: "lit-twice",
		kind: bakeSeenScene(e) ? "mistake" : "note",
		text: twice
	});
	metalNoEnv(e, out);
	bloomBeforeExposure(e, out);
	fogHorizon(e, out);
	shadowBox(e, out);
	return out;
}
// node_modules/threedog/core/inspect/describeRender.js
var shadowName = (v) => Object.keys(SHADOW_TYPES).find((k) => SHADOW_TYPES[k].three === v) ?? String(v);
var TONE_NAMES = {
	[0]: "none",
	[1]: "linear",
	[2]: "reinhard",
	[3]: "cineon",
	[4]: "aces",
	[5]: "custom",
	[6]: "agx",
	[7]: "neutral"
};
var toneName = (v) => TONE_NAMES[v] ?? String(v);
/** What a build without the dev server says for every picture value (core/inspect/pictureWriters.js stays out of it) */
var NO_WRITERS = "not tracked: source lines are only known on the dev server (threedog dev or npm run dev); a bundled build has no file:line to give";
/**
* Whether the scene has fog / an environment: the classic field or its TSL node (WebGPU). The one reading, shared with the picture menu,
* so a catalog row saying "on" and describe() saying "none" cannot happen for the same scene
* @param {any} s scene
*/
var sceneFog = (s) => s.fog || s.fogNode || null;
var sceneEnvironment = (s) => s.environment || s.environmentNode || null;
var NODE = { type: "Node" };
/** scene.fog as data @param {any} s scene */
var fogOf = (s) => {
	const f = sceneFog(s);
	return !f ? null : !s.fog ? NODE : f.isFogExp2 ? {
		type: "FogExp2",
		color: hex$1(f.color),
		density: f.density
	} : {
		type: "Fog",
		color: hex$1(f.color),
		near: f.near,
		far: f.far
	};
};
/** scene.background as data: a Color by value, a texture by kind @param {any} s */
function backgroundOf(s) {
	const b = s.background;
	if (!b) return s.backgroundNode ? NODE : null;
	return b.isColor ? {
		type: "Color",
		color: hex$1(b)
	} : {
		type: b.isCubeTexture ? "CubeTexture" : "Texture",
		name: b.name || null,
		intensity: s.backgroundIntensity
	};
}
/** Whether three draws with this light: every parent visible and on a layer the camera sees (the test three's renderer makes) */
var lit = (o, cam) => o.layers.test(cam.layers) && isShown(o);
var lightOf = (l, cam) => ({
	type: l.type,
	name: l.name,
	color: hex$1(l.color),
	...l.groundColor ? { groundColor: hex$1(l.groundColor) } : {},
	intensity: l.intensity,
	castShadow: !!l.castShadow,
	visible: lit(l, cam)
});
/**
* describe().picture: the values the frame is drawn with, read off the three.js objects, so a direct three.js write shows at once and at full precision.
* @param {any} e
* @returns {{ toneMapping: string, exposure: number, fog: any, environment: { present: boolean, intensity: number }, background: any, lights: any[], shadows: { enabled: boolean, type: string }, writers: any }}
*/
function describePicture(e) {
	const r = e.renderer, s = e.scene, lights = [];
	s.traverse((o) => {
		if (o.isLight && !o.isLightProbeGrid) lights.push(lightOf(o, e.camera));
	});
	return {
		toneMapping: toneName(r.toneMapping),
		exposure: r.toneMappingExposure,
		fog: fogOf(s),
		environment: {
			present: !!sceneEnvironment(s),
			intensity: s.environmentIntensity
		},
		background: backgroundOf(s),
		lights,
		shadows: {
			enabled: r.shadowMap.enabled,
			type: shadowName(r.shadowMap.type)
		},
		slots: slotHolders(e),
		writers: e._picture?.list() ?? {
			tracked: false,
			note: "not tracked: source lines are only known on the dev server (threedog dev or npm run dev); a bundled build has no file:line to give"
		}
	};
}
/**
* Record how the renderer was made.
* @param {any} e
* @param {{ owned: boolean }} o owned: false when the game passed its own renderer
*/
function recordRender(e, { owned }) {
	e._renderBase = { owned };
}
/**
* What the engine itself still puts on the picture right now, each with how to stop it: a value the game never wrote must be findable (plan 2026-11-04,
* section 2). What moves every frame is describe().owned; this is what stands with no game code asking.
* @param {any} e @returns {{ what: string, value: string, off: string }[]}
*/
function engineDefaults(e) {
	const r = e.renderer, s = e.scene, bg = s.background, rows = [];
	if (bg && bg === e.baseBackground && bg.getHex() === e.baseBackgroundHex) rows.push({
		what: "scene.background",
		value: `#${bg.getHexString()}`,
		off: "scene.background = your color or texture"
	});
	for (const [name, l] of Object.entries(e.gfx.lights ?? {})) if (l.parent) rows.push({
		what: `lights.${name}`,
		value: `${l.type} ${rv(l.intensity)}`,
		off: "createEngine({ lights: false })"
	});
	if (e._defaultEnv && s.environment === e._defaultEnv.texture) rows.push({
		what: "scene.environment",
		value: `sky-ground ambient ${rv(s.environmentIntensity)}`,
		off: "createEngine({ lights: false }) or scene.environment = null"
	});
	if (r.shadowMap.enabled) rows.push({
		what: "renderer.shadowMap",
		value: shadowName(r.shadowMap.type),
		off: "engine.gfx.shadows.enabled = false"
	});
	if (r.toneMapping !== 0 && (bg?.isColor || bg == null) && !e.gfx.post?.active) rows.push({
		what: "background tone",
		value: "drawn as a 1x1 tone-mapped texture during the render; scene.background itself is not changed",
		off: "renderer.toneMapping = THREE.NoToneMapping"
	});
	return rows;
}
/**
* describe().render.gi: which method gives the diffuse indirect light and who chose it. The default is three's standard path (an engine-made environment map,
* the sun's shadows, the engine's ao effect; recipes/23 "Indirect light by default"); a probe grid in the scene, the game's own map or none is the game's choice.
* Read off the scene and the post chain, so a direct three.js write shows at once.
* @param {any} e
* @param {string[]} grids names of the game's own three light probe grids in the visible scene (engine.gfx.gi is one GIPoolLight, listed apart)
*/
function giOf(e, grids) {
	const r = e.renderer, s = e.scene, map = sceneEnvironment(s), maker = map ? moduleOwnerOf(map) : null;
	const room = !!e._defaultEnv && s.environment === e._defaultEnv.texture, engineMap = room || !!maker;
	const method = grids.length ? "probes" : !map ? "none" : maker ? maker.replace(/^engine:/, "") : room ? "ambient" : "environment";
	const environment = !map ? "none" : room ? "sky-ground ambient" : maker ? `${maker} PMREM ${s.environment?.image?.width ?? s.environment?.source?.data?.width ?? "?"}px` : s.environmentNode && !s.environment ? "game node" : "game map";
	const fx = e.gfx.post?._list?.find((h) => h._def?.about?.acts === "ao"), held = fx ? e.gfx.post._held(fx) : null;
	const ao = fx ? {
		on: fx.enabled,
		effect: fx.name,
		radius: fx.params.radius,
		resolutionScale: fx.params.resolutionScale,
		writer: e.mod.get(`post.${fx.name}.enabled`).row().writer,
		...held ? { held } : {}
	} : { on: false };
	const sun = e.gfx.lights?.sun, sunShadow = sun?.parent ? {
		on: !!(sun.castShadow && r.shadowMap.enabled),
		mapSize: sun.shadow.mapSize.x,
		radius: rv(sun.shadow.radius)
	} : null;
	const volumes = e.gfx.gi?.info() ?? [];
	const pool = e.gfx.gi?.poolInfo() ?? null, noPool = e.gfx.gi?.noPoolWhy() ?? null;
	return {
		method,
		from: !grids.length && engineMap ? "default" : "game",
		environment,
		...grids.length ? { grids } : {},
		volumes,
		...pool ? { pool } : {},
		...noPool ? { noPool } : {},
		ao,
		sunShadow
	};
}
/** One row of backgroundOf / fogOf on a line: 'none', 'Color #aabbcc', 'Fog #aabbcc 10..80', 'FogExp2 #aabbcc 0.02' */
var sceneWord = (x) => !x ? "none" : [
	x.type,
	x.color,
	x.near != null ? `${rv(x.near)}..${rv(x.far)}` : x.density
].filter((v) => v != null).join(" ");
/** The render section: structured data plus one compact text block (`text`) @param {any} e */
function describeRender(e) {
	const r = e.renderer, b = e._renderBase;
	if (!b) return void 0;
	const toneFx = e.gfx.post?._list?.find((h) => h.slot === "tone" && h.enabled);
	const postWho = (n) => {
		const point = e.gfx.post.get(n)?._def === e.gfx.post._upscaleDef ? "render.upscaler" : `post.${n}.enabled`;
		return {
			point,
			writer: e.mod.get(point).row().writer
		};
	};
	const tone = toneFx ? {
		value: `post effect '${toneFx.name}' (tone slot)`,
		...postWho(toneFx.name)
	} : {
		value: toneName(r.toneMapping),
		writer: e._oTone.on ? "three default" : "game"
	};
	const autoFx = e.gfx.post?._list?.find((h) => h.enabled && h._def?.about?.acts === "exposure");
	const exposure = {
		value: rv(r.toneMappingExposure),
		...autoFx ? { auto: {
			effect: autoFx.name,
			params: { ...autoFx.params },
			...postWho(autoFx.name)
		} } : {}
	};
	const exposureText = autoFx ? `auto (${autoFx.name}${autoFx.params.key != null ? ` key ${rv(autoFx.params.key)}, ${rv(autoFx.params.min)}-${rv(autoFx.params.max)}` : ""}; ${exposure.auto.writer}) x trim ${exposure.value}` : exposure.value;
	const shadows = {
		enabled: r.shadowMap.enabled,
		type: shadowName(r.shadowMap.type)
	};
	const post = (e.gfx.post?._list || []).map((h) => {
		const held = e.gfx.post._held(h), facts = h._def.facts?.();
		return {
			name: h.name,
			on: h.enabled,
			params: { ...h.params },
			...postWho(h.name),
			...held ? { held } : {},
			...facts ? { facts } : {}
		};
	});
	const lights = Object.entries(e.gfx.lights || {}).filter(([, l]) => l.parent).map(([name, l]) => ({
		name,
		type: l.type,
		intensity: rv(l.intensity),
		source: "engine-default"
	}));
	for (const l of e._gameLights?.list() ?? []) lights.push({
		name: l.name || l.type,
		type: l.type,
		intensity: rv(l.intensity),
		castShadow: l.castShadow,
		source: "game",
		writer: "game",
		at: e._things?.entryOf(l)?.[0]?.at ?? null,
		...e._gameLights.idled(l) ? { shadowIdled: true } : {},
		...e._gameLights.budgeted(l) ? { shadowBudget: true } : {}
	});
	const grids = [], bundleGroups = [];
	let receivers = 0;
	const walk = (o, shown) => {
		shown = shown && o.visible;
		if (shown && o.isLightProbeGrid) grids.push(o.name || "grid");
		if (shown && o.isMesh && mats(o).some((m) => m?.lightMap)) receivers++;
		if (o.isBundleGroup) bundleGroups.push(o);
		for (const c of o.children) walk(c, shown);
	};
	walk(e.scene, true);
	const defaults = engineDefaults(e), gi = giOf(e, grids);
	const by = (x) => x.writer ? ` (${x.writer})` : "";
	const antialias = e.gfx.post?._antialiasNow() ?? {
		samples: 0,
		replacedBy: null
	};
	const kv = (x) => Object.entries(x).map(([k, v]) => `${k}=${typeof v === "number" ? rv(v) : v}`).join(" ");
	const srgb = r.outputColorSpace === "srgb" ? "" : " (WRONG: colors are encoded for srgb; color textures must be srgb, data maps linear, see assets.report)";
	const picture = e._createParams?.picture === false ? "game" : "engine", frame = e._ownFrame?.yielded ? "game" : "engine";
	let text = [
		`picture: ${picture}, frame: ${frame}${frame === "game" ? " (the game renders the canvas; the engine post chain and adaptive resolution do not apply)" : ""}`,
		`renderer: ${tone.value}${by(tone)} exposure ${exposureText} shadows ${shadows.enabled ? shadows.type : "off"}${b.owned ? "" : " [game-supplied renderer]"} output ${r.outputColorSpace}${srgb}`,
		`post: ${post.map((x) => `${x.name}${x.held ? ` held off: ${x.held}` : x.on ? "" : " off"}${Object.keys(x.params).length ? `{${kv(x.params)}}` : ""} (${x.writer})`).join(", ") || "none"}${antialias.samples ? ` + MSAA x${antialias.samples}` : antialias.replacedBy ? ` + ${antialias.replacedBy} in place of MSAA` : ""}`,
		`lights: ${lights.map((l) => `${l.name} ${l.type} ${l.intensity}${l.writer ? ` (${l.writer}${l.at ? " " + l.at : ""})` : ""}`).join(", ")}`,
		`scene: background ${sceneWord(backgroundOf(e.scene))} fog ${sceneWord(fogOf(e.scene))} environment ${sceneEnvironment(e.scene) ? rv(e.scene.environmentIntensity) : "none"}`,
		`engine defaults on the picture: ${defaults.map((d) => d.what).join(", ") || "none"}`,
		`gi: ${gi.method} (${gi.from}): environment ${gi.environment}, ao ${gi.ao.on ? `${gi.ao.effect} r${rv(gi.ao.radius)} x${rv(gi.ao.resolutionScale)} (${gi.ao.writer})` : gi.ao.held ? `held: ${gi.ao.held}` : "off"}, sun shadow ${gi.sunShadow?.on ? `${gi.sunShadow.mapSize} px` : "off"}, volumes: ${gi.volumes.map((v) => `${v.name} (${v.from}) ${v.spacing ?? "?"} m ${v.baked}/${v.bricks} bricks${v.dropped ? ` (${v.dropped} dropped: ${v.droppedWhy})` : ""} ${v.state}`).join(", ") || "none"}${gi.pool ? `, pool ${gi.pool.used}/${gi.pool.capacity} bricks ${gi.pool.memoryMB} MB${gi.pool.limitedBy ? ` (limited by ${gi.pool.limitedBy})` : ""}, auto ${gi.pool.auto.on ? `${gi.pool.auto.baked}/${gi.pool.auto.bricks} bricks${gi.pool.auto.dropped ? ` (${gi.pool.auto.dropped} dropped: pool full)` : ""}` : "off"}` : gi.noPool ? `, no pool: ${gi.noPool}` : ""}`
	].join("\n");
	const probes = [...e._probeSets ?? []].map((s) => s.info());
	if (probes.length) text += `
probes: ${probes.map((p) => `${p.count} (${p.counts.join("x")}, step ${p.step.join("/")}) from ${p.source} by ${p.owner}`).join("; ")}` + (probes[0].outside.count ? `
  outside the probe grid (no probe light): ${probes[0].outside.count} lit object(s), ${probes[0].outside.names.join(", ")}` : "");
	const reflectionProbes = [...e._reflectionProbes ?? []].filter((p) => !p._dead).map((p) => p.info());
	if (reflectionProbes.length) text += `
reflection probes: ${reflectionProbes.map((p) => `${p.resolution}px at [${p.position.join(",")}] (${p.materials} mat, by ${p.owner})`).join("; ")}`;
	const dv0 = e.dev?.viewMode?.(), dv = dv0 && dv0.mode !== "off" ? dv0 : null;
	if (dv) text = `DEBUG VIEW "${dv.mode}" (by ${dv.owner}) is ON: ${dv.what}. This is NOT the real picture; the debug view 'off' restores it.
` + text;
	const dpr = e.host.surface.ratio(), cur = renderRatio(e), ad = e.view.adaptive, s = e.gfx.post.sceneScale, st = e.gfx.post._upscaleState();
	const upscaled = !(cur < dpr - .01 && !pixelSizeOn(e)) && st.how !== "native" ? false : st.how === "native" ? e.host.hasUpscaler?.() ? {
		by: "native",
		s: 1,
		floor: null
	} : false : s < 1 ? {
		by: st.how,
		s: Math.round(s * 1e3) / 1e3,
		floor: ad?.base ? Math.round(ad.min / e.renderer.getPixelRatio() * 1e3) / 1e3 : null
	} : {
		by: "stretch",
		s: 1,
		floor: null,
		why: st.why ?? "the buffer itself is below the display ratio"
	};
	const scale = {
		current: Math.round(cur * 100) / 100,
		devicePixelRatio: dpr,
		upscaled,
		pixelSize: e._pixelSize,
		autoLowered: autoLowered(e),
		adaptive: !!ad?.on,
		hostSizesPicture: !e.host.canAdaptResolution(),
		floor: ad?.min ?? null,
		max: ad?.max ?? null
	};
	text += `
render scale: ${scale.current} of device pixel ratio ${dpr}${scale.pixelSize ? ` (pixelSize ${scale.pixelSize}: one art pixel is ${scale.pixelSize} screen pixels)` : ""}${scale.upscaled ? ` (upscaled by ${scale.upscaled.by}${scale.upscaled.s < 1 ? ` from scene scale ${scale.upscaled.s}` : ""}${scale.upscaled.why ? `: ${scale.upscaled.why}` : ""}, softer than the screen)` : ""}${scale.autoLowered ? ` (auto-lowered by adaptive resolution, floor ${scale.floor}; adaptiveResolution: false turns it off)` : ""}${scale.hostSizesPicture ? " (this host sizes its own picture, e.g. the native upscaler render preset: adaptive quality lowers that preset and the other steps, never the pixel ratio)" : ""}`;
	const file = e._lightmap?.info() ?? null;
	const lightmap = file || receivers ? {
		...file,
		receivers,
		content: file?.content ?? "unknown",
		onRayPath: raysOwnIndirect(e.renderer)
	} : null;
	if (lightmap) text += `
lightmap: ${receivers} lightmapped mesh(es), content ${lightmap.content}${lightmap.onRayPath ? ", not read on the ray path (the rays give the indirect light)" : ""}` + (file ? `; ${file.dir} ${file.loaded}/${file.pages} page(s) in, ${file.meshes} mesh(es)${file.fallback ? `, ${file.fallback} still on the probes` : ""}` + [
		"skipped",
		"missing",
		"failed",
		"shared"
	].map((k) => file[k].length ? `, ${k}: ${file[k].slice(0, 3).map((x) => x.name ?? x).join(", ")}` : "").join("") : "");
	const occlusion = e.gfx.occlusion?.enabled ? e.gfx.occlusion.stats : null;
	if (occlusion) text += `\nocclusion: ${occlusion.hidden} of ${occlusion.watched} big things hidden, ${occlusion.trianglesSkipped} triangles skipped`;
	let bundles = null;
	for (const o of bundleGroups) {
		bundles ??= {
			groups: 0,
			meshes: 0,
			replayed: !!r.backend?.beginBundle
		};
		bundles.groups++;
		o.traverse((c) => {
			if (c.isMesh) bundles.meshes++;
		});
	}
	if (bundles) text += `\nrender bundles: ${bundles.groups} BundleGroup(s), ${bundles.meshes} mesh(es), ${bundles.replayed ? "replayed as recorded: after changing what is inside, set group.needsUpdate = true" : "plain groups on this backend, no gain (only WebGPU has bundles)"}`;
	const checks = pictureChecks(e);
	for (const c of checks) text += `\npicture ${c.kind === "mistake" ? "check" : "note"} ${c.id}: ${c.text}`;
	return {
		picture,
		frame,
		debugView: dv,
		scale,
		toneMapping: tone,
		exposure,
		shadows,
		post,
		antialias,
		lights,
		defaults,
		gi,
		probes,
		reflectionProbes,
		lightmap,
		occlusion,
		bundles,
		checks,
		text
	};
}
/**
* describe().perf.compiles: shader programs and the light sets three built them for (render/backend.js lightKeyChanges). three builds every lit material again
* for each light set, so a key that changes around the startup compile builds them twice. A measurement, not state: the rows carry page-clock seconds and
* program counts that depend on when async compiles land, so it sits under perf (left out where describe() is compared between runs).
* compileAt / readyAt: seconds since the page opened, the clock of each lightKeys row; main: the row is the game scene's light set.
* Null in a production build. line: one text line when the startup compile missed something (programs grew after ready, or the scene had more than one light set before it), which
* inspect perf prints; null when it did not, or before any program was built.
* @param {any} e the engine
*/
function describeCompiles(e) {
	if (PROD) return null;
	const r = e.renderer, su = e.dev?.startup, now = programCount(r);
	const lightKeys = lightKeyChanges(r).map((k) => ({
		...k,
		main: k.sceneId === e.scene.uuid
	}));
	const programs = su?.programs ? {
		...su.programs,
		now
	} : { now };
	const compileAt = su ? (su.totalMs - su.compileMs) / 1e3 : null, readyAt = su ? su.totalMs / 1e3 : null;
	let line = null;
	const main = lightKeys.filter((k) => k.main), before = su ? main.filter((k) => k.at < readyAt).length : null;
	const grew = programs.ready != null && now != null ? now - programs.ready : null;
	if (grew > 0 || before > 1) {
		const late = main.at(-1)?.at >= (readyAt ?? 1e400) ? main.at(-1) : null;
		line = `programs ${programs.beforeCompile ?? "?"} -> ${programs.compiled ?? "?"} compile -> ${programs.ready ?? "?"} ready -> ${now ?? "?"} now${grew ? ` (+${grew} after ready)` : ""}, ${main.length} light set(s) of the scene${before != null ? ` (${before} before ready)` : ""}` + (late ? `, last ${late.added.length ? `+ ${late.added.map((l) => `${l.name} (${l.owner})`).join(", ")}` : late.removed.length ? `- ${late.removed.map((l) => l.name).join(", ")}` : late.changed.length ? `castShadow ${late.changed.map((l) => l.name).join(", ")}` : "a shadow node rebuilt"}` : "");
	}
	return {
		lightKeys,
		programs,
		compileAt,
		readyAt,
		line
	};
}
/**
* Which renderer was asked for and which backend draws; reason = why not WebGPU (core/engine/startup.js _startRenderer); the rest is what that backend can run.
* All null before start(): the facts need the started backend.
* @param {any} e
*/
function describeBackend(e) {
	if (e._backend) return {
		...e._backend,
		...backendFacts(e.renderer)
	};
	return {
		requested: e._backendWant.requested,
		backend: null,
		reason: null,
		gpu: null,
		tsl: null,
		compute: null
	};
}
// node_modules/threedog/render/postRuns.js
/** The warning for a pass or node that converts to display colour itself while the engine's output stage does it too (PostFX.add, postWebGPU build). @param {string} what */
var OUTPUT_TWICE = (what) => `post effect '${what}' converts to display colour itself (gamma / renderOutput), and the engine's output stage (tone mapping + output color space) runs too, so the picture is converted twice. If it is meant to BE the output stage, add it with { slot: 'tone' } (it replaces the engine's); otherwise remove the conversion from it`;
/**
* Whether an effect definition can run on this engine's renderer now: null = yes, { held: true, why } = the device holds it (the game's
* value stays). A weaker device runs an effect at a lower level (its levels), never without it.
* @param {{ backend?: string }} d @param {any} e @returns {{ held: true, why: string } | null}
*/
function runsHere(d, e) {
	const r = e.renderer;
	if (d.backend === "webgpu" && backendName(r) !== "webgpu") return {
		held: true,
		why: r.backend?.parameters?.forceWebGL ? "needs three's WebGPU backend; the game chose WebGL2 (forceWebGL: true)" : "needs three's WebGPU backend; this device has none, so WebGPURenderer runs on its WebGL2 fallback"
	};
	return null;
}
/** @internal */
var ENGINE_PARAMS = {
	canvas: "object?",
	renderer: {
		type: "string|object",
		optional: true,
		desc: "'webgpu' (default), or a WebGPURenderer the game built"
	},
	host: {
		type: "object",
		optional: true,
		desc: "what the engine runs on (renderer, frames, window, page, devices, audio, storage, fetch, UI root); default: the browser (core/engine/browserHost.js)"
	},
	fallback: {
		type: "string",
		optional: true,
		values: ["webgl2", "error"]
	},
	antialias: "bool?",
	alpha: {
		type: "bool",
		optional: true,
		desc: "false: an opaque canvas on every backend; true: cleared see-through; left out: three defaults"
	},
	pixelRatio: "number?",
	pixelSize: {
		type: "int",
		optional: true,
		min: 1,
		desc: "real screen pixels per art pixel"
	},
	adaptiveResolution: {
		type: "bool",
		default: true
	},
	autoExposure: {
		type: "bool",
		default: true,
		desc: "false: the post chain starts without the engine's auto exposure (a fixed exposure; engine.renderer.toneMappingExposure still applies)"
	},
	ao: {
		type: "bool",
		default: true,
		desc: "false: the post chain starts without the engine's ambient occlusion (GTAO on the indirect light, on by default at every preset)"
	},
	targetFps: {
		type: "number",
		default: 55,
		min: 1
	},
	lightmap: {
		type: "string|bool",
		optional: true,
		desc: "baked light read before the first draw: a directory (default 'light/main/', read when the game has public/light/main/manifest.json), or false for none (engine.gfx.lightmap)"
	},
	ui: "object?",
	audio: "object?",
	fov: {
		type: "number",
		default: 55,
		min: 1,
		max: 179
	},
	near: {
		type: "number",
		default: .3,
		min: 0
	},
	locale: {
		type: "string",
		default: "auto"
	},
	strings: "object?",
	bindings: "object?",
	saveKey: {
		type: "string",
		default: "game"
	},
	joystick: {
		type: "string|bool",
		default: "auto"
	},
	blockBrowserKeys: {
		type: "bool",
		default: true,
		desc: "while playing, keys the game binds (Ctrl+S, F1, Backspace...) do not reach the browser"
	},
	headless: "bool?",
	validate: {
		type: "bool",
		default: true
	},
	decoders: "string?",
	budget: "object?",
	urlState: "bool?",
	seed: "number?",
	movement: "object?",
	threads: {
		type: "string|number|bool",
		default: "auto"
	},
	pauseOnBlur: {
		type: "bool",
		default: true
	},
	autoFullscreen: {
		type: "bool",
		default: false,
		desc: "the first click or key press enters fullscreen (engine.page)"
	},
	batching: "bool|object?",
	lights: {
		type: "bool",
		default: true,
		desc: "false: no placeholder lights and no placeholder environment (the subset of picture: false that is about light)"
	},
	picture: {
		type: "bool",
		default: true,
		desc: "false: the game draws the whole picture. The engine writes no default lights, no default environment, no scene.background, no auto exposure and no FXAA; the loop, input and saves stay (describe().render.picture: 'game')"
	}
};
/** Whether the engine's placeholder light and environment exist: not under lights: false, nor under picture: false @param {{ lights?: boolean, picture?: boolean }} o createEngine options */
var placeholderLights = (o) => o.lights !== false && o.picture !== false;
// node_modules/threedog/core/inspect/shaderCost.js
var SAMPLER_WEIGHT = 25;
/** Code lines of a shader source: no blank lines, comments or preprocessor lines @param {string} src */
function codeLines(src) {
	let n = 0;
	for (const l of src.split("\n")) {
		const t = l.trim();
		if (t && !t.startsWith("//") && !t.startsWith("#")) n++;
	}
	return n;
}
/**
* Cost of the program a material uses now (null until it was drawn once): the count on the code three generated from
* nodes (render/backend.js nodeProgram; WGSL, or GLSL on the WebGL2 backend of WebGPURenderer), so the ranking holds within one scene, not across backends.
* @param {any} renderer @param {any} material
*/
function materialCost(renderer, material) {
	const p = nodeProgram(material);
	if (!p) return null;
	const fragmentLines = codeLines(p.fragmentShader), vertexLines = codeLines(p.vertexShader);
	return {
		name: material.name || material.type,
		fragmentLines,
		vertexLines,
		samplers: p.samplers,
		score: fragmentLines + SAMPLER_WEIGHT * p.samplers
	};
}
/**
* Every compiled program's cost, costliest first (inspect.perf's list): walks the scene's materials and reads each one's generated node program.
* @param {any} renderer @param {any} scene
* @returns {{ name: string, fragmentLines: number, vertexLines: number, samplers: number, score: number }[]}
*/
function programCosts(renderer, scene) {
	const seen = /* @__PURE__ */ new Set(), list = [];
	scene?.traverse((o) => {
		for (const m of [].concat(o.material || [])) if (m && !seen.has(m)) {
			seen.add(m);
			list.push(materialCost(renderer, m));
		}
	});
	return list.filter(Boolean).sort((a, b) => b.score - a.score);
}
// node_modules/threedog/core/inspect/catalogClaims.js
/** @internal every op / save part / describe name registered now, as 'op:x' / 'save:x' / 'describe:x' @param {any} e */
var keysOf = (e) => [
	...[...e.ops.defs.keys()].map((k) => "op:" + k),
	...[...e.saves.providers.keys()].map((k) => "save:" + k),
	...[...e.describe?._extras?.keys() ?? []].map((k) => "describe:" + k)
];
/** @internal the record of who registered what, on the engine @param {any} e */
var track = (e) => e._catalog ??= {
	core: null,
	owner: /* @__PURE__ */ new Map()
};
/** @internal before a module's install / init: names registered so far (the first call also fixes what counts as core) */
function catalogSnap(e) {
	const c = track(e), now = new Set(keysOf(e));
	c.core ??= now;
	return now;
}
/** @internal after it: the names that appeared since snap belong to that module */
function catalogClaim(e, name, snap) {
	const c = track(e);
	for (const k of keysOf(e)) if (!snap.has(k) && !c.owner.has(k)) c.owner.set(k, name);
}
export { writeRatio as $, hex$1 as A, askRatio as B, slotHolder as C, hintThing as D, findThing as E, WebGpuTimer as F, fitPixelSize as G, chooseRatio as H, adapt as I, rebaseRatio as J, noteDeviceBox as K, createAdaptive as L, materialInfo as M, nodeTextures as N, installThings as O, SHADOW_TYPES as P, unscale as Q, loweredText as R, PICTURE_SLOTS as S, describeScene as T, defineRatio as U, borrowRatio as V, firstRatio as W, renderSize as X, renderRatio as Y, topRatio as Z, sceneEnvironment as _, materialCost as a, reportGltf as at, pictureChecks as b, placeholderLights as c, NO_WRITERS as d, mb as et, describeBackend as f, recordRender as g, describeRender as h, track as i, DATA_SLOTS as it, infoLine as j, thing as k, OUTPUT_TWICE as l, describePicture as m, catalogSnap as n, textureBytes as nt, programCosts as o, describeCompiles as p, pixelSizeOn as q, keysOf as r, COLOR_SLOTS as rt, ENGINE_PARAMS as s, catalogClaim as t, shadowMapBytes as tt, runsHere as u, sceneFog as v, slotOfValue as w, fogLook as x, nameOf as y, askPixelSize as z };
