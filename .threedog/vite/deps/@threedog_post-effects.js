import { r as codedError, t as RESERVED_LAYERS } from "./layers-BLODwVDe.js";
import { $f as struct, Ao as getScreenPosition, At as NodeMaterial, Cm as unpremultiplyAlpha, Dt as Node, Ed as projectionDepth, F as Continue, Fu as orthographicDepthToViewZ, G as EPSILON, Gc as mix, Io as getViewPosition, Ja as dot, Ka as distance, Ld as reference, Mf as sin, Mm as vec3, Mp as texture, Nm as vec4, Pt as NodeUpdateType, Si as bool, Su as normalize, Td as premultiplyAlpha, Tm as uv$1, Vd as reflect, Vp as textureSize, Vs as log, Wc as min, Wf as sqrt, Ws as luminance, Z as Fn, Zi as clamp, Zt as PI, _r as abs, am as trunc, ba as cross, bn as RendererUtils, cd as perspectiveDepthToViewZ, cm as uniform, cu as nodeObject, da as context, do as float, ep as sub, go as fract, ha as cos, it as If, jm as vec2, ma as convertToTexture, od as passTexture, os as int, qa as div, ro as equirectUV, sl as mul, un as QuadMesh, v as Break, vt as Loop, xd as pow, ys as isBackgroundDepth, zc as max } from "./three.tsl-DaFyz3MU.js";
import "./three.webgpu-DB9jiMUE.js";
import { Dr as LinearFilter, Ft as DataUtils, Is as Vector2, Ls as Vector3, Mn as HalfFloatType, Nt as DataTexture, Q as ClampToEdgeWrapping, Qr as MeshBasicMaterial, Yr as Matrix4, ba as RGBAFormat, cs as TextureSource, et as Color, fo as RepeatWrapping, jr as LinearMipmapLinearFilter, jt as Data3DTexture, lr as Layers, oo as RedFormat, pi as NearestFilter, uo as RenderTarget, xo as SRGBColorSpace } from "./three.core-o2tAhsiZ.js";
// node_modules/@threedog/post-effects/about.js
/** @param {Function & { about: any }} fn @returns {{ about: any, backend?: 'webgpu' }} the fields its definition carries */
var declared = (fn) => ({
	about: fn.about,
	...fn.about.backend ? { backend: fn.about.backend } : {}
});
/** @template {Function} F @param {F} fn @param {any} about @returns {F & { about: any }} */
var effect = (fn, about) => Object.assign(fn, { about });
// node_modules/@threedog/post-effects/depth.js
/**
* far: the camera's far as a uniform node; lin(texture node, uv): distance from the camera (the depth -> view z helpers follow the backend's depth range).
* @param {any} T three/tsl @param {any} camera
*/
function depthNodes(T, camera) {
	const near = T.uniform(camera.near).onRenderUpdate(() => camera.near), far = T.uniform(camera.far).onRenderUpdate(() => camera.far);
	const ortho = T.uniform(0).onRenderUpdate(() => camera.isOrthographicCamera ? 1 : 0);
	const lin = (tex, uv) => {
		const d = tex.sample(uv).x;
		return T.select(ortho.greaterThan(.5), T.orthographicDepthToViewZ(d, near, far), T.perspectiveDepthToViewZ(d, near, far)).negate();
	};
	return {
		far,
		lin
	};
}
// node_modules/@threedog/post-effects/dof.js
/** @import { PostEffect } from 'threedog' */
/**
* Depth of field (hdr slot, heavy on weak devices): everything farther from `focus` than `range` blurs, up to `maxBlur` pixels over `falloff` meters.
* Move the focus per frame with engine.gfx.post.get('dof').set({ focus: distanceToTarget }).
* @example engine.gfx.post.add(dof({ focus: 8, range: 3, maxBlur: 5 }))
* @param {{ focus?: number, range?: number, falloff?: number, maxBlur?: number, enabled?: boolean, order?: number }} [o]
*   focus, range, falloff in meters; maxBlur in device pixels
* @returns {PostEffect}
*/
var dof = /* @__PURE__ */ effect(function dof({ focus = 10, range = 2, falloff = 20, maxBlur = 6, enabled, order = 5 } = {}) {
	return {
		...declared(dof),
		name: "dof",
		slot: "hdr",
		order,
		enabled,
		params: {
			focus,
			range,
			falloff,
			maxBlur
		},
		node: dofNode
	};
}, {
	cost: "high",
	on: "engine.gfx.post.add(dof({ focus }))",
	recipe: "recipes/24-post.md \"dof: blur the background\"",
	limits: "one focus band for the whole screen; transparent things blur with what is behind them"
});
/**
* A golden-angle disk blur as a node (not three's DepthOfFieldNode, whose focus / blur parameters mean other things), with a rule that keeps sharp neighbors out. The color so far becomes a texture (ctx.display.texture) because the disk
* samples it at other pixels; depth is always the scene pass's own, so no depth copy is needed here.
* All four params are numbers, so set() of any of them writes a uniform and never rebuilds.
* @param {any} input @param {any} ctx
*/
function dofNode(input, { tsl: T, display, scenePass, camera, p }) {
	const depth = scenePass.getTextureNode("depth"), color = display.texture(input), uv = T.screenUV, texel = T.vec2(1).div(T.screenSize);
	const { lin: linOf } = depthNodes(T, camera), lin = (q) => linOf(depth, q);
	const coc = (d) => T.clamp(d.sub(p.focus).abs().sub(p.range).div(p.falloff), 0, 1).mul(p.maxBlur);
	return T.Fn(() => {
		const r = coc(lin(uv)).toVar();
		const out = color.sample(uv).toVar();
		T.If(r.greaterThanEqual(.5), () => {
			const sum = out.toVar(), w = T.float(1).toVar();
			for (let i = 1; i < 16; i++) {
				const t = i / 16, a = i * 2.39996, sq = Math.sqrt(t);
				const o = T.vec2(Math.cos(a), Math.sin(a)).mul(sq).mul(r), q = uv.add(o.mul(texel));
				const s = T.step(r.mul(sq * .5), coc(lin(q)).add(.5));
				sum.addAssign(color.sample(q).level(0).mul(s));
				w.addAssign(s);
			}
			out.assign(sum.div(w));
		});
		return out;
	})();
}
// node_modules/@threedog/post-effects/hdr.js
/** @import { PostEffect } from 'threedog' */
/**
* bloom()'s strength scale for three's BloomNode (preserves the 0.35 default look).
*/
var BLOOM_NODE_STRENGTH = 3;
/**
* Bloom (glow around bright pixels), hdr slot. It runs after the auto exposure (order 810, exposure is 800), so `threshold` is a fraction of what the screen shows
* (about 1 is white) and means the same in a bright field and in a dark room; before exposure the same number would cut at an absolute scene luminance, which
* lights up every sunlit wall by day and no lamp at night. Ordered before the exposure (or with it off) it reads the scene's own light.
* @example engine.gfx.post.add(bloom({ strength: 0.35, radius: 0.5, threshold: 0.85 }))
* @param {{ strength?: number, radius?: number, threshold?: number, enabled?: boolean, order?: number }} [o]
* @returns {PostEffect}
*/
var bloom = /* @__PURE__ */ effect(function bloom({ strength = .35, radius = .5, threshold = .85, enabled, order = 810 } = {}) {
	return {
		...declared(bloom),
		name: "bloom",
		slot: "hdr",
		order,
		enabled,
		params: {
			strength,
			radius,
			threshold
		},
		node: (input, { display, p }) => input.add(display.bloom(input, p.strength.mul(BLOOM_NODE_STRENGTH), p.radius, p.threshold))
	};
}, {
	cost: "medium",
	on: "engine.gfx.post.add(bloom())",
	recipe: "recipes/24-post.md \"Post effect chain\"",
	limits: "glows by brightness alone (no per-object choice); reads the light after the auto exposure (order 810), the unexposed scene light when ordered before it",
	acts: "glow"
});
// node_modules/@threedog/post-effects/outline.js
/** @import { PostEffect } from 'threedog' */
/** Layer number to put on objects that should get no outline: mesh.layers.enable(OUTLINE_OFF_LAYER), with outline({ offLayer: OUTLINE_OFF_LAYER }) */
var OUTLINE_OFF_LAYER = RESERVED_LAYERS.outlineOff;
var MODES = {
	depth: 0,
	normal: 1,
	both: 2
};
var badMode = (mode) => codedError("post-effect", `outline: unknown mode '${mode}', use 'depth' | 'normal' | 'both'`);
/**
* Dark lines (cartoon look), hdr slot, before bloom so the glow does not blur the lines.
* mode 'depth' (default): silhouettes where depth jumps; 'normal': creases where surface normals turn; 'both': either. Rigid objects can opt out of the lines with offLayer.
* @example
* engine.gfx.post.add(outline({ color: 0x222222, thickness: 1.5, fadeNear: 50, fadeFar: 130 }))
* engine.gfx.post.add(outline({ mode: 'both', wobble: 1.5, offLayer: OUTLINE_OFF_LAYER }))   // hand-drawn; then: sky.layers.enable(OUTLINE_OFF_LAYER)
* @param {{ color?: any, thickness?: number, strength?: number, mode?: 'depth' | 'normal' | 'both', fadeWithDistance?: boolean, fadeNear?: number,
*   fadeFar?: number, wobble?: number, offLayer?: number | null, enabled?: boolean, order?: number }} [o]
*   fadeWithDistance: lines fade out in the far 40..90% of camera.far, or over fadeNear..fadeFar meters when fadeFar > 0 (match fog range so fogged silhouettes stay clean);
*   wobble: line jitter in pixels (0 = straight); offLayer: rigid objects with this three.js layer enabled get no outline (uses overrideMaterial, so vertex-displaced grass sways outside the mask; null = off)
* @returns {PostEffect}
*/
var outline = /* @__PURE__ */ effect(function outline({ color = 2236962, thickness = 1, strength = .8, mode = "depth", fadeWithDistance = true, fadeNear = 0, fadeFar = 0, wobble = 0, offLayer = null, enabled, order = 10 } = {}) {
	return {
		...declared(outline),
		name: "outline",
		slot: "hdr",
		order,
		enabled,
		needsBuffers: (p) => p.mode === "normal" || p.mode === "both" ? ["normal"] : void 0,
		params: {
			color,
			thickness,
			strength,
			mode,
			fadeWithDistance,
			fadeNear,
			fadeFar,
			wobble,
			offLayer
		},
		node: outlineNode
	};
}, {
	cost: "medium",
	on: "engine.gfx.post.add(outline())",
	recipe: "recipes/24-post.md \"Post effect chain\"",
	limits: "one color for every edge; mode 'depth' misses edges between surfaces at one depth; offLayer uses overrideMaterial and misses vertex-displaced silhouettes"
});
/**
* WebGPU: the same steps as OutlinePass's fragment shader, as one node (not three's OutlineNode, which outlines selected objects, a different
* effect). Depth and normals come from the scene pass MRT (falling back to an extra normal pass only if MRT normals are unavailable), so normal
* and both modes avoid a second full-scene geometry redraw; the optional offLayer mask view uses ctx.display.pass.
* Number / boolean params are live uniforms (ctx.p); mode and offLayer on / off rebuild the node, as any non-number param does.
* @param {any} input @param {any} ctx
*/
function outlineNode(input, { tsl: T, time, display, scenePass, buffer, scene, camera, params, p, borrowRenderer }) {
	const mode = MODES[params.mode];
	if (mode === void 0) throw badMode(params.mode);
	const { far, lin } = depthNodes(T, camera);
	const tint = new Color(), col = T.uniform(tint).onRenderUpdate(() => {
		tint.set(params.color);
	});
	const depthTex = scenePass.getTextureNode("depth");
	const texel = T.vec2(1).div(T.screenSize), o = texel.mul(p.thickness), base = T.screenUV;
	const nb = [
		T.vec2(o.x, 0),
		T.vec2(o.x.negate(), 0),
		T.vec2(0, o.y),
		T.vec2(0, o.y.negate())
	];
	const tick = T.floor(T.mod(time ?? T.time, 64).mul(8)), px = base.div(texel).mul(.04);
	const jitter = T.vec2(T.mx_noise_float(px.add(tick), 1, .5), T.mx_noise_float(px.add(17.3).add(tick), 1, .5)).sub(.5).mul(2).mul(p.wobble).mul(texel);
	const uv = T.select(p.wobble.greaterThan(0), base.add(jitter), base);
	const d = lin(depthTex, uv);
	let edge = T.float(0);
	if (mode !== 1) {
		const e = nb.reduce((s, n) => s.add(lin(depthTex, uv.add(n)).sub(d).abs()), T.float(0));
		edge = T.smoothstep(.08, .3, e.div(T.max(d, .5)).mul(4));
	}
	const view = (mat) => {
		const v = display.pass(scene, camera);
		v.overrideMaterial = mat;
		const L = new Layers(), run = v.updateBefore.bind(v), free = v.dispose.bind(v), clear = new Color();
		v.setLayers(L);
		v.updateBefore = (frame) => {
			L.set(params.offLayer);
			borrowRenderer(frame.renderer, () => {
				frame.renderer.setClearColor(clear.setRGB(.5, .5, 1, SRGBColorSpace), 1);
				scene.background = scene.backgroundNode = null;
				scene.fog = scene.fogNode = null;
				run(frame);
			}, { scene });
		};
		v.dispose = () => {
			free();
			mat.dispose();
		};
		return v;
	};
	if (mode !== 0) {
		const mrtNormal = buffer("normal");
		const unpack = (q) => {
			const r = mrtNormal.sample(q).xyz;
			return T.select(T.dot(r, r).greaterThan(.01), T.normalize(r), T.vec3(0, 0, 1));
		};
		const n = unpack(uv);
		const k = nb.reduce((s, q) => s.add(T.float(1).sub(T.dot(n, unpack(uv.add(q))))), T.float(0));
		edge = T.max(edge, T.smoothstep(.35, .8, k));
	}
	const f1 = T.select(p.fadeFar.greaterThan(0), p.fadeFar, far.mul(.9));
	const f0 = T.select(p.fadeNear.greaterThan(0), p.fadeNear, T.select(p.fadeFar.greaterThan(0), f1.mul(.4), far.mul(.4)));
	edge = edge.mul(T.select(p.fadeWithDistance.greaterThan(.5), T.float(1).sub(T.smoothstep(f0, T.max(f1, f0.add(.001)), d)), T.float(1)));
	if (params.offLayer != null) {
		const m = view(new MeshBasicMaterial({ color: 0xffffff })), mTex = m.getTextureNode(), mDepth = m.getTextureNode("depth");
		const masked = (q) => T.select(mTex.sample(q).r.greaterThan(.5).and(lin(mDepth, q).lessThanEqual(lin(depthTex, q).add(.05))), T.float(1), T.float(0));
		edge = edge.mul(T.float(1).sub(nb.reduce((s, q) => T.max(s, masked(base.add(q))), masked(base))));
	}
	return T.vec4(T.mix(input.rgb, col, edge.mul(p.strength)), input.a);
}
// node_modules/three/examples/jsm/tsl/utils/RNoise.js
/**
* Returns a TSL function that samples texture-free analytic R² noise.
* Index 0 uses continuous screen pixels; other indices tile-shift with an R²
* sequence into a 64×64 period. Values are four independent R² dimensions
* hashed from the sample coordinates.
*
* @param {UniformNode<Vector2>} resolution
* @param {number} [seed=0] - Added to the coordinate hash so each pass gets an independent R² phase.
*/
function bindAnalyticNoise(resolution, seed = 0) {
	const seedOffset = int(seed);
	const r4 = (coords) => {
		const P = 1.324717957244746;
		const t = coords.x.mul(1 / P).add(coords.y.mul(1 / P ** 2)).add(float(seed));
		return vec4(fract(t.mul(P).mul(1 / P)), fract(t.mul(P * 2).mul(1 / P ** 2)), fract(t.mul(P * 3).mul(.419875421)), fract(t.mul(P * 4).mul(1 / P ** 3)));
	};
	return Fn(([uvCoord, sampleIndex]) => {
		const index = int(sampleIndex).add(seedOffset);
		const noise = vec4().toVar();
		const tileSize = float(32);
		const screenPixel = uvCoord.mul(resolution).floor();
		const offset = fract(vec2(float(index).mul(.7548776662), float(index).mul(.569840291))).mul(tileSize).floor();
		const coords = screenPixel.add(offset).mod(tileSize);
		noise.assign(r4(coords));
		return noise;
	});
}
// node_modules/three/examples/jsm/tsl/utils/SpecularHelpers.js
/**
* Specular / microfacet BRDF helpers: VNDF sampling, GTR distribution, Smith geometry,
* Fresnel, reflection importance sampling, parallax-corrected ray-length terms, and
* equirectangular environment sampling / MIS helpers.
* Pure TSL functions of their inputs (no scene/camera state).
*/
/**
* Sentinel ray length the SSR pass writes for environment misses (no screen-space hit), set far above
* any real hit distance so a single magnitude test separates misses from hits and survives `.max( 0 )`.
*
* @type {number}
*/
var ENV_RAY_LENGTH = 1e4;
var SampleGGXVNDF = Fn(([V, ax, ay, r1, r2]) => {
	const wiStd = normalize(vec3(ax.mul(V.x), ay.mul(V.y), V.z)).toVar();
	const a = ax.min(ay).toVar();
	const s = float(1).add(V.xy.length()).toVar();
	const a2 = a.mul(a).toVar();
	const s2 = s.mul(s).toVar();
	const k = a2.oneMinus().mul(s2).div(s2.add(a2.mul(V.z).mul(V.z))).toVar();
	const b = wiStd.z.mul(k).toVar();
	const phi = float(6.283185307179586).mul(r1).toVar();
	const z = r2.oneMinus().mul(float(1).add(b)).sub(b).toVar();
	const sinTheta = sqrt(max(float(0), float(1).sub(z.mul(z)))).toVar();
	const wmStd = vec3(sinTheta.mul(cos(phi)), sinTheta.mul(sin(phi)), z).toVar().add(wiStd).toVar();
	return normalize(vec3(ax.mul(wmStd.x), ay.mul(wmStd.y), max(float(0), wmStd.z))).toVar();
}, {
	V: "vec3",
	ax: "float",
	ay: "float",
	r1: "float",
	r2: "float",
	return: "vec3"
});
var D_GTR = Fn(([roughness, NoH, k]) => {
	const a2 = roughness.mul(roughness).toVar();
	const base = NoH.mul(NoH).toVar().mul(a2.sub(float(1))).add(float(1)).toVar();
	return a2.div(PI.mul(pow(base, k))).toVar();
}, {
	roughness: "float",
	NoH: "float",
	k: "float",
	return: "float"
});
var SmithG = Fn(([NDotX, alpha]) => {
	const a2 = alpha.mul(alpha).toVar();
	const NDotX2 = NDotX.mul(NDotX).toVar();
	return float(2).mul(NDotX).div(NDotX.add(sqrt(a2.add(a2.oneMinus().mul(NDotX2)))));
}, {
	NDotX: "float",
	alpha: "float",
	return: "float"
});
var GeometryTerm = Fn(([NoL, NoV, alphaG]) => {
	const G1v = SmithG(NoV, alphaG).toVar();
	const G1l = SmithG(NoL, alphaG).toVar();
	return G1v.mul(G1l).toVar();
}, {
	NoL: "float",
	NoV: "float",
	alphaG: "float",
	return: "float"
});
var GGXVNDFPdf = Fn(([NoH, NoV, roughness]) => {
	const D = D_GTR(roughness, NoH, float(2)).toVar();
	const a2 = roughness.mul(roughness).toVar();
	const sinV2 = max(float(0), float(1).sub(NoV.mul(NoV))).toVar();
	const s = float(1).add(sqrt(sinV2)).toVar();
	const s2 = s.mul(s).toVar();
	const k = float(1).sub(a2).mul(s2).div(s2.add(a2.mul(NoV).mul(NoV))).toVar();
	const t = sqrt(a2.mul(sinV2).add(NoV.mul(NoV))).toVar();
	return D.div(max(float(EPSILON), float(2).mul(k.mul(NoV).add(t)))).toVar();
}, {
	NoH: "float",
	NoV: "float",
	roughness: "float",
	return: "float"
});
/**
* Fresnel reflectance for the Schlick approximation.
*/
var F_Schlick = Fn(([f0, theta, f90 = float(1)]) => {
	const oneMinus = float(1).sub(theta).toVar();
	const oneMinus2 = oneMinus.mul(oneMinus).toVar();
	const oneMinus5 = oneMinus2.mul(oneMinus2).mul(oneMinus).toVar();
	return f0.add(vec3(f90).sub(f0).mul(oneMinus5)).toVar();
}, {
	f0: "vec3",
	theta: "float",
	f90: "float",
	return: "vec3"
});
/**
* Specular dominant factor for parallax-corrected ray length.
* From REBLUR: A Hierarchical Recurrent Denoiser (NRD).
*/
var getSpecularDominantFactor = Fn(([NoV, roughness]) => {
	const a = float(.298475).mul(log(float(39.4115).sub(float(39.0029).mul(roughness))));
	const f = float(1).sub(NoV).pow(10.8649).mul(float(1).sub(a)).add(a);
	return clamp(f);
}, {
	NoV: "float",
	roughness: "float",
	return: "float"
});
/**
* Everything a single GGX reflection sample produces. `reflectDir` and `sampleWeight`
* drive the SSR ray-march and compositing; `pdf`, `NdotV`, `alpha` and `f0` are the GGX
* terms the env-miss MIS fallback needs so the caller never re-derives microfacet math.
*/
var ggxReflectionStruct = struct({
	reflectDir: "vec3",
	sampleWeight: "vec3",
	pdf: "float",
	NdotV: "float",
	alpha: "float",
	f90: "float",
	f0: "vec3"
});
var ggxReflectionSampleWithReflectance = Fn(([N, V, roughness, f0, f90, Xi]) => {
	const a = roughness.mul(roughness).max(.001).toVar();
	const ax = a.toVar();
	const ay = a.toVar();
	const up = N.z.abs().lessThan(.999).select(vec3(0, 0, 1), vec3(1, 0, 0));
	const T = cross(up, N).normalize().toVar();
	const B = cross(N, T).normalize().toVar();
	const Hlocal = SampleGGXVNDF(vec3(dot(T, V), dot(B, V), dot(N, V)).toVar(), ax, ay, Xi.x, Xi.y).toVar();
	If(Hlocal.z.lessThan(0), () => {
		Hlocal.assign(Hlocal.negate());
	});
	const h = normalize(T.mul(Hlocal.x).add(B.mul(Hlocal.y)).add(N.mul(Hlocal.z))).toVar();
	const viewReflectDir = reflect(V.negate(), h).normalize().toVar();
	const L = viewReflectDir.toVar();
	const H = normalize(V.add(L)).toVar();
	const NdotV = max(float(0), dot(N, V)).toVar();
	const NdotL = max(float(0), dot(N, L)).toVar();
	const NdotH = max(float(0), dot(N, H)).toVar();
	const fresnelWeight = F_Schlick(f0, max(float(0), dot(V, H)).toVar(), f90).toVar();
	const pdf = GGXVNDFPdf(NdotH, NdotV, ax).toVar();
	const a2 = ax.mul(ax).toVar();
	const sinV2 = NdotV.mul(NdotV).oneMinus().max(0).toVar();
	const sB = float(1).add(sqrt(sinV2)).toVar();
	const s2B = sB.mul(sB).toVar();
	const kB = a2.oneMinus().mul(s2B).div(s2B.add(a2.mul(NdotV).mul(NdotV))).toVar();
	const tB = sqrt(a2.mul(sinV2).add(NdotV.mul(NdotV))).toVar();
	return ggxReflectionStruct(viewReflectDir, fresnelWeight.mul(GeometryTerm(NdotL, NdotV, ax)).mul(kB.mul(NdotV).add(tB)).div(float(2).mul(NdotV).max(1e-4)).toVar(), pdf, NdotV, ax, f90, f0);
});
/**
* Importance-samples the GGX/VNDF specular lobe for one pixel and returns the reflected
* ray direction plus the Monte-Carlo weight to apply to the gathered radiance, along with
* the GGX terms the SSR env-miss MIS fallback needs.
*
* @tsl
* @param {Node<vec3>} N - View-space shading normal (normalized).
* @param {Node<vec3>} V - View-space surface→camera direction (normalized).
* @param {Node<float>} roughness - Perceptual roughness in `[0,1]`.
* @param {Node<float>} metalness - Metalness in `[0,1]`; only used when `f0` is omitted.
* @param {Node<vec3>} albedo - Surface base color; tints the metal F0 when `f0` is omitted.
* @param {Node<vec4>} Xi - Per-pixel random numbers; only `.xy` are used.
* @param {?Node<vec3>} [f0=null] - Normal-incidence reflectance. Defaults to `mix( 0.04, albedo, metalness )`.
* @param {Node<float>|number} [f90=1] - Grazing reflectance.
* @return {ggxReflectionStruct}
*/
var ggxReflectionSample = (N, V, roughness, metalness, albedo, Xi, f0 = null, f90 = 1) => ggxReflectionSampleWithReflectance(N, V, roughness, f0 ?? mix(vec3(.04), albedo, metalness), float(f90), Xi);
Fn(([uvIn]) => {
	const phi = uvIn.x.mul(Math.PI * 2).sub(Math.PI);
	const lat = uvIn.y.sub(.5).mul(Math.PI);
	const cosLat = cos(lat);
	return normalize(vec3(cosLat.mul(cos(phi)), sin(lat), cosLat.mul(sin(phi))));
}, {
	uv: "vec2",
	return: "vec3"
});
var equirectDirPdf = Fn(([direction]) => {
	const uvDir = equirectUV(direction);
	const sinTheta = sin(uvDir.y.mul(Math.PI));
	return sinTheta.abs().lessThan(float(EPSILON)).select(float(0), float(1).div(float(2 * Math.PI * Math.PI).mul(sinTheta)));
}, {
	direction: "vec3",
	return: "float"
});
/**
* MIS power heuristic with β = 2: `pdfA² / (pdfA² + pdfB²)`.
* Weights the contribution of the strategy that produced `pdfA` against the other strategy.
*
* @see Eric Veach, *Optimally Combining Sampling Techniques for Monte Carlo Rendering*
* @tsl
*/
var misPowerHeuristic = Fn(([pdfA, pdfB]) => {
	const pdfASq = pdfA.mul(pdfA);
	const pdfBSq = pdfB.mul(pdfB);
	return pdfASq.div(pdfASq.add(pdfBSq));
}, {
	pdfA: "float",
	pdfB: "float",
	return: "float"
});
// node_modules/three/examples/jsm/tsl/display/boxBlur.js
/**
* Applies a box blur effect to the given texture node.
*
* Compared to Gaussian blur, box blur produces a more blocky result but with better performance when correctly
* configured. It is intended for mobile devices or performance restricted use cases where Gaussian is too heavy.
*
* The (kernel) `size` parameter should be small (1, 2 or 3) since it determines the number of samples based on (size * 2 + 1)^2.
* This implementation uses a single pass approach so the kernel is not applied as a separable filter. That means larger
* kernels won't perform well. Use Gaussian instead if you need a more high-quality blur.
*
* To produce wider blurs, increase the `separation` parameter instead which has no influence on the performance.
*
* Reference: {@link https://github.com/lettier/3d-game-shaders-for-beginners/blob/master/demonstration/shaders/fragment/box-blur.frag}.
*
* @tsl
* @function
* @param {Node<vec4>} textureNode - The texture node that should be blurred.
* @param {Object} [options={}] - Additional options for the hash blur effect.
* @param {Node<int>} [options.size=int(1)] - Controls the blur's kernel. For performant results, the range should within [1, 3].
* @param {Node<int>} [options.separation=int(1)] - Spreads out the blur without having to sample additional fragments. Ranges from [1, Infinity].
* @param {boolean} [options.premultipliedAlpha=false] - Whether to use premultiplied alpha for the blur effect.
* @return {Node<vec4>} The blurred texture node.
*/
var boxBlur = /*#__PURE__*/ Fn(([textureNode, options = {}]) => {
	textureNode = convertToTexture(textureNode);
	const size = nodeObject(options.size) || int(1);
	const separation = nodeObject(options.separation) || int(1);
	const premultipliedAlpha = options.premultipliedAlpha || false;
	const tap = (uv) => {
		const sample = textureNode.sample(uv);
		return premultipliedAlpha ? premultiplyAlpha(sample) : sample;
	};
	const targetUV = textureNode.uvNode || uv$1();
	const result = vec4(0);
	const sep = max(separation, 1);
	const count = int(0);
	const pixelStep = vec2(1).div(textureSize(textureNode));
	Loop({
		start: size.negate(),
		end: size,
		name: "i",
		condition: "<="
	}, ({ i }) => {
		Loop({
			start: size.negate(),
			end: size,
			name: "j",
			condition: "<="
		}, ({ j }) => {
			const uvs = targetUV.add(vec2(i, j).mul(pixelStep).mul(sep));
			result.addAssign(tap(uvs));
			count.addAssign(1);
		});
	});
	result.divAssign(count);
	return premultipliedAlpha ? unpremultiplyAlpha(result) : result;
});
// node_modules/three/examples/jsm/tsl/display/ImportanceSampledEnvironment.js
/**
* HDR environment importance sampling (CDF tables + MIS) for screen-space effects.
*
* CDF precomputation and the MIS env-miss estimator are adapted from
* [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer).
*
* @see {@link https://github.com/gkjohnson/three-gpu-pathtracer}
*/
function colorToLuminance(r, g, b) {
	return .2126 * r + .7152 * g + .0722 * b;
}
function binarySearchFindClosestIndexOf(array, targetValue, offset = 0, count = array.length) {
	let lower = offset;
	let upper = offset + count - 1;
	while (lower < upper) {
		const mid = lower + upper >> 1;
		if (array[mid] < targetValue) lower = mid + 1;
		else upper = mid;
	}
	return lower - offset;
}
function preprocessEnvMap(envMap) {
	const map = envMap.clone();
	map.source = new TextureSource({ ...map.image });
	const { width, height, data } = map.image;
	let newData = data;
	if (map.type !== 1016) {
		newData = new Uint16Array(data.length);
		let maxIntValue;
		if (data instanceof Int8Array || data instanceof Int16Array || data instanceof Int32Array) maxIntValue = 2 ** (8 * data.BYTES_PER_ELEMENT - 1) - 1;
		else maxIntValue = 2 ** (8 * data.BYTES_PER_ELEMENT) - 1;
		for (let i = 0, l = data.length; i < l; i++) {
			let v = data[i];
			if (map.type === 1016) v = DataUtils.fromHalfFloat(data[i]);
			if (map.type !== 1015 && map.type !== 1016) v /= maxIntValue;
			newData[i] = DataUtils.toHalfFloat(v);
		}
		map.image.data = newData;
		map.type = HalfFloatType;
	}
	if (map.flipY) {
		const ogData = newData;
		newData = newData.slice();
		for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
			const newY = height - y - 1;
			const ogIndex = 4 * (y * width + x);
			const newIndex = 4 * (newY * width + x);
			newData[newIndex + 0] = ogData[ogIndex + 0];
			newData[newIndex + 1] = ogData[ogIndex + 1];
			newData[newIndex + 2] = ogData[ogIndex + 2];
			newData[newIndex + 3] = ogData[ogIndex + 3];
		}
		map.flipY = false;
		map.image.data = newData;
	}
	return map;
}
/**
* Precomputes marginal and conditional CDF textures from an equirectangular HDR environment map
* for luminance importance sampling.
*/
var EnvMapCDFGenerator = class {
	constructor() {
		this.map = null;
		this.marginalWeights = null;
		this.conditionalWeights = null;
		this.totalSum = 0;
	}
	updateFrom(hdr) {
		this.updateMapOnly(hdr);
		const { width, height, data } = this.map.image;
		const pdfConditional = new Float32Array(width * height);
		const cdfConditional = new Float32Array(width * height);
		const pdfMarginal = new Float32Array(height);
		const cdfMarginal = new Float32Array(height);
		let totalSumValue = 0;
		let cumulativeWeightMarginal = 0;
		for (let y = 0; y < height; y++) {
			let cumulativeRowWeight = 0;
			for (let x = 0; x < width; x++) {
				const i = y * width + x;
				const weight = colorToLuminance(DataUtils.fromHalfFloat(data[4 * i + 0]), DataUtils.fromHalfFloat(data[4 * i + 1]), DataUtils.fromHalfFloat(data[4 * i + 2]));
				cumulativeRowWeight += weight;
				totalSumValue += weight;
				pdfConditional[i] = weight;
				cdfConditional[i] = cumulativeRowWeight;
			}
			if (cumulativeRowWeight !== 0) for (let i = y * width, l = y * width + width; i < l; i++) {
				pdfConditional[i] /= cumulativeRowWeight;
				cdfConditional[i] /= cumulativeRowWeight;
			}
			cumulativeWeightMarginal += cumulativeRowWeight;
			pdfMarginal[y] = cumulativeRowWeight;
			cdfMarginal[y] = cumulativeWeightMarginal;
		}
		if (cumulativeWeightMarginal !== 0) for (let i = 0, l = pdfMarginal.length; i < l; i++) {
			pdfMarginal[i] /= cumulativeWeightMarginal;
			cdfMarginal[i] /= cumulativeWeightMarginal;
		}
		const marginalDataArray = new Uint16Array(height);
		const conditionalDataArray = new Uint16Array(width * height);
		for (let i = 0; i < height; i++) {
			const row = binarySearchFindClosestIndexOf(cdfMarginal, (i + 1) / height);
			marginalDataArray[i] = DataUtils.toHalfFloat((row + .5) / height);
		}
		for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
			const i = y * width + x;
			const col = binarySearchFindClosestIndexOf(cdfConditional, (x + 1) / width, y * width, width);
			conditionalDataArray[i] = DataUtils.toHalfFloat((col + .5) / width);
		}
		if (this.marginalWeights) this.marginalWeights.dispose();
		if (this.conditionalWeights) this.conditionalWeights.dispose();
		this.marginalWeights = new DataTexture(marginalDataArray, height, 1);
		this.marginalWeights.type = HalfFloatType;
		this.marginalWeights.format = RedFormat;
		this.marginalWeights.minFilter = LinearFilter;
		this.marginalWeights.magFilter = LinearFilter;
		this.marginalWeights.wrapS = ClampToEdgeWrapping;
		this.marginalWeights.wrapT = ClampToEdgeWrapping;
		this.marginalWeights.generateMipmaps = false;
		this.marginalWeights.needsUpdate = true;
		this.conditionalWeights = new DataTexture(conditionalDataArray, width, height);
		this.conditionalWeights.type = HalfFloatType;
		this.conditionalWeights.format = RedFormat;
		this.conditionalWeights.minFilter = LinearFilter;
		this.conditionalWeights.magFilter = LinearFilter;
		this.conditionalWeights.wrapS = ClampToEdgeWrapping;
		this.conditionalWeights.wrapT = ClampToEdgeWrapping;
		this.conditionalWeights.generateMipmaps = false;
		this.conditionalWeights.needsUpdate = true;
		this.totalSum = totalSumValue;
	}
	updateMapOnly(hdr) {
		if (this.map) this.map.dispose();
		const map = preprocessEnvMap(hdr);
		map.wrapS = RepeatWrapping;
		map.wrapT = ClampToEdgeWrapping;
		this.map = map;
		this.totalSum = 0;
	}
	dispose() {
		if (this.marginalWeights) {
			this.marginalWeights.dispose();
			this.marginalWeights = null;
		}
		if (this.conditionalWeights) {
			this.conditionalWeights.dispose();
			this.conditionalWeights = null;
		}
		if (this.map) {
			this.map.dispose();
			this.map = null;
		}
	}
};
/**
* Manages a preprocessed HDR environment map (CDF textures, uniforms) and exposes
* TSL helpers for BRDF-direction lookups and MIS importance sampling.
*
* @see {@link https://github.com/gkjohnson/three-gpu-pathtracer}
*/
var ImportanceSampledEnvironment = class {
	/**
	* @param {boolean} [importanceSampling=false] - When `true`, builds luminance CDF tables and enables MIS env sampling.
	*/
	constructor(importanceSampling = false) {
		this._importanceSampling = importanceSampling;
		this._cdf = new EnvMapCDFGenerator();
		this._totalSum = uniform(0, "float");
		this._size = uniform(new Vector2(1, 1));
		this.intensity = uniform(1, "float");
		this._mapNode = null;
		this._marginalNode = null;
		this._conditionalNode = null;
	}
	/**
	* @param {Texture} hdr - Equirectangular HDR environment map.
	*/
	updateFrom(hdr) {
		if (this._importanceSampling) {
			this._cdf.updateFrom(hdr);
			this._totalSum.value = this._cdf.totalSum;
		} else this._cdf.updateMapOnly(hdr);
		this._size.value.set(this._cdf.map.image.width, this._cdf.map.image.height);
		if (this._mapNode === null) {
			this._mapNode = texture(this._cdf.map);
			if (this._importanceSampling) {
				this._marginalNode = texture(this._cdf.marginalWeights);
				this._conditionalNode = texture(this._cdf.conditionalWeights);
			}
		} else {
			this._mapNode.value = this._cdf.map;
			if (this._importanceSampling) {
				this._marginalNode.value = this._cdf.marginalWeights;
				this._conditionalNode.value = this._cdf.conditionalWeights;
			}
		}
	}
	clear() {
		this.dispose();
		this._cdf = new EnvMapCDFGenerator();
		this._mapNode = null;
		this._marginalNode = null;
		this._conditionalNode = null;
		this._totalSum.value = 0;
		this._size.value.set(1, 1);
	}
	/**
	* Simple environment lookup along the reflected direction (no MIS).
	*
	* @param {Object} params
	* @param {UniformNode<Matrix4>} params.cameraWorldMatrix
	* @param {Node<vec3>} params.viewReflectDir
	* @param {Node<float>} [params.sampleWeight] - Optional radiance scale (defaults to 1).
	* @return {Node<vec3>}
	*/
	sampleReflect({ cameraWorldMatrix, viewReflectDir, sampleWeight = float(1) }) {
		const worldReflectDir = cameraWorldMatrix.mul(vec4(viewReflectDir, float(0))).xyz.normalize();
		const envUV = equirectUV(worldReflectDir);
		return texture(this._mapNode, envUV).level(0).rgb.mul(this.intensity).mul(sampleWeight);
	}
	/**
	* Environment reflection for a screen-space miss using only the BRDF / reflected-ray direction.
	*
	* @param {Object} params
	* @param {UniformNode<Matrix4>} params.cameraWorldMatrix
	* @param {Node<vec3>} params.viewReflectDir - View-space GGX-sampled reflected ray.
	* @param {Node<vec3>} params.N - View-space shading normal.
	* @param {Node<vec3>} params.V - View-space direction to camera.
	* @param {Node<float>} params.alpha - GGX roughness (alpha).
	* @param {Node<vec3>} params.f0
	* @param {Node<float>} [params.f90=1] - Grazing reflectance.
	* @return {Node<vec3>}
	*/
	sampleEnvironmentBRDF({ cameraWorldMatrix, viewReflectDir, N, V, alpha, f0, f90 = float(1) }) {
		const worldNormal = cameraWorldMatrix.mul(vec4(N, 0)).xyz.normalize().toVar();
		const worldV = cameraWorldMatrix.mul(vec4(V, 0)).xyz.normalize().toVar();
		const NdotV = max(float(0), dot(worldNormal, worldV)).toVar();
		const L1 = cameraWorldMatrix.mul(vec4(viewReflectDir, float(0))).xyz.normalize().toVar();
		const brdfEnvColor = texture(this._mapNode, equirectUV(L1)).level(0).rgb;
		const H1 = normalize(worldV.add(L1)).toVar();
		const NdotL1 = max(float(0), dot(worldNormal, L1)).toVar();
		const W1 = F_Schlick(f0, max(float(0), dot(worldV, H1)).toVar(), f90).mul(GeometryTerm(NdotL1, NdotV, alpha)).div(SmithG(NdotV, alpha).max(float(1e-4)));
		return brdfEnvColor.mul(W1).mul(this.intensity);
	}
	/**
	* Environment reflection for a screen-space miss, estimated with multiple importance
	* sampling (MIS) between the BRDF / reflected-ray direction and the env-luminance CDF
	* direction. Both techniques use consistent solid-angle PDFs (`D·G1(N·V)/(4·N·V)`), so
	* the power heuristic is unbiased. Adapted from three-gpu-pathtracer.
	*
	* @see {@link https://github.com/gkjohnson/three-gpu-pathtracer}
	*
	* @param {Object} params
	* @param {UniformNode<Matrix4>} params.cameraWorldMatrix
	* @param {Node<vec3>} params.viewReflectDir - View-space GGX-sampled reflected ray.
	* @param {Node<vec3>} params.N - View-space shading normal.
	* @param {Node<vec3>} params.V - View-space direction to camera.
	* @param {Node<float>} params.alpha - GGX roughness (alpha).
	* @param {Node<vec3>} params.f0
	* @param {Node<float>} [params.f90=1] - Grazing reflectance.
	* @param {Node<vec4>} params.Xi2 - Second blue-noise sample (zw used for the CDF).
	* @return {Node<vec3>}
	*/
	sampleEnvironmentMIS({ cameraWorldMatrix, viewReflectDir, N, V, alpha, f0, f90 = float(1), Xi2 }) {
		const mapNode = this._mapNode;
		const marginalNode = this._marginalNode;
		const conditionalNode = this._conditionalNode;
		const totalSum = this._totalSum;
		const envW = this._size.x;
		const envH = this._size.y;
		const envMapIntensity = this.intensity;
		const worldNormal = cameraWorldMatrix.mul(vec4(N, 0)).xyz.normalize().toVar();
		const worldV = cameraWorldMatrix.mul(vec4(V, 0)).xyz.normalize().toVar();
		const NdotV = max(float(0), dot(worldNormal, worldV)).toVar();
		const L1 = cameraWorldMatrix.mul(vec4(viewReflectDir, float(0))).xyz.normalize().toVar();
		const brdfEnvColor = texture(mapNode, equirectUV(L1)).level(0).rgb;
		const H1 = normalize(worldV.add(L1)).toVar();
		const NdotL1 = max(float(0), dot(worldNormal, L1)).toVar();
		const NdotH1 = max(float(0), dot(worldNormal, H1)).toVar();
		const VdotH1 = max(float(0), dot(worldV, H1)).toVar();
		const w1 = misPowerHeuristic(D_GTR(alpha, NdotH1, float(2)).mul(SmithG(NdotV, alpha)).div(max(float(1e-6), float(4).mul(NdotV))).max(float(1e-8)), envW.mul(envH).mul(luminance(brdfEnvColor).div(totalSum)).mul(equirectDirPdf(L1)).max(float(1e-8)));
		const W1 = F_Schlick(f0, VdotH1, f90).mul(GeometryTerm(NdotL1, NdotV, alpha)).div(SmithG(NdotV, alpha).max(float(1e-4)));
		const result = brdfEnvColor.mul(W1).mul(w1).toVar();
		If(alpha.greaterThan(.01), () => {
			const r_env = vec2(Xi2.z, Xi2.w);
			const v_cdf = texture(marginalNode, vec2(r_env.x, float(0))).r;
			const u_cdf = texture(conditionalNode, vec2(r_env.y, v_cdf)).r;
			const isEnvUV = vec2(u_cdf, v_cdf);
			const envDirWS = equirectUV(isEnvUV);
			const envHalf = normalize(worldV.add(envDirWS));
			const envNdotL = max(float(0), dot(worldNormal, envDirWS));
			const envNdotH = max(float(0), dot(worldNormal, envHalf));
			const envVdotH = max(float(0), dot(worldV, envHalf));
			If(envNdotL.greaterThan(.001), () => {
				const D = D_GTR(alpha, envNdotH, float(2)).toVar();
				const sampledColor = texture(mapNode, isEnvUV).level(0).rgb;
				const pdfEnv2 = envW.mul(envH).mul(luminance(sampledColor).div(totalSum)).mul(equirectDirPdf(envDirWS)).max(float(1e-8));
				const w2 = misPowerHeuristic(pdfEnv2, D.mul(SmithG(NdotV, alpha)).div(max(float(1e-6), float(4).mul(NdotV))).max(float(1e-8)));
				const envBrdfSpec = D.mul(GeometryTerm(envNdotL, NdotV, alpha)).div(max(float(1e-6), float(4).mul(envNdotL).mul(NdotV)));
				const envFresnelWeight = F_Schlick(f0, envVdotH, f90);
				result.addAssign(sampledColor.mul(envBrdfSpec).mul(envFresnelWeight).mul(envNdotL).div(pdfEnv2).mul(w2));
			});
		});
		return result.mul(envMapIntensity);
	}
	dispose() {
		this._cdf.dispose();
	}
};
// node_modules/three/examples/jsm/tsl/display/SSRNode.js
var _quadMesh = /*@__PURE__*/ new QuadMesh();
var _size = /*@__PURE__*/ new Vector2();
var _rendererState;
var MAX_STEPS = 64;
/**
* @typedef {Object} SSRNodeOptions
* @property {boolean} [stochastic=false] - When `false`, traces a single mirror reflection and softens roughness with a blur pass (first-generation SSR). When `true`, varies the reflection direction per pixel with stochastic GGX rays (second-generation SSR); higher quality on rough/glossy surfaces but noisier, so it expects a temporal/spatial denoiser downstream.
* @property {Node<float>} [metalnessNode=null] - Per-pixel metalness. Drives GGX reflection sampling and, with `reflectNonMetals=false`, the non-metal early-out.
* @property {Node<vec3>} [specularNode=null] - Stochastic mode only: material normal-incidence reflectance (F0), typically an MRT `specularColorBlended` attachment (it already includes IOR, specular intensity and metalness; raw `material.specularColor` reflects too brightly). Defaults to the metalness/base-color approximation.
* @property {Node<float>} [specularF90Node=null] - Stochastic mode only: material grazing reflectance, typically an MRT `specularF90` attachment. Defaults to one.
* @property {Node<float>} [roughnessNode=null] - Per-pixel roughness. Drives GGX sampling and the blur mip selection.
* @property {boolean} [reflectNonMetals=false] - Only used when `stochastic=false`. When `false`, non-metallic surfaces are discarded for a noticeable performance gain; set `true` to also reflect dielectrics (e.g. marble, polished wood, plastic).
* @property {Texture} [environmentNode=null] - Equirectangular HDR environment map with CPU-side `image.data` (e.g. from RGBELoader). Not compatible with PMREM / `scene.environment` cubemaps.
* @property {boolean} [envImportanceSampling=false] - When `true`, precomputes env-luminance CDF tables and uses MIS for environment misses. Build-time only.
* @property {Node} [diffuseNode=null] - Scene diffuse / base color. Defaults to `vec3(1)` in the shader when omitted.
* @property {boolean} [binaryRefine=false] - Sub-step binary-search refinement of detected hits. Compile-time constant (baked into the shader at construction).
* @property {Camera} [camera=null] - Camera the scene is rendered with. Inferred from the color pass when omitted.
*/
/**
* Post processing node for computing screen space reflections (SSR).
*
* Reference: {@link https://lettier.github.io/3d-game-shaders-for-beginners/screen-space-reflection.html}
*
* @augments Node
* @three_import import { ssr } from 'three/addons/tsl/display/SSRNode.js';
*/
var SSRNode = class extends Node {
	static get type() {
		return "SSRNode";
	}
	/**
	* Constructs a new SSR node.
	*
	* @param {Node<vec4>} colorNode - The node that represents the beauty pass.
	* @param {Node<float>} depthNode - A node that represents the beauty pass's depth.
	* @param {Node<vec3>} normalNode - A node that represents the beauty pass's normals.
	* @param {SSRNodeOptions} [options] - Optional inputs for material and environment data.
	*/
	constructor(colorNode, depthNode, normalNode, options = {}) {
		super("vec4");
		const { stochastic = false, metalnessNode = null, specularNode = null, specularF90Node = null, roughnessNode = null, reflectNonMetals = false, environmentNode = null, envImportanceSampling = false, diffuseNode = null, binaryRefine = false } = options;
		let camera = options.camera ?? null;
		/**
		* When `true`, the reflection direction is varied per pixel with stochastic GGX rays
		* (second-generation SSR). When `false`, a single mirror reflection is traced and
		* roughness is softened with a blur pass (first-generation SSR).
		*
		* @type {boolean}
		*/
		this.stochastic = stochastic;
		/**
		* When `true`, env-luminance CDF tables are built and MIS is used for environment misses.
		* Fixed at construction time.
		*
		* @type {boolean}
		*/
		this.envImportanceSampling = envImportanceSampling;
		/**
		* The node that represents the beauty pass.
		*
		* @type {Node<vec4>}
		*/
		this.colorNode = colorNode;
		/**
		* A node that represents the scene's diffuse color (typically the MRT `diffuseColor` attachment).
		* When `null`, the shader uses `vec3(1)`.
		*
		* @type {?Node<vec4>}
		*/
		this.diffuseNode = diffuseNode !== null ? nodeObject(diffuseNode) : null;
		/**
		* A node that represents the beauty pass's depth.
		*
		* @type {Node<float>}
		*/
		this.depthNode = depthNode;
		/**
		* A node that represents the beauty pass's normals.
		*
		* @type {Node<vec3>}
		*/
		this.normalNode = normalNode;
		/**
		* Per-pixel metalness, used to drive the GGX reflection sampling and the non-metal
		* early-out. When `null`, the shader treats surfaces as non-metallic.
		*
		* @type {?Node<float>}
		*/
		this.metalnessNode = metalnessNode;
		/**
		* Stochastic mode only: per-pixel normal-incidence reflectance (F0), typically an MRT
		* `specularColorBlended` attachment, which already includes IOR, specular intensity and
		* metalness (raw `material.specularColor` reflects too brightly). When `null`, F0 is
		* derived from metalness and the diffuse color.
		*
		* @type {?Node<vec3>}
		* @default null
		*/
		this.specularNode = specularNode;
		/**
		* Stochastic mode only: per-pixel grazing reflectance (F90), typically an MRT
		* `specularF90` attachment. When `null`, the shader uses `1`.
		*
		* @type {?Node<float>}
		* @default null
		*/
		this.specularF90Node = specularF90Node;
		/**
		* Per-pixel roughness, used to drive the GGX reflection sampling and the blur mip
		* selection. When `null`, the shader treats surfaces as fully smooth.
		*
		* @type {?Node<float>}
		*/
		this.roughnessNode = roughnessNode;
		/**
		* Only used when {@link SSRNode#stochastic} is `false`. When `false`, non-metallic
		* surfaces are discarded for a noticeable performance gain; set `true` to also
		* reflect dielectrics. Baked into the shader as a compile-time constant; assigning a
		* new value recompiles the SSR material.
		*
		* @type {boolean}
		* @default false
		*/
		this._reflectNonMetals = reflectNonMetals;
		/**
		* The resolution scale. Valid values are in the range
		* `[0,1]`. `1` means best quality but also results in
		* more computational overhead. Setting to `0.5` means
		* the effect is computed in half-resolution.
		*
		* @type {number}
		* @default 1
		*/
		this.resolutionScale = 1;
		/**
		* The `updateBeforeType` is set to `NodeUpdateType.FRAME` since the node renders
		* its effect once per frame in `updateBefore()`.
		*
		* @type {string}
		* @default 'frame'
		*/
		this.updateBeforeType = NodeUpdateType.FRAME;
		/**
		* Controls how far a fragment can reflect. Increasing this value result in more
		* computational overhead but also increases the reflection distance.
		*
		* @type {UniformNode<float>}
		*/
		this.maxDistance = uniform(1);
		/**
		* Controls the cutoff between what counts as a possible reflection hit and what does not.
		*
		* @type {UniformNode<float>}
		*/
		this.thickness = uniform(.1);
		/**
		* A multiplier for the overall reflection intensity. `1` leaves the
		* reflections unchanged, lower values dim them and higher values boost them.
		*
		* @type {UniformNode<float>}
		* @default 1
		*/
		this.intensity = uniform(1);
		/**
		* Screen-edge fade width, in UV units. As a screen-space hit approaches a screen
		* border, the reflection is faded over this distance — either toward the environment
		* reflection ({@link SSRNode#screenEdgeFadeBlack} `false`) or to zero intensity
		* (`true`). `0` disables it.
		*
		* @type {UniformNode<float>}
		* @default 0.2
		*/
		this.screenEdgeFade = uniform(.2);
		/**
		* When `true`, SSR fades to zero near screen borders instead of blending toward
		* the environment map. Hits are faded by the reflection sample UV; misses are
		* faded by the surface pixel UV.
		*
		* Baked into the shader as a compile-time constant so the unused fade branch is
		* eliminated; assigning a new value recompiles the SSR material.
		*
		* @type {boolean}
		* @default false
		*/
		this._screenEdgeFadeBlack = false;
		/**
		* Absolute env luminance cap. HDR env samples above this are scaled down (hue preserved).
		*
		* @type {UniformNode<float>}
		* @default 10
		*/
		this.maxLuminance = uniform(10);
		/**
		* This parameter controls how detailed the raymarching process works.
		* The value ranges is `[0,1]` where `1` means best quality (the maximum number
		* of raymarching iterations/samples) and `0` means no samples at all.
		*
		* A quality of `0.5` is usually sufficient for most use cases. Try to keep
		* this parameter as low as possible. Larger values result in noticeable more
		* overhead.
		*
		* @type {UniformNode<float>}
		*/
		this.quality = uniform(.5);
		/**
		* Mirror bias for the stochastic GGX sampling. Concentrates the reflected rays toward
		* the lobe's narrow (near-mirror) core, trading sampling bias for less noise.
		* `0` samples the full VNDF lobe; values toward `1` tighten the cone. Range `[0,1]`.
		*
		* @type {UniformNode<float>}
		* @default 0
		*/
		this.mirrorBias = uniform(0);
		/**
		* The quality of the blur. Must be an integer in the range `[1,3]`.
		*
		* Baked into the blur shader as a compile-time constant so the `(size*2+1)²`
		* sample loop unrolls; assigning a new value recompiles the blur material.
		*
		* @type {number}
		* @default 2
		*/
		this._blurQuality = 2;
		/**
		* Enables sub-step binary-search refinement of a detected hit. When on, a coarse
		* crossing is bisected toward the exact intersection (sharper hits, less step
		* aliasing) at the cost of extra depth samples. Baked into the shader as a
		* compile-time constant; assigning a new value rebuilds the SSR material.
		*
		* @type {boolean}
		* @default false
		*/
		this._binaryRefine = binaryRefine;
		/**
		* Non-linear step distribution exponent. `1` = uniform steps; `> 1` concentrates
		* samples near the ray origin — where most short-range reflections are missed — and
		* spaces them out toward maxDistance, as `s = (i / steps) ^ stepExponent`.
		*
		* Baked into the shader as a compile-time constant so `pow()` folds to a few
		* multiplies; assigning a new value recompiles the SSR material. Only used by the
		* stochastic reflection path.
		*
		* @type {number}
		* @default 2
		*/
		this._stepExponent = 2;
		/**
		* HDR environment map for screen-space misses.
		*
		* @type {?Texture}
		*/
		this.environmentNode = environmentNode;
		/**
		* A node that represents the history texture for multi-bounce reflections.
		*
		* @type {?Texture}
		*/
		this.historyTexture = null;
		/**
		* A node that represents the velocity texture for reprojection.
		*
		* @type {?Node<vec2>}
		*/
		this.velocityTexture = null;
		if (camera === null) {
			if (this.colorNode.passNode && this.colorNode.passNode.isPassNode === true) camera = this.colorNode.passNode.camera;
			else throw new Error("THREE.SSRNode: No camera found. ssr() requires a camera.");
		}
		/**
		* The camera the scene is rendered with.
		*
		* @type {Camera}
		*/
		this.camera = camera;
		/**
		* The spread of the blur. Automatically set when generating mips.
		*
		* @private
		* @type {UniformNode<int>}
		*/
		this._blurSpread = uniform(1);
		/**
		* Represents the projection matrix of the scene's camera.
		*
		* @private
		* @type {UniformNode<mat4>}
		*/
		this._cameraProjectionMatrix = uniform(camera.projectionMatrix);
		/**
		* Represents the inverse projection matrix of the scene's camera.
		*
		* @private
		* @type {UniformNode<mat4>}
		*/
		this._cameraProjectionMatrixInverse = uniform(camera.projectionMatrixInverse);
		/**
		* Represents the near value of the scene's camera.
		*
		* @private
		* @type {ReferenceNode<float>}
		*/
		this._cameraNear = reference("near", "float", camera);
		/**
		* Represents the far value of the scene's camera.
		*
		* @private
		* @type {ReferenceNode<float>}
		*/
		this._cameraFar = reference("far", "float", camera);
		this._cameraWorldMatrix = uniform(new Matrix4().copy(camera.matrixWorld));
		this._cameraWorldPosition = uniform(new Vector3().copy(camera.position));
		this._cameraViewMatrix = uniform(new Matrix4().copy(camera.matrixWorld));
		this._cameraViewMatrixInverse = uniform(new Matrix4().copy(camera.matrixWorldInverse));
		/**
		* The resolution of the pass.
		*
		* @private
		* @type {UniformNode<vec2>}
		*/
		this._resolution = uniform(new Vector2());
		this._noiseIndex = uniform(0);
		/**
		* CDF-backed environment sampler. Created when {@link setEnvMap} is called.
		*
		* @private
		* @type {?ImportanceSampledEnvironment}
		*/
		this._importanceEnvironment = null;
		/**
		* Intensity multiplier applied to environment-map reflections on screen-space
		* misses and at screen edges. Defaults to π to match the former hardcoded multiplier.
		*
		* @type {UniformNode<float>}
		* @default Math.PI
		*/
		this.environmentIntensity = uniform(Math.PI);
		/**
		* The render target the SSR is rendered into.
		*
		* @private
		* @type {RenderTarget}
		*/
		this._ssrRenderTarget = new RenderTarget(1, 1, {
			depthBuffer: false,
			type: HalfFloatType
		});
		this._ssrRenderTarget.texture.name = "SSRNode.SSR";
		/**
		* The render target for the blurred SSR reflections.
		*
		* @private
		* @type {RenderTarget}
		*/
		this._blurRenderTarget = new RenderTarget(1, 1, {
			depthBuffer: false,
			type: HalfFloatType,
			minFilter: LinearMipmapLinearFilter,
			magFilter: LinearFilter
		});
		this._blurRenderTarget.texture.name = "SSRNode.Blur";
		this._blurRenderTarget.texture.mipmaps.push({}, {}, {}, {}, {});
		/**
		* The material that is used to render the effect.
		*
		* @private
		* @type {NodeMaterial}
		*/
		this._ssrMaterial = new NodeMaterial();
		this._ssrMaterial.name = "SSRNode.SSR";
		/**
		* The SSR fragment `Fn` and its shared context, captured in {@link SSRNode#setup}.
		* Re-invoking the `Fn` produces a fresh node graph, which is how the baked
		* compile-time constants are re-applied when they change (see {@link SSRNode#_buildSSRMaterial}).
		*
		* @private
		*/
		this._ssrFn = null;
		this._sharedContext = null;
		/**
		* The blur material.
		*
		* @private
		* @type {NodeMaterial}
		*/
		this._blurMaterial = new NodeMaterial();
		this._blurMaterial.name = "SSRNode.Blur";
		/**
		* The copy material.
		*
		* @private
		* @type {NodeMaterial}
		*/
		this._copyMaterial = new NodeMaterial();
		this._copyMaterial.name = "SSRNode.Copy";
		/**
		* The result of the effect is represented as a separate texture node.
		*
		* @private
		* @type {PassTextureNode}
		*/
		this._textureNode = passTexture(this, this._ssrRenderTarget.texture);
		let blurredTextureNode = null;
		if (this.stochastic === false && this.roughnessNode !== null) {
			const mips = this._blurRenderTarget.texture.mipmaps.length - 1;
			const r = this.roughnessNode;
			const lod = r.mul(r).mul(mips).clamp(0, mips);
			blurredTextureNode = passTexture(this, this._blurRenderTarget.texture).level(lod);
		}
		/**
		* Holds the blurred SSR reflections.
		*
		* @private
		* @type {?PassTextureNode}
		*/
		this._blurredTextureNode = blurredTextureNode;
		if (environmentNode !== null && environmentNode.isTexture === true) this.setEnvMap(environmentNode);
	}
	/**
	* Non-linear step distribution exponent (compile-time constant). See the backing
	* field for details. Assigning a new value recompiles the SSR material.
	*
	* @type {number}
	*/
	get stepExponent() {
		return this._stepExponent;
	}
	set stepExponent(value) {
		if (value !== this._stepExponent) {
			this._stepExponent = value;
			this._buildSSRMaterial();
		}
	}
	/**
	* Blur kernel size (compile-time constant). Assigning a new value recompiles the
	* blur material.
	*
	* @type {number}
	*/
	get blurQuality() {
		return this._blurQuality;
	}
	set blurQuality(value) {
		if (value !== this._blurQuality) {
			this._blurQuality = value;
			if (this.stochastic === false) this._buildBlurMaterial();
		}
	}
	/**
	* Builds (or rebuilds) the blur material's node graph, baking the current
	* {@link SSRNode#blurQuality} as the kernel size so the sample loop unrolls.
	*
	* @private
	*/
	_buildBlurMaterial() {
		this._blurMaterial.fragmentNode = boxBlur(texture(this._ssrRenderTarget.texture), {
			size: this._blurQuality,
			separation: this._blurSpread
		});
		this._blurMaterial.needsUpdate = true;
	}
	/**
	* Whether SSR fades to black near screen borders (compile-time constant). Assigning
	* a new value recompiles the SSR material.
	*
	* @type {boolean}
	*/
	get screenEdgeFadeBlack() {
		return this._screenEdgeFadeBlack;
	}
	set screenEdgeFadeBlack(value) {
		if (value !== this._screenEdgeFadeBlack) {
			this._screenEdgeFadeBlack = value;
			this._buildSSRMaterial();
		}
	}
	/**
	* Whether sub-step binary-search hit refinement is enabled (compile-time constant).
	* Assigning a new value rebuilds the SSR material.
	*
	* @type {boolean}
	*/
	get binaryRefine() {
		return this._binaryRefine;
	}
	set binaryRefine(value) {
		if (value !== this._binaryRefine) {
			this._binaryRefine = value;
			this._buildSSRMaterial();
		}
	}
	/**
	* Whether dielectrics are reflected in the non-stochastic path (compile-time constant).
	* Assigning a new value rebuilds the SSR material.
	*
	* @type {boolean}
	*/
	get reflectNonMetals() {
		return this._reflectNonMetals;
	}
	set reflectNonMetals(value) {
		if (value !== this._reflectNonMetals) {
			this._reflectNonMetals = value;
			this._buildSSRMaterial();
		}
	}
	/**
	* Rebuilds the SSR material's node graph by re-invoking the fragment `Fn`, which
	* re-bakes the compile-time constants ({@link SSRNode#binaryRefine},
	* {@link SSRNode#stepExponent}, {@link SSRNode#screenEdgeFadeBlack}) at their current
	* values. A no-op until {@link SSRNode#setup} has captured the `Fn`.
	*
	* @private
	*/
	_buildSSRMaterial() {
		if (this._ssrFn === null) return;
		this._ssrMaterial.contextNode = context(this._sharedContext);
		this._ssrMaterial.fragmentNode = this._ssrFn();
		this._ssrMaterial.needsUpdate = true;
	}
	/**
	* Returns the result of the effect as a texture node.
	*
	* @return {PassTextureNode} A texture node that represents the result of the effect.
	*/
	getTextureNode() {
		return this.stochastic === false && this.roughnessNode !== null ? this._blurredTextureNode : this._textureNode;
	}
	/**
	* Sets the size of the effect.
	*
	* @param {number} width - The width of the effect.
	* @param {number} height - The height of the effect.
	*/
	setSize(width, height) {
		width = Math.round(this.resolutionScale * width);
		height = Math.round(this.resolutionScale * height);
		this._resolution.value.set(width, height);
		this._ssrRenderTarget.setSize(width, height);
		this._blurRenderTarget.setSize(width, height);
	}
	/**
	* Wires the feedback inputs for multi-bounce reflections: the previous frame's
	* denoised result (`history`) and the velocity buffer used to reproject it
	* (`velocity`). `history` accepts the producing node (e.g. a
	* {@link RecurrentDenoiseNode}) — its output render target is used — or a raw
	* texture. Pass `null` for both to disable multi-bounce.
	*
	* @param {Texture} history
	* @param {Node<vec2>} velocity
	*/
	setHistory(history, velocity) {
		this.historyTexture = history && typeof history.getRenderTarget === "function" ? history.getRenderTarget().texture : history;
		this.velocityTexture = velocity;
	}
	/**
	* Sets the environment map for importance-sampled env lighting when
	* screen-space rays miss. Call this whenever the scene's env map changes.
	*
	* Uses {@link ImportanceSampledEnvironment} (CDF + MIS adapted from
	* [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer)).
	*
	* @param {Texture|null} hdr - The equirectangular HDR environment map, or null to disable.
	* @see {@link https://github.com/gkjohnson/three-gpu-pathtracer}
	*/
	setEnvMap(hdr) {
		if (hdr === null) {
			if (this._importanceEnvironment !== null) {
				this._importanceEnvironment.clear();
				this._importanceEnvironment = null;
			}
			this._buildSSRMaterial();
			return;
		}
		if (hdr.image === void 0 || hdr.image.data === void 0) {
			console.warn("SSRNode: `environmentNode` / `setEnvMap()` expects an equirectangular HDR texture with CPU-side image data (e.g. RGBELoader). PMREM cubemaps and `scene.environment` are not supported.");
			return;
		}
		if (this._importanceEnvironment === null) this._importanceEnvironment = new ImportanceSampledEnvironment(this.envImportanceSampling);
		this._importanceEnvironment.updateFrom(hdr);
		this._buildSSRMaterial();
	}
	/**
	* Intensity multiplier for the importance-sampled env contribution.
	* Only available after {@link setEnvMap} has been called.
	*
	* @type {?UniformNode<float>}
	*/
	get envMapIntensity() {
		return this._importanceEnvironment !== null ? this._importanceEnvironment.intensity : null;
	}
	/**
	* This method is used to render the effect once per frame.
	*
	* @param {NodeFrame} frame - The current node frame.
	*/
	updateBefore(frame) {
		const { renderer } = frame;
		this._cameraWorldMatrix.value.copy(this.camera.matrixWorld);
		this._cameraWorldPosition.value.copy(this.camera.position);
		_rendererState = RendererUtils.resetRendererState(renderer, _rendererState);
		const ssrRenderTarget = this._ssrRenderTarget;
		const blurRenderTarget = this._blurRenderTarget;
		const size = renderer.getDrawingBufferSize(_size);
		_quadMesh.material = this._ssrMaterial;
		this.setSize(size.width, size.height);
		this._noiseIndex.value = (this._noiseIndex.value + 1) % 0x7fffffff;
		renderer.setMRT(null);
		renderer.setClearColor(0, 0);
		renderer.setRenderTarget(ssrRenderTarget);
		_quadMesh.name = "SSR [ Reflections ]";
		_quadMesh.render(renderer);
		if (this.stochastic === false && this.roughnessNode !== null) for (let i = 0; i < blurRenderTarget.texture.mipmaps.length; i++) {
			_quadMesh.material = i === 0 ? this._copyMaterial : this._blurMaterial;
			this._blurSpread.value = i;
			renderer.setRenderTarget(blurRenderTarget, 0, i);
			_quadMesh.name = "SSR [ Blur Level " + i + " ]";
			_quadMesh.render(renderer);
		}
		RendererUtils.restoreRendererState(renderer, _rendererState);
	}
	/**
	* This method is used to setup the effect's TSL code.
	*
	* @param {NodeBuilder} builder - The current node builder.
	* @return {PassTextureNode}
	*/
	setup(builder) {
		const uvNode = uv$1();
		const pointToLineDistance = Fn(([point, linePointA, linePointB]) => {
			return cross(point.sub(linePointA), point.sub(linePointB)).length().div(linePointB.sub(linePointA).length());
		}, {
			point: "vec3",
			linePointA: "vec3",
			linePointB: "vec3",
			return: "float"
		});
		const pointPlaneDistance = Fn(([point, planePoint, planeNormal]) => {
			const d = mul(planeNormal.x, planePoint.x).add(mul(planeNormal.y, planePoint.y)).add(mul(planeNormal.z, planePoint.z)).negate().toVar();
			return mul(planeNormal.x, point.x).add(mul(planeNormal.y, point.y)).add(mul(planeNormal.z, point.z)).add(d);
		}, {
			point: "vec3",
			planePoint: "vec3",
			planeNormal: "vec3",
			return: "float"
		});
		const getViewZ = Fn(([depth]) => {
			let viewZNode;
			if (this.camera.isPerspectiveCamera) viewZNode = perspectiveDepthToViewZ(depth, this._cameraNear, this._cameraFar);
			else viewZNode = orthographicDepthToViewZ(depth, this._cameraNear, this._cameraFar);
			return viewZNode;
		});
		const sampleDepth = (uv) => projectionDepth(this.depthNode.sample(uv).r, this._cameraNear, this._cameraFar);
		const sampleMarchNoise = this.stochastic === true ? bindAnalyticNoise(this._resolution, 47) : null;
		const computeScreenBorderFactor = Fn(([uvCoord, borderWidth]) => {
			const border = borderWidth.max(1e-4);
			return min(min(uvCoord.x, float(1).sub(uvCoord.x)), min(uvCoord.y, float(1).sub(uvCoord.y))).smoothstep(0, border).smoothstep(0, 1).pow(.125);
		}, {
			uvCoord: "vec2",
			borderWidth: "float",
			return: "float"
		});
		const ssr = Fn(() => {
			const noise = this.stochastic === true ? sampleMarchNoise(uvNode, this._noiseIndex) : null;
			const depthSize = vec2(textureSize(this.depthNode)).toConst();
			const uvPos = uvNode.mul(depthSize).floor().add(.5).div(depthSize).toVar();
			const depth = sampleDepth(uvPos).toVar();
			isBackgroundDepth(depth).discard();
			const viewPosition = getViewPosition(uvPos, depth, this._cameraProjectionMatrixInverse).toVar();
			const worldPosition = this._cameraWorldMatrix.mul(vec4(viewPosition, 1)).xyz.toVar();
			const viewNormal = this.normalNode.rgb.normalize().toVar();
			const viewIncidentDir = (this.camera.isPerspectiveCamera ? normalize(viewPosition) : vec3(0, 0, -1)).toVar();
			const metalness = float(this.metalnessNode);
			if (this.stochastic === false && this._reflectNonMetals === false) metalness.lessThanEqual(0).discard();
			const roughness = float(this.roughnessNode);
			const glossiness = min(roughness.div(.25), 1).oneMinus();
			const surfaceBorderFactor = this.screenEdgeFadeBlack ? computeScreenBorderFactor(uvPos, this.screenEdgeFade) : null;
			const hitBorderWidth = this.screenEdgeFade.mul(glossiness);
			const V = viewIncidentDir.negate().normalize().toVar();
			let viewReflectDir, finalSampleWeight, specDominantFactor;
			let sampleEnvReflection = null;
			if (this.stochastic === false) {
				viewReflectDir = reflect(viewIncidentDir, viewNormal).normalize().toVar();
				finalSampleWeight = vec3(metalness);
				specDominantFactor = float(1);
			} else {
				const Xi = noise.toVar();
				Xi.y.assign(mix(Xi.y, 0, this.mirrorBias.mul(Xi.w.sqrt())));
				const albedo = (this.specularNode === null && this.diffuseNode !== null ? this.diffuseNode.sample(uvPos).rgb : vec3(1)).toVar();
				const ggxSample = ggxReflectionSample(viewNormal, V, roughness, metalness, albedo, Xi, this.specularNode, this.specularF90Node ?? 1).toVar();
				If(ggxSample.get("reflectDir").dot(viewNormal).lessThan(0), () => {
					ggxSample.assign(ggxReflectionSample(viewNormal, V, roughness, metalness, albedo, Xi.add(Xi.mul(7)).fract(), this.specularNode, this.specularF90Node ?? 1));
				});
				viewReflectDir = ggxSample.get("reflectDir").toVar();
				finalSampleWeight = ggxSample.get("sampleWeight").toVar();
				specDominantFactor = getSpecularDominantFactor(ggxSample.get("NdotV"), roughness).toVar();
				sampleEnvReflection = () => {
					if (this._importanceEnvironment === null) return vec3(0);
					const envColor = vec3(0).toVar();
					if (this.envImportanceSampling) {
						const Xi2 = bindAnalyticNoise(this._resolution, 59)(uvPos, this._noiseIndex);
						envColor.assign(this._importanceEnvironment.sampleEnvironmentMIS({
							cameraWorldMatrix: this._cameraWorldMatrix,
							viewReflectDir,
							N: viewNormal,
							V,
							alpha: ggxSample.get("alpha"),
							f0: ggxSample.get("f0"),
							f90: ggxSample.get("f90"),
							Xi2
						}));
					} else envColor.assign(this._importanceEnvironment.sampleEnvironmentBRDF({
						cameraWorldMatrix: this._cameraWorldMatrix,
						viewReflectDir,
						N: viewNormal,
						V,
						alpha: ggxSample.get("alpha"),
						f0: ggxSample.get("f0"),
						f90: ggxSample.get("f90")
					}));
					return envColor;
				};
			}
			const reprojectHitPointHistory = (uvHit, color) => {
				if (!(this.historyTexture && this.velocityTexture)) return color;
				const velocity = this.velocityTexture.sample(uvHit).xy;
				const historyUV = uvHit.sub(velocity);
				const historyBounce = texture(this.historyTexture, historyUV).toVar();
				const sampleDecay = historyBounce.a.oneMinus();
				return color.add(historyBounce.rgb.mul(sampleDecay));
			};
			const applyHitEdgeFade = (reflectColor, uvS, hitBorderWidth) => {
				if (this.screenEdgeFadeBlack) {
					const hitBorderFactor = computeScreenBorderFactor(uvS, this.screenEdgeFade);
					reflectColor.rgb.mulAssign(hitBorderFactor);
				} else {
					const hitBorderFactor = computeScreenBorderFactor(uvS, hitBorderWidth);
					If(hitBorderFactor.lessThan(1), () => {
						reflectColor.rgb.assign(mix(sampleEnvReflection().mul(this.environmentIntensity), reflectColor.rgb, hitBorderFactor));
					});
				}
			};
			const maxReflectRayLen = this.maxDistance.div(dot(viewIncidentDir.negate(), viewNormal).max(1e-4)).toVar();
			const d1viewPosition = viewPosition.add(viewReflectDir.mul(maxReflectRayLen)).toVar();
			if (this.camera.isPerspectiveCamera) If(d1viewPosition.z.greaterThan(this._cameraNear.negate()), () => {
				const t = sub(this._cameraNear.negate(), viewPosition.z).div(viewReflectDir.z);
				d1viewPosition.assign(viewPosition.add(viewReflectDir.mul(t)));
			});
			const d0 = uvPos.mul(this._resolution).xy.toVar();
			const d1 = getScreenPosition(d1viewPosition, this._cameraProjectionMatrix).mul(this._resolution).toVar();
			const extent = d1.sub(d0).toVar();
			const exitT = vec2(extent.x.greaterThanEqual(0).select(this._resolution.x.sub(d0.x), d0.x), extent.y.greaterThanEqual(0).select(this._resolution.y.sub(d0.y), d0.y)).div(extent.abs().max(1e-6));
			const clipT = min(exitT.x, exitT.y).min(1).toConst();
			If(clipT.lessThan(1), () => {
				d1.assign(d0.add(extent.mul(clipT)));
				d1viewPosition.assign(this.camera.isPerspectiveCamera ? mix(viewPosition.div(viewPosition.z), d1viewPosition.div(d1viewPosition.z), clipT).div(mix(viewPosition.z.reciprocal(), d1viewPosition.z.reciprocal(), clipT)) : mix(viewPosition, d1viewPosition, clipT));
			});
			const xLen = d1.x.sub(d0.x).toVar();
			const yLen = d1.y.sub(d0.y).toVar();
			const rayLen = max(xLen.abs(), yLen.abs()).max(1).toVar();
			const totalStep = int(this.stochastic === false ? trunc(max(abs(xLen), abs(yLen)).mul(this.quality.clamp())).max(int(1)).toConst() : this.quality.clamp().mul(MAX_STEPS).max(float(1))).toConst();
			const xSpan = xLen.div(totalStep).toVar();
			const ySpan = yLen.div(totalStep).toVar();
			const stepVec = vec2(xSpan, ySpan).toVar();
			const invResolution = vec2(float(1), float(1)).div(this._resolution).toVar();
			const uvPixelStepX = vec2(invResolution.x, float(0)).toVar();
			const output = vec4(0).toVar();
			const hit = float(0).toVar();
			const recipVPZ = float(1).div(viewPosition.z).toConst();
			const recipD1VPZ = float(1).div(d1viewPosition.z).toConst();
			const reflectRayZAt = this.camera.isPerspectiveCamera ? (sVal) => float(1).div(recipVPZ.add(sVal.mul(recipD1VPZ.sub(recipVPZ)))) : (sVal) => viewPosition.z.add(sVal.mul(d1viewPosition.z.sub(viewPosition.z)));
			const rayPointAt = this.camera.isPerspectiveCamera ? (sVal) => mix(viewPosition.div(viewPosition.z), d1viewPosition.div(d1viewPosition.z), sVal).mul(reflectRayZAt(sVal)) : (sVal) => mix(viewPosition, d1viewPosition, sVal);
			const screenPosAt = (sVal) => d0.add(stepVec.mul(sVal.mul(totalStep)));
			const sampleFraction = this.stochastic === false ? (idx) => idx.div(totalStep) : (idx) => max(idx.add(noise.z.sub(.5)).div(totalStep).pow(this.stepExponent), idx.div(rayLen));
			const foundHit = bool(false).toVar();
			const hitSLo = float(0).toVar();
			const hitSHi = float(0).toVar();
			const hitUvS = vec2(0).toVar();
			const hitD = float(0).toVar();
			const previousS = float(0).toVar();
			const previousInFront = bool(true).toVar();
			const canRefine = bool(false).toVar();
			Loop({
				start: int(1),
				end: totalStep
			}, ({ i }) => {
				const s = sampleFraction(float(i)).toVar();
				If(s.greaterThan(1), () => {
					Break();
				});
				const xy = screenPosAt(s).toVar();
				If(xy.x.lessThan(0).or(xy.x.greaterThan(this._resolution.x)).or(xy.y.lessThan(0)).or(xy.y.greaterThan(this._resolution.y)), () => {
					Break();
				});
				const uvS = xy.mul(invResolution).toVar();
				const d = sampleDepth(uvS).toVar();
				const vZ = getViewZ(d).toVar();
				const viewReflectRayZ = reflectRayZAt(s).toVar();
				const lastS = previousS.toVar();
				const lastInFront = previousInFront.toVar();
				previousS.assign(s);
				previousInFront.assign(viewReflectRayZ.greaterThan(vZ));
				If(isBackgroundDepth(d).not().and(viewReflectRayZ.lessThanEqual(vZ)), () => {
					const vP = getViewPosition(uvS, d, this._cameraProjectionMatrixInverse).toVar();
					const away = pointToLineDistance(vP, viewPosition, d1viewPosition).toVar();
					const uvNeighbor = uvS.add(uvPixelStepX).toVar();
					const minThickness = getViewPosition(uvNeighbor, d, this._cameraProjectionMatrixInverse).toVar().x.sub(vP.x).mul(3).toVar();
					const stepLength = distance(rayPointAt(lastS), rayPointAt(s));
					const tk = (this.binaryRefine ? max(max(minThickness, this.thickness), stepLength) : max(minThickness, this.thickness)).toVar();
					If(away.lessThanEqual(tk), () => {
						const vN = this.normalNode.sample(uvS).rgb.normalize().toVar();
						If(dot(viewReflectDir, vN).greaterThanEqual(0), () => {
							Continue();
						});
						if (this.stochastic === false) {
							const distance = pointPlaneDistance(vP, viewPosition, viewNormal).toVar();
							If(distance.greaterThan(this.maxDistance), () => {
								Break();
							});
						}
						foundHit.assign(true);
						hitUvS.assign(uvS);
						hitD.assign(d);
						if (this.binaryRefine) {
							canRefine.assign(lastInFront);
							hitSLo.assign(lastS);
							hitSHi.assign(s);
						}
						Break();
					});
				});
			});
			If(foundHit, () => {
				if (this.binaryRefine) If(canRefine, () => {
					Loop({
						start: int(0),
						end: int(8),
						type: "int",
						condition: "<"
					}, () => {
						const sMid = hitSLo.add(hitSHi).mul(.5).toVar();
						const uvMid = screenPosAt(sMid).mul(invResolution).toConst();
						const sceneZMid = getViewZ(sampleDepth(uvMid));
						const frontFacing = dot(viewReflectDir, this.normalNode.sample(uvMid).rgb.normalize()).lessThan(0);
						If(reflectRayZAt(sMid).lessThanEqual(sceneZMid).and(frontFacing), () => {
							hitSHi.assign(sMid);
						}).Else(() => {
							hitSLo.assign(sMid);
						});
					});
					hitUvS.assign(screenPosAt(hitSHi).mul(invResolution));
					hitD.assign(sampleDepth(hitUvS));
				});
				const uvS = hitUvS;
				const vP = getViewPosition(uvS, hitD, this._cameraProjectionMatrixInverse).toVar();
				const distancePointPlane = this.stochastic === false ? pointPlaneDistance(vP, viewPosition, viewNormal).toVar() : float(0);
				const withinRange = distancePointPlane.lessThanEqual(this.maxDistance).toVar();
				if (this.binaryRefine) {
					const neighbor = getViewPosition(uvS.add(uvPixelStepX), hitD, this._cameraProjectionMatrixInverse);
					const tk = max(neighbor.x.sub(vP.x).mul(3), this.thickness);
					withinRange.assign(withinRange.and(isBackgroundDepth(hitD).not()).and(pointToLineDistance(vP, viewPosition, d1viewPosition).lessThanEqual(tk)));
					withinRange.assign(withinRange.and(dot(viewReflectDir, this.normalNode.sample(uvS).rgb.normalize()).lessThan(0)));
				}
				If(withinRange, () => {
					const hitWorldPosition = this._cameraWorldMatrix.mul(vec4(vP, 1)).xyz.toVar();
					const worldDistance = distance(worldPosition, hitWorldPosition).mul(specDominantFactor).toVar();
					const reflectColor = this.colorNode.sample(uvS).toVar();
					reflectColor.rgb.assign(reprojectHitPointHistory(uvS, reflectColor.rgb));
					if (this.stochastic === true) applyHitEdgeFade(reflectColor, uvS, hitBorderWidth);
					let weightedColor = reflectColor.rgb.mul(finalSampleWeight);
					if (this.stochastic === false) {
						const ratio = float(1).sub(distancePointPlane.div(this.maxDistance)).toVar();
						const attenuation = ratio.mul(ratio).toVar();
						const fresnelCoe = div(dot(viewIncidentDir, viewReflectDir).add(1), 2).toVar();
						weightedColor = weightedColor.mul(attenuation.mul(fresnelCoe));
					}
					hit.assign(1);
					output.assign(vec4(weightedColor, worldDistance));
				});
			});
			If(hit.equal(0), () => {
				if (this.stochastic === true) {
					output.assign(vec4(sampleEnvReflection().mul(this.environmentIntensity), float(ENV_RAY_LENGTH)));
					if (this.screenEdgeFadeBlack) output.rgb.mulAssign(surfaceBorderFactor);
				}
			});
			const lum = luminance(output.rgb).max(1e-4).toVar();
			output.rgb.mulAssign(this.maxLuminance.div(lum).min(1));
			output.rgb.mulAssign(this.intensity);
			return output.max(0);
		});
		this._ssrFn = ssr;
		this._sharedContext = builder.getSharedContext();
		this._buildSSRMaterial();
		const reflectionBuffer = texture(this._ssrRenderTarget.texture);
		if (this.stochastic === false) this._buildBlurMaterial();
		this._copyMaterial.fragmentNode = reflectionBuffer;
		this._copyMaterial.needsUpdate = true;
		return this.getTextureNode();
	}
	getRenderTarget() {
		return this._ssrRenderTarget;
	}
	/**
	* Frees internal resources. This method should be called
	* when the effect is no longer required.
	*/
	dispose() {
		super.dispose();
		this._ssrRenderTarget.dispose();
		this._blurRenderTarget.dispose();
		this._ssrMaterial.dispose();
		this._blurMaterial.dispose();
		this._copyMaterial.dispose();
		if (this._importanceEnvironment !== null) {
			this._importanceEnvironment.dispose();
			this._importanceEnvironment = null;
		}
	}
};
/**
* TSL function for creating screen space reflections (SSR).
*
* @tsl
* @function
* @param {Node<vec4>} colorNode - The node that represents the beauty pass.
* @param {Node<float>} depthNode - A node that represents the beauty pass's depth.
* @param {Node<vec3>} normalNode - A node that represents the beauty pass's normals.
* @param {SSRNodeOptions} [options] - Optional inputs for material and environment data.
* @returns {SSRNode}
*/
var ssr = (colorNode, depthNode, normalNode, options = {}) => new SSRNode(nodeObject(colorNode), nodeObject(depthNode), nodeObject(normalNode), options);
// node_modules/@threedog/post-effects/threeNodes.js
/** @import { PostEffect } from 'threedog' */
/** Default reach and depth tolerance of the reflections as shares of the camera's far plane: 5 m and 0.1 m at far 1000 */
var MAX_DISTANCE_OF_FAR = .005;
var THICKNESS_OF_FAR = 1e-4;
/**
* Screen-space reflections (three's SSRNode, mirror mode: one ray per pixel, blurred by roughness), added to the scene color in the hdr slot. Its low level halves the steps and the target.
* A surface reflects in proportion to its metalness, and one at metalness 0 is skipped (three's early-out): a wet or polished stone floor wants a small metalness.
* Why reflectNonMetals is not offered: in this mode three weights the ray by metalness, so the flag only spends the rays on surfaces that then add black.
* It reflects only what is on screen: things behind the camera or off the edge fade out, and the environment map stays the reflection there.
* Known limit, double counting: where a ray hits, three's lighting has already added the environment's specular to that pixel, and the reflection comes on top of it.
* three keeps that term inside each material's lighting, never in a buffer, so a post effect cannot take it out; doing it in the lighting would recompile every lit material
* of the game when the effect is added. Tune by eye: in a closed place lower the reflective materials' envMapIntensity, under open sky lower intensity.
* @param {{ intensity?: number, maxDistance?: number, thickness?: number, quality?: number, resolutionScale?: number, blurQuality?: number, binaryRefine?: boolean,
*   setup?: (ssr: any) => void, order?: number, enabled?: boolean, name?: string }} [o]
*   intensity: how strong; maxDistance: world units, how far a reflected thing may stand from the surface (it fades toward there); thickness: how deep a thing on screen counts
*   as solid behind its front (maxDistance and thickness not given: 0.5% and 0.01% of the camera's far, so they follow it); quality: 0 to 1, steps per ray (up to 64); resolutionScale: size of the reflection target against the screen. These change in place.
*   resolutionScale defaults to 0.5: a screen-filling mirror cost +12.5 ms at 1080p at 1 and +2.9 ms at 0.5 on an integrated GPU (docs/testing/perf.md 6b), and the roughness blur hides
*   the half size; a sharp mirror sets 1. Cost follows the pixel count (pixel ratio too) and grows with maxDistance.
*   Built into the shader, so set() of them rebuilds the chain: blurQuality (kernel of the roughness blur), binaryRefine (sharper contact where a thing meets the mirror).
*   setup(ssr): gets three's SSRNode each time the chain builds it.
* @returns {PostEffect}
*/
var reflections = /* @__PURE__ */ effect(function reflections({ intensity = 1, maxDistance, thickness, quality = .5, resolutionScale = .5, blurQuality = 2, binaryRefine = false, setup, order = 3, enabled, name = "reflections" } = {}) {
	/** @type {any} */ let node = null;
	return {
		...declared(reflections),
		name,
		slot: "hdr",
		order,
		enabled,
		needsBuffers: ["normal", "metalRough"],
		params: {
			intensity,
			maxDistance,
			thickness,
			quality,
			resolutionScale,
			blurQuality,
			binaryRefine
		},
		levels: { low: {
			quality: .25,
			resolutionScale: .25
		} },
		node(input, { tsl, p, params, scenePass, buffer, camera, display }) {
			const mr = buffer("metalRough");
			node = display.own(ssr(display.texture(input), scenePass.getTextureNode("depth"), scenePass.getTextureNode("normal"), {
				metalnessNode: mr.x,
				roughnessNode: mr.y,
				binaryRefine: params.binaryRefine,
				camera
			}));
			display.own({ dispose() {
				node = null;
			} });
			const ofFar = (share) => tsl.uniform(0).onRenderUpdate(() => camera.far * share);
			Object.assign(node, {
				intensity: p.intensity,
				maxDistance: p.maxDistance ?? ofFar(MAX_DISTANCE_OF_FAR),
				thickness: p.thickness ?? ofFar(THICKNESS_OF_FAR),
				quality: p.quality,
				blurQuality: params.blurQuality
			});
			Object.defineProperty(node, "resolutionScale", {
				get: () => p.resolutionScale.value,
				set(v) {
					p.resolutionScale.value = v;
				}
			});
			setup?.(node);
			return tsl.vec4(input.rgb.add(node.getTextureNode().rgb), input.a);
		},
		facts: () => node ? {
			surfaces: "metalness above 0, in proportion",
			target: node._resolution.value.toArray()
		} : null
	};
}, {
	cost: "high",
	on: "engine.gfx.post.add(reflections())",
	recipe: "recipes/23-lighting.md \"Reflections\"",
	limits: "screen space: what is off screen is not reflected; it adds on top of the environment map"
});
/**
* Temporal antialiasing (three's TAAUNode): averages jittered frames, so it also clears the dots of every stochastic effect before it.
* It is the one algorithm at every render scale: the scene drawn at the buffer size (scale 1) is TAAU at 1:1, and below it the same node also upscales to the buffer.
* Runs last in the hdr slot. It replaces MSAA while it is on. Moving things can trail; judge it in motion.
* @param {{ order?: number, enabled?: boolean, name?: string }} [o]
* @returns {PostEffect}
*/
var temporalAA = /* @__PURE__ */ effect(function temporalAA({ order = 900, enabled, name = "temporalAA" } = {}) {
	return {
		...declared(temporalAA),
		name,
		slot: "hdr",
		order,
		enabled,
		needsBuffers: ["velocity"],
		node: (input, { scenePass, camera, display }) => {
			const beauty = display.texture(input), depth = scenePass.getTextureNode("depth"), vel = scenePass.getTextureNode("velocity");
			if (!beauty.isRTTNode && !beauty.isPassTextureNode) throw codedError("post-effect", `post effect '${name}': TAAU needs its input as a render target or the scene pass's texture, got ${beauty.type ?? typeof beauty}`);
			return display.taau(beauty, depth, vel, camera);
		}
	};
}, {
	cost: "medium",
	on: "engine.gfx.post.add(temporalAA())",
	recipe: "recipes/23-lighting.md \"Temporal antialiasing\"",
	limits: "smears fast motion a little; replaces MSAA while on; its input must be a render target or the scene pass texture (what the chain hands it; a plain texture node of your own in front of it is refused by name)",
	acts: "antialias"
});
// node_modules/@threedog/post-effects/index.js
/** @import { PostEffect } from 'threedog' */
var LUMA = [
	.2126,
	.7152,
	.0722
];
var LUMA_601 = [
	.299,
	.587,
	.114
];
/**
* Color grading (ldr slot): contrast, saturation, warm/cool shift and an optional 3D LUT, in one node.
* It reads the picture after tone mapping and the output encoding (display sRGB, 0..1), so a LUT is one made on a finished display image, and
* nothing here tone-maps again; for a grade on linear light before the tone curve, write an hdr effect of your own.
* @example
* import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js';
* const { texture3D } = await new LUTCubeLoader().loadAsync('/luts/warm.cube');
* engine.gfx.post.add(lut({ lut: texture3D, amount: 0.8, saturation: 1.1, temperature: 0.2 }))
* @param {{ lut?: import('three').Data3DTexture | null, amount?: number, contrast?: number, saturation?: number, temperature?: number, enabled?: boolean, order?: number }} [o]
*   lut: a 3D LUT texture (null = only the numbers below); amount: how much of the LUT result to use (0..1); contrast, saturation: 1 = unchanged;
*   temperature: -1 cool .. 1 warm
* @returns {PostEffect}
*/
var lut = /* @__PURE__ */ effect(function lut({ lut: table = null, amount = 1, contrast = 1, saturation = 1, temperature = 0, enabled, order = 10 } = {}) {
	return {
		...declared(lut),
		name: "lut",
		slot: "ldr",
		order,
		enabled,
		params: {
			lut: table,
			amount,
			contrast,
			saturation,
			temperature
		},
		node: (color, { tsl: T, p, params }) => {
			let c = color.rgb.add(T.vec3(p.temperature.mul(.06), 0, p.temperature.mul(-.06)));
			c = T.clamp(c.sub(.5).mul(p.contrast).add(.5), 0, 1);
			c = T.mix(T.vec3(T.dot(c, T.vec3(...LUMA))), c, p.saturation);
			if (params.lut) {
				const n = params.lut.image.width;
				c = T.mix(c, T.texture3D(params.lut, T.clamp(c, 0, 1).mul((n - 1) / n).add(.5 / n)).rgb, p.amount);
			}
			return T.vec4(c, color.a);
		}
	};
}, {
	cost: "low",
	on: "engine.gfx.post.add(lut({ lut: texture3D }))",
	recipe: "recipes/24-post.md \"Post effect chain\"",
	limits: "grades the finished display image (after tone mapping), not linear light"
});
/**
* A 3D LUT that snaps every color to the nearest of `colors` (nearest in display sRGB), for lut({ lut }): the picture then holds only those colors.
* Nearest filtering on purpose: a linear lookup would blend neighbors into colors outside the palette. Whatever runs after lut (grain, vignette) moves off it again.
* @example engine.gfx.post.add(lut({ lut: paletteLut([0x101014, 0x8a8a90, 0xf4f1e8]), saturation: 0 }))
* @param {import('three').ColorRepresentation[]} colors at least 2
* @param {number} [size] cells per side; a higher size places the borders between colors more finely
* @returns {import('three').Data3DTexture}
*/
function paletteLut(colors, size = 32) {
	if (!Array.isArray(colors) || colors.length < 2) throw codedError("post-effect", "paletteLut(colors): colors must be an array of at least 2 colors, e.g. [0x101014, 0xf4f1e8]");
	const pal = colors.map((c) => new Color(c).getRGB({
		r: 0,
		g: 0,
		b: 0
	}, SRGBColorSpace));
	const data = new Uint8Array(size ** 3 * 4);
	for (let i = 0, b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++, i += 4) {
		const x = r / (size - 1), y = g / (size - 1), z = b / (size - 1);
		let best = pal[0], bestD = 1e400;
		for (const c of pal) {
			const d = (c.r - x) ** 2 + (c.g - y) ** 2 + (c.b - z) ** 2;
			if (d < bestD) {
				bestD = d;
				best = c;
			}
		}
		data.set([
			best.r * 255 + .5,
			best.g * 255 + .5,
			best.b * 255 + .5,
			255
		], i);
	}
	const t = new Data3DTexture(data, size, size, size);
	t.format = RGBAFormat;
	t.minFilter = t.magFilter = NearestFilter;
	t.unpackAlignment = 1;
	t.needsUpdate = true;
	return t;
}
/**
* Film grain (ldr slot): per-pixel noise, a little weaker in highlights.
* @example engine.gfx.post.add(grain({ amount: 0.06 }))
* @param {{ amount?: number, size?: number, animated?: boolean, enabled?: boolean, order?: number }} [o]
*   amount: noise strength; size: grain size in device pixels; animated: new noise every frame (24 per second)
* @returns {PostEffect}
*/
var grain = /* @__PURE__ */ effect(function grain({ amount = .06, size = 1, animated = true, enabled, order = 30 } = {}) {
	return {
		...declared(grain),
		name: "grain",
		slot: "ldr",
		order,
		enabled,
		params: {
			amount,
			size,
			animated
		},
		node: (color, { tsl: T, p, time }) => {
			const q = T.floor(T.screenUV.mul(T.screenSize).div(T.max(p.size, 1))), frame = T.floor(time.mul(24)).mul(17).mul(p.animated);
			const n = T.hash(q.x.toInt().add(q.y.toInt().mul(8192)).add(frame.toInt())).sub(.5);
			return T.vec4(color.rgb.add(n.mul(p.amount).mul(T.float(1).sub(T.dot(color.rgb, T.vec3(...LUMA_601)).mul(.5)))), color.a);
		}
	};
}, {
	cost: "low",
	on: "engine.gfx.post.add(grain())",
	recipe: "recipes/24-post.md \"Post effect chain\"",
	limits: "noise on the screen, not on surfaces: it does not move with the world"
});
/**
* Vignette (ldr slot): darker screen corners.
* @example engine.gfx.post.add(vignette({ strength: 0.4 }))
* @param {{ strength?: number, start?: number, enabled?: boolean, order?: number }} [o]
*   strength: darkness at the corners (0..1); start: distance from the center where darkening begins (0 center .. 1 corner)
* @returns {PostEffect}
*/
var vignette = /* @__PURE__ */ effect(function vignette({ strength = .35, start = .45, enabled, order = 20 } = {}) {
	return {
		...declared(vignette),
		name: "vignette",
		slot: "ldr",
		order,
		enabled,
		params: {
			strength,
			start
		},
		node: (color, { tsl: T, p }) => T.vec4(color.rgb.mul(T.float(1).sub(p.strength.mul(T.smoothstep(p.start, 1, T.screenUV.sub(.5).length().mul(1.4142))))), color.a)
	};
}, {
	cost: "low",
	on: "engine.gfx.post.add(vignette())",
	recipe: "recipes/24-post.md \"Post effect chain\"",
	limits: "darkens toward the corners of the screen only, no lens shape"
});
export { OUTLINE_OFF_LAYER, bloom, dof, grain, lut, outline, paletteLut, reflections, temporalAA, vignette };
