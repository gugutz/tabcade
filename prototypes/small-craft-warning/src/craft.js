// The boats and the people on them
import * as THREE from 'three/webgpu';
import { attribute, texture, uniform, uv, vec2, vec3, float, Fn, mix, abs, max, min, smoothstep, step, positionGeometry, normalGeometry, positionWorld, fract, saturate, sin, normalView, transformNormalToView, normalLocal } from 'three/tsl';
import { T, U } from './shared.js'; import { outdoors } from './world.js';
export const TEAMS = [
  { a: [0.80, 0.16, 0.015], b: [0.02, 0.022, 0.028], n: '#fff' }, { a: [0.70, 0.70, 0.67], b: [0.42, 0.018, 0.015], n: '#111' }, { a: [0.015, 0.23, 0.22], b: [0.78, 0.76, 0.66], n: '#fff' },
  { a: [0.018, 0.045, 0.17], b: [0.78, 0.50, 0.04], n: '#fff' }, { a: [0.62, 0.60, 0.03], b: [0.03, 0.03, 0.035], n: '#111' }, { a: [0.36, 0.38, 0.40], b: [0.03, 0.17, 0.42], n: '#111' }];
function number(n, c) { const e = document.createElement('canvas'); e.width = 256; e.height = 128; const g = e.getContext('2d'); g.fillStyle = c; g.font = "900 italic 124px 'Sofia Sans Extra Condensed Variable', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 70); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function paint(team, no, boat) {
  const m = new THREE.MeshPhysicalNodeMaterial(), rm = uv(0), pc = uv(1), slot = pc.x.mul(4), p = positionGeometry, A = vec3(...team.a), B = vec3(...team.b), c = attribute('color', 'vec4'), L = boat ? 0.42 : 1, s = p.z.mul(L).add(p.y.mul(boat ? 0.9 : 0.75)), is = k => step(abs(slot.sub(k)), 0.4);
  const slash = smoothstep(0, 0.006, s.sub(0.62)).mul(smoothstep(0, 0.006, float(0.80).sub(s))).add(smoothstep(0, 0.006, s.sub(0.86)).mul(smoothstep(0, 0.006, float(0.91).sub(s)))), num = texture(number(no, team.n)), sg = p.x.sign(), nu = boat ? vec2(p.z.sub(0.55).mul(sg.negate()).div(1.9).add(0.5), p.y.sub(0.74).div(0.62).add(0.5)) : vec2(p.z.add(0.62).mul(sg.negate()).div(0.62).add(0.5), p.y.sub(0.41).div(0.23).add(0.5)), inN = step(0, nu.x).mul(step(nu.x, 1)).mul(step(0, nu.y)).mul(step(nu.y, 1)).mul(step(0.35, abs(normalGeometry.x))), q = num.sample(nu.clamp(0.002, 0.998));
  const livery = mix(mix(A, B, slash), q.rgb, q.a.mul(inN)), grime = T.foam.sample(p.xz.add(p.yy).mul(0.7)).z.mul(0.28).add(0.80), base = mix(mix(mix(c.rgb, livery, is(1)), B, is(2)), mix(A, vec3(0.7), 0.1), is(3)), ao = c.a;
  m.colorNode = base.mul(grime).mul(ao.mul(0.55).add(0.45)); m.aoNode = ao; const drop = T.foam.sample(p.xz.add(p.yx.mul(0.7)).mul(2.6)).y; m.roughnessNode = rm.x.mul(mix(1, 0.72, smoothstep(0.62, 0.8, drop))).add(T.foam.sample(p.zy.mul(1.3)).z.mul(0.10)); m.metalnessNode = rm.y; m.clearcoatNode = pc.y.mul(0.85); m.clearcoatRoughnessNode = float(0.06); return outdoors(m);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), F0 = V(0, 0, -1), a = V(), b = V(), c = V(), d = V(), q = new THREE.Quaternion();
export function makeBoat(A, boat, i) {
  const kind = boat.kind, team = TEAMS[i], M = paint(team, String(boat.who.no), kind === 'boat'), root = new THREE.Group(); root.rotation.order = 'YXZ'; const mesh = (n, par = root) => { const o = new THREE.Mesh(A.craft[n].geometry, M); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; par.add(o); return o; };
  const body = mesh(kind), crew = []; const person = (seat, x) => { const t = new THREE.Group(); root.add(t); const torso = mesh('torso', t), head = mesh('head', t); head.position.set(0, 0.55, -0.02); const arms = [-1, 1].map(s => ({ s, u: mesh('armU'), f: mesh('armF') })), legs = seat ? null : mesh('legs'); crew.push({ t, torso, head, arms, legs, seat, x }); };
  if (kind === 'ski') person(false, 0); else { person(true, -0.42); person(true, 0.42); } root.userData = { body, crew, M, low: kind === "ski" ? 0.20 : 0.46 }; return root;
}
// hands stay on the bars while the body moves
export function poseCrew(root, s) {
  for (const p of root.userData.crew) {
    const seat = p.seat, hips = seat ? a.set(p.x, 0.97, 1.05) : a.set(s.st * 0.16 + s.sway * 0.05, 0.98 + s.lift - Math.abs(s.st) * 0.05, 0.34 + s.lean * 0.17), fwd = seat ? 0.22 - s.jolt * 0.15 : 0.62 - s.lean * 0.34 + s.speed * 0.10; p.t.position.copy(hips); p.t.rotation.set(-fwd, -s.st * 0.18, -s.st * (seat ? 0.08 : 0.24) + s.sway * 0.05, 'YXZ'); p.head.rotation.set(fwd * 0.72, -s.st * 0.35, s.st * 0.12); if (p.legs) { p.legs.position.copy(hips); p.legs.rotation.set(0, 0, 0); } p.t.updateMatrix();
    for (const k of p.arms) { const S = b.set(k.s * 0.205, 0.415, 0).applyMatrix4(p.t.matrix), turn = -s.st * 0.32, gx = seat ? (p.x < 0 ? k.s * 0.17 : k.s * 0.24) : k.s * 0.345, H = c.set(seat ? p.x + gx : gx * Math.cos(turn), (seat ? 1.30 : 1.17) + (seat && p.x < 0 ? -k.s * s.st * 0.10 : 0), seat ? 0.42 : -0.215 - gx * Math.sin(turn)), l1 = 0.30, l2 = 0.29; d.subVectors(H, S); let D = d.length(); if (D > (l1 + l2) * 0.985) { d.multiplyScalar((l1 + l2) * 0.985 / D); H.addVectors(S, d); D = d.length(); } d.normalize(); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), o = V(k.s * 0.85, -0.45, 0.35); o.addScaledVector(d, -o.dot(d)).normalize(); const E = V().copy(S).addScaledVector(d, x).addScaledVector(o, h); k.u.position.copy(S); k.u.quaternion.setFromUnitVectors(F0, V().subVectors(E, S).normalize()); k.f.position.copy(E); k.f.quaternion.setFromUnitVectors(F0, V().subVectors(H, E).normalize()); }
  }
}
