import * as THREE from 'three/webgpu';
import { pass, mrt, output, velocity, uniform, texture, uv, screenUV, screenCoordinate, screenSize, vec2, vec3, vec4, float, Fn, Loop, If, int, dot, max, min, mix, exp, pow, fract, sin, abs, smoothstep, length, normalize, interleavedGradientNoise, convertToTexture, rtt, renderOutput, luminance, lightShadowMatrix, getViewPosition, step, perspectiveDepthToViewZ } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export const U = {
  sun: uniform(new THREE.Vector3(0, 0, -1)), sunCol: uniform(new THREE.Color(1, 1, 1)), sunRad: uniform(0.03), sunLum: uniform(40), dust: uniform(1), dustCol: uniform(new THREE.Color(1, 1, 1)), scroll: uniform(new THREE.Vector3()), time: uniform(0), frame: uniform(0),
  heat: uniform(0), turbo: uniform(0), ready: uniform(0), boost: uniform(0), exp: uniform(1), flash: uniform(0), fade: uniform(0), pulse: uniform(0), shutter: uniform(0.5), expo: uniform(1), speed: uniform(92), hurt: uniform(0), cave: uniform(0), sat: uniform(1),
};
export const TIER = { ultra: { shadow: 4096, vol: 44, volScale: 0.5, blur: 10, motes: 1500, lod: 1, px: 2560 * 1440 }, high: { shadow: 3072, vol: 26, volScale: 0.4, blur: 6, motes: 900, lod: 0.75, px: 1920 * 1080 }, low: { shadow: 2048, vol: 12, volScale: 0.25, blur: 0, motes: 350, lod: 0.45, px: 1280 * 720 } };

export async function makeRenderer(canvas, forceWebGL) {
  const r = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; await r.init(); r.setClearColor(0x000000, 0); return r;
}
export function makeSun(tier) {
  const l = new THREE.DirectionalLight(0xffffff, 5); l.castShadow = true; const c = l.shadow.camera, n = 150; c.left = c.bottom = -n; c.right = c.top = n; c.near = 0.5; c.far = 1300; l.shadow.mapSize.set(TIER[tier].shadow, TIER[tier].shadow); l.shadow.bias = -0.0002; l.shadow.normalBias = 0.12; l.shadow.radius = 1.5; return l;
}
// The near plane of the shadow camera sits exactly at the rule's shade reach, so screen and rule agree on what is close enough to hide you
export function aimSun(light, d, reach, tier, ship) {
  const c = light.shadow.camera, D = _d.set(...d), side = _r.crossVectors(D, UP).normalize(), up = _u.crossVectors(side, D), texel = 300 / TIER[tier].shadow, f = _f.set(0, 0, -112);   // looks ahead of the ship, centred down the lane
  const m = f.dot(side), n = f.dot(up); _c.copy(side).multiplyScalar(Math.round(m / texel) * texel).addScaledVector(up, Math.round(n / texel) * texel);
  const along = D.dot(ship); light.position.copy(_c).addScaledVector(D, along + reach); light.target.position.copy(_c).addScaledVector(D, along - 100); light.target.updateMatrixWorld(); light.updateMatrixWorld();
  if (c.near !== 0.5 || c.far !== reach + 330) { c.near = 0.5; c.far = reach + 330; c.updateProjectionMatrix(); }
}
const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// 1 in sunlight, 0 in shade: the one lookup shared by dust, motes and vapour
export const makeSunVis = light => p => {
  const s = lightShadowMatrix(light).mul(vec4(p, 1)).xyz.toVar(), q = vec2(s.x, s.y.oneMinus()), ins = step(0, s.x).mul(step(s.x, 1)).mul(step(0, s.y)).mul(step(s.y, 1)).mul(step(s.z, 1));
  return mix(1, texture(light.shadow.map.depthTexture, q).level(0).compare(s.z.sub(0.0004)).r, ins);
};

export function makePipeline(renderer, scene, fx, camera, light, tier, noise) {
  const T = TIER[tier], pipe = new THREE.RenderPipeline(renderer); pipe.outputColorTransform = false; const low = tier === 'low';
  const main = low ? pass(scene, camera, { samples: 4 }) : pass(scene, camera); if (!low) { main.setMRT(mrt({ output, velocity: vec4(velocity, 0, 1) })); main.getTexture('velocity').type = THREE.HalfFloatType; }
  const col = main.getTextureNode('output'), depth = main.getTextureNode('depth'), vis = makeSunVis(light), zAt = u => perspectiveDepthToViewZ(depth.sample(u).r, float(camera.near), float(camera.far)).negate();
  const camW = uniform(camera.matrixWorld), camP = uniform(camera.projectionMatrixInverse), eye = uniform(new THREE.Vector3()).onRenderUpdate((_, s) => s.value.setFromMatrixPosition(camera.matrixWorld));

  // ---- sunlit dust: march the shadow map, so every body drags a dark corridor behind it
  const march = Fn(() => {
    const st = screenUV, d = depth.sample(st).r, vp = getViewPosition(st, d, camP), wp = camW.mul(vec4(vp, 1)).xyz, ray = wp.sub(eye).toVar(), len = length(ray).toVar(), dir = ray.div(len).toVar(), end = min(len, float(460)).toVar(), N = float(T.vol);
    const jit = interleavedGradientNoise(screenCoordinate.add(U.frame.mul(5.588238))), lit = float(0).toVar(), opt = float(0).toVar();
    Loop({ start: int(0), end: int(T.vol), type: 'int', condition: '<' }, ({ i }) => {
      const a = float(i).add(jit).div(N), t = a.mul(a).mul(end).toVar(), dt = a.mul(2).mul(end).div(N), p = eye.add(dir.mul(t)).toVar(), w = p.sub(U.scroll).toVar();
      const n = texture(noise, w.xz.mul(0.0031).add(w.y.mul(0.0017))).level(1).b.mul(texture(noise, w.zy.mul(0.0083).add(w.x.mul(0.004))).level(1).b.mul(1.3).add(0.35)), dens = smoothstep(0.10, 0.60, n).mul(2.3).add(0.07).mul(U.dust).mul(0.0021).mul(smoothstep(3, 26, t));
      opt.addAssign(dens.mul(dt)); lit.addAssign(vis(p).mul(dens).mul(dt).mul(exp(opt.negate())));
    });
    const c = dot(dir, U.sun), g = 0.68, ph = float(1 - g * g).div(pow(float(1 + g * g).sub(c.mul(2 * g)), 1.5)).mul(0.40).add(0.008);
    return vec4(U.sunCol.mul(U.dustCol).mul(lit).mul(ph).mul(0.13), exp(opt.negate().mul(0.3)));
  });
  const vol = rtt(march(), null, null, { type: THREE.HalfFloatType, resolutionScale: T.volScale }), V = Fn(() => {                                       // depth-aware upsample: fog keeps to its own side of every silhouette
    const sz = screenSize.mul(T.volScale).floor(), g = screenUV.mul(sz).sub(0.5), b = g.floor(), f = g.sub(b), z = zAt(screenUV), sum = vec4(0).toVar(), w = float(0).toVar();
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const u = b.add(vec2(i, j)).add(0.5).div(sz), k = (i ? f.x : f.x.oneMinus()).mul(j ? f.y : f.y.oneMinus()).add(0.02).div(abs(zAt(u).sub(z)).div(z).mul(22).add(0.03)); sum.addAssign(vol.sample(u).mul(k)); w.addAssign(k); } return sum.div(w);
  })();
  let img = vec4(min(col.rgb, vec3(9)).mul(V.a).add(V.rgb), 1);
  if (!low) {
    const vel = main.getTextureNode('velocity'); img = traa(convertToTexture(img), depth, vel, camera);
    const src = convertToTexture(img), v0 = vel.sample(screenUV).xy.mul(vec2(0.5, -0.5)).mul(U.shutter), z0 = zAt(screenUV);
    img = Fn(() => {                                                          // shutter blur that never smears the ship over the background
      const v = v0.toVar(), m = length(v).toVar(); v.mulAssign(min(m, 0.045).div(max(m, 1e-5))); const j = interleavedGradientNoise(screenCoordinate).sub(0.5), sum = src.sample(screenUV).rgb.toVar(), w = float(1).toVar(), n = T.blur;
      for (let i = 0; i < n; i++) { const u = screenUV.add(v.mul(float((i + 0.5) / n - 0.5).add(j.div(n)))), z = zAt(u), k = step(24, z).max(step(z0, 24)); sum.addAssign(src.sample(u).rgb.mul(k)); w.addAssign(k); }
      return vec4(sum.div(w), 1);
    })();
  }
  const fxp = pass(fx.scene, camera, low ? { samples: 1 } : {}); fx.depth(zAt(screenUV).negate()); const F = fxp.getTextureNode();
  const lt = convertToTexture(vec4(min(img.rgb.mul(F.a.clamp(0, 1).oneMinus()).add(F.rgb), vec3(9)), 1));
  // ---- lens
  const c = screenUV.sub(0.5), r2 = dot(c, c), off = c.mul(r2).mul(float(0.0016).add(U.pulse.mul(0.014)));
  const im = vec3(lt.sample(screenUV.sub(off)).r, lt.sample(screenUV).g, lt.sample(screenUV.add(off)).b), bl = bloom(lt, 0.16, 0.62, 1.15);
  let o = im.add(bl.rgb).mul(U.expo).add(vec3(1).mul(U.flash)); o = o.mul(smoothstep(0.12, 1.05, r2.mul(1.75)).mul(0.62).oneMinus());
  o = mix(o, vec3(luminance(o)).mul(vec3(1.25, 0.32, 0.4)), U.hurt.mul(smoothstep(0.05, 0.5, r2)).mul(0.75));
  const g = renderOutput(vec4(o, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb, l = luminance(g), pn = mix(vec3(l), g, float(1.22).mul(U.sat)), cv = pn.mul(pn).mul(pn.mul(-2).add(3)).clamp(0, 1), gr = fract(sin(dot(screenUV.mul(vec2(1931.7, 1187.3)).add(fract(U.time.mul(7.13)).mul(91)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5);
  pipe.outputNode = vec4(mix(pn, cv, 0.62).add(gr.mul(0.02)).mul(U.fade.oneMinus()), 1); pipe.vis = vis; return pipe;
}

// what bare metal reflects: black space, one hard star, a dim field of ice
export function makeEnv(renderer, d, rad, ice, star) {
  const s = new THREE.Scene(), add = (dir, size, color, k) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.45, '#777'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const m = new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); m.color = new THREE.Color(color).multiplyScalar(k); const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); p.position.copy(dir).normalize().multiplyScalar(10); p.lookAt(0, 0, 0); s.add(p); };
  const D = new THREE.Vector3(...d), big = Math.min(26, 5 + Math.tan(Math.min(rad, 0.9)) * 20); add(D, big, star, 3.2); add(D.clone().negate().add(new THREE.Vector3(0, -0.6, 0)), 22, ice, 0.13); add(new THREE.Vector3(0, 1, 0.5), 16, ice, 0.07); add(new THREE.Vector3(-D.x, 0.2, 0.9), 9, ice, 0.2);
  s.background = new THREE.Color(0.0022, 0.0026, 0.0034); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, 0.1, 100, { size: 256 }).texture; return t;
}
