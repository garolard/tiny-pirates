import { E as findThing, M as materialInfo, N as nodeTextures, _ as sceneEnvironment, b as pictureChecks, et as mb, h as describeRender, i as track, it as DATA_SLOTS, j as infoLine, nt as textureBytes, o as programCosts, p as describeCompiles, r as keysOf, rt as COLOR_SLOTS, s as ENGINE_PARAMS, tt as shadowMapBytes, u as runsHere, v as sceneFog, y as nameOf } from "./catalogClaims-ZoFMDDV4.js";
import { I as Box3, Is as Vector2, Kr as MathUtils, Ls as Vector3, Yr as Matrix4, io as Raycaster, oi as MeshStandardMaterial, pi as NearestFilter, pn as FloatType, uo as RenderTarget, vn as Frustum } from "./three.core-o2tAhsiZ.js";
import { Ft as parseSchema, Ht as TIME_HOOKS, O as materialPatchSlots, P as isEngineMade, Rt as schemaInfo, Sr as r1, Tn as readPixels, Vt as SKIP_KINDS, Yt as mountPoint, bn as memory, dt as mats, en as GPU_MEMORY, fn as gpuMemoryMB, in as borrowRenderer, on as countedTextureBytes, rn as backendName, ut as lit, yr as cameraFrustum, zn as stats } from "./probes-BYIxXDJ9.js";
import { I as isShown, L as isUnder, V as someLight, r as codedError } from "./layers-BLODwVDe.js";
import { At as NodeMaterial, Nm as vec4, bu as normalWorld, vd as positionWorld } from "./three.tsl-DaFyz3MU.js";
// node_modules/threedog/core/inspect/InspectScene.js
var KINDS$1 = [
	["isMesh", "Mesh"],
	["isPoints", "Points"],
	["isLine", "Line"],
	["isSprite", "Sprite"]
];
var kindOf = (o) => KINDS$1.find(([k]) => o[k])?.[1] ?? null;
var PLANES = [
	"right",
	"left",
	"bottom",
	"top",
	"far",
	"near"
];
var CULLED$1 = /* @__PURE__ */ new Set([
	"outside-frustum",
	"behind-camera",
	"beyond-far",
	"fogged-out"
]);
var NAN_SCAN_MAX = 1e5;
var fmt = (o) => o.name || "(unnamed)";
var why$1 = (code, text, fix, level = "hidden") => ({
	code,
	level,
	text,
	...fix && { fix }
});
/** Path of names from the scene down to o, for telling same-named objects apart */
function pathOf(o) {
	const p = [];
	for (let n = o; n; n = n.parent) p.unshift(n.name || n.type);
	return p.join(" > ");
}
/** NaN / Infinity in a geometry's positions (first NAN_SCAN_MAX vertices), memoized per call */
function badPositions(g, memo) {
	if (memo.has(g)) return memo.get(g);
	const a = g?.attributes?.position;
	let bad = false;
	if (a) for (let i = 0, n = Math.min(a.count, NAN_SCAN_MAX); i < n && !bad; i++) bad = !(Number.isFinite(a.getX(i)) && Number.isFinite(a.getY(i)) && Number.isFinite(a.getZ(i)));
	memo.set(g, bad);
	return bad;
}
/** Why there are no vertices to draw: no positions, count 0, an empty draw range, an InstancedMesh with count 0 */
function emptyReason(o) {
	const g = o.geometry, pos = g?.attributes?.position;
	if (o.isSprite) return null;
	if (!pos || pos.count === 0) return "the geometry has no vertices";
	if (o.isInstancedMesh && o.count === 0) return "InstancedMesh.count is 0 (no instances)";
	const n = g.index ? g.index.count : pos.count, dr = g.drawRange;
	if (!(Math.min(n - dr.start, dr.count) > 0)) return `the draw range leaves nothing to draw (drawRange start ${dr.start}, count ${dr.count}, ${n} available)`;
	return null;
}
/** The materials that are actually drawn: an array is drawn per geometry group, so a material no (non-empty) group points at is never used */
function usedMaterials(o) {
	if (!Array.isArray(o.material)) return [o.material].filter(Boolean);
	const gs = o.geometry?.groups;
	if (!gs?.length) return o.material.filter(Boolean);
	return [...new Set(gs.filter((g) => g.count > 0).map((g) => o.material[g.materialIndex]))].filter(Boolean);
}
/** Reasons from the material(s). An array of materials draws if any one of them does, so it only hides when all of them hide */
function materialReasons(o) {
	const per = usedMaterials(o).map((m) => {
		const r = [], id = `material "${m.name || m.type}"`;
		if (m.visible === false) r.push(why$1("material-hidden", `${id} has visible = false`, "material.visible = true"));
		if (m.opacity === 0 && m.transparent) r.push(why$1("opacity-zero", `${id} is transparent with opacity 0`, "raise material.opacity"));
		else if (m.opacity === 0) r.push(why$1("opacity-zero", `${id} has opacity 0 but transparent is false, so three.js ignores the opacity and draws it opaque (a custom shader may still use it)`, "material.transparent = true to fade it for real", "maybe"));
		if (m.colorWrite === false) r.push(why$1("color-write-off", `${id} has colorWrite = false: it writes depth only, no color`, "material.colorWrite = true"));
		if (m.alphaTest > 1) r.push(why$1("alpha-test", `${id} has alphaTest ${m.alphaTest}: pixels with alpha below it are discarded, which is all of them`, "lower material.alphaTest", "maybe"));
		if (o.isPoints && m.size === 0) r.push(why$1("points-size-zero", "PointsMaterial size is 0", "material.size = 0.1 (or more)"));
		if (m.depthWrite === false) r.push(why$1("depth-write-off", `${id} has depthWrite = false: drawn, but it does not occlude and other transparent objects may paint over it`, "material.depthWrite = true unless this is a deliberate overlay", "maybe"));
		return r;
	});
	const hides = per.filter((r) => r.some((x) => x.level === "hidden")), soft = per.flat().filter((x) => x.level !== "hidden");
	return per.length && hides.length === per.length ? hides[0].concat(soft.filter((x) => !hides[0].includes(x))) : soft;
}
/** The camera's side: where it is, which way it looks, its frustum */
function viewOf(cam) {
	if (!cam) return null;
	cam.updateMatrixWorld();
	const me = cam.matrixWorld.elements;
	return {
		pos: new Vector3().setFromMatrixPosition(cam.matrixWorld),
		fwd: new Vector3(-me[8], -me[9], -me[10]).normalize(),
		frustum: cameraFrustum(cam)
	};
}
/**
* What a zero scale does to this object: 'none' (nothing left to see), 'flat' (flattened to a plane: seen edge-on it is gone), or null. A zero on an axis the
* geometry has no extent on (a plane's z) changes nothing. A surface needs two axes with extent, a line one; points keep their screen size at any scale
*/
function zeroScale(o, type, sc) {
	if (!sc.some((s) => s < 1e-9) || type === "Points") return null;
	if (type === "Sprite") return sc[0] < 1e-9 || sc[1] < 1e-9 ? "none" : null;
	const g = o.geometry;
	if (g && !g.boundingBox && g.attributes?.position) g.computeBoundingBox();
	const size = g?.boundingBox ? g.boundingBox.getSize(new Vector3()) : {
		x: 1,
		y: 1,
		z: 1
	};
	const own = [
		size.x,
		size.y,
		size.z
	];
	if (own.filter((v, i) => v * sc[i] > 1e-9).length < (type === "Line" ? 1 : 2)) return "none";
	return own.some((v, i) => v > 1e-9 && sc[i] < 1e-9) ? "flat" : null;
}
/** Transform and geometry sanity: NaN positions / scales, scale 0, NaN vertices, nothing to draw */
function shapeReasons(o, type, sc, memo) {
	const r = [], me = o.matrixWorld.elements;
	if (![
		o.position.x,
		o.position.y,
		o.position.z
	].every(Number.isFinite)) r.push(why$1("position-nan", "its own position has NaN or Infinity in it", "find the code that sets position (an undefined, a division by zero)"));
	else if (![
		me[12],
		me[13],
		me[14]
	].every(Number.isFinite)) r.push(why$1("position-nan", "its world position is NaN: a transform up the parent chain has NaN or Infinity", "check the positions / scales of its ancestors"));
	if (sc.some((s) => !Number.isFinite(s))) r.push(why$1("scale-zero", "its world scale is NaN or Infinity", "check scale on it and its ancestors"));
	else {
		const z = zeroScale(o, type, sc);
		if (z) r.push(why$1("scale-zero", `its world scale is 0 on at least one axis (${sc.map(r1).join(", ")}): ${z === "none" ? "it flattens to nothing" : "it is flattened to a plane, gone when seen edge-on"}`, `${fmt(o)}.scale.set(1, 1, 1), and check ancestors`, z === "none" ? "hidden" : "maybe"));
	}
	if (type !== "Sprite" && badPositions(o.geometry, memo)) r.push(why$1("geometry-nan", "the geometry has NaN or Infinity in its vertex positions: it cannot be culled or drawn correctly", "fix the generator that wrote the positions (radius 0, division by zero, missing input)"));
	const empty = emptyReason(o);
	if (empty) r.push(why$1("geometry-empty", empty, "check the code that builds the geometry, geometry.setDrawRange, InstancedMesh.count"));
	return r;
}
/** Where it is relative to the camera: behind, beyond far, outside the view, lost in fog. center / radius are in the world */
function viewReasons(o, type, center, radius, view, cam, fog) {
	const r = [], dz = center.clone().sub(view.pos).dot(view.fwd), where = `${r1(dz)} m ahead of the camera`;
	if (Number.isNaN(radius)) r.push(why$1("radius-nan", "its bounding sphere radius is NaN, so frustum culling rejects it", "fix the geometry positions, then geometry.computeBoundingSphere()"));
	else if (radius === 0 && (type === "Mesh" || type === "Line")) r.push(why$1("radius-zero", "its bounding sphere radius is 0: all vertices are at one point, nothing to see", "check the generator (a size or radius of 0)"));
	if (!Number.isFinite(radius)) return r;
	if (o.frustumCulled === false) {} else if (dz < -radius) r.push(why$1("behind-camera", `it is behind the camera (${r1(-dz)} m behind)`, "move the camera or the object; check the camera looks where you think"));
	else if (dz - radius > cam.far) r.push(why$1("beyond-far", `it is beyond camera.far (${r1(dz - radius)} m away, far is ${cam.far})`, "raise camera.far or bring the object closer"));
	else {
		const out = view.frustum.planes.findIndex((p) => p.distanceToPoint(center) < -radius);
		if (out >= 0) r.push(why$1("outside-frustum", `it is outside the view (${PLANES[out]} plane; ${where}). frustumCulled is ${o.frustumCulled}`, "move the camera to face it, or check its position"));
	}
	const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
	if (fog && m0?.fog !== false && (fog.isFogExp2 ? dz - radius > 2.15 / fog.density : dz - radius >= fog.far)) r.push(why$1("fogged-out", `it is fully inside the fog (${where}; ${fog.isFogExp2 ? "density " + fog.density : "fog far " + fog.far})`, "raise fog.far / lower the density, or set material.fog = false", "maybe"));
	return r;
}
/** One object: its reasons (most likely first: switched off, wrong layer, material, transform / geometry, then where it is) and its record */
function checkObject(o, type, ctx) {
	const { view, cam, scene, memo, replays } = ctx, reasons = [], off = [];
	for (let n = o; n; n = n.parent) if (n.visible === false) off.push(n);
	if (off[0] === o) reasons.push(why$1("hidden-self", "its own visible is false", `${fmt(o)}.visible = true`));
	const anc = off.find((n) => n !== o);
	if (anc) reasons.push(why$1("hidden-ancestor", `ancestor "${fmt(anc)}" (${pathOf(anc)}) has visible = false, which hides all its children`, `${fmt(anc)}.visible = true`));
	if (cam && !o.layers.test(cam.layers)) reasons.push(why$1("layers", `layers do not match the camera (object mask ${o.layers.mask}, camera mask ${cam.layers.mask}): the renderer skips it`, "object.layers.enable(n) for a layer the camera sees, or camera.layers.enable(n)"));
	if (replays) {
		for (let n = o.parent; n; n = n.parent) if (n.isBundleGroup) {
			reasons.push(why$1("in-bundle", `inside BundleGroup ${fmt(n)}, which replays what it recorded: a change to its visible, children or castShadow shows after a new recording`, `${fmt(n)}.needsUpdate = true`, "maybe"));
			break;
		}
	}
	reasons.push(...materialReasons(o));
	const me = o.matrixWorld.elements, sc = [
		Math.hypot(me[0], me[1], me[2]),
		Math.hypot(me[4], me[5], me[6]),
		Math.hypot(me[8], me[9], me[10])
	];
	const shape = shapeReasons(o, type, sc, memo);
	reasons.push(...shape);
	let center = new Vector3().setFromMatrixPosition(o.matrixWorld), radius = NaN;
	if (!shape.some((x) => [
		"geometry-nan",
		"position-nan",
		"geometry-empty"
	].includes(x.code))) {
		let bs = o.boundingSphere ?? o.geometry.boundingSphere;
		if (!bs) {
			(o.computeBoundingSphere ? o : o.geometry).computeBoundingSphere();
			bs = o.boundingSphere ?? o.geometry.boundingSphere;
		}
		center = bs.center.clone().applyMatrix4(o.matrixWorld);
		radius = bs.radius * Math.max(...sc);
		if (view) reasons.push(...viewReasons(o, type, center, radius, view, cam, scene.fog));
	}
	const ranked = [...reasons.filter((x) => x.level === "hidden"), ...reasons.filter((x) => x.level !== "hidden")], mats = (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean);
	const drawn = !ranked.some((x) => x.level === "hidden");
	return {
		name: o.name || null,
		type,
		path: pathOf(o),
		id: o.id,
		position: {
			x: r1(center.x),
			y: r1(center.y),
			z: r1(center.z)
		},
		radius: Number.isFinite(radius) ? r1(radius) : null,
		material: mats.length ? {
			type: mats.map((m) => m.type).join("+"),
			purpose: mats[0].userData?.purpose ?? o.userData?.purpose ?? null,
			info: mats.map((m) => materialInfo(m, o))
		} : null,
		visible: o.visible,
		drawn,
		...ranked.length && { reasons: ranked }
	};
}
/** Text of one listed object: a line, the reasons that hide it, then the "maybe" ones */
function lineOf(x) {
	const hard = (x.reasons ?? []).filter((r) => r.level === "hidden"), soft = (x.reasons ?? []).filter((r) => r.level === "maybe");
	return `${x.drawn ? "✓" : "✗"} ${x.name ?? "(unnamed)"} [${x.type}] (${x.position.x}, ${x.position.y}, ${x.position.z}) r=${x.radius ?? "?"}${x.material ? ` · ${x.material.type}${x.material.purpose ? "/" + x.material.purpose : ""}` : ""}` + (x.material?.info ? "\n    material: " + x.material.info.map(infoLine).join("\n    material: ") : "") + (hard.length ? "\n    " + hard.map((r) => r.text).join("\n    ") : "") + (soft.length ? `\n    maybe: ${soft.map((r) => r.text).join(" · ")}` : "");
}
/** What every object check reads once per walk; brings the world matrices up to date first @param {any} e */
function checkContext(e) {
	e.scene.updateMatrixWorld();
	return {
		scene: e.scene,
		cam: e.camera,
		view: viewOf(e.camera),
		memo: /* @__PURE__ */ new Map(),
		replays: !!e.renderer?.backend?.beginBundle
	};
}
/**
* The drawable objects under root (root included), each checked as inspectScene checks it: one rule for "drawn", shared with engine.dev.inspect.seen (InspectSeen.js)
* @param {any} e @param {THREE.Object3D} root @returns {any[]} records with { name, path, drawn, reasons? } and the rest of an inspectScene item
*/
function drawChecks(e, root) {
	const ctx = checkContext(e), out = [];
	root.traverse((o) => {
		const type = kindOf(o);
		if (type) out.push(checkObject(o, type, ctx));
	});
	return out;
}
/**
* Check every Mesh / Points / Line / Sprite in the scene. Not drawn (as far as these checks can tell) means at least one reason of level 'hidden';
* level 'maybe' reasons are things that may explain a missing or odd look but do not by themselves stop drawing.
* @param {any} e engine
* @param {{ hidden?: boolean, limit?: number }} [opts] hidden: list only objects that are not drawn; limit: how many to list (default 40; counts cover all)
*/
function inspectScene(e, { hidden = false, limit = 40 } = {}) {
	const scene = e.scene, cam = e.camera, ctx = checkContext(e);
	const items = [], counts = {
		total: 0,
		drawn: 0,
		notDrawn: 0,
		byType: {}
	};
	scene.traverse((o) => {
		const type = kindOf(o);
		if (!type) return;
		const item = checkObject(o, type, ctx);
		counts.total++;
		counts.byType[type] = (counts.byType[type] ?? 0) + 1;
		counts[item.drawn ? "drawn" : "notDrawn"]++;
		if (!(hidden && item.drawn)) items.push(item);
	});
	const culledOnly = (x) => !x.drawn && (x.reasons ?? []).filter((r) => r.level === "hidden").every((r) => CULLED$1.has(r.code));
	items.sort((a, b) => a.drawn - b.drawn || culledOnly(a) - culledOnly(b));
	const byReason = {};
	for (const x of items) if (!x.drawn) {
		const c = x.reasons?.find((r) => r.level === "hidden")?.code ?? "unknown";
		byReason[c] = (byReason[c] ?? 0) + 1;
	}
	counts.byReason = byReason;
	const shown = items.slice(0, limit), cp = ctx.view?.pos, types = Object.entries(counts.byType).map(([k, v]) => `${k} ${v}`).join(", ") || "none";
	const head = `Scene: ${counts.total} drawable objects (${types}), ${counts.drawn} drawn, ${counts.notDrawn} not drawn` + (cp ? ` · camera at (${r1(cp.x)}, ${r1(cp.y)}, ${r1(cp.z)}), far ${cam.far}` : " · no camera");
	const reasonLine = counts.notDrawn ? "Not drawn because: " + Object.entries(byReason).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ") + (Object.keys(byReason).every((k) => CULLED$1.has(k)) ? " (all ordinary view culling)" : "") : null;
	const render = describeRender(e)?.text.split("\n").find((l) => l.startsWith("renderer:"));
	const text = [
		head,
		reasonLine,
		render,
		...shown.map(lineOf),
		items.length > shown.length ? `… ${items.length - shown.length} more (limit ${limit}; pass a bigger limit)` : null,
		"Checks what three.js would do (visible flags, layers, material flags, transform / geometry validity, frustum, fog). It cannot see shader output or something drawn over it."
	].filter(Boolean).join("\n");
	return {
		camera: cam ? {
			position: {
				x: r1(cp.x),
				y: r1(cp.y),
				z: r1(cp.z)
			},
			near: cam.near,
			far: cam.far
		} : null,
		counts,
		items: shown,
		truncated: items.length - shown.length,
		render: render ?? null,
		text
	};
}
// node_modules/threedog/core/inspect/InspectSeen.js
var GRID = 10;
var LIGHT_GRID = 4;
var CULLED = /* @__PURE__ */ new Set([
	"outside-frustum",
	"behind-camera",
	"beyond-far",
	"fogged-out"
]);
var DIRECT = (o) => o.isDirectionalLight || o.isPointLight || o.isSpotLight || o.isRectAreaLight;
var share = (n, of) => of > 0 ? Math.round(n / of * 100) / 100 : 0;
var pct$1 = (v) => `${Math.round(v * 1e3) / 10}%`;
var why = (code, text, fix) => ({
	code,
	text,
	fix
});
/** [fact, why][] -> [facts[], why][]: facts with the same code, text and fix grouped, in the order of their first fact */
var causes = (entries) => {
	const by = /* @__PURE__ */ new Map();
	for (const [k, w] of entries) {
		const id = `${w.code}\0${w.text}\0${w.fix}`;
		if (by.has(id)) by.get(id)[0].push(k);
		else by.set(id, [[k], w]);
	}
	return [...by.values()];
};
/** Drawn as three draws it (visible up the chain, a layer the camera sees, a material that is drawn): the only parts a ray may meet */
var drawnPart = (o, cam) => o.layers.test(cam.layers) && isShown(o) && mats(o).some((m) => m && m.visible !== false);
/** A surface that hides what is behind it: a drawn mesh or sprite whose material writes opaque color (see-through glass, lines and points do not cover) */
var covers = (o, cam) => (o.isMesh || o.isSprite) && drawnPart(o, cam) && mats(o).some((m) => m && m.colorWrite !== false && !(m.transparent && m.opacity < 1));
/** Drawn into the shadow map: three draws castShadow meshes that are shown, whatever layer the main camera sees */
var caster = (o) => o.isMesh && o.castShadow && isShown(o) && mats(o).some((m) => m && m.visible !== false);
/** Every hit along the ray on shown objects, nearest first: three's intersectObject minus the hidden ones, which can neither cover nor be met */
function hitsOf(rc, scene) {
	const out = [];
	scene.traverseVisible((o) => {
		if (o.layers.test(rc.layers)) o.raycast(rc, out);
	});
	return out.sort((a, b) => a.distance - b.distance);
}
/** The object a target names: an Object3D as is, else a thing id (engine.thing) or an object name in the scene */
function rootOf(e, target) {
	if (target?.isObject3D) return target;
	if (typeof target !== "string") return null;
	return e._things.live(target) ?? e.scene.getObjectByName(target) ?? findThing(e, target)?.object ?? null;
}
/**
* The target's box on the screen in NDC, clipped to the screen, or null when none of it is in front of the camera. A box that reaches behind the
* camera plane cannot be projected as a rectangle: the whole screen is sampled then (the estimate stays right, only coarser)
*/
function screenRect(box, cam, frustum) {
	if (box.isEmpty() || !frustum.intersectsBox(box)) return null;
	const v = new Vector3(), r = {
		x0: 1,
		x1: -1,
		y0: 1,
		y1: -1
	};
	for (let i = 0; i < 8; i++) {
		v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
		if (cam.isPerspectiveCamera && v.clone().applyMatrix4(cam.matrixWorldInverse).z > -cam.near) return {
			x0: -1,
			x1: 1,
			y0: -1,
			y1: 1
		};
		v.project(cam);
		r.x0 = Math.min(r.x0, v.x);
		r.x1 = Math.max(r.x1, v.x);
		r.y0 = Math.min(r.y0, v.y);
		r.y1 = Math.max(r.y1, v.y);
	}
	r.x0 = Math.max(r.x0, -1);
	r.x1 = Math.min(r.x1, 1);
	r.y0 = Math.max(r.y0, -1);
	r.y1 = Math.min(r.y1, 1);
	return r.x1 > r.x0 && r.y1 > r.y0 ? r : null;
}
/** Camera rays over the target's screen rectangle: how much of the screen it covers and how much of it is the first opaque thing a ray meets */
function cameraSamples(e, root, box, cam, frustum) {
	const rect = screenRect(box, cam, frustum), out = {
		onTarget: 0,
		first: 0,
		rectShare: 0,
		coveredBy: /* @__PURE__ */ new Map()
	};
	if (!rect) return out;
	out.rectShare = (rect.x1 - rect.x0) * (rect.y1 - rect.y0) / 4;
	const rc = new Raycaster(), ndc = new Vector2();
	rc.layers.mask = cam.layers.mask;
	for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
		rc.setFromCamera(ndc.set(rect.x0 + (i + .5) / GRID * (rect.x1 - rect.x0), rect.y0 + (j + .5) / GRID * (rect.y1 - rect.y0)), cam);
		rc.near = cam.near;
		rc.far = cam.far;
		const hits = hitsOf(rc, e.scene), mine = (h) => isUnder(h.object, root) && drawnPart(h.object, cam);
		if (!hits.some(mine)) continue;
		out.onTarget++;
		const front = hits.find((h) => mine(h) || covers(h.object, cam));
		if (mine(front)) out.first++;
		else out.coveredBy.set(front.object, (out.coveredBy.get(front.object) ?? 0) + 1);
	}
	return out;
}
/** Where the light's shadow map reaches: a point test against its shadow camera. Cascades (a shadow node with cascade lights) fit their maps to the view each frame: no
*  fixed range to test. Any other node (the engine's edge fade, a kept cache) still draws the one map of the light's own shadow camera, so that box is the range */
function shadowRange(e, light) {
	const s = light.shadow;
	if (s.shadowNode?.lights || light.isDirectionalLight && e.quality?.levers?.rtShadow) return () => true;
	if (light.isPointLight) {
		const at = light.getWorldPosition(new Vector3());
		return (p) => p.distanceTo(at) <= s.camera.far;
	}
	s.updateMatrices(light);
	const f = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(s.camera.projectionMatrix, s.camera.matrixWorldInverse), s.camera.coordinateSystem, s.camera.reversedDepth);
	return (p) => f.containsPoint(p);
}
/**
* Rays from one light through points of the target's box. reach: rays where the target is the first shadow caster (or the target itself) on the way;
* cast / landed: rays where the target casts, and where that shadow falls on a surface that shows it. blocked / misses: who stood in front, and why a
* cast shadow did not land
*/
function lightRays(e, light, root, box, cam, shadows) {
	const at = light.getWorldPosition(new Vector3()), out = {
		onTarget: 0,
		reach: 0,
		cast: 0,
		landed: 0,
		blocked: /* @__PURE__ */ new Map(),
		misses: /* @__PURE__ */ new Map()
	};
	const inRange = shadows ? shadowRange(e, light) : null, rc = new Raycaster(), size = box.getSize(new Vector3()), p = new Vector3();
	const sunDir = light.isDirectionalLight ? light.target.getWorldPosition(new Vector3()).sub(at).normalize() : null;
	rc.layers.enableAll();
	rc.camera = cam;
	const miss = (k, w) => out.misses.set(k, {
		n: (out.misses.get(k)?.n ?? 0) + 1,
		w
	});
	for (let i = 0; i < LIGHT_GRID ** 3; i++) {
		p.set((i % LIGHT_GRID + .5) / LIGHT_GRID, (Math.floor(i / LIGHT_GRID) % LIGHT_GRID + .5) / LIGHT_GRID, (Math.floor(i / LIGHT_GRID ** 2) + .5) / LIGHT_GRID).multiply(size).add(box.min);
		if (sunDir) rc.set(p.clone().addScaledVector(sunDir, -p.clone().sub(at).dot(sunDir)), sunDir);
		else rc.set(at, p.clone().sub(at).normalize());
		const hits = hitsOf(rc, e.scene), mine = (h) => isUnder(h.object, root) && drawnPart(h.object, cam);
		const k = hits.findIndex(mine);
		if (k < 0) continue;
		out.onTarget++;
		if (!shadows) {
			out.reach++;
			continue;
		}
		const front = hits.find((h) => mine(h) || caster(h.object));
		if (!mine(front)) {
			out.blocked.set(front.object, (out.blocked.get(front.object) ?? 0) + 1);
			continue;
		}
		out.reach++;
		if (!caster(front.object)) continue;
		out.cast++;
		const rec = hits.slice(k + 1).find((h) => !isUnder(h.object, root) && h.object.isMesh && drawnPart(h.object, cam));
		const on = rec && `"${nameOf(rec.object)}"`;
		if (!rec) miss("none", why("seen-shadow-no-receiver", "it falls on nothing (no surface behind it, away from the light)", "put a surface under it, or expect no shadow there"));
		else if (!rec.object.receiveShadow) miss("off:" + rec.object.id, why("seen-receiver-off", `it falls on ${on}, which has receiveShadow = false`, `${nameOf(rec.object)}.receiveShadow = true`));
		else if (!mats(rec.object).some(lit)) miss("unlit:" + rec.object.id, why("seen-receiver-unlit", `it falls on ${on}, whose material takes no light (an unlit material shows no shadow)`, `give ${on} a lit material (MeshStandardMaterial, MeshLambertMaterial)`));
		else if (!inRange(front.point) || !inRange(rec.point)) miss("range", why("seen-shadow-out-of-range", `it is outside the shadow camera of "${nameOf(light)}"`, `widen ${nameOf(light)}.shadow.camera (left / right / top / bottom / near / far), or use cascades (recipe 23)`));
		else out.landed++;
	}
	return out;
}
/** The most frequent entry of a count map: [key, n] */
var most = (m) => [...m].sort((a, b) => (b[1].n ?? b[1]) - (a[1].n ?? a[1]))[0];
/** lit, lights, shadow and their reasons */
function lightFacts(e, root, box, cam, parts, whyOf) {
	const shadowsOn = !!e.renderer?.shadowMap?.enabled, litMat = parts.some((o) => mats(o).some(lit));
	const casts = parts.some(caster), lights = {}, center = box.getCenter(new Vector3()), radius = box.getSize(new Vector3()).length() / 2;
	let lit$1 = 0, best = null, outOfReach = null, blocker = null;
	const shadowLights = [];
	e.scene.traverse((o) => {
		if (!o.isLight || o.isLightProbeGrid) return;
		const on = isShown(o) && o.layers.test(cam.layers) && o.intensity > 0 && !(o.color && o.color.r + o.color.g + o.color.b === 0);
		let reach = 0, note = null;
		if (!on) note = why("seen-light-off", `light "${nameOf(o)}" is off (hidden, on a layer the camera does not see, intensity 0 or black)`, `turn "${nameOf(o)}" on: visible = true, intensity > 0`);
		else if (!litMat) note = null;
		else if (!DIRECT(o)) reach = 1;
		else {
			const at = o.getWorldPosition(new Vector3()), d = box.distanceToPoint(at);
			if ((o.isPointLight || o.isSpotLight) && o.distance > 0 && d >= o.distance) note = why("seen-light-out-of-range", `"${nameOf(o)}" reaches ${r1(o.distance)} m, the target is ${r1(d)} m away`, `raise ${nameOf(o)}.distance or move it closer`);
			else if (o.isSpotLight) {
				const axis = o.target.getWorldPosition(new Vector3()).sub(at).normalize(), to = center.clone().sub(at), dist = to.length();
				const off = Math.acos(Math.min(1, Math.max(-1, axis.dot(to.normalize())))) - (dist > radius ? Math.asin(radius / dist) : Math.PI);
				if (off > o.angle) note = why("seen-light-outside-cone", `the target is outside the cone of "${nameOf(o)}" (${r1(MathUtils.radToDeg(off))}° off its edge)`, `aim ${nameOf(o)}.target at it or widen ${nameOf(o)}.angle`);
			}
			if (!note) {
				const shadows = shadowsOn && o.castShadow && !o.isRectAreaLight, rays = lightRays(e, o, root, box, cam, shadows);
				reach = share(rays.reach, rays.onTarget);
				if (reach < 1 && rays.blocked.size) {
					const [b] = most(rays.blocked);
					note = why("seen-light-blocked", `"${nameOf(o)}" is blocked on ${pct$1(1 - reach)} of its rays by "${nameOf(b)}", which casts a shadow over the target`, `move "${nameOf(b)}" or the target, or set ${nameOf(b)}.castShadow = false`);
					blocker ??= note;
				}
				if (shadows && o.shadow.intensity !== 0) shadowLights.push({
					o,
					rays
				});
			}
			if (note && note.code !== "seen-light-blocked") outOfReach ??= note;
			if (reach > 0) lit$1++;
		}
		if (o.name) {
			lights[o.name] = Math.max(lights[o.name] ?? 0, reach);
			if (reach < 1 && note) whyOf["lights." + o.name] = note;
		}
	});
	if (!litMat) whyOf.lit = why("seen-unlit-material", "no drawn part of it has a material that takes light (MeshBasicMaterial, an unlit node material)", "use a lit material (MeshStandardMaterial, MeshLambertMaterial) where light should show");
	else if (lit$1 === 0) whyOf.lit = blocker ?? outOfReach ?? why("seen-no-light", "no direct light (directional, point, spot, rect area) is on in the scene", "add a light, or turn one on");
	for (const s of shadowLights) if (s.rays.cast && (!best || s.rays.landed / s.rays.cast > best.landed / best.cast)) best = s.rays;
	const shadow = best ? share(best.landed, best.cast) : 0;
	if (!shadowsOn) whyOf.shadow = why("seen-shadows-off", "the renderer draws no shadows (renderer.shadowMap.enabled is false)", "engine.gfx.shadows.enabled = true");
	else if (!casts) whyOf.shadow = why("seen-caster-off", "no drawn mesh of it has castShadow = true", `target.traverse(o => { if (o.isMesh) o.castShadow = true })`);
	else if (!shadowLights.length) whyOf.shadow = why("seen-no-shadow-light", "no light that reaches it draws a shadow map (castShadow on a visible light with intensity > 0 and shadow.intensity > 0)", "light.castShadow = true on the sun or the lamp meant to cast it");
	else if (!best) whyOf.shadow = blocker ?? why("seen-shadow-no-ray", "no light ray met a shadow-casting part of it", "check castShadow on the parts that should cast");
	else if (shadow < 1) {
		const [, { w }] = most(best.misses);
		whyOf.shadow = {
			...w,
			text: `${pct$1(1 - shadow)} of the shadow it casts does not show: ${w.text}`
		};
	}
	return {
		lit: lit$1,
		lights,
		shadow
	};
}
/**
* Picture facts about one object, without pixels: whether three draws it, how much of the screen it covers, how much of it nothing covers,
* which lights reach it, whether its shadow lands on a surface that shows it. Each fact under 1 / false carries why.<fact>: { code, text, fix }.
* @param {any} e engine @param {string | THREE.Object3D} target a thing id, an object name or an Object3D in engine.scene
*/
function inspectSeen(e, target) {
	const cam = e.camera, root = rootOf(e, target), label = typeof target === "string" ? target : target?.name || target?.type || String(target);
	const whyOf = {};
	const facts = {
		target: label,
		found: false,
		drawn: false,
		inView: false,
		screen: 0,
		visible: 0,
		lit: 0,
		lights: {},
		shadow: 0,
		why: whyOf,
		text: ""
	};
	if (!root || !isUnder(root, e.scene)) {
		const w = why("seen-not-found", `${label} is ${root ? "not in engine.scene" : "no thing id or object name in the scene"}`, "pass a thing id, an object name (object.name) or an Object3D added to the scene; threedog inspect scene lists names");
		for (const k of [
			"found",
			"drawn",
			"inView",
			"screen",
			"visible",
			"lit",
			"shadow"
		]) whyOf[k] = w;
		facts.text = `✗ ${label}: ${w.text} [${w.code}]`;
		return facts;
	}
	facts.found = true;
	const items = drawChecks(e, root);
	facts.drawn = items.filter((i) => i.drawn).length > 0;
	if (!facts.drawn) {
		const rs = items.flatMap((i) => (i.reasons ?? []).filter((x) => x.level === "hidden").map((x) => ({
			...x,
			on: i.name ?? i.type
		})));
		const r = rs.find((x) => !CULLED.has(x.code)) ?? rs[0];
		whyOf.drawn = r ? why(r.code, `"${r.on}": ${r.text}`, r.fix) : why("seen-nothing-drawable", "it holds no Mesh, Points, Line or Sprite", "add a mesh under it");
	}
	const frustum = cameraFrustum(cam), box = new Box3().setFromObject(root);
	facts.inView = !box.isEmpty() && frustum.intersectsBox(box);
	const cs = cameraSamples(e, root, box, cam, frustum), dist = r1(box.isEmpty() ? 0 : box.distanceToPoint(cam.getWorldPosition(new Vector3())));
	facts.screen = Math.round(cs.rectShare * (cs.onTarget / GRID ** 2) * 1e3) / 1e3;
	facts.visible = share(cs.first, cs.onTarget);
	const offView = items.flatMap((i) => i.reasons ?? []).find((x) => CULLED.has(x.code));
	if (!facts.inView) whyOf.inView = whyOf.screen = whyOf.visible = offView ? why(offView.code, offView.text, offView.fix) : why("seen-off-screen", "its box is outside the camera view", "move the camera to face it, or check its position");
	else if (!cs.onTarget) whyOf.screen = whyOf.visible = facts.drawn ? why("seen-not-hit", `in the view but no camera ray met a drawn surface of it (${dist} m away): too thin or too far for ${GRID}x${GRID} rays over its box`, "move the camera closer; drawn says whether three draws it") : whyOf.drawn;
	else {
		whyOf.screen = why("seen-screen", `covers ${pct$1(facts.screen)} of the screen, ${dist} m from the camera`, "move the camera closer, narrow camera.fov, or scale it");
		if (facts.visible < 1) {
			const [o, n] = most(cs.coveredBy);
			whyOf.visible = why("seen-covered", `covered on ${pct$1(1 - facts.visible)} of its on-screen samples, most by "${nameOf(o)}" (${n} of ${cs.onTarget})`, `move the camera or the target, or hide "${nameOf(o)}"; threedog explain thing ${o.name || o.id}`);
		}
	}
	const parts = [];
	root.traverse((o) => {
		if (o.isMesh && drawnPart(o, cam)) parts.push(o);
	});
	Object.assign(facts, parts.length && !box.isEmpty() ? lightFacts(e, root, box, cam, parts, whyOf) : {});
	if (!parts.length) whyOf.lit = whyOf.shadow = whyOf.drawn ?? why("seen-nothing-drawable", "it has no drawn mesh to light or to cast a shadow", "add a mesh under it");
	const mark = (ok, s) => `${ok ? "✓" : "✗"} ${s}`;
	facts.text = [`${label}: ${mark(facts.drawn, "drawn")} · ${mark(facts.inView, "in view")} · screen ${pct$1(facts.screen)} · visible ${pct$1(facts.visible)} · lit by ${facts.lit} · shadow ${pct$1(facts.shadow)}`, ...causes(Object.entries(whyOf).filter(([k]) => k !== "screen")).map(([ks, w]) => `  ${ks.join(", ")}: ${w.text} [${w.code}] Fix: ${w.fix}`)].join("\n");
	return facts;
}
// node_modules/threedog/core/inspect/ceilingBlotch.js
/** Luminance (Rec. 709) of a linear RGBA frame from component i on; inspect gi uses it too @param {ArrayLike<number>} a @param {number} i */
var lum = (a, i) => .2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2];
/** The fit's radius on the ceiling, metres: a fixed length (not the probe spacing or the quality tier: the same measure for every tier), under the 0.45 m a probe cell's kink repeats at */
var BLOTCH_H = .3;
var MIN_NEIGHBOURS = 12;
/** The 6x6 normal equations by Gaussian elimination (partial pivoting); returns the constant a (the fit's value at this pixel), NaN when degenerate (neighbours on a line) */
function fitAtCentre(A, b) {
	const M = A.map((r, i) => [...r, b[i]]);
	for (let c = 0; c < 6; c++) {
		let p = c;
		for (let r = c + 1; r < 6; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
		[M[c], M[p]] = [M[p], M[c]];
		if (Math.abs(M[c][c]) < 1e-9) return NaN;
		for (let r = 0; r < 6; r++) if (r !== c) {
			const f = M[r][c] / M[c][c];
			for (let k = c; k <= 6; k++) M[r][k] -= f * M[c][k];
		}
	}
	return M[0][6] / M[0][0];
}
/**
* @param {ArrayLike<number>} img @param {ArrayLike<number>} N @param {ArrayLike<number>} P @param {number} W @param {number} H @param {number} [step] measure every step-th pixel
*   each way (default 1); a fine frame (4 cm pixels) does not need every pixel as a centre, and the neighbours are thinned to about 13 x 13 per fit the same way (cost)
* @returns {{ value: number, pixels: number, rejected: number, coverage: number }} value = the mean residual over the `pixels` measured ceiling pixels (NaN when none);
*   rejected = ceiling pixels not measured (a pixel footprint over BLOTCH_H / 2, or too few neighbours); coverage = pixels / (pixels + rejected)
*/
function ceilingBlotch(img, N, P, W, H, step = 1) {
	let sum = 0, count = 0, rejected = 0;
	const h = BLOTCH_H;
	/** Pixel k is on pixel i's plane: drawn, facing down no more than 0.05 above i, at i's height within 0.05 m */
	const samePlane = (i, k) => N[k + 3] >= .5 && N[k + 1] <= .95 * N[i + 1] + .05 && Math.abs(P[k + 1] - P[i + 1]) <= .05;
	/** World distance from pixel i to the pixel at (x, y), -1 when that one is not on i's plane */
	const stepTo = (i, x, y) => {
		if (x < 0 || y < 0 || x >= W || y >= H) return -1;
		const k = (y * W + x) * 4;
		if (!samePlane(i, k)) return -1;
		return Math.hypot(P[k] - P[i], P[k + 2] - P[i + 2]);
	};
	for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
		const i = (y * W + x) * 4;
		if (N[i + 3] < .5 || N[i + 1] > -.7) continue;
		let sx = stepTo(i, x + 1, y), sy = stepTo(i, x, y + 1);
		if (sx < 0) sx = stepTo(i, x - 1, y);
		if (sy < 0) sy = stepTo(i, x, y - 1);
		if (sx < 0 || sy < 0 || Math.max(sx, sy) > h / 2) {
			rejected++;
			continue;
		}
		const rx = Math.ceil(h / Math.max(sx, 1e-4)), ry = Math.ceil(h / Math.max(sy, 1e-4));
		const qx = Math.ceil(rx / 6), qy = Math.ceil(ry / 6);
		const A = Array.from({ length: 6 }, () => [
			0,
			0,
			0,
			0,
			0,
			0
		]), b = [
			0,
			0,
			0,
			0,
			0,
			0
		];
		let s = 0, n = 0;
		for (let yy = Math.max(0, y - ry); yy <= Math.min(H - 1, y + ry); yy += qy) for (let xx = Math.max(0, x - rx); xx <= Math.min(W - 1, x + rx); xx += qx) {
			const k = (yy * W + xx) * 4;
			if (!samePlane(i, k)) continue;
			const u = (P[k] - P[i]) / h, v = (P[k + 2] - P[i + 2]) / h;
			if (u * u + v * v > 1) continue;
			const l = lum(img, k), q = [
				1,
				u,
				v,
				u * u,
				u * v,
				v * v
			];
			for (let a = 0; a < 6; a++) {
				b[a] += q[a] * l;
				for (let d = 0; d < 6; d++) A[a][d] += q[a] * q[d];
			}
			s += l;
			n++;
		}
		if (n < MIN_NEIGHBOURS || s <= 0) {
			rejected++;
			continue;
		}
		const fit = fitAtCentre(A, b);
		if (!Number.isFinite(fit)) {
			rejected++;
			continue;
		}
		sum += Math.abs(lum(img, i) - fit) / (s / n);
		count++;
	}
	return {
		value: count ? sum / count : NaN,
		pixels: count,
		rejected,
		coverage: count + rejected ? count / (count + rejected) : 0
	};
}
// node_modules/threedog/core/inspect/wallFoot.js
var HEIGHTS = [
	.5,
	1,
	1.5
];
var PLANE_TOL = .02;
var FACING = .99;
var HEIGHT_TOL = .15;
var MIN_PAIRS = 8;
/** The projection of a world point to frame pixel coordinates (x right, y down from the top row), null off screen or behind the camera
*  @param {THREE.Camera} cam its matrices up to date @param {number} W @param {number} H @returns {(p: THREE.Vector3) => [number, number] | null} */
function pixelProjector(cam, W, H) {
	const v = new Vector3();
	return (p) => {
		v.copy(p).project(cam);
		if (!(Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z >= -1 && v.z <= 1)) return null;
		return [Math.min(W - 1, Math.floor((v.x + 1) / 2 * W)), Math.min(H - 1, Math.floor((1 - v.y) / 2 * H))];
	};
}
/**
* @param {ArrayLike<number>} N @param {ArrayLike<number>} P W x H RGBA float frames (world normal, world position; N alpha < 0.5 = nothing drawn)
* @param {number[]} feet float offsets (pixel index * 4) of the wall-foot samples @param {(p: THREE.Vector3) => [number, number] | null} toPixel @param {number} W
* @returns {[number, number][]} pairs of [foot offset, same-wall offset above it]
*/
function wallFootPairs(N, P, feet, toPixel, W) {
	const pairs = [], p = new Vector3(), q = new Vector3(), n = new Vector3();
	for (const i of feet) {
		p.set(P[i], P[i + 1], P[i + 2]);
		n.set(N[i], N[i + 1], N[i + 2]);
		for (const d of HEIGHTS) {
			q.copy(p);
			q.y += d;
			const px = toPixel(q);
			if (!px) continue;
			const k = (px[1] * W + px[0]) * 4;
			if (N[k + 3] < .5) continue;
			const off = (P[k] - p.x) * n.x + (P[k + 1] - p.y) * n.y + (P[k + 2] - p.z) * n.z, facing = N[k] * n.x + N[k + 1] * n.y + N[k + 2] * n.z;
			if (Math.abs(off) < PLANE_TOL && facing > FACING && Math.abs(P[k + 1] - q.y) < HEIGHT_TOL) pairs.push([i, k]);
		}
	}
	return pairs;
}
/** The foot / above brightness ratio of each pair in one frame: its median, 90th percentile and number of pairs; null with fewer than MIN_PAIRS pairs (too few to say)
*  @param {ArrayLike<number>} img RGBA float frame, linear radiance @param {[number, number][]} pairs @returns {{ median: number, p90: number, pairs: number } | null} */
function wallFootRatio(img, pairs) {
	const r = [];
	for (const [i, k] of pairs) {
		const a = lum(img, i), b = lum(img, k);
		if (b > 1e-6 && Number.isFinite(a / b)) r.push(a / b);
	}
	if (r.length < MIN_PAIRS) return null;
	r.sort((a, b) => a - b);
	return {
		median: r[Math.floor(r.length / 2)],
		p90: r[Math.min(r.length - 1, Math.floor(.9 * r.length))],
		pairs: r.length
	};
}
// node_modules/threedog/core/inspect/InspectGi.js
var W = 384;
var H = 216;
var STRIDE = 8;
var UNCOVERED = .25;
var pct = (xs, p) => {
	if (!xs.length) return NaN;
	const s = [...xs].sort((a, b) => a - b);
	return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
var r2 = (x) => Number.isFinite(x) ? Math.round(x * 100) / 100 : null;
var foot = (f) => f ? {
	median: r2(f.median),
	p90: r2(f.p90),
	pairs: f.pairs
} : null;
var r3 = (x) => Number.isFinite(x) ? Math.round(x * 1e3) / 1e3 : null;
/** @param {any} e @returns {Promise<{ ok: boolean, text: string, data: any }>} */
async function inspectGi(e) {
	const r = e.renderer, scene = e.scene, cam = e.camera;
	if (!r) return {
		ok: false,
		text: "✗ gi: no renderer (headless without a canvas)",
		data: null
	};
	const sync = e.gfx.gi.windowSync();
	if (!sync.synced) return {
		ok: false,
		text: `✗ gi: not measured, ${sync.why}`,
		data: { notSynced: sync.why }
	};
	const rt = new RenderTarget(W, H, {
		type: FloatType,
		minFilter: NearestFilter,
		magFilter: NearestFilter,
		generateMipmaps: false
	});
	const clay = new MeshStandardMaterial({
		color: 0xb3b3b3,
		roughness: 1,
		metalness: 0
	});
	const nrm = new NodeMaterial();
	nrm.outputNode = vec4(normalWorld, 1);
	const pos = new NodeMaterial();
	pos.outputNode = vec4(positionWorld, 1);
	const lights = e.gfx.gi?.lights() ?? [];
	const shot = async (mat, hide) => {
		for (const l of hide) l.visible = false;
		try {
			borrowRenderer(r, () => {
				scene.background = null;
				scene.backgroundNode = null;
				scene.fog = null;
				scene.fogNode = null;
				scene.overrideMaterial = mat;
				r.toneMapping = 0;
				r.setMRT(null);
				r.setClearColor(0, 0);
				r.autoClear = true;
				r.setRenderTarget(rt);
				r.render(scene, cam);
			}, {
				scene,
				camera: cam
			});
		} finally {
			for (const l of hide) l.visible = true;
		}
		return (await readPixels(r, rt)).data;
	};
	const direct = [];
	scene.traverseVisible((o) => {
		const l = o;
		if (l.isLight && !l.isAmbientLight && !l.isHemisphereLight && !l.isLightProbe && !lights.includes(l)) direct.push(l);
	});
	let A, B, N, P, IA, IB;
	try {
		cam.updateMatrixWorld();
		A = await shot(clay, []);
		B = lights.length ? await shot(clay, lights) : A;
		N = await shot(nrm, []);
		P = await shot(pos, []);
		IA = direct.length ? await shot(clay, direct) : A;
		IB = direct.length ? lights.length ? await shot(clay, [...direct, ...lights]) : IA : B;
	} finally {
		rt.dispose();
		clay.dispose();
		nrm.dispose();
		pos.dispose();
	}
	const meshes = [];
	scene.traverseVisible((o) => {
		const m = o;
		if (m.isMesh && !m.isSkinnedMesh && ![].concat(m.material).some((x) => x?.transparent || x?.transmission > 0)) meshes.push(m);
	});
	const rc = new Raycaster(), o = new Vector3(), up = new Vector3(0, 1, 0), down = new Vector3(0, -1, 0);
	const vols = (e.gfx.gi?.covers?.() ?? []).map((box) => ({ box }));
	const roofed = [], roofObj = [];
	const S = {
		A: { in: [] },
		B: { in: [] }
	}, feet = [];
	let uncovered = 0;
	const free = [];
	for (let y = 0; y < H; y += STRIDE) for (let x = 0; x < W; x += STRIDE) {
		const i = (y * W + x) * 4;
		if (N[i + 3] < .5) continue;
		const ny = N[i + 1];
		o.set(P[i], P[i + 1], P[i + 2]).addScaledVector(new Vector3(N[i], N[i + 1], N[i + 2]), .03);
		rc.set(o, up);
		rc.far = 100;
		const roof = rc.intersectObjects(meshes, false)[0];
		if (!roof) continue;
		const p = new Vector3(P[i], P[i + 1], P[i + 2]);
		roofed.push(p);
		if (!vols.some((v) => v.box.containsPoint(p))) {
			uncovered++;
			free.push(p);
			roofObj.push(roof.object);
		}
		if (ny > .7 || Math.abs(ny) < .3) {
			S.A.in.push(lum(A, i));
			S.B.in.push(lum(B, i));
		}
		if (Math.abs(ny) < .3) {
			rc.set(o, down);
			rc.far = 3;
			const floor = rc.intersectObjects(meshes, false)[0];
			if (floor && floor.distance < .2) feet.push(i);
		}
	}
	const blotchNow = ceilingBlotch(IA, N, P, W, H, 2), blotchBase = ceilingBlotch(IB, N, P, W, H, 2);
	cam.updateMatrixWorld();
	const pairs = wallFootPairs(N, P, feet, pixelProjector(cam, W, H), W);
	const m = (k, blotch, img) => ({
		contrast: pct(S[k].in, .9) / Math.max(pct(S[k].in, .1), 1e-6),
		ceiling: blotch.value,
		foot: wallFootRatio(img, pairs)
	});
	const now = m("A", blotchNow, IA), base = m("B", blotchBase, IB), share = roofed.length ? uncovered / roofed.length : 0, ceilPx = blotchNow.pixels;
	const coveredAny = roofed.length > uncovered;
	const rows = [], bad = [];
	const row = (fail, s) => {
		rows.push(`${fail ? "✗" : "✓"} ${s}`);
		if (fail) bad.push(s);
	};
	let suggest = null;
	if (roofed.length && share > UNCOVERED) {
		const box = {
			min: [
				0,
				1,
				2
			].map((a) => r2(pct(free.map((p) => p.getComponent(a)), .03))),
			max: [
				0,
				1,
				2
			].map((a) => r2(pct(free.map((p) => p.getComponent(a)), .97)))
		};
		suggest = {
			box,
			fit: roomOf(roofObj, free, scene)
		};
		const fit = suggest.fit ? `fit: engine.scene.getObjectByName('${suggest.fit}')` : null;
		row(true, `${Math.round(share * 100)}% of the roofed surface in view is in no GI brick (automatic or volume; describe().render.gi.pool.auto says why: off, pending, pool full): lit without the bounce. Add engine.gfx.gi.add({ kind: 'volume', ${fit ? fit + " " : ""}}) ${fit ? "or " : ""}box: { min: [${box.min}], max: [${box.max}] } (the surface seen; widen to the walls)`);
	} else rows.push(`  roofed surface in view: ${roofed.length ? `${Math.round((1 - share) * 100)}% inside a GI brick` : "none (outdoors: no probes needed)"}`);
	if (coveredAny) {
		rows.push(`  indoor light ratio p90/p10: ${r2(now.contrast)} (baseline ${r2(base.contrast)}; reported, not judged)`);
		if (ceilPx) row(now.ceiling > base.ceiling * 1.25 + .01, `ceiling blotch: ${r3(now.ceiling)} (baseline ${r3(base.ceiling)}; measured on ${Math.round(blotchNow.coverage * 100)}% of the ceiling pixels in view, ${blotchNow.rejected} too coarse or too grazing to resolve)`);
		if (now.foot && base.foot) rows.push(`${now.foot.median > base.foot.median * 1.1 ? "!" : " "} wall foot against the same wall above (! = brighter than 1.1 x the baseline, to look at; never fails the check): indirect light foot / 0.5-1.5 m above, median ${r2(now.foot.median)} p90 ${r2(now.foot.p90)} over ${now.foot.pairs} pairs (baseline ${r2(base.foot.median)}); a pointer, not a verdict: bounced light from a lit floor also brightens a wall foot, a path-traced reference says which`);
		else rows.push(`  wall foot: ${pairs.length} same-wall pair(s), too few to say`);
	}
	const text = [
		`gi at the camera: ${lights.length} volume(s) drawn, ${roofed.length} roofed sample(s) of ${W / STRIDE * (H / STRIDE)}`,
		...rows,
		bad.length ? `Fix: ${suggest ? "add the volume above" : "see the ✗ lines"}; describe().render.gi.volumes for the state of each (baking, stale, ready, failed)` : ""
	].filter(Boolean).join("\n");
	return {
		ok: !bad.length,
		text,
		data: {
			volumes: lights.length,
			ceilingCoverage: r2(blotchNow.coverage),
			ceilingRejected: blotchNow.rejected,
			roofed: roofed.length,
			uncoveredShare: r2(share),
			now: {
				contrast: r2(now.contrast),
				ceiling: r3(now.ceiling),
				wallFoot: foot(now.foot)
			},
			baseline: {
				contrast: r2(base.contrast),
				ceiling: r3(base.ceiling),
				wallFoot: foot(base.foot)
			},
			suggest
		}
	};
}
/** The room object to suggest for fit: from the most common roof object upwards, the first ancestor whose world bounding box holds 80% of these points (named ones only, never the scene itself) */
function roomOf(roofs, points, scene) {
	const count = /* @__PURE__ */ new Map();
	for (const o of roofs) count.set(o, (count.get(o) ?? 0) + 1);
	const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
	const box = new Box3();
	for (let a = top; a && a !== scene; a = a.parent) {
		box.setFromObject(a).expandByScalar(.3);
		if (points.filter((p) => box.containsPoint(p)).length >= .8 * points.length) return a.name || null;
	}
	return null;
}
// node_modules/threedog/core/inspect/InspectHdr.js
/**
* @param {any} e the engine @param {{ width?: number, height?: number }} [o] default: the canvas size
* @returns {Promise<{ width: number, height: number, data: Float32Array }>}
*/
async function inspectHdr(e, o = {}) {
	if (!e.renderer) throw codedError("inspect-hdr-no-renderer", "engine.dev.inspect.hdr(): no renderer (headless without a canvas)");
	const sync = e.gfx.gi.windowSync();
	if (!sync.synced) throw codedError("inspect-gi-window-stale", `engine.dev.inspect.hdr(): ${sync.why}`);
	const c = e.renderer.domElement, width = o.width ?? c.width, height = o.height ?? c.height;
	const rt = new RenderTarget(width, height, {
		type: FloatType,
		minFilter: NearestFilter,
		magFilter: NearestFilter,
		generateMipmaps: false
	});
	const cam = e.camera.clone();
	if (cam.isPerspectiveCamera) {
		cam.aspect = width / height;
		cam.updateProjectionMatrix();
	}
	try {
		e.camera.updateMatrixWorld();
		cam.updateMatrixWorld();
		e.gfx.renderOnce(rt, cam);
		return {
			width,
			height,
			data: (await readPixels(e.renderer, rt)).data
		};
	} finally {
		rt.dispose();
	}
}
// node_modules/threedog/core/inspect/InspectMaterials.js
var OTHER_SLOTS = [
	"lightMap",
	"envMap",
	"gradientMap",
	"matcap"
];
var SRGB = "srgb";
/** Textures of a material: the standard slots, the textures inside a node material's graph, then any texture uniform of a ShaderMaterial */
function texturesOf(m) {
	const out = [];
	for (const k of [
		...COLOR_SLOTS,
		...DATA_SLOTS,
		...OTHER_SLOTS
	]) if (m[k]?.isTexture) out.push([k, m[k]]);
	for (const [k, t] of nodeTextures(m)) if (!out.some(([, x]) => x === t)) out.push([k, t]);
	for (const [k, u] of Object.entries(m.uniforms || {})) if (u?.value?.isTexture && !out.some(([, t]) => t === u.value)) out.push([`uniform ${k}`, u.value]);
	return out;
}
/** Is this texture's color space right for the slot? null when fine (or the slot does not say) */
function spaceIssue(slot, t) {
	if (t.isRenderTargetTexture || t.isDepthTexture) return null;
	const name = `${slot} "${t.name || t.uuid.slice(0, 8)}"`;
	if (COLOR_SLOTS.includes(slot) && t.colorSpace !== SRGB && !t.isDataTexture && !t.isCompressedTexture) return `${name} holds colors but its colorSpace is '${t.colorSpace || "none"}': it renders washed out. Fix: texture.colorSpace = THREE.SRGBColorSpace`;
	if (DATA_SLOTS.includes(slot) && t.colorSpace === SRGB) return `${name} holds data but is marked sRGB: values are bent (normals tilt, roughness shifts). Fix: texture.colorSpace = THREE.NoColorSpace`;
	return null;
}
var sizeOf = (t) => {
	const i = Array.isArray(t.image) ? t.image[0] : t.image;
	const w = i?.width ?? i?.videoWidth ?? 0, h = i?.height ?? i?.videoHeight ?? 0;
	return w && h ? `${w}x${h}` : "?";
};
/**
* @param {any} e the engine
* @param {{ limit?: number }} [opts] limit: how many lines of materials the text lists (alike ones share a line; all are in `materials`)
*/
function inspectMaterials(e, { limit = 30 } = {}) {
	const mats = /* @__PURE__ */ new Map(), texUsers = /* @__PURE__ */ new Map();
	e.scene.traverse((o) => {
		if (!o.material) return;
		for (const m of [].concat(o.material)) {
			if (!m) continue;
			const real = m.userData?._dbgOf ?? m;
			const r = mats.get(real) ?? mats.set(real, {
				m: real,
				users: 0,
				first: o
			}).get(real);
			r.users++;
		}
	});
	if (e.scene.background?.isTexture) texUsers.set(e.scene.background, /* @__PURE__ */ new Set(["scene.background"]));
	if (e.scene.environment?.isTexture) texUsers.set(e.scene.environment, /* @__PURE__ */ new Set(["scene.environment"]));
	const materials = [], issues = [], pairs = [];
	for (const { m, users, first } of mats.values()) {
		const textures = texturesOf(m).map(([slot, t]) => {
			(texUsers.get(t) ?? texUsers.set(t, /* @__PURE__ */ new Set()).get(t)).add(m.uuid);
			const issue = spaceIssue(slot, t);
			if (issue) issues.push(`material "${m.name || m.type}" (mesh "${first.name || first.type}"): ${issue}`);
			const row = {
				slot,
				name: t.name || null,
				size: sizeOf(t),
				colorSpace: t.colorSpace || "none",
				bytes: textureBytes(t),
				sharedBy: 1,
				...issue && { issue }
			};
			pairs.push([row, t]);
			return row;
		});
		materials.push({
			name: m.name || null,
			type: m.type,
			uuid: m.uuid,
			madeBy: isEngineMade(m) ? "engine" : "game",
			role: m.userData?.purpose ?? null,
			sharedBy: users,
			firstMesh: first.name || null,
			patches: materialPatchSlots(m),
			textures
		});
	}
	for (const [row, t] of pairs) row.sharedBy = texUsers.get(t).size;
	let bytes = 0;
	for (const t of texUsers.keys()) bytes += textureBytes(t);
	const textureCount = texUsers.size;
	materials.sort((a, b) => b.textures.reduce((s, t) => s + t.bytes, 0) - a.textures.reduce((s, t) => s + t.bytes, 0) || b.sharedBy - a.sharedBy);
	const line = (mt) => `${mt.name ?? "(unnamed)"} ${mt.type} [${mt.madeBy}${mt.role ? " " + mt.role : ""}] x${mt.sharedBy} meshes` + (mt.patches.length ? ` · patches ${mt.patches.map((p) => `${p.name}${p.slots.length ? "(" + p.slots.join(",") + ")" : ""}`).join(" ")}` : "") + (mt.textures.length ? " · " + mt.textures.map((t) => `${t.slot} ${t.size} ${t.colorSpace} ${mb(t.bytes)}${t.sharedBy > 1 ? ` shared x${t.sharedBy}` : ""}`).join(", ") : " · no textures");
	const rows = /* @__PURE__ */ new Map();
	for (const mt of materials) {
		const l = line(mt);
		rows.set(l, (rows.get(l) ?? 0) + 1);
	}
	const shown = [...rows].slice(0, limit), rest = materials.length - shown.reduce((s, [, n]) => s + n, 0);
	const text = [
		`${materials.length} materials, ${textureCount} textures, ~${mb(bytes)} texture memory (estimate, mipmaps included)${issues.length ? `, ${issues.length} color-space issue${issues.length > 1 ? "s" : ""}` : ""}`,
		...issues.map((i) => "✗ " + i),
		...shown.map(([l, n]) => n > 1 ? `${l} · ×${n} materials alike` : l),
		rest ? `… ${rest} more (engine.dev.inspect.materials({ limit }) or .materials)` : ""
	].filter(Boolean).join("\n");
	return {
		count: materials.length,
		textures: textureCount,
		textureBytes: bytes,
		issues,
		materials,
		text
	};
}
// node_modules/threedog/core/inspect/InspectPerf.js
/** Reference budgets (desktop, 60 fps) used when the game set none in engine.dev.budget */
var REFERENCE = {
	drawCalls: 300,
	triangles: 1e6,
	programs: 60,
	textureMB: 256,
	cpuMs: 8,
	compileMs: 50
};
var NEXT = {
	drawCalls: "`threedog perf --frame` (which objects draw most), merge repeats (engine.gfx.batching: your own static repeats with userData.batch = true; InstancedMesh, BatchedMesh)",
	triangles: "LOD / hlod for far objects (THREE.LOD), lower-poly models; hlod cells or big batches behind walls: engine.gfx.occlusion.enabled = true; `threedog perf --frame` lists the largest draws",
	programs: "engine.dev.inspect.materials(): share materials instead of cloning per mesh; each distinct material setup and light setup is one program",
	gpuMemoryMB: "engine.dev.inspect.materials() lists the largest textures; streamed content is freed when it unloads (engine.remove), so a climb while walking is a build whose dispose keeps its own geometry or render targets",
	textureMB: "engine.dev.inspect.materials() lists the largest textures: smaller sizes, KTX2 compressed textures (KTX2Loader)",
	cpuMs: "engine.dev.profile() (median ms per module; on in dev builds, profile(true) in production), engine.dev.inspect.perf().cpuPhases (fixed / frame / render)",
	compileMs: "content the engine streams is compiled before it is shown; content the game adds after start: await engine.gfx.prepare(obj) first (it compiles for the post chain scene pass the frame draws through, which renderer.compileAsync does not), keep the light count fixed (lightPool)",
	lights: "many lights: light pool, engine.use(lightPool({ point: 8 })) then engine.gfx.lightPool.add(torch, { intensity: 4, distance: 8 })",
	shadowLights: "set castShadow = false on the lights that can go without; a point light draws six shadow maps",
	shadowMaps: "set castShadow = false on the lights that can go without; a point light draws six shadow maps",
	shadowMapSize: "size it with engine.gfx.shadows.setMapSize(light, n) from engine.gfx.shadows.mapSizeForLevel() in the picture code, again when engine.gfx.quality.watchRunning(\"gfx.shadows\", fn) fires"
};
var lowLine = (low1, fps) => low1 == null ? "" : `, 1% low ${low1} fps${fps && low1 < fps / 2 ? " (long frames: the median hides them; engine.dev.profile() p95 per module, or a game callback doing a whole job in one frame: engine.jobs spreads it)" : ""}`;
function firstFrameLine(s) {
	if (s?.firstFrameMs == null) return "";
	return `first frame: ${s.firstFrameMs} ms from page open = ${Object.entries(s.phases).map(([k, v]) => `${k} ${v}`).join(" + ")}`;
}
/** The compute passes' GPU time, or why there is none @param {any} r @param {Record<string, number> | null} compute */
function computeLine(r, compute) {
	if (!r.backend) return "";
	if (!compute) return "compute GPU ms: not timed (no trackTimestamp: createEngine sets it with adaptive resolution)";
	const k = Object.keys(compute);
	return k.length ? `compute GPU ms (mean per frame): ${k.map((n) => `${n} ${compute[n]}`).join(", ")}` : "";
}
/** @param {any} e the engine @param {{ top?: number }} [opts] top: how many costliest programs to list (3: the text stays within a short answer) */
function inspectPerf(e, { top = 3 } = {}) {
	const r = e.renderer, s = stats(r), lim = e.dev.budget?.limits ?? {};
	const mats = inspectMaterials(e, { limit: 0 });
	const texBytes = countedTextureBytes(r) ?? mats.textureBytes + shadowMapBytes(e.scene);
	const compiles = e.dev.budget?.cost?.compiles ?? [];
	const worst = compiles.reduce((m, c) => Math.max(m, c.ms), 0), built = describeCompiles(e).line;
	const programs = programCosts(r, e.scene);
	const fm = e.dev.halted ? null : e.dev.budget?._frameMs() ?? null;
	const compute = r.backend?.trackTimestamp ? { ...e.dev.computeMs } : null;
	const values = {
		drawCalls: s.drawCalls,
		triangles: s.triangles,
		programs: s.programs,
		textureMB: r1(texBytes / 1048576),
		gpuMemoryMB: gpuMemoryMB(r),
		cpuMs: e.dev.halted ? null : fm?.ms ?? 0,
		compileMs: worst
	};
	const gpu = e.dev.budget?.values() ?? {};
	for (const k of [
		"lights",
		"shadowLights",
		"shadowMaps",
		"shadowMapSize"
	]) values[k] = gpu[k];
	const measured = s.drawCalls > 0, frameOnly = /* @__PURE__ */ new Set([
		"drawCalls",
		"triangles",
		"cpuMs",
		"compileMs"
	]);
	const budgets = Object.keys(values).filter((k) => values[k] != null && (measured || !frameOnly.has(k)) && (e.dev.budget?.limitOf(k) ?? REFERENCE[k]) != null).map((k) => {
		const limit = e.dev.budget?.limitOf(k) ?? REFERENCE[k], own = lim[k] != null;
		const ok = values[k] <= limit;
		return {
			name: k,
			value: values[k],
			budget: limit,
			from: own ? "engine.dev.budget" : "reference",
			ok,
			...ok ? {} : { next: NEXT[k] }
		};
	});
	const p = e._cpuPhases ?? {};
	const fmtN = (v) => v >= 1e6 ? r1(v / 1e6) + "M" : v >= 1e4 ? Math.round(v / 1e3) + "k" : String(v);
	const hint = e.gfx.batching?.stats.hint;
	const prof = e.dev.profile?.(), dear = prof ? Object.entries(prof).filter(([, p]) => p.ms > 0 || p.p95 > 0).sort((a, b) => b[1].ms - a[1].ms) : [];
	const unit = {
		textureMB: " MB",
		cpuMs: " ms",
		compileMs: " ms (worst stall)",
		lights: " point + spot"
	};
	const text = [
		measured ? `frame: ${values.drawCalls} draw calls (incl. shadow + post passes), ${fmtN(values.triangles)} triangles, ${values.programs == null ? "programs not counted" : values.programs + " programs"}, ~${mb(texBytes)} textures (${mats.textures}), ${e.dev.halted ? "JS ms and fps not measured (the loop is halted: only real-time running times them; draw counts are of the last frame drawn)" : `JS ${values.cpuMs ?? "-"} ms (median of ${fm?.n ?? 0} frames; last frame fixed ${r1(p.fixed ?? 0)} / frame ${r1(p.frame ?? 0)} / render ${r1(p.render ?? 0)}), fps ${Math.round(e.dev.fps ?? 0)}${lowLine(gpu.low1, e.dev.fps)}`}` : `nothing measured yet: no draw has been counted, so draw calls, triangles, JS ms and compile stalls have no value. Draw a frame first (engine.dev.step(1 / 60), or threedog step 1 / snap --play), then ask again. ~${mb(texBytes)} textures (${mats.textures})`,
		firstFrameLine(e.dev.startup),
		values.gpuMemoryMB == null ? "" : `GPU memory ~${values.gpuMemoryMB} MB (${GPU_MEMORY})`,
		computeLine(r, compute),
		dear.length ? `modules (ms per frame median / p95, engine.dev.profile()): ${dear.slice(0, 3).map(([k, p]) => `${k} ${p.ms} / ${p.p95}`).join(", ")}${dear.length > 3 ? ` (+${dear.length - 3} more)` : ""}` : "",
		`compile: startup ${e.dev.startup?.compileMs ?? "?"} ms${built ? `, ${built}` : ""}; ${compiles.length} stall frame${compiles.length === 1 ? "" : "s"} during play${compiles.length ? ` (worst ${worst} ms, last at ${compiles.at(-1).at} s, +${compiles.at(-1).programs} programs)` : ""}`,
		...budgets.map((b) => `${b.ok ? "✓" : "✗"} ${b.name} ${b.name === "triangles" ? fmtN(b.value) : b.value}${unit[b.name] ?? ""} / ${b.name === "triangles" ? fmtN(b.budget) : b.budget} (${b.from})${b.ok ? "" : " -> " + b.next}`),
		hint ? `batching: ${hint}` : "",
		programs.length ? `costliest programs (fragment lines + 25 x samplers): ${programs.slice(0, top).map((c) => `${c.name} ${c.score} (${c.fragmentLines} lines, ${c.samplers} samplers)`).join(", ")}; see them: engine.dev.viewMode('shaderCost')` : ""
	].filter(Boolean).join("\n");
	return {
		...values,
		compute,
		cpuPhases: { ...p },
		modules: prof ?? null,
		fps: e.dev.halted ? null : r1(e.dev.fps ?? 0),
		startupCompileMs: e.dev.startup?.compileMs ?? null,
		compiles: compiles.slice(),
		textureCount: mats.textures,
		memory: memory(r),
		programCosts: programs.slice(0, top),
		budgets,
		measured,
		ok: measured && budgets.every((b) => b.ok),
		text
	};
}
// node_modules/threedog/core/inspect/pictureMenu.js
var R34 = (s) => `recipes/23-lighting.md §"${s}"`;
var EXTRAS = R34("Soft shadows, area lights, translucency, lens flare");
/** What the scene holds that no single field says: walked once per menu (the menu is asked for, never per frame) */
function sceneHas(scene) {
	const has = {
		area: false,
		sss: false,
		flare: false,
		probes: false
	};
	scene.traverse((o) => {
		if (o.isRectAreaLight) has.area = true;
		if (o.isLensflare || o.isLensflareMesh) has.flare = true;
		if (o.isLightProbeGrid) has.probes = true;
		if (o.isMesh) {
			for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m?.isMeshSSSNodeMaterial) has.sss = true;
		}
	});
	return has;
}
/**
* three.js's own picture features. Each row: on(e, has), runs (renderers it runs on), cost, on-line, recipe, limits.
* Why here and not on three's classes: three carries no such facts; this is the one table, the effects carry their own.
*/
var THREE_ROWS = [
	{
		id: "fog",
		on: (e) => !!sceneFog(e.scene),
		cost: "low",
		how: "engine.use(fog({ density: 0.02, falloff: 0.1 }))",
		recipe: R34("Fog: the fog module"),
		limits: "exponential height fog lit by the sun and the sky; nothing shadows it yet, so no light shafts (describe().fog says why). Your own fog function: engine.use(myFog(), { replaces: \"fog\" })"
	},
	{
		id: "environment map",
		on: (e) => !!sceneEnvironment(e.scene),
		cost: "low",
		how: "engine.scene.environment = pmrem.fromScene(new RoomEnvironment()).texture",
		recipe: R34("Environment maps"),
		limits: "one map seen from one point for the whole scene: no local reflections, no shadow in it (indoors gets sky light)"
	},
	{
		id: "tone curve",
		on: (e) => e.renderer.toneMapping !== 0,
		cost: "low",
		how: "engine.renderer.toneMapping = THREE.AgXToneMapping",
		recipe: R34("Exposure and the tone curve"),
		limits: "one curve and one exposure for the whole screen (autoExposure for one that adapts, WebGPU)"
	},
	{
		id: "shadows",
		on: (e) => !!e.renderer.shadowMap?.enabled && someLight(e.scene, (l) => l.castShadow),
		cost: "medium",
		how: "light.castShadow = true; mesh.castShadow = mesh.receiveShadow = true",
		recipe: "recipes/23-lighting.md",
		limits: "one box per light: nothing outside it casts; each cascade or point light face is another render of the scene"
	},
	{
		id: "lightmap",
		on: (e) => !!e._lightmap,
		cost: "low",
		how: "await engine.gfx.lightmap.load('light/main/')",
		recipe: R34("Lightmaps (baked light on what never moves)"),
		limits: "only what never moves; a moved mesh keeps its old light, a new light is not in it"
	},
	{
		id: "light probes",
		on: (e, has) => !!e._probeSets?.size || has.probes,
		cost: "low",
		how: "await engine.gfx.probes.bake({ bounds, spacing })",
		recipe: R34("Light probes (baked indirect light)"),
		limits: "soft indirect light only, no reflections; light blends between probes, so thin walls leak"
	},
	{
		id: "reflection probes",
		on: (e) => !!e._reflectionProbes?.size,
		cost: "low",
		how: "engine.gfx.probes.addReflection({ bounds })",
		recipe: R34("Reflection probes (local indoor reflections)"),
		limits: "static local capture until probe.bake() is called; parallax follows each zone capture origin"
	},
	{
		id: "area lights",
		on: (e, has) => has.area,
		cost: "medium",
		how: "engine.scene.add(new THREE.RectAreaLight(color, intensity, w, h))",
		recipe: EXTRAS,
		limits: "no shadows; lights MeshStandard / MeshPhysical only"
	},
	{
		id: "translucency (SSS)",
		on: (e, has) => has.sss,
		cost: "low",
		how: "new THREE.MeshSSSNodeMaterial({ ... }) (three/webgpu)",
		recipe: EXTRAS,
		limits: "a per-light approximation, not light traveling through the volume"
	},
	{
		id: "lens flare",
		on: (e, has) => has.flare,
		cost: "low",
		how: "light.add(lensflare) (LensflareMesh)",
		recipe: EXTRAS,
		limits: "follows one light; hidden only by what the depth test sees"
	}
];
/** "yes", or why not: the chain's own rule for effects (runsHere), the renderer kind for three's WebGPU-only features */
var runsText = (w) => w ? `held: ${w.why}` : "yes";
function postRow(e, name, about, inChain) {
	const a = about ?? {};
	return {
		id: name,
		from: about ? "@threedog/post-effects" : "game",
		on: inChain ? !!inChain.enabled : false,
		runs: runsText(inChain ? runsHere(inChain._def, e) : runsHere({ backend: a.backend }, e)),
		cost: a.cost ?? "unknown",
		how: a.on ?? (inChain ? "in the chain (the game's own effect)" : ""),
		recipe: a.recipe ?? "recipes/24-post.md §\"Post effect chain\"",
		limits: a.limits ?? "not declared (give the effect an about field)"
	};
}
/**
* The picture menu. @param {any} e @param {{ offered?: any[] }} [o] offered: effect factories (with .about) or { name, ...about }
* @returns {{ id: 'picture', kind: 'menu', env: any, rows: any[], checks: { id: string, text: string }[], more: string | null }}
*/
function pictureMenu(e, { offered = [] } = {}) {
	const r = e.renderer, has = sceneHas(e.scene);
	const rows = THREE_ROWS.map((t) => ({
		id: t.id,
		from: "three",
		on: !!t.on(e, has),
		runs: "yes",
		cost: t.cost,
		how: t.how,
		recipe: t.recipe,
		limits: t.limits
	}));
	const chain = e.gfx.post?._list ?? [], names = new Set(chain.map((h) => h.name));
	for (const h of chain) rows.push(postRow(e, h.name, h._def.about, h));
	let listed = 0;
	for (const x of offered) {
		const about = typeof x === "function" ? x.about : x, name = typeof x === "function" ? x.name : x?.name;
		if (!about || !name || names.has(name)) continue;
		names.add(name);
		listed++;
		rows.push(postRow(e, name, about, null));
	}
	return {
		id: "picture",
		kind: "menu",
		env: {
			renderer: "WebGPURenderer",
			backend: backendName(r),
			preset: e.gfx.quality.preset
		},
		rows,
		checks: pictureChecks(e),
		more: listed ? null : "effects not added yet: threedog catalog picture lists them, or engine.dev.catalog('picture', { offered: Object.values(await import('@threedog/post-effects')) })"
	};
}
// node_modules/threedog/core/inspect/catalog.js
var MAX_API = 200;
/** Who registered this 'op:x' / 'save:x' / 'describe:x' name: a module name, 'core' or 'game' */
function ownerOf(e, key) {
	const c = track(e), claimed = c.owner.get(key);
	if (claimed && e._modules.has(claimed)) return claimed;
	const [type, name] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
	const guess = type === "op" ? name.split(".")[0] : name;
	if (e._modules.has(guess)) return guess;
	return c.core?.has(key) ? "core" : "game";
}
function owned(e, id) {
	const out = {
		op: [],
		save: [],
		describe: []
	};
	for (const k of keysOf(e)) if (ownerOf(e, k) === id) {
		const i = k.indexOf(":");
		out[k.slice(0, i)].push(k.slice(i + 1));
	}
	return out;
}
/** A value shown in the catalog: plain data as is, anything else only by kind (functions, three.js objects are not JSON) */
function toData(v) {
	if (v == null || [
		"string",
		"number",
		"boolean"
	].includes(typeof v)) return v;
	if (typeof v === "function") return "<function>";
	if (Array.isArray(v)) return v.length <= 8 && v.every((x) => x == null || typeof x !== "object") ? v : `<array of ${v.length}>`;
	return Object.getPrototypeOf(v) === Object.prototype && Object.keys(v).length <= 8 ? v : "<object>";
}
function opInfo(e, name, full) {
	const d = e.ops.defs.get(name), args = schemaInfo(d.shape);
	const o = {
		name,
		desc: d.desc,
		args,
		failures: Object.keys(d.reasons || {})
	};
	if (!full) return o;
	const last = e.ops.recent(name).at(-1);
	return {
		id: name,
		kind: "op",
		owner: ownerOf(e, "op:" + name),
		...o,
		reasons: d.reasons || {},
		can: !!d.can,
		offers: !!d.offers,
		undo: !!d.undo,
		net: d.net ?? "host",
		last: last ? {
			tick: last.tick,
			ok: last.ok,
			code: last.code,
			args: last.args,
			source: last.source
		} : null
	};
}
function saveInfo(e, key) {
	const p = e.saves.providers.get(key);
	return {
		key,
		version: p.version,
		...p.first !== void 0 && p.first !== false ? { first: p.first } : {},
		...Object.keys(p.migrate || {}).length ? { migrates: Object.keys(p.migrate).map(Number) } : {}
	};
}
/** Public methods and properties of a module's api object (own and inherited, no _private ones) */
function apiNames(api) {
	if (!api || typeof api !== "object") return [];
	const out = /* @__PURE__ */ new Set();
	for (let o = api; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) for (const k of Object.getOwnPropertyNames(o)) if (k !== "constructor" && !k.startsWith("_") && out.size < MAX_API) out.add(k);
	return [...out];
}
/** Time model: which loop hooks it has, and how engine.time.skip advances it (skipKind) */
function timeOf(m) {
	return {
		hooks: TIME_HOOKS.filter((h) => typeof m[h] === "function"),
		step: m.fixed ? "fixed" : m.frame ? "frame" : "none",
		skip: !!m.skip,
		...m.skipKind ? { kind: m.skipKind } : {},
		...m.noSkip ? { noSkip: m.noSkip } : {}
	};
}
function optionalOf(e, m) {
	const opt = m.optional;
	if (!opt) return [];
	return (Array.isArray(opt) ? opt.map((n) => [n, null]) : Object.entries(opt)).map(([name, lost]) => ({
		name,
		installed: e._modules.has(name),
		...lost ? { lost } : {}
	}));
}
function paramsOf(m) {
	if (!m.params) return null;
	const info = schemaInfo(parseSchema(`module ${m.name} params`, m.params));
	if (m.options) {
		for (const k in info) if (m.options[k] !== void 0) info[k].value = toData(m.options[k]);
	}
	return info;
}
function problemsOf(e, m, entry) {
	const out = [];
	if (entry.state === "failed") out.push("init failed (engine.errors has the reason); no hooks run");
	if (entry.state === "disabled") out.push("switched off after it threw while running; no hooks run until it is installed again");
	for (const b of entry.blockedBy) out.push(`blocked: requires ${b.requires}, and ${b.module} is ${b.state}; no init, no hooks until it runs`);
	for (const g of e._contractGaps()) if (g.module === m.name) out.push(`capability ${g.cap}: the contract lists ${g.missing.join(", ")}, which this module's API lacks; a caller of one crashes`);
	if ((m.fixed || m.skip) && !m.skipKind) out.push(`no skipKind: declare how engine.time.skip advances it (${SKIP_KINDS.join(", ")})`);
	if (["approx", "step"].includes(m.skipKind) && !m.skip) out.push(`skipKind '${m.skipKind}' but no skip hook: engine.time.skip does not advance it`);
	for (const o of entry.optional) if (!o.installed && o.lost) out.push(`optional ${o.name} missing: ${o.lost}`);
	return out;
}
/** the module's api where it is reached: engine.<name>, or its mount (engine.gfx.sky) */
var apiOf = (e, m) => {
	const [host, key] = mountPoint(e, m);
	return host[key];
};
function moduleEntry(e, m) {
	const id = m.name, own = owned(e, id);
	const entry = {
		id,
		kind: "module",
		...m.label ? { label: m.label } : {},
		state: e.moduleStates[id],
		stage: m.stage ?? "late",
		runIndex: e.dev.moduleOrder.indexOf(id),
		critical: !!m.critical,
		requires: m.requires ?? [],
		optional: optionalOf(e, m),
		time: timeOf(m),
		params: paramsOf(m),
		blockedBy: e._modBlocked.get(id) ?? [],
		resources: [...e._modTracked.get(id) ?? []].filter((h) => h.kind).map((h) => `${h.kind}:${h.id}`),
		ops: own.op.map((n) => opInfo(e, n, false)),
		saves: own.save.map((k) => saveInfo(e, k)),
		queries: {
			describe: m.describe ? `describe().${id}` : null,
			extra: own.describe.map((n) => `describe().${n}`),
			api: apiNames(apiOf(e, m))
		},
		...m.docs ? { docs: m.docs } : {}
	};
	entry.problems = problemsOf(e, m, entry);
	return entry;
}
function looseEntry(e, id) {
	const own = owned(e, id);
	return {
		id,
		kind: id,
		ops: own.op.map((n) => opInfo(e, n, false)),
		saves: own.save.map((k) => saveInfo(e, k)),
		queries: {
			describe: null,
			extra: own.describe.map((n) => `describe().${n}`),
			api: []
		},
		problems: [],
		...id === "core" ? { params: paramsOf({
			name: "core",
			params: ENGINE_PARAMS,
			options: e._createParams
		}) } : {}
	};
}
var CAPABILITIES = {
	post: (e) => ({
		describe: "describe().render",
		facts: {
			antialias: e.gfx.post.antialias,
			ownedByGame: !e.gfx.post._own.on,
			effects: e.gfx.post._list.map((h) => ({
				name: h.name,
				slot: h.slot,
				order: h.order,
				enabled: h.enabled,
				params: Object.fromEntries(Object.entries(h.params).map(([k, v]) => [k, toData(v)]))
			}))
		}
	}),
	shadows: (e) => ({
		describe: "describe().picture",
		facts: {
			enabled: e.gfx.shadows.enabled,
			cascades: !!e.gfx.shadows.csm
		}
	})
};
/**
* One lookup scheme for every name: 'module:<id>', 'op:<name>', 'capability:<id>' always mean that kind; a bare name tries the engine's few
* capability names first (fixed and documented, where a game's module names are not), then modules, ops, 'core' / 'game'.
*/
var KINDS = [
	"module",
	"op",
	"capability"
];
var isCapability = (e, n) => n === "picture" || Object.hasOwn(CAPABILITIES, n) && !!e.gfx[n];
function lookup(e, kind, n, o) {
	if ((!kind || kind === "capability") && isCapability(e, n)) return n === "picture" ? pictureMenu(e, o) : capabilityEntry(e, n);
	if ((!kind || kind === "module") && e._modules.has(n)) return moduleEntry(e, e._modules.get(n));
	if ((!kind || kind === "op") && e.ops.defs.has(n)) return opInfo(e, n, true);
	if (!kind && (n === "core" || n === "game")) return looseEntry(e, n);
	return null;
}
function capabilityEntry(e, id) {
	const { describe, facts } = CAPABILITIES[id](e);
	return {
		id,
		kind: "capability",
		ops: [],
		saves: [],
		queries: {
			describe,
			extra: [],
			api: apiNames(e.gfx[id])
		},
		facts,
		problems: []
	};
}
function summary(x) {
	const s = {
		id: x.id,
		kind: x.kind
	};
	if (x.label) s.label = x.label;
	if (x.state) s.state = x.state;
	if (x.stage) s.stage = x.stage;
	s.ops = x.ops.map((o) => o.name);
	s.saves = x.saves.map((p) => p.key);
	if (x.time) s.time = [x.time.step, x.time.skip ? "skip" : null].filter(Boolean).join("+");
	if (x.problems.length) s.problems = x.problems.length;
	if (x.blockedBy?.length) s.blockedBy = x.blockedBy;
	return s;
}
function entries(e) {
	const out = [...e._modules.values()].map((m) => moduleEntry(e, m));
	for (const id of ["core", "game"]) {
		const x = looseEntry(e, id);
		if (x.ops.length || x.saves.length || x.queries.extra.length) out.push(x);
	}
	for (const id of Object.keys(CAPABILITIES)) if (e.gfx[id] && !e._modules.has(id)) out.push(capabilityEntry(e, id));
	return out;
}
/**
* What this game can do, from the registrations that already exist (modules, ops, save parts, describe, params schemas); no second list to keep in sync.
* No argument: a short list (id, state, stage, op and save names, time model, problem count). A module id: that module expanded
* (requires / optional, params with defaults and the values in use, ops with args schema and failure codes, saved parts and versions,
* time hooks and skip kind, describe fields and api names, problems such as "no skipKind"). An op name: that op expanded, with its last attempt.
* Names: 'module:<id>', 'op:<name>', 'capability:<id>' pick the kind; a bare name tries the capabilities ('picture', 'post', 'shadows') first, then
* modules, ops, 'core' / 'game' (a capability sharing its name with a module says sameNameModule: 'module:<id>').
* 'post' or 'shadows': that capability's entry names and what it holds now (effects in the chain, cascades on or off).
* 'picture': the picture menu (three's features and post effects, one row each: on, runs here, cost class, one way on, recipe, main limit) and the
* combination checks; o.offered: effect factories not in the chain yet (the dev bridge passes @threedog/post-effects).
* The dev bridge `threedog catalog [id]` prints the same data and adds the doc, recipe and source files.
* @param {string | { find?: string }} [id] @param {{ offered?: any[] }} [o]
* @returns {any}
* @example engine.dev.catalog();               // [{ id: 'calendar', kind: 'module', state: 'running', stage: 'environment', ops: [], saves: ['calendar'], time: 'fixed+skip' }, ...]
* engine.dev.catalog('shop').ops[0];           // { name: 'shop.buy', args: { n: { type: 'int', optional: true, default: 1 } }, failures: ['soldOut', 'noMoney'] }
* engine.dev.catalog('shop.buy').last;         // { tick: 812, ok: false, code: 'noMoney', ... }
* engine.dev.catalog({ find: 'throw' });       // only entries whose id, label, op or save mentions "throw"
*/
function catalog(e, id, o) {
	if (typeof id === "string") {
		const i = id.indexOf(":"), kind = KINDS.includes(id.slice(0, i)) ? id.slice(0, i) : null, name = kind ? id.slice(i + 1) : id;
		const x = lookup(e, kind, name, o);
		if (x && !kind && x.kind !== "module" && e._modules.has(name)) x.sameNameModule = `module:${name}`;
		return x;
	}
	const list = entries(e).map(summary);
	const q = id?.find?.toLowerCase();
	return q ? list.filter((s) => [
		s.id,
		s.label,
		...s.ops,
		...s.saves
	].some((x) => x?.toLowerCase().includes(q))) : list;
}
export { catalog, inspectGi, inspectHdr, inspectMaterials, inspectPerf, inspectScene, inspectSeen };
