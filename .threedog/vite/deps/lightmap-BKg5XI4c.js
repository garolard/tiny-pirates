import { Dt as engineUniformName, Lt as readParams, T as sceneVisitor, at as markPool, b as staticFlag, ct as unmarkPool, dt as mats, ft as raysOwnIndirect, in as borrowRenderer, lt as unplace, ot as place, r as litTwice } from "./probes-BYIxXDJ9.js";
import { As as UnsignedInt5999Type, B as BufferAttribute, Dr as LinearFilter, Is as Vector2, Ls as Vector3, Mn as HalfFloatType, Nt as DataTexture, Os as UnsignedInt101111Type, V as BufferGeometry, Wa as RGBFormat, ba as RGBAFormat, et as Color, pi as NearestFilter, uo as RenderTarget } from "./three.core-o2tAhsiZ.js";
import { E as warnOnce, m as fmt, n as coded, r as codedError } from "./layers-BLODwVDe.js";
import { R as hold, h as timeOfDayOf, s as ringsFor, t as ChunkStream } from "./chunkStream-CWgukrzX.js";
import { At as NodeMaterial, Mp as texture, Nm as vec4, Tm as uv$1, af as round, cm as uniform, jm as vec2, om as uint, os as int, po as floatBitsToUint, sm as uintBitsToFloat, un as QuadMesh } from "./three.tsl-DaFyz3MU.js";
// node_modules/threedog/render/lightmapFormat.js
var FORMAT = "threedog-lightmap";
var bad = (why) => codedError("lightmap-data", `engine.gfx.lightmap.load(): ${why}. The directory must be one a lightmap bake wrote (manifest.json, page .ktx2 files, uv1/*.bin)`);
var whole = (v) => Number.isInteger(v) && v >= 0;
var text = (v) => typeof v === "string" && v.length > 0;
var nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
/**
* Check a parsed manifest.json and return it; throws code lightmap-data naming the first wrong field.
* @param {any} m
* @returns {import('../types/core').LightmapManifest}
*/
function readManifest(m) {
	if (!m || typeof m !== "object") throw bad("manifest.json is not an object");
	if (m.format !== "threedog-lightmap") throw bad(`format is ${JSON.stringify(m.format)}, not ${FORMAT}`);
	if (m.version !== 1) throw bad(`version ${JSON.stringify(m.version)} is not supported (this engine reads 1)`);
	if (m.content !== "indirect") throw bad(`content is ${JSON.stringify(m.content)}: the engine bakes only indirect light (direct light stays realtime)`);
	const s = m.settings;
	if (!s || !whole(s.page) || s.page < 4 || !whole(s.padding) || !(s.chunk > 0)) throw bad("settings needs page (texels), padding and chunk (metres)");
	if (!text(m.pt)) throw bad("pt (the path tracer version) is missing");
	if (!Array.isArray(m.keys) || !m.keys.length || !m.keys.every((k) => text(k?.id))) throw bad("keys needs at least one row with an id");
	if (!Array.isArray(m.lightGroups) || !m.lightGroups.every((g) => text(g?.name) && Array.isArray(g.lights))) throw bad("lightGroups is a list of { name, lights }");
	if (!Array.isArray(m.layers) || !m.layers.length || !m.layers.every(text) || new Set(m.layers).size !== m.layers.length) throw bad("layers is a list of distinct names");
	if (!Array.isArray(m.pages) || !m.pages.every((p) => text(p?.file) && nums(p.chunk, 2) && whole(p.n) && Number.isFinite(p.occupancy) && text(p.materials))) throw bad("pages is a list of { file, chunk: [cx, cz], n, occupancy, materials }");
	if (new Set(m.pages.map((p) => p.file)).size !== m.pages.length) throw bad("two pages have the same file name");
	if (!Array.isArray(m.meshes)) throw bad("meshes is not a list");
	const seen = /* @__PURE__ */ new Set();
	m.meshes.forEach((x, i) => {
		const at = `meshes[${i}]`;
		if (!text(x?.key) || seen.has(x.key)) throw bad(`${at} has no key of its own`);
		seen.add(x.key);
		if (!whole(x.page) || x.page >= m.pages.length) throw bad(`${at} (${x.key}) names a page that is not in pages`);
		if (!nums(x.st, 3) || !(x.st[0] > 0)) throw bad(`${at} (${x.key}) st must be [s, ox, oy] with s > 0`);
		if (!text(x.geometry) || !text(x.uv1)) throw bad(`${at} (${x.key}) needs geometry and uv1 ('asset' or a hash)`);
		if (!nums(x.matrix, 16)) throw bad(`${at} (${x.key}) matrix must be 16 numbers`);
	});
	const g = m.signature;
	if (!g || ![
		"lights",
		"sky",
		"settings"
	].every((k) => typeof g[k] === "string")) throw bad("signature needs lights, sky and settings strings");
	return m;
}
/**
* Read a uv1/<hash>.bin: five 32-bit words (magic, version, source vertex count, new vertex count, index count), then `from` (the source vertex of every new vertex),
* `index`, and uv1 (two floats per new vertex). Every value is checked against the lists so a bad file cannot scramble a mesh half-way through the swaps.
* @param {ArrayBuffer} buf
*/
function parseUv1(buf) {
	if (buf.byteLength < 20) throw bad("a uv1 file is cut short");
	const h = new Uint32Array(buf, 0, 5);
	if (h[0] !== 827667540 || h[1] !== 1) throw bad("a uv1 file has the wrong magic or version");
	const [vertices, count, indices] = [
		h[2],
		h[3],
		h[4]
	];
	if (20 + (count + indices + count * 2) * 4 > buf.byteLength) throw bad("a uv1 file is cut short");
	const from = new Uint32Array(buf, 20, count), index = new Uint32Array(buf, 20 + count * 4, indices), uv1 = new Float32Array(buf, 20 + (count + indices) * 4, count * 2);
	if (from.some((v) => v >= vertices) || index.some((v) => v >= count)) throw bad("a uv1 file names a vertex past its own list");
	return {
		vertices,
		from,
		index,
		uv1
	};
}
/** A mesh whose matrix differs from the bake's by more than this is "moved": a millimetre of translation, 1e-4 relative on the rotation / scale part */
var MOVE_POS = .001;
var MOVE_REL = 1e-4;
/** FNV-1a over the bytes of an array, folded into h */
function fnv$1(h, a) {
	const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
	for (let i = 0; i < b.length; i++) {
		h ^= b[i];
		h = Math.imul(h, 16777619) >>> 0;
	}
	return h;
}
var hashes = /* @__PURE__ */ new WeakMap();
/** An unwrapped geometry is another BufferGeometry with the same source: it answers with the source's hash @param {any} g @param {string} hash */
var registerHash = (g, hash) => {
	hashes.set(g, hash);
};
/** The geometry's hash: positions + index, as 8 hex digits. An unwrapped geometry keeps its source's hash, so the key survives a reload @param {any} g */
function geometryHash(g) {
	let h = hashes.get(g);
	if (!h) {
		let x = fnv$1(0x811c9dc5, g.attributes.position.array);
		if (g.index) x = fnv$1(x, g.index.array);
		hashes.set(g, h = x.toString(16).padStart(8, "0"));
	}
	return h;
}
/** Segment of one object in its parent: its name, or its type when it has none; twins (same segment among the siblings) get #n so a repeated part has its own key */
function segment(o) {
	const own = o.name || o.type, same = o.parent ? o.parent.children.filter((c) => (c.name || c.type) === own) : [o];
	return same.length > 1 ? `${own}#${same.indexOf(o)}` : own;
}
/** Names from the scene down to an object, as meshKey and lightKey spell them @param {any} obj @param {any} scene */
var pathOf = (obj, scene) => {
	const path = [];
	for (let o = obj; o && o !== scene; o = o.parent) path.unshift(segment(o));
	return path.join("/");
};
/** The key the manifest names a mesh by: names from the scene down + the geometry hash @param {any} mesh @param {any} scene */
function meshKey(mesh, scene) {
	return `${pathOf(mesh, scene)}@${geometryHash(mesh.geometry)}`;
}
/** The key the manifest's light groups name a light by: its path from the scene, so an unnamed lamp is found again in the next run (a uuid is new every run) @param {any} light @param {any} scene */
var lightKey = (light, scene) => pathOf(light, scene);
/** True when the mesh's world matrix elements match the baked ones within the move tolerance */
var sameMatrix = (a, b) => {
	for (let i = 0; i < 16; i++) {
		const lim = i >= 12 && i < 15 ? MOVE_POS : MOVE_REL * Math.max(1, Math.abs(b[i]));
		if (Math.abs(a[i] - b[i]) > lim) return false;
	}
	return true;
};
// node_modules/threedog/render/lightmapSign.js
/** FNV-1a over a string, 8 hex digits */
var fnv = (s) => {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619) >>> 0;
	}
	return h.toString(16).padStart(8, "0");
};
/** The group a light's layer belongs to (userData.bakeGroup, else 'static') @param {any} l */
var lightGroup = (l) => l.userData?.bakeGroup ?? "static";
var bakeable = (o) => o.isLight && !o.isAmbientLight && !o.isHemisphereLight && !o.isLightProbe && staticFlag(o) !== false;
/** The lights of a light group (every baked light but the directional ones), hidden ones included: what the runtime scales a group's layer by (strength now over the bake's,
*  a hidden light counting 0), so it finds a lamp switched off at mount too @param {any} scene */
function groupLights(scene) {
	const out = [];
	scene.traverse((o) => {
		if (bakeable(o) && !o.isDirectionalLight) out.push(o);
	});
	return out;
}
var r4 = (a) => Array.from(a, (v) => +v.toFixed(4));
/**
* The lights signature of a scene: position, kind, colour, reach and group of every baked light. The baker and the check both sign through here.
* A grouped light's strength, colour and on / off are not in it: the runtime follows them with the group's coefficient and tint on purpose (a dimmed, recoloured or
* switched-off lamp is the map scaled, not a stale bake). So the lamps of the groups are signed hidden or not, and the directional lights (no group) as the bake sees
* them, strength and colour included.
* A bake with several time keys follows the sun on purpose: the sun's direction and strength then belong to the keys and the weather coefficient, not to the signature
* (they change every frame of the day); its colour still counts. The flag comes from the manifest (keys > 1), so the bake and the check sign the same way.
* @param {any} scene @param {boolean} [sunMoves]
*/
function lightsSignature(scene, sunMoves = false) {
	const lights = [];
	scene.traverse((o) => {
		if (bakeable(o) && (o.visible || !o.isDirectionalLight)) lights.push(o);
	});
	return fnv(JSON.stringify(lights.map((l) => sunMoves && l.isDirectionalLight ? [
		lightGroup(l),
		l.type,
		l.color.getHex()
	] : [
		lightGroup(l),
		l.type,
		r4(l.matrixWorld.elements),
		l.isDirectionalLight ? l.intensity ?? 1 : null,
		l.isDirectionalLight ? l.color?.getHex() ?? 0xffffff : null,
		l.distance ?? 0,
		l.decay ?? 0,
		l.angle ?? 0,
		l.penumbra ?? 0
	])));
}
/** The static directional lights of a scene, hidden ones included (whether one shines is read when the level is): what lightLevels takes the sun from. The runtime keeps
*  this list and refreshes it on a slow turn, so its per-frame coefficient does not walk the scene @param {any} scene */
function sunLights(scene) {
	const out = [];
	scene.traverse((o) => {
		if (o.isDirectionalLight && staticFlag(o) !== false) out.push(o);
	});
	return out;
}
/**
* The two light levels the sun and sky layers are scaled by (design 2.2, weather): sun = the strongest visible static directional light's intensity (the light the bake traced; with
* the sky installed it is the sky's sun, clouds and all), sky = the 'skyIrradiance' measure (luminance of the sky's irradiance, registered by the sky module) or null without one.
* The baker writes the same two numbers into each key row, so the runtime coefficient is a plain ratio. Read through the measure, so render/ names no module (as render/daylight.js)
* @param {any} e the engine @param {any[]} [suns] the static directional lights (sunLights; walked from the scene when not given) @returns {{ sun: number, sky: number | null }}
*/
function lightLevels(e, suns = sunLights(e.scene)) {
	let sun = 0;
	for (const o of suns) if (o.visible && o.parent) sun = Math.max(sun, o.intensity);
	const sky = e.audio?.measures.get("skyIrradiance")?.(e);
	return {
		sun,
		sky: typeof sky === "number" ? sky : null
	};
}
/** Up to this many entries of a data texture's array are hashed (evenly spaced): enough to tell another image from this one, bounded for a 4K map */
var DATA_SAMPLES = 4096;
/** source -> { version, hash } of the sampled data: a DataTexture is hashed once per change of its contents */
var dataHashes = /* @__PURE__ */ new WeakMap();
var num = (v) => typeof v === "number" ? +v.toFixed(4) : typeof v === "boolean" ? v : v?.toArray ? r4(v.toArray()) : null;
/**
* Which image a texture shows, the same on every host and every run (so a bake on native and a check in the browser agree): its name, the URL it was loaded from
* (texture.userData.url, which engine.assets sets), its size, and for a texture made from an array in code (DataTexture) a hash of sampled entries.
* Not the uuid: three makes a new one at every load, so every textured material would read as changed. Shortcut: an image that has no URL and is not a DataTexture
* (a glTF's embedded image, a canvas) is told apart by name and size only; repainted at the same size under the same name it is not seen.
* @param {any} t a texture or null
*/
function textureSignature(t) {
	if (!t) return null;
	let data = null;
	if (t.isDataTexture && ArrayBuffer.isView(t.image?.data)) {
		const src = t.source, a = t.image.data, was = dataHashes.get(src);
		if (was?.version === src.version) data = was.hash;
		else {
			const n = Math.min(a.length, DATA_SAMPLES), step = a.length / n, parts = [a.length];
			for (let i = 0; i < n; i++) parts.push(a[Math.floor(i * step)]);
			data = fnv(parts.join(","));
			dataHashes.set(src, {
				version: src.version,
				hash: data
			});
		}
	}
	return [
		t.name || "map",
		t.userData?.url ?? null,
		t.image?.width ?? 0,
		t.image?.height ?? 0,
		data
	];
}
/**
* A TSL node graph (scene.backgroundNode: a physical sky and the like) as what it computes: every node's kind and value type, the constants, the textures, and the uniforms
* the game sets. Left out on purpose: the engine's own uniforms (engine.gfx.uniforms: the clock, the sun direction, the weather, whose changes over the day are the time keys'
* and the weather coefficient's) and uniforms that read a value back every frame (onRenderUpdate / onFrameUpdate: they follow something live, so signing them would read
* every frame as a change). A uniform the game writes (turbidity.value = 4) is in.
* @param {any} root
*/
function nodeSignature(root) {
	const seen = /* @__PURE__ */ new Set(), rows = [], stack = [root];
	while (stack.length) {
		const n = stack.pop();
		if (!n?.isNode || seen.has(n)) continue;
		seen.add(n);
		const row = [n.type, n.nodeType ?? null];
		if (n.isConstNode) row.push(num(n.value));
		else if (n.isTextureNode) row.push(textureSignature(n.value));
		else if (n.isUniformNode && !engineUniformName(n) && n.updateType === "none") row.push(num(n.value));
		rows.push(row);
		for (const c of n.getChildren()) stack.push(c);
	}
	return fnv(JSON.stringify(rows));
}
/** What a ray that leaves the scene sees: the background (a colour, a map by its image, or a TSL node by what it computes), its strength, the environment strength and the
*  hemisphere lights that stand in for a sky @param {any} scene */
function skySignature(scene) {
	const hemis = [];
	scene.traverse((o) => {
		if (o.isHemisphereLight && o.visible) hemis.push([
			o.color.getHex(),
			o.groundColor.getHex(),
			o.intensity
		]);
	});
	const bg = scene.backgroundNode ? nodeSignature(scene.backgroundNode) : scene.background?.isColor ? scene.background.getHex() : scene.background ? textureSignature(scene.background) : null;
	return fnv(JSON.stringify([
		bg,
		scene.backgroundIntensity ?? 1,
		scene.environment ? textureSignature(scene.environment) : null,
		scene.environmentIntensity ?? 1,
		hemis
	]));
}
/** Albedo, glow, roughness, metalness and colour map (by its image, textureSignature) of every material of a mesh @param {any} mesh */
var materialRow = (mesh) => mats(mesh).map((m) => [
	m.color?.getHex(),
	m.emissive?.getHex(),
	m.emissiveIntensity,
	m.roughness,
	m.metalness,
	textureSignature(m.map)
]);
/**
* The materials signature of every page: its own meshes and those of the blocks around it (light bounces in from the next block over). A mesh of the manifest the scene
* does not hold counts as missing, so a signature taken without it differs.
* @param {{ pages: { chunk: number[] }[], meshes: { key: string, page: number }[] }} manifest @param {Map<string, any>} byKey
* @returns {string[]}
*/
function materialsByPage(manifest, byKey) {
	const rows = manifest.meshes.map((m) => ({
		key: m.key,
		chunk: manifest.pages[m.page].chunk,
		row: byKey.has(m.key) ? materialRow(byKey.get(m.key)) : "missing"
	})).sort((a, b) => a.key < b.key ? -1 : 1);
	return manifest.pages.map((p) => fnv(JSON.stringify(rows.filter((r) => Math.abs(r.chunk[0] - p.chunk[0]) <= 1 && Math.abs(r.chunk[1] - p.chunk[1]) <= 1).map((r) => [r.key, r.row]))));
}
/** key -> mesh for every mesh a bake could have named (plain meshes: instanced and skinned ones are never baked) @param {any} scene */
function sceneMeshes(scene) {
	/** @type {Map<string, any>} */ const byKey = /* @__PURE__ */ new Map();
	scene.traverse((x) => {
		if (x.isMesh && !x.isInstancedMesh && !x.isSkinnedMesh && x.geometry?.attributes?.position) byKey.set(meshKey(x, scene), x);
	});
	return byKey;
}
/** What differs softly between a manifest and the scene: 'pt code', 'lights', 'sky', 'materials (page <file>)'. Empty when the light still describes the scene @param {any} manifest @param {any} scene @param {Map<string, any>} byKey */
function staleReasons(manifest, scene, byKey) {
	scene.updateMatrixWorld(true);
	const out = [], g = manifest.signature;
	if (manifest.pt !== "pt-texel-1") out.push("pt code");
	if (lightsSignature(scene, manifest.keys.length > 1) !== g.lights) out.push("lights");
	if (skySignature(scene) !== g.sky) out.push("sky");
	const now = materialsByPage(manifest, byKey);
	manifest.pages.forEach((p, i) => {
		if (now[i] !== p.materials) out.push(`materials (page ${p.file})`);
	});
	return out;
}
// node_modules/threedog/render/lightmapComposite.js
/** Texel x layer writes per frame (a fetch, a multiply and a blended write each): measured 0.09-0.25 ms of GPU time for 2^20 on a laptop RTX 5060 (lightmap-day-check), so
*  half that keeps a band under the 0.2 ms of design 5.4; a 2048 page of five layers then takes ~40 frames */
var COMPOSITE_BUDGET = 1 << 19;
/** The pool's texel format: `compact` asks for RG11B10 (4 B, unsigned, 6/6/5-bit mantissas) where the device can render to it, else RGBA16F (8 B, 10-bit mantissas).
*  `mantissa` is the bits per channel the resolve rounds to. Same algorithm, two precisions @param {any} renderer @param {boolean} compact */
function poolFormat(renderer, compact) {
	return compact && !!renderer?.hasFeature?.("rg11b10ufloat-renderable") && renderer?.backend?.isWebGLBackend !== true ? {
		type: UnsignedInt101111Type,
		format: RGBFormat,
		bytes: 4,
		name: "rg11b10",
		mantissa: [
			6,
			6,
			5
		]
	} : {
		type: HalfFloatType,
		format: RGBAFormat,
		bytes: 8,
		name: "rgba16f",
		mantissa: [
			10,
			10,
			10
		]
	};
}
/** The largest finite value of an unsigned float with `m` mantissa bits and a 5-bit exponent (bias 15): (2 - 2^-m) x 2^15 @param {number} m */
var floatTop = (m) => 65536 - 2 ** (15 - m);
new Uint32Array((/* @__PURE__ */ new Float32Array(1)).buffer);
/** The shader of `representable`: x a float node, m the mantissa bits (an int node), top floatTop(m) @param {any} x @param {any} m @param {any} top */
function representableNode(x, m, top) {
	const v = x.max(0).min(top);
	const k = floatBitsToUint(v).shiftRight(uint(23)).toInt().sub(int(127)).max(int(-14)).sub(m);
	const step = uintBitsToFloat(uint(k.add(int(127))).shiftLeft(uint(23))), inv = uintBitsToFloat(uint(int(127).sub(k)).shiftLeft(uint(23)));
	return round(v.mul(inv)).mul(step);
}
var LightmapPool = class {
	/** @param {any} renderer @param {number} size texel side of a pool layer @param {number} slots pages held at once @param {boolean} compact RG11B10 where it can */
	constructor(renderer, size, slots, compact) {
		const f = poolFormat(renderer, compact);
		this.renderer = renderer;
		this.size = size;
		this.slots = slots;
		this.format = f.name;
		this.bytesPerTexel = f.bytes;
		/** what the resolve rounds to, per channel: mantissa bits and the largest value (set by the format) */ this._m = uniform(new Vector3());
		this._top = uniform(new Vector3());
		this._setFormat(f);
		this.target = new RenderTarget(size, size, {
			depth: slots + 1,
			type: f.type,
			format: f.format,
			depthBuffer: false,
			generateMipmaps: false,
			minFilter: LinearFilter,
			magFilter: LinearFilter
		});
		/** What a lightmapped material reads: the array texture of the target (marked, so the lightmap-uv patch reads it with the page ST) */
		this.texture = markPool(this.target.texture);
		this.texture.channel = 1;
		/** layers no page holds; `spare` is the one the next page is drawn into */ this.free = Array.from({ length: slots }, (_, i) => slots - 1 - i);
		this.spare = slots;
		/** layers holding a finished page (what the flicker check asks) @type {Set<number>} */ this.filled = /* @__PURE__ */ new Set();
		this._black = new DataTexture(/* @__PURE__ */ new Uint8Array(4), 1, 1);
		this._black.needsUpdate = true;
		this._src = texture(this._black);
		/** the layer's coefficient per channel: strength x tint (a grey triple for the time and weather layers) */ this._k = uniform(new Vector3(1, 1, 1));
		this._band = uniform(new Vector2(0, 1));
		const color = vec4(this._src.sample(vec2(uv$1().x, uv$1().y.mul(this._band.y).add(this._band.x))).rgb.mul(this._k), 1);
		this._first = new NodeMaterial();
		this._first.colorNode = color;
		this._first.blending = 0;
		this._add = new NodeMaterial();
		this._add.colorNode = color;
		this._add.blending = 5;
		Object.assign(this._add, {
			blendEquation: 100,
			blendSrc: 201,
			blendDst: 201,
			blendEquationAlpha: 100,
			blendSrcAlpha: 201,
			blendDstAlpha: 201
		});
		this._scratchTex = texture(this._black);
		const sum = this._scratchTex.sample(vec2(uv$1().x, uv$1().y.sub(this._band.x).div(this._band.y))).rgb;
		this._resolve = new NodeMaterial();
		this._resolve.blending = 0;
		this._resolve.colorNode = vec4(representableNode(sum.r, this._m.x.toInt(), this._top.x), representableNode(sum.g, this._m.y.toInt(), this._top.y), representableNode(sum.b, this._m.z.toInt(), this._top.z), 1);
		for (const m of [
			this._first,
			this._add,
			this._resolve
		]) {
			m.depthTest = m.depthWrite = false;
			m.toneMapped = false;
			m.fog = false;
		}
		this._quad = new QuadMesh(this._first);
		/** GPU bytes of the source layers and the scratch alive now (a page being drawn) */ this.sourceBytes = 0;
		/** texel x layer writes per frame (COMPOSITE_BUDGET; a test lowers it to see a page drawn over several frames) */ this.budget = COMPOSITE_BUDGET;
	}
	/** A new precision on the SAME texture object (a quality level change): materials keep reading what they read, so nothing is rebuilt; every layer is empty again
	* @param {number} size @param {number} slots @param {boolean} compact */
	reshape(size, slots, compact) {
		const f = poolFormat(this.renderer, compact), t = this.target.texture;
		this.size = size;
		this.slots = slots;
		this.format = f.name;
		this.bytesPerTexel = f.bytes;
		this._setFormat(f);
		t.type = f.type;
		t.format = f.format;
		this.target.setSize(size, size, slots + 1);
		this.target.dispose();
		this.free = Array.from({ length: slots }, (_, i) => slots - 1 - i);
		this.spare = slots;
		this.filled.clear();
	}
	/** @param {{ mantissa: number[] }} f */
	_setFormat(f) {
		this._m.value.fromArray(f.mantissa);
		this._top.value.fromArray(f.mantissa.map(floatTop));
	}
	/** GPU bytes of the pool itself (all layers, spare included) */
	get poolBytes() {
		return this.size * this.size * this.bytesPerTexel * (this.slots + 1);
	}
	/**
	* Start drawing one page: `layers` = [{ data: Uint32Array RGB9E5 words, side, k: [r, g, b] }] (side may be twice the pool's on a level that reads mip 1 of a file without one: it is
	* then sampled down by the linear filter). Returns a job whose step() draws the next band and answers true when the page is in the spare layer.
	* @param {{ data: Uint32Array, side: number, k: number[] }[]} layers
	*/
	begin(layers) {
		const src = layers.filter((l) => Math.max(...l.k) > 0).map((l) => {
			const t = new DataTexture(l.data, l.side, l.side, RGBFormat, UnsignedInt5999Type);
			t.minFilter = t.magFilter = LinearFilter;
			t.generateMipmaps = false;
			t.unpackAlignment = 1;
			t.needsUpdate = true;
			this.sourceBytes += l.side * l.side * 4;
			return {
				t,
				k: l.k,
				bytes: l.side * l.side * 4
			};
		});
		const rows = Math.max(1, Math.min(this.size, Math.floor(this.budget / (this.size * Math.max(1, src.length))))), layer = this.spare;
		const scratch = new RenderTarget(this.size, rows, {
			type: HalfFloatType,
			format: RGBAFormat,
			depthBuffer: false,
			generateMipmaps: false,
			minFilter: NearestFilter,
			magFilter: NearestFilter
		});
		const scratchBytes = this.size * rows * 8;
		this.sourceBytes += scratchBytes;
		let row = 0, freed = false;
		const free = () => {
			if (freed) return;
			freed = true;
			for (const s of src) {
				s.t.dispose();
				this.sourceBytes -= s.bytes;
			}
			src.length = 0;
			scratch.dispose();
			this.sourceBytes -= scratchBytes;
		};
		return {
			layer,
			rows,
			/** Draw the next band of rows; true when the whole page is in */
			step: () => {
				const r = this.renderer;
				borrowRenderer(r, () => {
					r.autoClear = false;
					this._band.value.set(row / this.size, rows / this.size);
					r.setRenderTarget(scratch);
					if (!src.length) {
						this._k.value.set(0, 0, 0);
						this._src.value = this._black;
						this._quad.material = this._first;
						this._quad.render(r);
					}
					src.forEach((s, i) => {
						this._src.value = s.t;
						this._k.value.fromArray(s.k);
						this._quad.material = i ? this._add : this._first;
						this._quad.render(r);
					});
					const t = this.target;
					t.viewport.set(0, 0, this.size, this.size);
					t.scissor.set(0, row, this.size, Math.min(rows, this.size - row));
					t.scissorTest = true;
					r.setRenderTarget(t, layer);
					this._scratchTex.value = scratch.texture;
					this._quad.material = this._resolve;
					this._quad.render(r);
				});
				row += rows;
				if (row < this.size) return false;
				free();
				return true;
			},
			/** Drop a job before its end (the page left): the spare layer is simply drawn over by the next one */
			cancel: free
		};
	}
	/** A finished job's layer becomes the page's; its old layer (or a free one, for a page that had none) becomes the spare. Returns the page's new layer @param {number} oldLayer -1 for a new page */
	swap(oldLayer) {
		const layer = this.spare;
		this.filled.add(layer);
		if (oldLayer >= 0) {
			this.filled.delete(oldLayer);
			this.spare = oldLayer;
		} else this.spare = this.free.pop();
		return layer;
	}
	/** A page leaves: its layer goes back to the free list @param {number} layer */
	release(layer) {
		if (layer < 0) return;
		this.filled.delete(layer);
		this.free.push(layer);
	}
	dispose() {
		unmarkPool(this.texture);
		this.target.dispose();
		this._first.dispose();
		this._add.dispose();
		this._resolve.dispose();
		this._black.dispose();
	}
};
// node_modules/threedog/render/lightmap.js
var LOAD = {
	owner: {
		type: "string",
		default: "game",
		desc: "who loaded it (describe().render.lightmap)"
	},
	slots: {
		type: "number",
		optional: true,
		desc: "pages the pool holds at once (default: the gfx.lightmap quality level, 9 on low, 16 on high, fewer where the pool would pass 320 MB: 8 for 2048 pages on a device without RG11B10 targets); fewer than the pages makes the farthest blocks use the probes"
	}
};
/** A baked mesh the game moved is found within this many frames: the check walks the meshes in turns, a few per frame, never all at once (design 5.6) */
var MOVE_ROUND = 180;
/** Frames between the slow chores that walk the whole scene (the list of suns the weather coefficient reads): a sun added later counts within about a second */
var SLOW_TURN = 60;
var STRINGS = {
	fetch: "engine.gfx.lightmap.load({file}): the file could not be read ({why}). Check the directory",
	json: "engine.gfx.lightmap.load({file}): the file is not JSON (it starts with \"{head}\")",
	arg: "engine.gfx.lightmap.load(dir): dir must be a string path; got {got}",
	page: "lightmap: page {file} could not be read ({why}); its {n} mesh(es) stay lit by the probes",
	missing: "lightmap: {n} baked mesh(es) not in the scene or changed since the bake ({names}): they keep their old look. Load after the level is built, or bake again",
	moved: "lightmap: {n} baked mesh(es) moved since the bake ({names}): baked light stays where it was, so they are lit by the probes. Moving things use a probe grid, not a lightmap",
	movedLive: "lightmap: \"{name}\" moved after the bake was mounted: baked light stays where it was, so it is lit by the probes now (and gets its page back if it returns). Moving things use a probe grid, not a lightmap",
	shared: "lightmap: {n} unbaked mesh(es) draw a material that carries the baked pool ({names}): they have no page, so they are lit by the probes, and they were given an empty uv1 because the pool needs one to be drawn at all. Give them their own material",
	stale: "lightmap: the scene differs from the bake ({what}): the baked light is used as it is, but it may not match. Bake again with threedog bake lightmap (threedog bake lightmap --check lists the differences)",
	groupApart: "lightmap: the lights of group \"{group}\" did not change together: its baked layer is scaled by the group's total strength only. Give a light that changes on its own a group of its own (light.userData.bakeGroup)",
	slotsFull: "lightmap: {n} page(s) of the blocks near the sources found no free slot of the pool ({slots}): the farthest blocks are lit by the probes. A larger pool is load(dir, { slots })"
};
/** Unwrapped geometry -> { vertices: the source's count, place: source vertex -> a vertex holding it now, or -1 }. A second file's list speaks of the source, not of the layout the first file left */
var layouts = /* @__PURE__ */ new WeakMap();
/** The source vertex list in terms of the geometry as it stands; null when a vertex the file names did not survive the earlier layout @param {any} g @param {Uint32Array} from */
function gatherList(g, from) {
	const was = layouts.get(g);
	if (!was) return from;
	const list = from.map((v) => was.place[v]);
	return list.some((v) => v >= g.attributes.position.count) ? null : list;
}
/** Remember where each source vertex went @param {any} g the new geometry @param {number} vertices the source's count @param {Uint32Array} from the file's list */
function noteLayout(g, vertices, from) {
	const place = new Int32Array(vertices).fill(-1);
	from.forEach((v, i) => {
		place[v] = i;
	});
	layouts.set(g, {
		vertices,
		place
	});
}
/** The mesh with the unwrapped layout: every attribute gathered through the source vertex list, the new index, and uv1 */
function relayout(src, from, index, uv1) {
	const g = new BufferGeometry();
	for (const [name, a] of Object.entries(src.attributes)) {
		if (name === "uv1") continue;
		const n = a.itemSize, out = new a.array.constructor(from.length * n);
		for (let i = 0; i < from.length; i++) for (let c = 0; c < n; c++) out[i * n + c] = a.getComponent(from[i], c);
		g.setAttribute(name, new BufferAttribute(out, n, a.normalized));
	}
	g.setIndex(new BufferAttribute(index, 1));
	g.setAttribute("uv1", new BufferAttribute(uv1, 2));
	for (const x of src.groups) g.addGroup(x.start, x.count, x.materialIndex);
	g.name = src.name;
	return g;
}
/** Decode one KTX2 layer (RGB9E5 + zstd) through the engine's own KTX2 decoder (the Assets one: same thread budget, same worker rules). `mip` 1 is the half-size level every
* layer carries (the low quality level reads it); a file without it gives its base level, which the pool's draw samples down. Returns { data, side } @param {any} e @param {ArrayBuffer} buf @param {number} size @param {number} mip */
async function decodeLayer(e, buf, size, mip) {
	const d = await hold(e.assets, "ktx2");
	try {
		const tex = await new Promise((ok, no) => d.loader.parse(buf.slice(0), ok, no));
		const levels = tex.mipmaps?.length ? tex.mipmaps : [{
			data: tex.image?.data,
			width: tex.image?.width,
			height: tex.image?.height
		}];
		const base = levels[Math.min(mip, levels.length - 1)];
		if (!(base.data instanceof Uint32Array) || base.width !== base.height || levels[0].width !== size) throw codedError("lightmap-data", `engine.gfx.lightmap.load(): a page layer is ${levels[0].width}x${levels[0].height}, the manifest says pages are ${size}x${size} RGB9E5`);
		tex.dispose();
		return {
			data: base.data,
			side: base.width
		};
	} finally {
		d.release();
	}
}
/** Precision of the pool by the quality point gfx.lightmap: low reads mip 1 (half the texels each way) and holds 9 pages; high reads the base level and holds 16. Both store
*  RG11B10 where the device renders it (the resolve rounds to the nearest value it holds, render/lightmapComposite.js), else RGBA16F. Same algorithm on both */
var LIGHTMAP_LEVELS = {
	low: {
		mip: 1,
		slots: 9,
		compact: true
	},
	high: {
		mip: 0,
		slots: 16,
		compact: true
	}
};
/** The most a level's default pool may take (slots + the spare layer), in MB: the slot count above is lowered until it fits. Why: the slots are counted in pages, and a page's
*  bytes grow with its side and format: 2048^2 in RG11B10 is 16.8 MB a layer, so 16 + 1 is 285 MB; where the device falls back to RGBA16F (WebGL2) it is 33.6 MB a layer and
*  16 + 1 would be 570 MB, so that pool gets 8. 320 MB is the budget design 5.3 set for the pool. A game that wants more asks for it: load(dir, { slots }) is taken as given */
var POOL_CEILING_MB = 320;
/**
* The pool a level gives a bake: mip, layer side, format and slots. Slots: what the game asked, else the level's count capped by POOL_CEILING_MB; never more than the bake has pages
* @param {any} renderer @param {string} levelName 'low' | 'high' @param {number} pageSize the bake's page side @param {number} pages the bake's page count @param {number} [slotsAsked]
*/
function poolShape(renderer, levelName, pageSize, pages, slotsAsked) {
	const lv = LIGHTMAP_LEVELS[levelName] ?? LIGHTMAP_LEVELS.high, size = pageSize >> lv.mip, f = poolFormat(renderer, lv.compact);
	const fit = Math.floor(32e7 / (size * size * f.bytes)) - 1;
	const slots = Math.max(1, Math.min(pages || 1, Math.floor(slotsAsked ?? Math.min(lv.slots, fit))));
	return {
		mip: lv.mip,
		size,
		slots,
		compact: lv.compact,
		format: f.name
	};
}
/** A page is drawn again when a coefficient moved by more than this share of the largest (design 5.4: 1 %) */
var REDRAW = .01;
var cNow = [
	0,
	0,
	0
];
var cThen = [
	0,
	0,
	0
];
var lo = [
	0,
	0,
	0
];
var hi = [
	0,
	0,
	0
];
/** The two keys around time t (0-1, cyclic) and the weight of the second; keys without a time (a bake of one fixed time) are one key at weight 1.
*  A caller that asks every frame passes the same `out` to get its entries refilled in place instead of new ones @param {any[]} keys @param {number | null} t @param {{ i: number, w: number }[]} [out] */
function keyBlend(keys, t, out = []) {
	const p = keyPair(keys, t), n = p ? 2 : 1;
	while (out.length < n) out.push({
		i: 0,
		w: 0
	});
	out.length = n;
	if (!p) {
		out[0].i = sortedKeys(keys)[0]?.i ?? 0;
		out[0].w = 1;
		return out;
	}
	const { timed, a, b } = p, span = ((timed[b].t - timed[a].t) % 1 + 1) % 1 || 1, w = ((t - timed[a].t) % 1 + 1) % 1 / span;
	out[0].i = timed[a].i;
	out[0].w = 1 - w;
	out[1].i = timed[b].i;
	out[1].w = w;
	return out;
}
/** The keys whose files the CPU keeps at time t: the two around it (also one at weight 0, the clock is about to need it) and the key the clock reaches after them,
*  so a page redrawn as the clock moves on finds its files already read @param {any[]} keys @param {number | null} t @returns {number[]} */
function keysHeld(keys, t) {
	const p = keyPair(keys, t);
	if (!p) return keyBlend(keys, t).map((b) => b.i);
	return [...new Set([
		p.a,
		p.b,
		(p.b + 1) % p.timed.length
	].map((j) => p.timed[j].i))];
}
/** @param {any[]} keys */
var sortedKeys = (keys) => keys.map((k, i) => ({
	i,
	t: k.time
})).filter((k) => typeof k.t === "number").sort((a, b) => a.t - b.t);
/** The timed keys in clock order and the indices (in that order) of the two around t; null for fewer than two timed keys or no clock @param {any[]} keys @param {number | null} t */
function keyPair(keys, t) {
	const timed = sortedKeys(keys);
	if (timed.length < 2 || t === null) return null;
	let a = timed.length - 1;
	for (let j = 0; j < timed.length; j++) if (timed[j].t <= t) a = j;
	return {
		timed,
		a,
		b: (a + 1) % timed.length
	};
}
var names = (l) => l.slice(0, 3).map((x) => x.name ?? x.key ?? x).join(", ");
/** One mounted directory: the handle load() returns. Made by load() only. It is also a chunk table (core/stream/chunkStream.js): its chunks are the blocks the manifest has pages for */
var LightmapSet = class {
	/** @param {any} e @param {any} manifest @param {string} dir @param {string} owner @param {number | undefined} slotsAsked @param {any} level the gfx.lightmap point handle */
	constructor(e, manifest, dir, owner, slotsAsked, level) {
		/** @type {any} */ this.engine = e;
		this.manifest = manifest;
		this.dir = dir;
		this.owner = owner;
		this.pageSize = manifest.settings.page;
		this._slotsAsked = slotsAsked;
		this._level = level;
		this.failed = [];
		this.skipped = [];
		this.missing = [];
		this.stale = [];
		this.removed = false;
		/** mesh -> { st, page (manifest index), key, matrix, moved } for every mesh mounted @type {Map<any, { st: Float32Array, page: number, key: string, matrix: number[], moved: boolean }>} */ this._entries = /* @__PURE__ */ new Map();
		/** the entries as a ring the move check walks, and the meshes of each page @type {any[]} */ this._ring = [];
		this._cursor = 0;
		/** @type {any[][]} */ this._onPage = manifest.pages.map(() => []);
		/** @type {Map<string, number[]>} */ this._blocks = /* @__PURE__ */ new Map();
		manifest.pages.forEach((p, i) => {
			const k = p.chunk.join(",");
			this._blocks.set(k, [...this._blocks.get(k) ?? [], i]);
		});
		this.chunks = /* @__PURE__ */ new Map();
		this._want = [];
		this.chunkMeters = manifest.settings.chunk;
		this._stream = new ChunkStream(this, { inArea: (cx, cz) => this._blocks.has(cx + "," + cz) });
		/** page -> { slot (pool layer, -1 before its first draw), ready, coef and tint (what it was drawn with) } for the pages that hold a place @type {Map<number, { slot: number, ready: boolean, coef: number[] | null, tint?: number[][] }>} */ this._resident = /* @__PURE__ */ new Map();
		/** compressed layer files of the resident pages, "page|layer" -> bytes: the layers the current coefficients use (two keys + the groups) and the next key's @type {Map<string, ArrayBuffer>} */ this._bytes = /* @__PURE__ */ new Map();
		/** reads in flight, "page|layer" -> promise of the bytes (a draw and a read-ahead of the same file share one fetch) @type {Map<string, Promise<ArrayBuffer>>} */ this._reading = /* @__PURE__ */ new Map();
		/** the page being drawn { p, r, coef, job }, and the preparation in flight @type {any} */ this._job = null;
		/** @type {Promise<void> | null} */ this._preparing = null;
		this.degraded = [];
		this._rays = false;
		this._coef = manifest.layers.map(() => 1);
		this._tint = manifest.layers.map(() => [
			1,
			1,
			1
		]);
		this._top = 1;
		this._blend = [];
		this._layerAt = new Map(manifest.layers.map((n, i) => [n, i]));
		this._groupWarned = false;
		/** the static lights of each group as they are now, matched to the bake by key (a directional light is the sun: its layers, not a group's) */
		const byKey = new Map(groupLights(e.scene).map((l) => [lightKey(l, e.scene), l]));
		this._groups = manifest.lightGroups.map((g) => ({
			name: g.name,
			lights: g.lights.map((r) => ({
				light: byKey.get(r.key),
				baked: r.intensity,
				color: new Color().setHex(r.color ?? 0xffffff)
			})).filter((x) => x.light && !x.light.isDirectionalLight)
		}));
		/** the static directional lights the weather coefficient reads, kept so a frame does not walk the scene; refreshed every SLOW_TURN frames */
		this._suns = sunLights(e.scene);
		this._tick = 0;
		this._makePool();
		/** Resolves when the pages wanted at mount have been drawn (or failed): tests and tools wait on it; the picture never needs to */
		this.whenReady = Promise.resolve();
	}
	/** The quality level's precision: mip, pool side, slots, format */
	_precision() {
		const lv = poolShape(this.engine.renderer, this._level?.point.value?.() ?? "high", this.pageSize, this.manifest.pages.length, this._slotsAsked);
		this.mip = lv.mip;
		this.size = lv.size;
		this.slots = lv.slots;
		return lv;
	}
	_makePool() {
		const lv = this._precision();
		this.pool = new LightmapPool(this.engine.renderer, this.size, this.slots, lv.compact);
		this.texture = this.pool.texture;
	}
	/** The quality level moved: every page leaves, the pool takes the new precision (same texture object, so no material changes), the pages come back over the next frames */
	_rebuild() {
		for (const p of [...this._resident.keys()]) this._evict(p);
		const lv = this._precision();
		this.pool.reshape(this.size, this.slots, lv.compact);
		this._plan();
	}
	/** @internal a block comes in range: record it with its pages (loading is _plan's, which also knows the slots) */
	_queue(cx, cz, key) {
		const c = {
			cx,
			cz,
			key,
			state: "ready",
			pages: this._blocks.get(key) ?? []
		};
		this.chunks.set(key, c);
		return c;
	}
	/** @internal nothing of a block is held but its pages' slots, which _plan frees */
	_dispose() {}
	/** Mapped materials drawn by meshes that are not baked. Runs at mount and on describe(), never per frame */
	_unbaked() {
		const onMapped = /* @__PURE__ */ new Set(), out = [];
		for (const [o] of this._entries) for (const m of mats(o)) onMapped.add(m);
		this.engine.scene.traverse((o) => {
			if (o.isMesh && !this._entries.has(o) && !o.instanceLightmapST && mats(o).some((m) => onMapped.has(m))) out.push(o);
		});
		return out;
	}
	/** A mesh that draws the pool but has no uv1 (not baked: a baked one has its own) gets an all-zero uv1; true when it was given one @param {any} o */
	_fillUv1(o) {
		const g = o.geometry;
		if (!o.isMesh || !g?.attributes?.position || g.attributes.uv1 || !mats(o).some((m) => m.lightMap === this.texture)) return false;
		g.setAttribute("uv1", new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
		return true;
	}
	/** What changed since the bake (lights, sky, materials, pt code), by the signature the baker wrote; says so once @returns {string[]} */
	_refreshStale() {
		this._staleAt = this._tick;
		this.stale = staleReasons(this.manifest, this.engine.scene, sceneMeshes(this.engine.scene));
		if (this.stale.length) warnOnce(coded("lightmap-check", fmt(STRINGS.stale, { what: this.stale.join(", ") })));
		return this.stale;
	}
	/** describe().render.lightmap row (the engine part, render/probes.js litTwice and core/inspect/describeRender.js add the rest) */
	info() {
		const mb = (b) => Math.round(b) / 1e6;
		if (!(this._tick - this._staleAt < SLOW_TURN)) this._refreshStale();
		let loaded = 0;
		for (const r of this._resident.values()) if (r.ready) loaded++;
		let cpu = 0;
		for (const b of this._bytes.values()) cpu += b.byteLength;
		const m = this.manifest, blend = keyBlend(m.keys, timeOfDayOf(this.engine));
		return {
			dir: this.dir,
			owner: this.owner,
			content: m.content,
			size: this.size,
			meshes: this._entries.size,
			pages: m.pages.length,
			slots: this.slots,
			loaded,
			keys: m.keys.length,
			blend: blend.map((b) => ({
				key: m.keys[b.i].id,
				w: +b.w.toFixed(4)
			})),
			coefficients: Object.fromEntries(m.layers.map((n, i) => [n, +this._coef[i].toFixed(4)])),
			tints: Object.fromEntries(m.layers.flatMap((n, i) => n.startsWith("local.") ? [[n, this._tint[i].map((v) => +v.toFixed(4))]] : [])),
			format: this.pool.format,
			mip: this.mip,
			stale: this.stale,
			skipped: this.skipped,
			missing: this.missing,
			failed: this.failed,
			degraded: this.degraded,
			shared: this._unbaked().map((o) => o.name || `${o.type} ${o.id}`),
			chunks: this.chunks.size,
			fallback: [...this._entries.values()].filter((x) => x.st[1] < 0).length,
			memoryMB: {
				gpu: mb(this.pool.poolBytes + this.pool.sourceBytes),
				cpu: mb(cpu)
			},
			packageMB: m.package?.totalMB ?? null
		};
	}
	/** Take the pool off the meshes and free it (the unwrapped geometry stays: it draws the same). Safe to call twice */
	remove() {
		if (this.removed) return;
		this.removed = true;
		this._hook?.remove();
		this._watch?.remove();
		this._fill?.remove();
		this._fillDraw?.remove();
		this._job?.job.cancel();
		this._job = null;
		this._bytes.clear();
		this._reading.clear();
		for (const [o] of this._entries) {
			for (const m of mats(o)) if (m.lightMap === this.texture) {
				m.lightMap = null;
				m.needsUpdate = true;
			}
			unplace(o);
			this.engine.gfx.batching?.refreshLightmap?.(o);
		}
		this.pool.dispose();
		if (this.engine._lightmap === this) this.engine._lightmap = null;
	}
	/** One coefficient per manifest layer: the two keys around the time of day, each scaled by the weather (sun / sky level now over the key's), and each group by its lights' strength
	*  now over the bake's. Sets this._tint as well: per layer the RGB factor of the group's colour (1 on the time and weather layers). Strength x tint per channel is
	*  Σ intensity x colour now over the same sum at the bake, so a group of one lamp follows any change of it exactly */
	_coefficients() {
		const m = this.manifest, lv = lightLevels(this.engine, this._suns), coef = this._coef, tint = this._tint, at = this._layerAt;
		for (let i = 0; i < coef.length; i++) {
			coef[i] = m.layers[i].startsWith("local.") ? 1 : 0;
			tint[i][0] = tint[i][1] = tint[i][2] = 1;
		}
		for (const { i, w } of keyBlend(m.keys, timeOfDayOf(this.engine), this._blend)) {
			const key = m.keys[i], sun = at.get(`sun.${key.id}`), sky = at.get(`sky.${key.id}`);
			if (sun !== void 0) coef[sun] = w * (key.sunIlluminance > 0 ? lv.sun / key.sunIlluminance : 1);
			if (sky !== void 0) coef[sky] = w * (key.skyIlluminance > 0 && lv.sky !== null ? lv.sky / key.skyIlluminance : 1);
		}
		for (const g of this._groups) {
			let now = 0, then = 0, apart = false;
			cNow.fill(0);
			cThen.fill(0);
			lo.fill(1e400);
			hi.fill(0);
			for (const x of g.lights) {
				const on = x.light.visible ? x.light.intensity : 0, c = x.light.color, b = x.color;
				now += on;
				then += x.baked;
				for (let ch = 0; ch < 3; ch++) {
					const v = ch === 0 ? c.r : ch === 1 ? c.g : c.b, was = x.baked * (ch === 0 ? b.r : ch === 1 ? b.g : b.b);
					cNow[ch] += on * v;
					cThen[ch] += was;
					const q = was > 0 ? on * v / was : 1;
					lo[ch] = Math.min(lo[ch], q);
					hi[ch] = Math.max(hi[ch], q);
				}
			}
			for (let ch = 0; ch < 3; ch++) if (hi[ch] - lo[ch] > REDRAW * Math.max(hi[ch], 1e-6)) apart = true;
			const layer = at.get(`local.${g.name}`);
			if (layer !== void 0) {
				coef[layer] = then > 0 ? now / then : 1;
				for (let ch = 0; ch < 3; ch++) tint[layer][ch] = cThen[ch] > 0 && now > 0 ? cNow[ch] / now / (cThen[ch] / then) : 1;
			}
			if (apart && !this._groupWarned) {
				this._groupWarned = true;
				warnOnce(coded("lightmap-check", fmt(STRINGS.groupApart, { group: g.name })));
			}
		}
		let top = 1e-6;
		for (let i = 0; i < coef.length; i++) top = Math.max(top, Math.abs(coef[i]));
		this._top = top;
	}
	/** Per frame: follow the sources (blocks come and go), keep the pages of the blocks near them, draw a band of the page in hand, and walk a few meshes for the move check */
	_frame() {
		if (this.removed) return;
		const e = this.engine, sources = e.stream.sources({ detail: "full" }), rays = raysOwnIndirect(e.renderer);
		let planned;
		if (sources.length) planned = this._stream.follow(sources, this.chunkMeters, ringsFor(e.stream.activeRadius, this.chunkMeters));
		else {
			planned = false;
			for (const [key, pages] of this._blocks) if (!this.chunks.has(key)) {
				const [cx, cz] = this.manifest.pages[pages[0]].chunk;
				this._queue(cx, cz, key);
				planned = true;
			}
			if (this._stream.centers.length) {
				this._stream.centers.length = 0;
				planned = true;
			}
		}
		if (planned || rays !== this._rays) {
			this._rays = rays;
			this._plan();
		}
		if (++this._tick % SLOW_TURN === 0) this._suns = sunLights(e.scene);
		this._coefficients();
		this._pump();
		this._checkMoved();
	}
	/** The pages that should hold a slot: those of the blocks near the sources, nearest first, as many as there are slots; none on the ray path. Frees what no longer qualifies, then admits what is missing */
	_plan() {
		const c = this._stream.centers, d2 = (k) => c.length ? this._stream._d2(k) : 0;
		const lag = (k) => c.length > 0 && !c.some((s) => (k.cx - s.cx) ** 2 + (k.cz - s.cz) ** 2 <= s.R * s.R + s.R);
		const order = [...this.chunks.values()].map((k) => ({
			k,
			lag: lag(k),
			d: d2(k)
		})).sort((a, b) => +a.lag - +b.lag || a.d - b.d);
		const wanted = order.flatMap((x) => x.k.pages), needed = new Set(order.filter((x) => !x.lag).flatMap((x) => x.k.pages));
		const keep = this._rays ? [] : wanted.slice(0, this.slots), set = new Set(keep);
		this.degraded = this._rays ? [] : wanted.slice(this.slots).filter((i) => needed.has(i)).map((i) => this.manifest.pages[i].file);
		for (const p of [...this._resident.keys()]) if (!set.has(p)) this._evict(p);
		for (const p of keep) if (!this._resident.has(p)) this._resident.set(p, {
			slot: -1,
			ready: false,
			coef: null
		});
		this._order = keep;
		if (this.degraded.length) warnOnce(coded("lightmap-check", fmt(STRINGS.slotsFull, {
			n: this.degraded.length,
			slots: this.slots
		})));
	}
	/** A page gives its layer back, its meshes go to the probes, its compressed files are dropped @param {number} p */
	_evict(p) {
		const r = this._resident.get(p);
		if (!r) return;
		this._resident.delete(p);
		this.pool.release(r.slot);
		if (this._job?.p === p) {
			this._job.job.cancel();
			this._job = null;
		}
		for (const k of [...this._bytes.keys()]) if (k.startsWith(`${p}|`)) this._bytes.delete(k);
		for (const k of [...this._reading.keys()]) if (k.startsWith(`${p}|`)) this._reading.delete(k);
		for (const o of this._onPage[p]) {
			this._entries.get(o).st[1] = -1;
			this.engine.gfx.batching?.refreshLightmap?.(o);
		}
	}
	/** A page whose light no longer matches the coefficients or the tints (or was never drawn) @param {{ coef: number[] | null, tint?: number[][] }} r */
	_behind(r) {
		if (!r.coef) return true;
		const top = this._top, was = r.tint, coef = this._coef, tint = this._tint;
		for (let i = 0; i < coef.length; i++) {
			const c = coef[i];
			if (Math.abs(c - r.coef[i]) > REDRAW * top) return true;
			for (let ch = 0; ch < 3; ch++) if (Math.abs(tint[i][ch] * c - (was?.[i][ch] ?? 1) * c) > REDRAW * top) return true;
		}
		return false;
	}
	/** One page at a time: the page in hand gets its next band; else the next one behind (pages never drawn first, nearest first) is prepared (files read, layers decoded and uploaded) */
	_pump() {
		if (this._job) {
			if (this._job.job.step()) this._finish();
			return;
		}
		if (!this._preparing) this._startNext();
	}
	/** The page in hand is whole in the spare layer: it takes that layer, and only now do its meshes point at it (no frame shows half a page) */
	_finish() {
		const { p, r, coef, tint } = this._job;
		this._job = null;
		r.slot = this.pool.swap(r.slot);
		r.ready = true;
		r.coef = coef;
		r.tint = tint;
		for (const o of this._onPage[p]) {
			const x = this._entries.get(o);
			if (!x.moved) {
				x.st[1] = r.slot;
				this.engine.gfx.batching?.refreshLightmap?.(o);
			}
		}
	}
	/** Start preparing the next page that is behind; false when none is */
	_startNext() {
		const order = this._order ?? [], failed = (p) => this.failed.includes(this.manifest.pages[p].file);
		const next = order.find((p) => !this._resident.get(p)?.coef && !failed(p)) ?? order.find((p) => this._resident.get(p)?.ready && !failed(p) && this._behind(this._resident.get(p)));
		if (next === void 0) return false;
		this._preparing = this._prepare(next, this._resident.get(next), this._coef.slice(), this._tint.map((t) => t.slice())).finally(() => {
			this._preparing = null;
		});
		return true;
	}
	/** Every page the plan holds now, drawn whole without waiting for frames: what load() resolves `ready` with (at mount, before the first draw; later the frames draw a band at a time) */
	async _drain() {
		for (let guard = 0; guard < 4096 && !this.removed; guard++) {
			if (this._job) {
				while (this._job && !this._job.job.step());
				if (this._job) this._finish();
				continue;
			}
			if (this._preparing) {
				await this._preparing;
				continue;
			}
			if (!this._startNext()) return;
		}
	}
	/** The time layers kept on the CPU (and read ahead) though their coefficient may be 0 now: those of keysHeld */
	_ahead() {
		const m = this.manifest;
		return new Set(keysHeld(m.keys, timeOfDayOf(this.engine)).flatMap((i) => [`sun.${m.keys[i].id}`, `sky.${m.keys[i].id}`]));
	}
	/** One compressed layer file of page p, from the CPU cache, a read in flight or the host; kept while the page still holds its place
	*  @param {number} p @param {any} r @param {string} name @returns {Promise<ArrayBuffer>} */
	_read(p, r, name) {
		const key = `${p}|${name}`, have = this._bytes.get(key) ?? this._reading.get(key);
		if (have) return Promise.resolve(have);
		const file = `${this.manifest.pages[p].file}.${name}.ktx2`;
		const reading = this.engine.host.fetch(this.dir + file).then(async (res) => {
			if (!res.ok) throw codedError("lightmap-data", `${file}: ${res.statusText || res.status}`);
			const buf = await res.arrayBuffer();
			if (this._resident.get(p) === r && !this.removed) this._bytes.set(key, buf);
			return buf;
		}).finally(() => {
			if (this._reading.get(key) === reading) this._reading.delete(key);
		});
		this._reading.set(key, reading);
		return reading;
	}
	/** Read the layers the coefficients use, decode them and start the draw; the files of layers no longer used are dropped, those of the next key read ahead and kept
	*  @param {number} p @param {any} r @param {number[]} coef @param {number[][]} tint */
	async _prepare(p, r, coef, tint) {
		const m = this.manifest, page = m.pages[p], e = this.engine, ahead = this._ahead();
		try {
			const layers = await Promise.all(m.layers.map(async (name, i) => {
				if (!(coef[i] > 0)) {
					if (!ahead.has(name)) this._bytes.delete(`${p}|${name}`);
					return null;
				}
				return {
					...await decodeLayer(e, await this._read(p, r, name), this.pageSize, this.mip),
					k: tint[i].map((t) => t * coef[i])
				};
			}));
			if (this.removed || this._resident.get(p) !== r) return;
			this._job = {
				p,
				r,
				coef,
				tint,
				job: this.pool.begin(layers.filter(Boolean))
			};
			for (const name of ahead) if (m.layers.includes(name)) this._read(p, r, name).catch(() => {});
		} catch (err) {
			if (this.removed || this._resident.get(p) !== r) return;
			this.failed.push(page.file);
			r.coef = coef;
			warnOnce(coded("lightmap-check", fmt(STRINGS.page, {
				file: page.file,
				why: /** @type {any} */ err?.message ?? String(err),
				n: this._onPage[p].length
			})));
		}
	}
	/** A few meshes per frame, in turns: one that left its baked matrix goes to the probes, one that came back gets its page again. Not every mesh every frame.
	*  A mesh taken out of the scene is let go (the set held it in three lists, so it would never be freed): its page index goes to -1, so put back it is lit by the probes */
	_checkMoved() {
		const list = this._ring, n = Math.min(list.length, Math.max(4, Math.ceil(list.length / MOVE_ROUND))), gone = [];
		for (let i = 0; i < n; i++) {
			const o = list[this._cursor = (this._cursor + 1) % list.length], x = this._entries.get(o);
			let root = o;
			while (root.parent) root = root.parent;
			if (root !== this.engine.scene) {
				gone.push(o);
				continue;
			}
			o.updateWorldMatrix(true, false);
			const same = sameMatrix(o.matrixWorld.elements, x.matrix);
			if (same === !x.moved) continue;
			x.moved = !same;
			const r = this._resident.get(x.page);
			x.st[1] = x.moved || !r?.ready ? -1 : r.slot;
			this.engine.gfx.batching?.refreshLightmap?.(o);
			if (x.moved) {
				this.skipped.push({
					name: x.key,
					why: "moved at runtime"
				});
				warnOnce(coded("lightmap-check", fmt(STRINGS.movedLive, { name: x.key })));
			} else this.skipped = this.skipped.filter((s) => s.name !== x.key || s.why !== "moved at runtime");
		}
		for (const o of new Set(gone)) {
			const x = this._entries.get(o);
			x.st[1] = -1;
			this._entries.delete(o);
			this._ring.splice(this._ring.indexOf(o), 1);
			this._onPage[x.page] = this._onPage[x.page].filter((m) => m !== o);
		}
		if (gone.length) this._cursor = this._ring.length ? this._cursor % this._ring.length : 0;
	}
};
/** fetch + parse; every problem is a coded refusal @param {any} e @param {string} file @param {'json' | 'buffer'} how */
async function read(e, file, how) {
	const res = await e.host.fetch(file).catch((err) => ({
		ok: false,
		statusText: String(err)
	}));
	if (!res.ok) throw codedError("lightmap-data", fmt(STRINGS.fetch, {
		file,
		why: res.statusText || res.status
	}));
	if (how === "buffer") return res.arrayBuffer();
	const text = await res.text();
	try {
		return JSON.parse(text);
	} catch {
		throw codedError("lightmap-data", fmt(STRINGS.json, {
			file,
			head: text.slice(0, 30)
		}));
	}
}
/**
* Mount a baked directory on the scene: manifest and uv1 files are read, every manifest mesh found in the scene by its key gets the unwrapped geometry, the pool as
* material.lightMap and its ST (page -1), then the page files are read in the background (`handle.whenReady`).
* @param {any} e the engine @param {string} dir @param {{ owner?: string, slots?: number }} [opts] @param {any} [level] the gfx.lightmap point
*/
async function load(e, dir, opts, level) {
	const o = readParams("engine.gfx.lightmap.load()", LOAD, opts);
	if (typeof dir !== "string" || !dir) throw codedError("lightmap-data", fmt(STRINGS.arg, { got: String(dir) }));
	const base = dir.endsWith("/") ? dir : dir + "/";
	const manifest = readManifest(await read(e, base + "manifest.json", "json"));
	const files = /* @__PURE__ */ new Map();
	for (const hash of new Set(manifest.meshes.map((x) => x.uv1).filter((h) => h !== "asset"))) files.set(hash, parseUv1(await read(e, `${base}uv1/${hash}.bin`, "buffer")));
	const set = new LightmapSet(e, manifest, base, o.owner, o.slots, level), byKey = sceneMeshes(e.scene);
	const made = /* @__PURE__ */ new Map(), swaps = [];
	try {
		for (const m of manifest.meshes) {
			const mesh = byKey.get(m.key);
			if (!mesh) {
				set.missing.push(m.key);
				continue;
			}
			mesh.updateWorldMatrix(true, false);
			if (!sameMatrix(mesh.matrixWorld.elements, m.matrix)) {
				set.skipped.push({
					name: m.key,
					why: "moved"
				});
				continue;
			}
			if (m.uv1 === "asset") {
				if (!mesh.geometry.attributes.uv1) {
					set.skipped.push({
						name: m.key,
						why: "no uv1 on the geometry"
					});
					continue;
				}
				swaps.push({
					mesh,
					m,
					geometry: null
				});
				continue;
			}
			const u = files.get(m.uv1), src = mesh.geometry;
			if ((layouts.get(src)?.vertices ?? src.attributes.position.count) !== u.vertices) {
				set.missing.push(m.key);
				continue;
			}
			const mk = `${src.uuid}|${m.uv1}`;
			let g = made.get(mk);
			if (!g) {
				const list = gatherList(src, u.from);
				if (!list) {
					set.missing.push(m.key);
					continue;
				}
				g = {
					geometry: relayout(src, list, u.index, u.uv1),
					from: u.from,
					vertices: u.vertices,
					hash: geometryHash(src),
					src
				};
				made.set(mk, g);
			}
			swaps.push({
				mesh,
				m,
				geometry: g
			});
		}
	} catch (err) {
		for (const g of made.values()) g.geometry.dispose();
		set.pool.dispose();
		throw err;
	}
	e._lightmap?.remove();
	for (const g of made.values()) {
		registerHash(g.geometry, g.hash);
		noteLayout(g.geometry, g.vertices, g.from);
	}
	for (const { mesh, m, geometry } of swaps) {
		if (geometry) mesh.geometry = geometry.geometry;
		for (const x of mats(mesh)) {
			x.lightMap = set.texture;
			x.needsUpdate = true;
		}
		set._entries.set(mesh, {
			st: place(mesh, m.st[0], m.st[1], m.st[2]),
			page: m.page,
			key: m.key,
			matrix: m.matrix,
			moved: false
		});
		set._onPage[m.page].push(mesh);
		set._ring.push(mesh);
	}
	for (const { mesh, geometry } of swaps) if (geometry) e.gfx.batching?.refresh(mesh);
	for (const g of made.values()) g.src.dispose();
	e._lightmap = set;
	const shared = [];
	set._fill = sceneVisitor(e.scene, { enter: (o) => {
		if (set._fillUv1(o)) shared.push(o);
	} });
	set._fill.sync();
	set._fillDraw = e.onBeforeDraw(() => {
		set._fill.sync();
		if (shared.length) warnOnce(coded("lightmap-check", fmt(STRINGS.shared, {
			n: shared.length,
			names: names(shared.splice(0).map((o) => o.name || `${o.type} ${o.id}`))
		})));
	});
	const twice = litTwice(e);
	if (set.missing.length) warnOnce(coded("lightmap-check", fmt(STRINGS.missing, {
		n: set.missing.length,
		names: names(set.missing)
	})));
	if (set.skipped.length) warnOnce(coded("lightmap-check", fmt(STRINGS.moved, {
		n: set.skipped.length,
		names: names(set.skipped)
	})));
	if (twice) warnOnce(coded("lightmap-check", twice));
	if (shared.length) warnOnce(coded("lightmap-check", fmt(STRINGS.shared, {
		n: shared.length,
		names: names(shared.splice(0).map((o) => o.name || `${o.type} ${o.id}`))
	})));
	set._refreshStale();
	set._hook = e.onFrame(() => set._frame());
	set._frame();
	set._watch = level?.point.watch(() => {
		if (!set.removed) set._rebuild();
	});
	set.whenReady = set._drain();
	return set;
}
export { LIGHTMAP_LEVELS, POOL_CEILING_MB, keyBlend, load, poolShape };
