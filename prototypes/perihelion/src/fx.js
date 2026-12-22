// Everything that glows or drifts: one instanced quad batch, drawn after the anti-aliasing so fast light never leaves ghosts
import * as THREE from 'three/webgpu';
import { attribute, positionGeometry, cameraViewMatrix, cameraProjectionMatrix, cameraPosition, vec2, vec3, vec4, float, uniform, texture, mix, smoothstep, length, normalize, cross, dot, max, min, fract, abs, pow, exp, step, sin, cos, screenUV, varying, instanceIndex, positionView, Fn, select } from 'three/tsl';
import { U } from './render.js';
export const GLOW = 0, STREAK = 1, RING = 2, PUFF = 3, BOLT = 4;
const CAP = 2600, F = 16;

export function makeFx(noise) {
  const scene = new THREE.Scene(), geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); geo.index = q.index; geo.setAttribute('position', q.attributes.position);
  const data = new Float32Array(CAP * F), ib = new THREE.InstancedInterleavedBuffer(data, F, 1); ib.setUsage(THREE.DynamicDrawUsage);
  [['iPos', 3, 0], ['iType', 1, 3], ['iVel', 3, 4], ['iSize', 1, 7], ['iCol', 3, 8], ['iAlpha', 1, 11], ['iLen', 1, 12], ['iRot', 1, 13], ['iAge', 1, 14], ['iLit', 1, 15]].forEach(([n, s, o]) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, s, o)));
  geo.instanceCount = 0; let sceneZ = null, vis = null; const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  const motes = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); motes.frustumCulled = false; motes.renderOrder = 1;
  const fx = { scene, n: 0, live: [], data, depth: z => { sceneZ = z; }, build(light, n) {
    vis = light; const tp = attribute('iType', 'float'), ps = attribute('iPos', 'vec3'), vl = attribute('iVel', 'vec3'), sz = attribute('iSize', 'float'), ln = attribute('iLen', 'float'), rt = attribute('iRot', 'float');
    const c = positionGeometry.xy, vp = cameraViewMatrix.mul(vec4(ps, 1)).xyz, vv = cameraViewMatrix.mul(vec4(vl, 0)).xyz, along = normalize(vv.add(vec3(1e-5, 0, 0))), side = normalize(cross(along, normalize(vp))), str = step(0.001, ln);
    const spun = vec2(c.x.mul(cos(rt)).sub(c.y.mul(sin(rt))), c.x.mul(sin(rt)).add(c.y.mul(cos(rt)))), flat = vp.add(vec3(spun.mul(sz), 0)), long = vp.add(side.mul(c.x.mul(sz))).add(along.mul(c.y.mul(ln)));
    const P = mix(flat, long, str), vz = varying(P.z), il = varying(attribute('iLit', 'float')), lit = mix(float(1), vis(varying(ps)), il);
    mat.vertexNode = cameraProjectionMatrix.mul(vec4(P, 1));
    const p = varying(c), ty = varying(tp), age = varying(attribute('iAge', 'float')), col = varying(attribute('iCol', 'vec3')), al = varying(attribute('iAlpha', 'float')), sd = varying(rt), r = length(p), is = k => step(abs(ty.sub(k)), 0.4);
    const soft = sceneZ.negate().sub(vz.negate()).div(mix(float(0.25), float(3.5), is(PUFF))).clamp(0, 1), near = smoothstep(0.6, 4, vz.negate());
    const g = pow(max(0, r.oneMinus()), 2.6), core = pow(max(0, r.mul(2.6).oneMinus()), 1.5), st = pow(max(0, abs(p.x).oneMinus()), 2).mul(pow(max(0, abs(p.y).oneMinus()), 0.7)), ring = smoothstep(0.16, 0, abs(r.sub(0.8))).mul(smoothstep(1, 0.9, r));
    const nz = texture(noise, p.mul(0.16).add(sd.mul(0.37)).add(age.mul(0.05))).level(1).b, puff = smoothstep(1, 0.15, r.add(nz.oneMinus().sub(0.45).mul(1.0))), bolt = pow(max(0, abs(p.x).mul(1.0).oneMinus()), 3.2).mul(smoothstep(1, 0.75, abs(p.y)));
    const hotc = mix(col, vec3(1.2), core.max(pow(bolt, 3))).mul(1), rgb = col.mul(g).mul(is(GLOW)).add(vec3(1).mul(core).mul(is(GLOW)).mul(luma(col).mul(0.5))).add(col.mul(st).mul(is(STREAK))).add(col.mul(ring).mul(is(RING))).add(col.mul(puff).mul(is(PUFF)).mul(lit.mul(0.94).add(0.06)).mul(U.sunCol)).add(hotc.mul(bolt).mul(is(BOLT)).mul(3.2));
    const a = puff.mul(is(PUFF)).mul(0.85).add(smoothstep(1, 0.3, abs(p.x)).mul(smoothstep(1, 0.5, abs(p.y))).mul(is(BOLT)).mul(0.55)), k = al.mul(soft).mul(near); mat.colorNode = rgb.mul(k); mat.opacityNode = a.mul(k); mat.fragmentNode = vec4(rgb.mul(k), a.mul(k));
    // near dust: a box of motes wrapped around the camera, stretched by speed, visible only where the sun reaches
    const mg = new THREE.InstancedBufferGeometry(); mg.index = q.index; mg.setAttribute('position', q.attributes.position); const sdA = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) sdA[i] = Math.random(); mg.setAttribute('seed', new THREE.InstancedBufferAttribute(sdA, 4)); mg.instanceCount = n; motes.geometry = mg; if (!motes.parent) scene.add(motes);
    const s = attribute('seed', 'vec4'), B = vec3(74, 46, 150), w = fract(s.xyz.add(U.scroll.div(B))).sub(vec3(0.5, 0.5, 0.92)).mul(B), wv = cameraViewMatrix.mul(vec4(w, 1)).xyz, zv = cameraViewMatrix.mul(vec4(0, 0, 1, 0)).xyz, sv = normalize(cross(zv, normalize(wv))), far = smoothstep(130, 60, length(wv)), size = s.w.mul(s.w).mul(0.045).add(0.012).add(length(wv).mul(0.0007)), L = U.speed.mul(0.0062).mul(U.boost.mul(0.9).add(0.55));
    motes.material.vertexNode = cameraProjectionMatrix.mul(vec4(wv.add(sv.mul(c.x.mul(size))).add(zv.mul(c.y.mul(L))), 1)); const dl = normalize(w.sub(cameraPosition)), mv = vis(varying(w)).mul(varying(far)).mul(pow(max(0, dot(dl, U.sun)), 3).mul(2.4).add(0.35)), mz = varying(wv.z);
    motes.material.fragmentNode = vec4(U.sunCol.mul(U.dustCol).mul(mv).mul(pow(max(0, abs(p2(c).x).oneMinus()), 1.5)).mul(smoothstep(1, 0.2, abs(p2(c).y))).mul(step(mz.negate(), sceneZ.negate())).mul(smoothstep(1.5, 7, mz.negate())).mul(U.dust).mul(0.75), 0);
  },
  put(type, x, y, z, size, r, g, b, a = 1, o) { if (fx.n >= CAP) return; let i = fx.n++ * F; data[i++] = x; data[i++] = y; data[i++] = z; data[i++] = type; data[i++] = o?.vx || 0; data[i++] = o?.vy || 0; data[i++] = o?.vz || 0; data[i++] = size; data[i++] = r; data[i++] = g; data[i++] = b; data[i++] = a; data[i++] = o?.len || 0; data[i++] = o?.rot || 0; data[i++] = o?.age || 0; data[i] = o?.lit || 0; },
  // particles that live on: positions in scrolling space (z = -s)
  spawn(p) { if (fx.live.length < 1700) fx.live.push({ t: 0, vx: 0, vy: 0, vz: 0, grow: 0, drag: 0, rot: Math.random() * 6.28, len: 0, a: 1, lit: 0, ...p }); },
  begin() { fx.n = 0; },
  end(dt, ox, oy, oz) {
    const L = fx.live; let k = 0; for (const p of L) { p.t += dt; if (p.t >= p.life) continue; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const u = p.t / p.life, z = p.z + oz; if (z > 24) continue; L[k++] = p;
      fx.put(p.type, p.x + ox, p.y + oy, z, p.size * (1 + p.grow * u), p.c[0], p.c[1], p.c[2], p.a * (p.type === PUFF ? Math.min(1, u * 7) * (1 - u) ** 1.3 : (1 - u) ** (p.pow || 1)), { vx: p.vx, vy: p.vy, vz: p.vz + (p.wind || 0), len: p.len, rot: p.rot, age: p.t, lit: p.lit }); } L.length = k;
    geo.instanceCount = fx.n; ib.needsUpdate = true; ib.clearUpdateRanges(); ib.addUpdateRange(0, fx.n * F);
  } };
  const p2 = c => varying(c); return fx;
}
const luma = c => dot(c, vec3(0.3, 0.6, 0.1));
