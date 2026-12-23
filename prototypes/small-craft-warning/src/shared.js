import * as THREE from 'three/webgpu';
import { uniform, texture, textureLoad, vec2, vec3, vec4, float, int, ivec2, Fn, mix, clamp, atan, asin, exp, pow, max, min, sin, cos, smoothstep, dot, normalize, length, positionWorld, cameraPosition, fract, floor } from 'three/tsl';
import { N, CELL, HALF, WSIZE, WC, WN, half } from './water.js';
export const TIER = {
  ultra: { shadow: 4096, blur: 8, px: 2560 * 1440, ocean: [260, 680], ssr: 18, pre: 0.6, spray: 9000, rock: [110, 330, 1100], detail: 3, trees: 1 },
  high: { shadow: 2048, blur: 5, px: 1920 * 1080, ocean: [200, 480], ssr: 10, pre: 0.5, spray: 5000, rock: [70, 230, 800], detail: 3, trees: 1 },
  low: { shadow: 1024, blur: 0, px: 1280 * 720, ocean: [130, 300], ssr: 0, pre: 0.4, spray: 2200, rock: [36, 130, 480], detail: 2, trees: 0.5 },
};
const V3 = (x = 0, y = 0, z = 0) => uniform(new THREE.Vector3(x, y, z)), V4 = () => uniform(new THREE.Vector4());
export const U = { camV: V3(0, 0, 0), time: uniform(0), sun: V3(0, 1, 0), sunE: V3(1, 1, 1), sky: V3(0.4, 0.45, 0.5), skyRot: uniform(0), fogD: uniform(0.0004), fogTint: V3(1, 1, 1), absorb: V3(0.3, 0.1, 0.08), scatter: V3(0.02, 0.1, 0.12), glow: V3(0.05, 0.3, 0.3), wall: V3(0.05, 0.06, 0.05), wallK: uniform(0), chop: uniform(0.1), caps: uniform(0), wakeO: uniform(new THREE.Vector2()), wakeC: uniform(new THREE.Vector2()), expo: uniform(1), sat: uniform(1), pulse: uniform(0), rush: uniform(0), shutter: uniform(0.4), fade: uniform(0), wet: uniform(0), flash: uniform(0), VP: uniform(new THREE.Matrix4()), VP0: uniform(new THREE.Matrix4()), boats: Array.from({ length: 6 }, V4), boatY: Array.from({ length: 6 }, V4), w: Array.from({ length: 6 }, () => [V4(), V4()]), caustic: uniform(1) };
const blank = (type, f = THREE.LinearFilter) => { const t = new THREE.DataTexture(type === THREE.FloatType ? new Float32Array(4) : new Uint16Array(4), 1, 1, THREE.RGBAFormat, type); t.magFilter = t.minFilter = f; t.needsUpdate = true; return t; };
export const T = { mapA: texture(blank(THREE.FloatType, THREE.NearestFilter)), mapB: texture(blank(THREE.HalfFloatType)), shade: texture(blank(THREE.HalfFloatType)), sky: texture(new THREE.Texture()), wake: texture(blank(THREE.HalfFloatType)), foam: texture(new THREE.Texture()), ripple: texture(new THREE.Texture()) };
export const wakeData = new Uint16Array(WN * WN * 4); { const t = new THREE.DataTexture(wakeData, WN, WN, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; T.wake.value = t; }

// ---- the drawn half of src/water.js. Same map, same bilinear, same waves, same wake grid.
export const mapA = Fn(([p]) => { const u = p.add(HALF).div(CELL).sub(0.5).clamp(0, N - 1.001).toVar(), i = floor(u).toVar(), f = u.sub(i).toVar(), q = ivec2(i), L = (a, b) => T.mapA.load(q.add(ivec2(a, b))); return mix(mix(L(0, 0), L(1, 0), f.x), mix(L(0, 1), L(1, 1), f.x), f.y); });
export const mapUV = p => p.add(HALF).div(N * CELL);
// waves -> (height, slope x, slope z, breaking 0..1); near = metres per vertex, drops waves the mesh cannot carry
export const swell = Fn(([p, cell]) => { const o = vec4(0).toVar(); U.w.forEach(([a, b], i) => { const th = dot(p, a.xy).add(a.z).toVar(), s = sin(th).toVar(), e = exp(a.w.mul(s.sub(1))).toVar(), k = smoothstep(1.6, 4, b.w.div(cell)), d = b.x.mul(a.w).mul(cos(th)).mul(e).mul(k).toVar(); o.x.addAssign(b.x.mul(e.sub(b.y)).mul(k)); o.y.addAssign(d.mul(a.x)); o.z.addAssign(d.mul(a.y)); if (i < 3) o.w.addAssign(e.mul(smoothstep(0.9, -0.5, cos(th))).mul([0.62, 0.34, 0.24][i])); }); return o; });
export const wakeAt = p => { const m = smoothstep(WSIZE * 0.485, WSIZE * 0.44, max(p.sub(U.wakeC).abs().x, p.sub(U.wakeC).abs().y)); return T.wake.sample(p.sub(U.wakeO).div(WSIZE)).level(0).mul(m); };
export const seaHeight = Fn(([p, cell]) => { const a = mapA(p), amp = T.mapB.sample(mapUV(p)).level(0).x; return a.y.add(swell(p, cell).x.mul(amp)).add(wakeAt(p).x); });
// 1 in sun, 0 behind a cliff: the map stores how high each column is shaded
export const sunlit = p => smoothstep(-1.5, 2.5, p.y.sub(T.shade.sample(mapUV(p.xz)).level(0).x));

export const skyAt = Fn(([d, lod]) => { const u = atan(d.z, d.x).div(2 * Math.PI).add(U.skyRot), el = asin(clamp(d.y, 0.004, 1)).mul(180 / Math.PI), c = pow(T.sky.sample(vec2(u, el.add(4).div(94))).level(lod).rgb, vec3(2.2)); return c.div(c.oneMinus().max(0.028)); });
export const haze = Fn(([col, p]) => { const v = p.sub(cameraPosition).toVar(), d = length(v).toVar(), dir = v.div(d), k = exp(d.mul(U.fogD).mul(exp(max(p.y, 0).mul(-0.006))).negate()).oneMinus(); return mix(col, skyAt(normalize(vec3(dir.x, 0.05, dir.z)), 6).mul(U.fogTint), k); });
// water-born light on the bed
export const caustics = p => { const q = p.xz.mul(0.11), t = U.time.mul(0.035); return min(T.foam.sample(q.add(t)).a, T.foam.sample(q.mul(1.27).add(vec2(t.negate(), t.mul(0.6))).add(0.37)).a).mul(2.6); };

export function setCourse(course, sky) {   // course map -> GPU
  const m = course.map, n = N * N, A = new Float32Array(n * 4), B = new Uint16Array(n * 4), S = new Uint16Array(n * 4), C = course.C, el = C.sun.el * Math.PI / 180, az = (C.sun.u - C.rot - 0.5) * 2 * Math.PI, sx = Math.cos(az), sz = Math.sin(az), tan = Math.tan(el);
  const hs = new Float32Array(n).fill(-99); let top = -99; for (let p = 0; p < n; p++) top = Math.max(top, m.ground[p]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = j * N + i; let h = -99; for (let k = 2; k < 70; k += k < 16 ? 1.5 : 3) { const x = i + sx * k | 0, z = j + sz * k | 0; if (x < 0 || z < 0 || x >= N || z >= N) break; if (top - k * CELL * tan < h) break; const q = m.ground[z * N + x] - k * CELL * tan; if (q > h) h = q; } hs[p] = h; }
  for (let p = 0; p < n; p++) { const o = p * 4; A[o] = m.ground[p]; A[o + 1] = m.level[p]; A[o + 2] = m.lx[p]; A[o + 3] = m.lz[p]; B[o] = half(m.amp[p]); B[o + 1] = half(m.turb[p]); B[o + 2] = half(m.fx[p]); B[o + 3] = half(m.fz[p]); S[o] = half(Math.max(-60, hs[p])); }
  const mk = (d, type, f) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, type); t.minFilter = t.magFilter = f; t.needsUpdate = true; return t; }, old = [T.mapA.value, T.mapB.value, T.shade.value]; T.mapA.value = mk(A, THREE.FloatType, THREE.NearestFilter); T.mapB.value = mk(B, THREE.HalfFloatType, THREE.LinearFilter); T.shade.value = mk(S, THREE.HalfFloatType, THREE.LinearFilter); old.forEach(t => t.dispose());
  T.sky.value = sky; U.skyRot.value = C.rot + 0.5; U.sun.value.set(sx * Math.cos(el), Math.sin(el), sz * Math.cos(el)); U.sunE.value.set(...C.sun.e); return hs;
}
