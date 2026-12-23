// The sea as drawn: a fan of vertices from the camera to the horizon on the shared height, shaded per pixel
import * as THREE from 'three/webgpu';
import { attribute, uniform, texture, varying, vec2, vec3, vec4, float, int, Fn, If, Loop, Break, Discard, mix, clamp, exp, pow, max, min, sin, cos, abs, sign, smoothstep, step, dot, normalize, length, reflect, cameraPosition, screenUV, fract, floor, saturate, mrt, output, perspectiveDepthToViewZ, sqrt } from 'three/tsl';
import { U, T, TIER, seaHeight, swell, mapA, mapUV, wakeAt, skyAt, haze, sunlit } from './shared.js';

export function makeOcean(tier, tiles, pre, camera, vis) {
  const Q = TIER[tier], [na, nr] = Q.ocean, pos = new Float32Array(na * nr * 3), idx = [], grow = Math.log(3000 / 0.5) / (nr - 2), r = i => i === nr - 1 ? 11000 : 0.5 * Math.exp(grow * i);
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const p = (i * na + j) * 3; pos[p] = (j / (na - 1) - 0.5) * 2; pos[p + 1] = r(i); pos[p + 2] = i === nr - 1 ? 60 : r(i) * grow; if (i && j) { const a = i * na + j; idx.push(a, a - na, a - 1, a - 1, a - na, a - na - 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), O = { eye: uniform(new THREE.Vector3()), yaw: uniform(0), half: uniform(1.2) }; m.fog = false; m.toneMapped = false;
  const a = attribute('position', 'vec3'), th = O.yaw.add(a.x.mul(O.half)), flat = O.eye.xz.add(vec2(sin(th), cos(th)).negate().mul(a.y.sub(4).max(a.y.mul(0.2)))), P0 = Fn(() => vec3(flat.x, seaHeight(flat, a.z), flat.y))(); m.positionNode = P0; const wp = varying(P0, 'vSea');
  const vw = varying(U.VP.mul(vec4(P0, 1)), 'vNow'), vo = varying(U.VP0.mul(vec4(P0, 1)), 'vWas'); if (tier !== 'low') m.mrtNode = mrt({ velocity: vec4(vw.xy.div(vw.w).sub(vo.xy.div(vo.w)), 0, 1) });
  const ripple = texture(tiles.ripple), foamT = T.foam, near = float(camera.near), far = float(camera.far), zOf = u => perspectiveDepthToViewZ(pre.depth.sample(u).level(0).r, near, far).negate();
  m.colorNode = Fn(() => {
    // open cockpits stay dry
    for (let i = 0; i < 6; i++) { const b = U.boats[i], y = U.boatY[i], d = wp.xz.sub(b.xy).toVar(), f = dot(d, vec2(b.z, b.w)).toVar(), s = dot(d, vec2(b.w, b.z.negate())), l = y.y, w = y.z.mul(smoothstep(l.mul(0.60), l.mul(0.05), f)); Discard(abs(s).lessThan(w).and(f.greaterThan(l.negate().mul(0.93))).and(f.lessThan(l)).and(wp.y.lessThan(y.x.add(y.w))).and(wp.y.greaterThan(y.x.add(y.w.mul(0.22))))); }
    const p = wp.xz.toVar(), eye = cameraPosition, toEye = eye.sub(wp).toVar(), dist = length(toEye).toVar(), v = toEye.div(dist).toVar(), mB = T.mapB.sample(mapUV(p)).level(0).toVar(), A = mapA(p).toVar(), sw = swell(p, dist.mul(0.004)).toVar(), wk = wakeAt(p).toVar();
    // ripples ride the current: two phases, blended, so they never stretch
    const fl = mB.zw, sp = length(fl), ph = fract(U.time.mul(0.35)), ph2 = fract(ph.add(0.5)), bl = abs(ph.mul(2).sub(1)), slope = vec2(0).toVar(), shp = float(0).toVar(), wind = vec2(0.8, 0.45);
    const layer = (sc, spd, k) => { const q = p.mul(sc).sub(wind.mul(U.time.mul(spd))), at = f => ripple.sample(q.sub(fl.mul(f.sub(0.5).mul(sc * 2.86)))).xyz, s = Q.detail < 3 ? at(ph) : mix(at(ph), at(ph2), bl); slope.addAssign(s.xy.mul(k)); shp.addAssign(s.z.mul(k)); };
    const chop = U.chop.mul(sp.mul(0.10).add(1)).mul(mix(0.55, 1, saturate(mB.x))).mul(mB.y.mul(1.6).add(1)).toVar(); layer(0.021, 0.012, 0.50); layer(0.083, 0.05, 0.62); if (Q.detail > 2) layer(0.31, 0.16, 0.50);
    const far1 = smoothstep(30, 900, dist), macro = A.zw.add(sw.yz.mul(mB.x)).add(wk.yz.mul(1.15)).toVar(), g = macro.add(slope.mul(chop).mul(far1.mul(0.35).oneMinus())).toVar(), n = normalize(vec3(g.x.negate(), 1, g.y.negate())).toVar(), nv0 = dot(n, v); n.assign(normalize(n.add(v.mul(max(nv0.negate().add(0.02), 0))))); const nv = max(dot(n, v), 0.02).toVar(), nm = normalize(vec3(macro.x.negate(), 1, macro.y.negate()));
    const lit = sunlit(wp).mul(vis ? vis(wp) : 1).toVar(), rough = chop.mul(0.55).add(0.035).add(far1.mul(0.13)).toVar();
    // ---- what the surface mirrors
    const F = pow(nv.oneMinus(), 5).mul(0.98).div(rough.mul(2.4).add(1)).add(0.02).toVar(), R = reflect(v.negate(), n).toVar(); R.y.assign(abs(R.y).add(0.012)); R.assign(normalize(R));
    const lod = rough.mul(11).add(1), sky = skyAt(R, lod).toVar(), wall = U.wall.mul(sunlit(wp.add(vec3(0, 16, 0))).mul(0.9).add(0.35)); const refl = mix(sky, wall, U.wallK.mul(smoothstep(0.72, 0.22, R.y))).toVar();
    if (Q.ssr) {
      const hit = float(0).toVar(), hc = vec3(0).toVar(), t = float(0.7).toVar(), j = fract(sin(dot(screenUV.mul(917.3), vec2(12.99, 78.23)).add(fract(U.time.mul(13.7)).mul(6.283))).mul(43758.5)); t.mulAssign(j.mul(0.6).add(0.7));
      If(dist.lessThan(420).and(F.greaterThan(0.03)), () => { Loop(Q.ssr, () => { const q = wp.add(R.mul(t)), c = U.VP.mul(vec4(q, 1)).toVar(), s = c.xy.div(c.w).mul(vec2(0.5, -0.5)).add(0.5).toVar(); If(c.w.lessThan(0.5).or(s.x.lessThan(0)).or(s.x.greaterThan(1)).or(s.y.lessThan(0)).or(s.y.greaterThan(1)), () => Break()); const z = zOf(s), d = c.w.sub(z).toVar(); If(d.greaterThan(0).and(d.lessThan(t.mul(0.55).add(0.8))).and(z.lessThan(4000)), () => { const e = min(min(s.x, s.x.oneMinus()), min(s.y, s.y.oneMinus())); hit.assign(smoothstep(0, 0.09, e)); hc.assign(pre.color.sample(s).level(0).rgb); Break(); }); t.mulAssign(tier === 'ultra' ? 1.36 : 1.72); }); });
      refl.assign(mix(refl, min(hc, 6), hit.mul(0.92)));
    }
    const H = normalize(v.add(U.sun)), nh = max(dot(n, H), 0), al = rough.mul(rough).mul(1.1).add(0.0009), D = al.mul(al).div(pow(nh.mul(nh).mul(al.mul(al).sub(1)).add(1), 2).mul(Math.PI)), glint = U.sunE.mul(D).mul(0.25).mul(pow(max(dot(H, v), 0).oneMinus(), 5).mul(0.98).add(0.02)).mul(max(dot(n, U.sun), 0)).div(max(nv, 0.12)).mul(lit).min(26);
    // ---- what you see through it
    const zw = perspectiveDepthToViewZ(float(0), near, far).mul(0).add(U.VP.mul(vec4(wp, 1)).w).toVar(), d0 = zOf(screenUV).sub(zw), off = n.xz.sub(vec2(0)).mul(vec2(0.55, 0.55)).mul(saturate(d0.mul(0.5))).div(zw.mul(0.09).add(1)).mul(0.22), uv1 = clamp(screenUV.add(off), 0.002, 0.998), d1 = zOf(uv1).sub(zw), ok = step(0.0, d1), uvr = mix(screenUV, uv1, ok), dz = mix(max(d0, 0), d1, ok).toVar(), slant = dist.div(zw), len = dz.mul(slant).toVar(), Tr = exp(U.absorb.mul(len).negate()).toVar();
    const sunIn = U.sunE.mul(lit.mul(0.75).add(0.05)).mul(max(U.sun.y, 0.16)).mul(0.318).add(U.sky), depthV = max(wp.y.sub(A.x), 0), body = pre.color.sample(uvr).level(0).rgb.min(4).mul(Tr).add(U.scatter.mul(sunIn).mul(exp(U.absorb.mul(0.8).mul(len).negate()).oneMinus())).toVar();
    // light through the back of a wave
    const thin = saturate(wp.y.sub(A.y).mul(0.24).add(0.30)).mul(smoothstep(0.05, 0.42, length(macro))), back = pow(saturate(dot(v.negate(), normalize(vec3(U.sun.x, 0.06, U.sun.z)))), 2.5), face = saturate(dot(nm.xz, v.xz.negate()).mul(-1.6).add(0.45)); body.addAssign(U.glow.mul(U.sunE).mul(thin.mul(back).mul(face).mul(lit)).mul(0.75)); body.addAssign(U.glow.mul(U.sky).mul(thin).mul(0.35));
    // ---- foam: breaking crests, wakes, rapids, shore
    const drift = U.time.mul(0.012), f1 = foamT.sample(p.mul(0.105).add(slope.mul(0.02)).sub(fl.mul(ph.sub(0.5).mul(0.30)))), f2 = foamT.sample(p.mul(0.105).add(0.41).add(slope.mul(0.02)).sub(fl.mul(ph2.sub(0.5).mul(0.30)))), ft = mix(f1, f2, bl).toVar(), fine = foamT.sample(p.mul(0.53).add(slope.mul(0.03))).toVar(), big = foamT.sample(p.mul(0.0061).add(vec2(drift, drift.mul(0.4)))).z;
    const crest = smoothstep(0.60, 1.05, sw.w.mul(big.mul(1.25).add(0.42)).mul(saturate(mB.x))).mul(U.caps), shore = smoothstep(0.75, 0.0, depthV.add(ft.x.sub(0.5).mul(0.55))).mul(0.62), streak = smoothstep(0.62, 0.95, foamT.sample(vec2(dot(p, vec2(0.99, 0.12)).mul(0.008), dot(p, vec2(-0.12, 0.99)).mul(0.055))).z).mul(U.caps).mul(0.16);
    const cov = saturate(max(max(max(crest, mB.y), shore).min(big.mul(0.55).add(0.32)), wk.w.mul(1.05)).add(streak)).toVar(), tx = ft.x.mul(0.62).add(fine.y.mul(0.26)).add(fine.x.mul(0.14)), foam = smoothstep(cov.oneMinus().mul(0.92).add(0.06), cov.oneMinus().mul(0.92).add(0.34), tx).mul(smoothstep(0.02, 0.14, cov)).toVar(); foam.mulAssign(far1.mul(0.35).oneMinus());
    const fn = normalize(vec3(g.x.negate().add(fine.x.sub(0.5).mul(0.9)), 1, g.y.negate().add(fine.y.sub(0.5).mul(0.9)))), fl2 = max(dot(fn, U.sun).mul(0.72).add(0.28), 0), foamC = U.sunE.mul(fl2).mul(lit).mul(0.318).add(U.sky.mul(0.92)).mul(fine.y.mul(0.24).add(0.70)); body.assign(mix(body, U.scatter.mul(sunIn).mul(1.6).add(body.mul(0.35)), saturate(cov.mul(0.5)).mul(foam.oneMinus()).mul(0.8)));   // aerated water under the foam
    const col = body.mul(F.oneMinus()).add(refl.mul(F)).add(glint.mul(foam.oneMinus())); return vec4(haze(mix(col, foamC, foam.mul(0.94)), wp), 1);
  })();
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.O = O; return mesh;
}
