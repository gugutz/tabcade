import * as THREE from 'three/webgpu';
import { Fn, If, mx_worley_noise_float, mx_noise_float, attribute, positionGeometry, normalGeometry, modelScale, modelViewMatrix, positionWorld, cameraPosition, normalView, normalWorld, uniform, texture, vec2, vec3, vec4, float, mix, pow, abs, max, min, dot, sin, fract, floor, normalize, smoothstep, clamp, uv, positionLocal, normalLocal, step, length, exp, atan, acos, cross, reflect, luminance, vertexColor } from 'three/tsl';
import { U } from './render.js';

const dirV = positionWorld.sub(cameraPosition).normalize();
// three planar projections in real units, normals blended in object space
function tri(tex, p, n, k, lvl) {
  const w = pow(abs(n), vec3(5)), W = w.div(w.x.add(w.y).add(w.z)), a = texture(tex, p.zy.mul(k)), b = texture(tex, p.xz.mul(k)), c = texture(tex, p.xy.mul(k));
  const A = a.rg.mul(2).sub(1), B = b.rg.mul(2).sub(1), C = c.rg.mul(2).sub(1);
  return { h: a.b.mul(W.x).add(b.b.mul(W.y)).add(c.b.mul(W.z)), n: vec3(0, A.y, A.x).mul(W.x).add(vec3(B.x, 0, B.y).mul(W.y)).add(vec3(C.x, C.y, 0).mul(W.z)) };
}
const toView = (n, sc) => modelViewMatrix.mul(vec4(n.div(sc), 0)).xyz.normalize();
const perObject = (k, d) => uniform(d).onObjectUpdate(({ object }, s) => { s.value = object.userData[k] ?? d; });
export const blackbody = t => vec3(smoothstep(0.22, 0.6, t).mul(0.5).add(smoothstep(0.5, 1, t).mul(2.7)), smoothstep(0.30, 0.65, t).mul(0.11).add(smoothstep(0.5, 1.02, t).mul(1.0)), smoothstep(0.7, 1.1, t).mul(0.45));

export function rockMat(rock, o = {}) {
  const m = new THREE.MeshStandardNodeMaterial(), sc = o.world ? vec3(1) : modelScale, p = positionGeometry.mul(sc).add(o.world ? 0 : perObject('seed', 0)), n = normalize(normalGeometry.div(sc));
  const a = tri(rock, p, n, o.big ? 1 / 210 : 1 / 58), b = tri(rock, p.yzx, n.yzx, o.big ? 1 / 47 : 1 / 15), c = tri(rock, p, n, o.big ? 1 / 11 : 1 / 3.7);
  const dz = length(positionWorld.sub(cameraPosition)), d1 = exp(dz.mul(o.big ? -0.0011 : -0.0035)), d2 = exp(dz.mul(o.big ? -0.006 : -0.016)), N = normalize(n.add(a.n.mul(1.0)).add(vec3(b.n.z, b.n.x, b.n.y).mul(0.8).mul(d1)).add(c.n.mul(0.45).mul(d2))), h = a.h.mul(0.6).add(mix(float(0.5), b.h, d1).mul(0.4)), macro = texture(rock, p.xz.mul(0.0061).add(p.y.mul(0.0047))).b;
  const frost = smoothstep(0.62, 0.80, macro.mul(0.55).add(h.mul(0.5)).add(N.y.mul(0.10)).add(o.frost || 0)), dark = mix(vec3(0.016, 0.0155, 0.016), vec3(0.092, 0.082, 0.073), smoothstep(0.2, 0.8, h));
  m.colorNode = mix(dark, vec3(0.50, 0.55, 0.60), frost.mul(0.85)); m.roughnessNode = mix(float(0.93), float(0.62), frost); m.metalnessNode = float(0); m.normalNode = toView(N, sc); m.envMapIntensity = 0.7;
  m.aoNode = smoothstep(0.05, 0.5, h).mul(0.7).add(0.3); return m;
}
// comet ice: frosted skin, dark clear depths, and light that leaks through towards you when the sun is behind it
export function iceMat(ice, rock, o = {}) {
  const m = new THREE.MeshPhysicalNodeMaterial(), sc = o.world ? vec3(1) : modelScale, p = positionGeometry.mul(sc).add(o.world ? 0 : perObject('seed', 0)), n = normalize(normalGeometry.div(sc)), k = o.world ? 1 / 22 : 1 / 13;
  const a = tri(ice, p, n, k), b = tri(rock, p, n, k * 2.6), far = tri(ice, p.mul(0.93).add(dirV.mul(1.9)), n, k * 0.62), g = tri(rock, p, n, k * 0.3), N = normalize(n.add(a.n.mul(0.5)).add(b.n.mul(0.42)).add(g.n.mul(0.6)));
  const crack = smoothstep(0.42, 0.92, a.h), deep = smoothstep(0.4, 1, far.h), snow = smoothstep(0.40, 0.66, g.h.mul(0.7).add(b.h.mul(0.35)).add(n.y.mul(0.12))), dirt = smoothstep(0.55, 0.8, g.h.oneMinus()).mul(o.world ? 0.85 : 0.35);
  const clear = mix(vec3(0.014, 0.024, 0.031), vec3(0.15, 0.195, 0.215), deep.mul(0.7)); let c = mix(clear, vec3(0.46, 0.50, 0.52), max(crack.mul(0.75), snow.mul(0.85))); c = mix(c, vec3(0.045, 0.042, 0.04), dirt);
  m.colorNode = c; m.roughnessNode = mix(float(0.16), float(0.74), max(snow, crack.mul(0.6))).add(dirt.mul(0.3)); m.metalnessNode = float(0); m.normalNode = toView(N, sc); m.ior = 1.31; m.envMapIntensity = 1.1;
  const nv = abs(dot(normalize(normalWorld), dirV)), thin = pow(nv.oneMinus(), 2.2).mul(0.85).add(deep.mul(deep).mul(0.42)).add(0.05), toSun = max(0, dot(dirV, U.sun)), glow = pow(toSun, 3.5).mul(1.15).add(0.012), tint = mix(vec3(0.040, 0.082, 0.102), vec3(0.42, 0.52, 0.56), crack.mul(0.55).add(deep.mul(0.45)).mul(thin.mul(0.7).add(0.3)));
  if (o.world) m.maskNode = attribute('cut', 'float').greaterThan(0);
  const vis = o.world ? attribute('glow', 'float') : perObject('vis', 1); m.emissiveNode = tint.mul(thin).mul(glow).mul(vis).mul(U.sunCol).mul(snow.mul(0.45).oneMinus()).mul(dirt.oneMinus()).mul(o.world ? 2.6 : 1.5).add(o.world ? tint.mul(U.cave).mul(0.010) : 0); return m;
}
// light thrown back at the pilot's side by the ice behind the camera: without it a ship flying at the Sun is only a silhouette
const bounce = (c, ao) => { const n = normalView; return c.mul(ao.mul(0.9).add(0.1)).mul(vec3(0.80, 0.93, 1).mul(pow(max(0, dot(n, normalize(vec3(-0.25, 0.75, 0.6)))), 1.6)).mul(0.62).add(vec3(1, 0.86, 0.7).mul(max(0, dot(n, normalize(vec3(0.7, -0.2, 0.65))))).mul(0.13)).add(0.045)).mul(mix(float(0.85), float(1.15), U.exp)); };
export function heroMat(src, rock) {
  const m = new THREE.MeshPhysicalNodeMaterial(); m.map = src.map; m.normalMap = src.normalMap; m.roughnessMap = m.metalnessMap = src.roughnessMap; m.normalScale.set(1, 1); m.envMapIntensity = 1.5; m.clearcoat = 0;
  const p = positionGeometry, lead = smoothstep(-1.2, -3.8, p.z), aft = smoothstep(1.6, 2.9, p.z).mul(smoothstep(0.9, 1.2, abs(p.x))), under = smoothstep(-0.2, -0.45, p.y).mul(0.7), t = texture(rock, p.xz.mul(0.35)).b;
  const orm = texture(src.roughnessMap, uv()); m.aoNode = orm.r;
  const hot = U.heat.mul(lead.mul(0.9).add(under).add(0.12)).mul(t.mul(0.7).add(0.62)); m.emissiveNode = blackbody(hot.mul(0.95)).mul(0.75).add(vec3(0.05, 0.9, 0.3).mul(aft).mul(U.boost.mul(0.22).add(0.012)).mul(orm.r)).add(bounce(texture(src.map, uv()).rgb, orm.r)); return m;
}
// radiator blades: heat is read here first
export function bladeMat(rock) {
  const m = new THREE.MeshStandardNodeMaterial(), u = uv(), rib = smoothstep(0.32, 0.42, abs(fract(u.y.mul(6)).sub(0.5))), spar = step(0.93, fract(u.x.mul(5).add(0.03))).max(step(0.965, u.x)).max(step(u.x, 0.05)), g = texture(rock, u.mul(vec2(0.9, 0.35))).b, slot = rib.oneMinus().mul(spar.oneMinus());
  m.colorNode = mix(vec3(0.022, 0.023, 0.025), mix(vec3(0.20, 0.19, 0.18), vec3(0.09, 0.075, 0.065), g), slot.oneMinus()); m.roughnessNode = mix(float(0.75), float(0.36), slot.oneMinus()); m.metalnessNode = slot.oneMinus().mul(0.9); m.envMapIntensity = 1.4;
  const T = U.heat.mul(1.12).sub(u.x.mul(0.28)).add(g.sub(0.5).mul(0.12)); m.emissiveNode = blackbody(T).mul(slot.mul(1.55).add(0.16)); return m;
}
export function coilMat() {
  const m = new THREE.MeshStandardNodeMaterial(), on = step(uv().x, U.turbo.add(0.002)), k = mix(float(0.55), float(3.6), U.boost).mul(mix(float(0.35), float(1), U.ready)); m.colorNode = vec3(0.02); m.roughnessNode = float(0.4); m.metalnessNode = float(0.6); m.emissiveNode = vec3(0.10, 1, 0.34).mul(on).mul(k).add(vec3(0.012, 0.03, 0.017)); return m;
}
// machines: R = baked occlusion, G = paint id
export function kitMat(rock, L) {
  const m = new THREE.MeshStandardNodeMaterial(), v = attribute('paint', 'vec2'), p = positionGeometry.mul(L.world ? modelScale : 1), n = normalGeometry, t = tri(rock, p.mul(vec3(1, 1, 0.35)), n, L.k || 0.34), f = tri(rock, p, n, (L.k || 0.34) * 3.1), id = v.y, is = i => step(abs(id.sub(i)), 0.4);
  const g = t.h.mul(0.6).add(f.h.mul(0.4)), wear = smoothstep(0.60, 0.68, g), grime = smoothstep(0.55, 0.3, g).mul(0.7).add(v.x.oneMinus().mul(0.5)).clamp(0, 1), C = c => uniform(new THREE.Color(c));
  const seam = p.z.mul(L.seam || 1.7).fract().sub(0.5).abs().sub(0.488).step(0);
  let c = mix(C(L.shell), C(L.shell).mul(0.24), grime); c = mix(c, vec3(0.42, 0.40, 0.38), wear.mul(0.8)); const ac = mix(C(L.accent), C(L.accent).mul(0.3), grime);
  c = mix(c, mix(vec3(0.40, 0.37, 0.34), vec3(0.14, 0.11, 0.09), grime), is(1)); c = mix(c, vec3(0.035, 0.036, 0.038).add(wear.mul(0.12)), is(2)); c = mix(c, vec3(0.012), is(3)); c = mix(c, ac, is(4)); c = mix(c, mix(vec3(0.03), vec3(0.16, 0.14, 0.12), g), is(5)); c = mix(c, vec3(0.02), is(6)); c = c.mul(seam.mul(0.75).mul(is(3).oneMinus()).oneMinus());
  m.colorNode = c.mul(v.x.mul(0.6).add(0.4)); m.aoNode = v.x; m.roughnessNode = mix(mix(float(0.42), float(0.85), grime), float(0.06), is(3)); m.metalnessNode = max(is(1), wear.mul(0.8)).mul(is(3).oneMinus()); m.envMapIntensity = 1.2;
  m.normalNode = modelViewMatrix.mul(vec4(normalize(n.add(f.n.mul(0.16)).add(t.n.mul(0.14))).div(modelScale), 0)).xyz.normalize();
  const lamp = L.lamp ? vec3(...L.lamp) : vec3(0), k = perObject('lamp', 1); m.emissiveNode = lamp.mul(is(6)).mul(k).add(bounce(c, v.x).mul(0.8)).add(L.hot ? blackbody(perObject('hot', 0).mul(g.mul(0.7).add(0.1)).sub(0.12)).mul(0.6) : 0); return m;
}
// ---- the sky: black, quiet, and one star that ends up being everything
export function skyMat(noise) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }), d = positionLocal.normalize(), S = U.sun, c = dot(d, S).clamp(-1, 1), th = acos(c), rad = U.sunRad, X = cross(S, vec3(0, 1, 0)).normalize(), Y = cross(X, S), q = vec2(dot(d, X), dot(d, Y)), ang = atan(q.y, q.x);
  const big = smoothstep(0.12, 0.5, rad), cell = (k, thr) => { const g = d.mul(k), i = floor(g), f = fract(g).sub(0.5), r = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), s = fract(r.mul(917.3)); return smoothstep(0.16, 0.0, length(f.sub(vec3(fract(r.mul(37)), fract(r.mul(71)), fract(r.mul(113))).sub(0.5).mul(0.6)))).mul(step(thr, r)).mul(s.mul(s).mul(s).mul(2.4).add(0.12)); };
  const band = texture(noise, d.xy.mul(0.35).add(d.z.mul(0.2))).level(2).b.mul(texture(noise, d.zy.mul(1.1)).level(1).b), milky = exp(dot(d, normalize(vec3(0.5, 0.8, 0.25))).pow(2).mul(-14)).mul(smoothstep(0.1, 0.5, band));
  const stars = cell(120, 0.965).add(cell(63, 0.985).mul(1.6)).mul(vec3(0.85, 0.92, 1)).add(milky.mul(vec3(0.011, 0.0105, 0.012))).mul(big.mul(0.9).oneMinus());
  // the disc: limb darkened when small, a boiling surface when it fills the sky
  const mu = pow(th.div(rad), 2).oneMinus().max(0).sqrt(), disc = smoothstep(rad.mul(1.004), rad.mul(0.992), th), sp = q.div(sin(rad).max(0.001)), sf = sp.div(mu.mul(0.65).add(0.6)), t = U.time.mul(0.0021);
  // plasma, not ground: cells of rising gas in two sizes, fine dark threads, a few hot regions with small spots in them
  const sc = Fn(() => { const out3 = vec3(0).toVar(); If(disc.mul(big).greaterThan(0), () => {
  const w1 = texture(noise, sf.mul(0.42).add(vec2(t, t.mul(-0.6)))).level(5), wob = texture(noise, sf.mul(1.3).sub(t)).level(3).rg.sub(0.5), p1 = sf.add(wob.mul(0.10)), cellA = mx_worley_noise_float(vec3(p1.mul(34), t.mul(60))).oneMinus(), cellB = mx_worley_noise_float(vec3(p1.mul(8).add(wob), t.mul(22))).oneMinus();
  const thr = abs(mx_noise_float(vec3(p1.mul(vec2(5, 9)), t.mul(20)))).oneMinus().pow(14), act = smoothstep(0.30, 0.62, mx_noise_float(vec3(sf.mul(1.7).add(3.1), t.mul(5)))), spot = smoothstep(0.50, 0.66, mx_noise_float(vec3(p1.mul(4.3).add(7.7), 0.5))).mul(act);
  const f = cellA.mul(0.42).add(cellB.mul(0.34)).add(w1.b.mul(0.35)).add(act.mul(0.42)).sub(thr.mul(act.oneMinus()).mul(0.22));
  let c3 = mix(vec3(0.20, 0.020, 0.002), vec3(0.78, 0.17, 0.018), smoothstep(0.1, 0.85, f)); c3 = mix(c3, vec3(1.9, 0.86, 0.24), smoothstep(0.70, 1.35, f)); c3 = c3.mul(spot.mul(0.88).oneMinus()).mul(mu.mul(0.5).add(0.5)).add(vec3(1.2, 0.30, 0.05).mul(pow(mu.oneMinus(), 9)));
  out3.assign(c3); }); return out3; })();
  const out = th.sub(rad).max(0), ray = texture(noise, vec2(ang.mul(0.477), out.mul(0.35).sub(t.mul(2)))).level(1).b.mul(texture(noise, vec2(ang.mul(1.432), out.mul(0.8).add(t.mul(3)))).b).mul(2.2);
  const corona = exp(out.mul(mix(float(-15), float(-10), big))).mul(mix(float(0.40), float(0.42), big)).mul(ray.add(0.35)).add(float(0.0022).div(out.mul(out).add(0.0035)).mul(big.oneMinus())), rim = exp(out.mul(-42)).mul(big).mul(ray.mul(1.6).add(0.3));
  const small = vec3(1, 0.97, 0.92).mul(U.sunLum).mul(mu.mul(0.5).add(0.5)), near = smoothstep(0.07, 0.19, rad), body = small.mul(near.oneMinus().pow(2)).add(sc.mul(0.62).mul(near));
  const tail = texture(noise, vec2(acos(c).mul(0.55), ang.mul(0.955))).level(3).b.mul(texture(noise, vec2(acos(c).mul(0.12).add(0.3), ang.mul(3.34))).level(1).b), haze = tail.mul(U.dust).mul(0.034).mul(smoothstep(0.02, 0.8, out)).mul(big.oneMinus());
  m.colorNode = mix(stars.add(vec3(0.62, 0.78, 0.95).mul(haze)).add(U.sunCol.mul(corona)).add(vec3(1.6, 0.30, 0.05).mul(rim)), body, disc); return m;
}
// prominences: magnetic loops standing on the limb
export function loopMat(noise) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), u = uv(), n = texture(noise, vec2(u.x.mul(1.3).sub(U.time.mul(0.012)), u.y.mul(0.8))).b.mul(texture(noise, vec2(u.x.mul(4).add(U.time.mul(0.03)), u.y.mul(2.3))).b);
  const nv = abs(dot(normalize(normalWorld), dirV)); m.colorNode = vec3(1.7, 0.27, 0.04).mul(smoothstep(0.26, 0.62, n)).mul(nv.mul(nv).mul(nv)).mul(0.42); m.opacityNode = float(1); return m;
}
