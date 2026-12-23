import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHAPES, ROCKS, DISC, rng, fbm } from './shapes.js';
import { cx, cy, tubeR, holeAt, holeField, inTube, faceDepth, TUN, FORKS, CAVE_R, END, lit, sunAt, phaseAt, ventOn, ventWarn, BOSS } from './core.js';
import { U, TIER } from './render.js';
import { rockMat, iceMat, heroMat, bladeMat, coilMat, kitMat, skyMat, loopMat } from './materials.js';
import { GLOW, STREAK, RING, PUFF, BOLT } from './fx.js';
import kitUrl from '../assets/kit.glb?inline'; import rockUrl from '../assets/rock.jpg?inline'; import iceUrl from '../assets/ice.jpg?inline';

export const GREEN = [0.16, 1, 0.42], RED = [1, 0.05, 0.22], VIOLET = [0.5, 0.26, 1];
const bytes = u => { const b = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
async function tex(u) { const t = new THREE.Texture(await createImageBitmap(new Blob([bytes(u)], { type: 'image/jpeg' }), { colorSpaceConversion: 'none' })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }
const srgb = c => c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

function bodyGeo(shape, detail) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-5); const p = g.attributes.position, f = SHAPES[shape];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z), r = f(x / l, y / l, z / l) / l; p.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
const nap = () => new Promise(r => setTimeout(r));

export async function makeWorld(tier, onP) {
  const w = { scene: new THREE.Scene(), root: new THREE.Group(), blocks: new Map(), foes: new Map(), gates: new Map() }, q = TIER[tier]; w.scene.add(w.root);
  const [rock, ice] = await Promise.all([tex(rockUrl), tex(iceUrl)]); w.noise = rock; onP(0.1);
  const gl = await new Promise((r, j) => new GLTFLoader().parse(bytes(kitUrl).buffer, '', r, j)), K = {}; gl.scene.traverse(o => { if (o.isMesh) K[o.name] = o; }); onP(0.25); w.K = K;
  w.mat = { rock: rockMat(rock), ice: iceMat(ice, rock), giant: rockMat(rock, { big: true }), wall: iceMat(ice, rock, { world: true }), face: rockMat(rock, { big: true, world: true, frost: 0.03 }) }; w.mat.wall.side = THREE.DoubleSide;
  const D = [q.lod * 46 | 0, q.lod * 24 | 0, 7]; w.geo = []; for (let i = 0; i < SHAPES.length; i++) { w.geo.push(i === DISC ? [K.petal.geometry, K.petal.geometry, K.petal.geometry] : D.map(d => bodyGeo(i, d))); onP(0.25 + 0.35 * (i + 1) / SHAPES.length); await nap(); }

  // ---- machines
  for (const n of ['needle', 'bulwark', 'skitter', 'wing', 'mite', 'turret', 'mine', 'gate', 'petal', 'hub', 'core']) { const g = K[n].geometry, c = g.attributes.color, a = new Float32Array(c.count * 2); for (let i = 0; i < c.count; i++) { a[i * 2] = srgb(c.getX(i)); a[i * 2 + 1] = Math.round(srgb(c.getY(i)) * 8); } g.setAttribute('paint', new THREE.BufferAttribute(a, 2)); g.deleteAttribute('color'); }
  const R = RED.map(v => v * 5), kit = { needle: { shell: 0xc9b48a, accent: 0x2a2622, hot: 1 }, bulwark: { shell: 0x6e4632, accent: 0xb8aa98, hot: 1 }, skitter: { shell: 0x59626c, accent: 0xd8d4cc, hot: 1 }, wing: { shell: 0xb9b7b0, accent: 0x35506e }, mite: { shell: 0x4c4a46, accent: 0x3a3a3a, lamp: R, k: 0.6 }, turret: { shell: 0x5a554e, accent: 0x444444, lamp: R, k: 0.5 }, mine: { shell: 0x2c2b2a, accent: 0x222222, lamp: R, k: 0.8 }, gate: { shell: 0x9a9894, accent: 0x777777, lamp: VIOLET.map(v => v * 4.5), k: 0.22, seam: 0.8 }, petal: { shell: 0x8c8274, accent: 0x777777, hot: 1, k: 0.16, seam: 0.45, world: 1 }, hub: { shell: 0x57504a, accent: 0x333333, k: 0.13, seam: 0.5 }, core: { shell: 0x111111, accent: 0x111111, lamp: R.map(v => v * 1.3), k: 0.3 } };
  for (const n in kit) w.mat[n] = kitMat(rock, kit[n]);
  const inst = n => { const m = new THREE.Mesh(K[n].geometry, w.mat[n]); m.castShadow = n !== 'gate' && n !== 'hub' && n !== 'core'; m.receiveShadow = true; return m; };

  // ---- the ship
  const ship = w.ship = new THREE.Group(), body = new THREE.Mesh(K.hero.geometry, heroMat(K.hero.material, rock)); for (const t of [K.hero.material.map, K.hero.material.normalMap, K.hero.material.roughnessMap]) t.anisotropy = 8; const coil = new THREE.Mesh(K.coil.geometry, coilMat()), bm = bladeMat(rock); w.blades = [];
  [4, 36, 68].forEach((a, i) => { for (const s of [1, -1]) { const p = new THREE.Group(), t = a * Math.PI / 180, b = new THREE.Mesh(K['blade' + i].geometry, bm), m = new THREE.Group(); m.scale.x = s; b.castShadow = b.receiveShadow = true; p.position.set(1.56 + Math.cos(t) * 0.42, Math.sin(t) * 0.44, 1.15); p.rotation.order = 'ZYX'; p.rotation.z = t; p.userData.a = t; p.add(b); m.add(p); ship.add(m); w.blades.push(p); } });
  bm.side = THREE.DoubleSide; ship.add(body, coil); body.castShadow = body.receiveShadow = true; ship.scale.setScalar(0.86); w.scene.add(ship);
  w.lamp = new THREE.SpotLight(0xdfe9ff, 0, 170, 0.62, 0.7, 1.1); w.lamp.position.set(0, 0.6, -2); w.lamp.target.position.set(0, 0, -40); w.engineGlow = new THREE.PointLight(0x40ff80, 6, 14, 2); w.engineGlow.position.set(0, 0.6, 4.6); w.scene.add(w.lamp, w.lamp.target, w.engineGlow);
  w.rivals = ['needle', 'bulwark', 'skitter'].map(n => { const m = inst(n); m.scale.setScalar(n === 'needle' ? 0.78 : n === 'bulwark' ? 0.86 : 0.92); w.root.add(m); return m; }); w.wings = [0, 1].map(() => { const m = inst('wing'); m.scale.setScalar(0.85); w.root.add(m); return m; });
  w.boss = new THREE.Group(); w.hub = inst('hub'); w.core = inst('core'); w.shield = inst('petal'); w.shield.scale.set(4.4, 4.4, 1); w.shield.userData.hot = 0.2; w.boss.add(w.hub, w.core, w.shield); w.boss.visible = false; w.root.add(w.boss); w.petals = Array.from({ length: 8 }, () => { const m = inst('petal'); m.visible = false; w.root.add(m); return m; });

  // ---- sky and the giant in it
  w.sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 64, 40), skyMat(rock)); w.sky.renderOrder = 9; w.sky.frustumCulled = false; w.scene.add(w.sky);
  w.loops = new THREE.Group(); const lm = loopMat(rock), lr = rng(9); for (let i = 0; i < 7; i++) { const h = 0.09 + lr() * 0.2, wd = 0.07 + lr() * 0.13, pts = []; for (let j = 0; j <= 24; j++) { const a = Math.PI * j / 24; pts.push(new THREE.Vector3(Math.cos(a) * wd * (1 + 0.25 * Math.sin(a * 3 + i)), Math.sin(a) * h - 0.015, Math.sin(a * 2 + i) * 0.03)); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.010 + lr() * 0.014, 9), lm), g = new THREE.Group(); m.position.y = 1; g.rotation.z = [-0.9, -0.42, -0.1, 0.24, 0.5, 0.95, 1.5][i]; g.add(m); w.loops.add(g); } w.scene.add(w.loops);

  // ---- the nucleus: night side first, then the caves
  {
    const nr = 70, na = 150, pos = [], ind = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const u = i / nr, a = j / na * Math.PI * 2 % (Math.PI * 2), r = 40 + (CAVE_R - 40) * u ** 1.9, R = i === 0 ? tubeR(TUN[0], a > Math.PI ? a - 2 * Math.PI : a) : Math.max(r, tubeR(TUN[0], a > Math.PI ? a - 2 * Math.PI : a) + r - 40); { const q = 1 + 0.34 * fbm(Math.cos(a) * 0.9 + 4, Math.sin(a) * 0.9, 2.2, 3) * Math.min(1, Math.max(0, (R - 200) / 800)); pos.push(R * q * Math.cos(a), R * q * Math.sin(a), -faceDepth(R, a)); } if (i < nr && j < na) { const k = i * (na + 1) + j; ind.push(k, k + 1, k + na + 2, k, k + na + 2, k + na + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals(); if (g.attributes.normal.getZ(nr * 75 + 40) < 0) { for (let i = 0; i < ind.length; i += 3) [ind[i], ind[i + 1]] = [ind[i + 1], ind[i]]; g.setIndex(ind); g.computeVertexNormals(); } const m = w.face = new THREE.Mesh(g, w.mat.face); w.mat.face.side = THREE.DoubleSide; m.position.set(cx(TUN[0]), cy(TUN[0]), -TUN[0]); m.castShadow = m.receiveShadow = true; w.root.add(m);
  }
  w.caves = new THREE.Group(); w.root.add(w.caves); w.rub = new THREE.Group(); w.root.add(w.rub);
  w.shards = []; w.shardMesh = [new THREE.InstancedMesh(w.geo[ROCKS + 1][2], w.mat.ice, 220), new THREE.InstancedMesh(w.geo[0][2], w.mat.petal && w.mat.rock, 60)]; for (const m of w.shardMesh) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < m.count; i++) m.setMatrixAt(i, ZERO); w.root.add(m); } w.si = [0, 0];
  onP(0.7); w.inst = inst; w.q = q; return w;
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), Z1 = new THREE.Vector3(0, 0, 1);

export function buildCaves(w, lv) {
  for (const m of [...w.caves.children]) { m.geometry.dispose(); w.caves.remove(m); }
  const SEG = 160, ds = 4, na = w.q.lod > 0.5 ? 96 : 60, r = rng(lv.seed + 5), spikes = [];
  const tube = (b, s0, s1) => {
    for (let a0 = s0; a0 < s1; a0 += SEG) {
      const e = Math.min(s1, a0 + SEG), n = Math.round((e - a0) / ds), pos = [], glow = [], cut = [], ind = [], nor = [], O = [cx(a0, b), cy(a0, b)];
      const P = (s, a) => { const R = tubeR(s, a, b); return [cx(s, b) + R * Math.cos(a) - O[0], cy(s, b) + R * Math.sin(a) - O[1], a0 - s]; };
      for (let i = 0; i <= n; i++) for (let j = 0; j <= na; j++) {
        const s = a0 + (e - a0) * i / n, a = (j % na) / na * Math.PI * 2 - Math.PI, p = P(s, a), X = p[0] + O[0], Y = p[1] + O[1], A = P(s + 1.5, a), B = P(s, a + 0.04), u = [A[0] - p[0], A[1] - p[1], A[2] - p[2]], v = [B[0] - p[0], B[1] - p[1], B[2] - p[2]], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c), sg = c[0] * Math.cos(a) + c[1] * Math.sin(a) > 0 ? -1 : 1;
        pos.push(...p); nor.push(c[0] / l * sg, c[1] / l * sg, c[2] / l * sg); const h = holeField(lv, s, a, b), g0 = b ? 0 : 2; let g = 0; for (const o of lv.holes) { if (o.b !== b || Math.abs(s - o.s) > o.ds * 2.4) continue; let da = Math.abs(a - o.a) % 6.2832; if (da > Math.PI) da = 6.2832 - da; g = Math.max(g, Math.exp(-2.6 * Math.max(0, Math.hypot((s - o.s) / o.ds, da / o.da) - 0.95))); }
        glow.push(g); { let o = 9; if (s > FORKS[1].s && s < FORKS[1].s + FORKS[1].len) { const x = X - cx(s, g0), y = Y - cy(s, g0); o = Math.hypot(x, y) - tubeR(s, Math.atan2(y, x), g0) + 0.5; } cut.push(Math.min(h, o)); }
      }
      const W = na + 1; for (let i = 0; i < n; i++) for (let j = 0; j < na; j++) { const k = i * W + j, t = [k, k + 1, k + W + 1, k + W]; if (t.every(q => cut[q] <= 0)) continue; ind.push(k, k + 1, k + W + 1, k, k + W + 1, k + W); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('cut', new THREE.Float32BufferAttribute(cut, 1)); g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1)); g.setIndex(ind); g.computeBoundingSphere(); const m = new THREE.Mesh(g, w.mat.wall); m.position.set(...O, -a0); m.castShadow = m.receiveShadow = true; m.userData = { s0: a0, s1: e }; w.caves.add(m);
      const im = new THREE.InstancedMesh(w.geo[ROCKS + (a0 / SEG | 0) % 5][2], w.mat.ice, 46); for (let i = 0; i < im.count; i++) { const s = a0 + r() * (e - a0), a = r() * 6.2832 - Math.PI, p = P(s, a), hs = holeAt(lv, s, a, b) || inTube(p[0] + O[0], p[1] + O[1], s, b ? 0 : 2, -1) && s > FORKS[1].s; const z = 0.8 + r() * r() * 3.4; Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.set(-Math.cos(a) + (r() - 0.5) * 0.8, -Math.sin(a) + (r() - 0.5) * 0.8, (r() - 0.5) * 0.9).normalize()); const k = z * 0.75; M.compose(V.set(p[0] + Math.cos(a) * k, p[1] + Math.sin(a) * k, p[2]), Q, S3.set(z * 0.5, z * (1 + r()), z * 0.5)); im.setMatrixAt(i, hs ? ZERO : M); } im.position.copy(m.position); im.receiveShadow = true; im.userData = { s0: a0, s1: e, vis: 0.25 }; im.computeBoundingSphere(); w.caves.add(im);
    }
  };
  tube(0, TUN[0], TUN[1]); tube(2, FORKS[1].s + 40, FORKS[1].s + FORKS[1].len - 40);
  // loose rubble along the open stretches, static per stretch so its motion is exact
  for (const m of [...w.rub.children]) w.rub.remove(m); const den = w.q.lod;
  for (let s = 100; s < END + 900; s += 300) { if (s > TUN[0] - 500 && s < TUN[1]) continue; for (const k of [0, 1]) { const n = Math.round([90, 0, 170, 80][phaseAt(s)] * den), im = new THREE.InstancedMesh(w.geo[k ? ROCKS + (s / 300 | 0) % 5 : (s / 300 | 0) % ROCKS][2], k ? w.mat.ice : w.mat.rock, n); for (let i = 0; i < n; i++) { const a = r() * 6.2832, q = 9 + r() ** 1.6 * 110, S = s + r() * 300, z = 0.09 + r() ** 5 * (q > 30 ? 2.2 : 0.5); Q.set(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize(); M.compose(V.set(cx(S) + Math.cos(a) * q - cx(s), cy(S) + Math.sin(a) * q * 0.7 - cy(s), s - S), Q, S3.set(z, z * (0.6 + r() * 0.5), z * (0.7 + r() * 0.6))); im.setMatrixAt(i, M); } im.position.set(cx(s), cy(s), -s); im.receiveShadow = true; im.userData = { s0: s, s1: s + 300, vis: 0.7 }; im.computeBoundingSphere(); w.rub.add(im); } }
}

export function resetWorld(w, lv) { for (const m of w.blocks.values()) w.root.remove(m); w.blocks.clear(); for (const m of w.foes.values()) w.root.remove(m); w.foes.clear(); for (const m of w.gates.values()) w.root.remove(m); w.gates.clear(); w.lv = lv; w.vi = 0; }

export function shatter(w, e, r = Math.random) {
  const k = e.ice ? 0 : 1, im = w.shardMesh[k], n = Math.min(k ? 14 : 30, 8 + e.rad * 2.4 | 0), sz = e.rad / Math.cbrt(n) * 0.95;
  for (let i = 0; i < n; i++) { const id = w.si[k] = (w.si[k] + 1) % im.count, a = r() * 6.28, b = Math.acos(r() * 2 - 1), d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)], q = 0.35 + r() * 0.5, v = 6 + r() * 20; w.shards = w.shards.filter(s => s.id !== id || s.k !== k); w.shards.push({ id, k, t: 0, life: 1.6 + r() * 1.4, x: e.X + d[0] * e.k[0] * q, y: e.Y + d[1] * e.k[1] * q, z: -e.s + d[2] * e.k[2] * q, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v - 34 - r() * 40, q: new THREE.Quaternion(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize(), w: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(9), z0: sz * (0.4 + r() * 0.8), sx: 0.6 + r() * 0.6, sy: 0.4 + r() * 0.5 }); }
}

// ---- per frame. `s`, `x`, `y` are interpolated; everything else is read straight from the rules
export function updateWorld(w, g, fr, fx, dt) {
  const { s, x, y } = fr, X0 = cx(s, g.b), Y0 = cy(s, g.b), root = w.root; root.position.set(-X0, -Y0, s); U.scroll.value.copy(root.position); const t = fr.t, P = phaseAt(s), sun = g.sun || sunAt(s), cave = s > TUN[0] - 60 && s < TUN[1] - 100;
  // bodies
  const seen = w.seen ||= new Set(); seen.clear();
  for (const b of g.lv.blocks) { const u = b.s - s; if (u < -130) continue; if (u > 4200) break; if (!b.alive || u > (b.giant ? 4200 : 1300) || s < TUN[0] - 200 && b.s > TUN[0] + 700 || cave && b.s > TUN[1] + 1200) continue; seen.add(b.id);
    let m = w.blocks.get(b.id); if (!m) { m = new THREE.Mesh(w.geo[b.shape][2], b.ice ? w.mat.ice : b.giant ? w.mat.giant : w.mat.rock); m.scale.set(...b.k); m.receiveShadow = true; m.userData = { seed: b.id * 7.31 % 90, vis: 1, b }; w.blocks.set(b.id, m); root.add(m); }
    m.position.set(b.x, b.y, -b.s); m.quaternion.set(...b.q); const z = b.rad / Math.max(12, Math.hypot(u, b.x - X0, b.y - Y0) - b.rad), l = z > 0.16 ? 0 : z > 0.045 ? 1 : 2; const G = w.geo[b.shape][l]; if (m.geometry !== G) m.geometry = G; m.castShadow = u < sun.reach + 260; }
  for (const [id, m] of w.blocks) if (!seen.has(id)) { root.remove(m); w.blocks.delete(id); }
  { const L = [...w.blocks.values()].filter(m => m.userData.b.ice); for (let i = 0; i < 3 && L.length; i++) { const m = L[w.vi = ((w.vi || 0) + 1) % L.length], b = m.userData.b, r = b.rad; m.userData.vis = lit(g.lv, b.x + sun.d[0] * r, b.y + sun.d[1] * r, b.s - sun.d[2] * r, sun, g.near.filter(o => o !== b)) ? 1 : 0.06; } }
  for (const m of w.caves.children) m.visible = m.userData.s1 > s - 60 && m.userData.s0 < s + (s > TUN[0] - 900 ? 1500 : 0); for (const m of w.rub.children) m.visible = m.userData.s1 > s - 40 && m.userData.s0 < s + 750; w.face.visible = s < TUN[0] + 80;
  // foes
  const H = Math.sin(t * 9) > 0 ? 1.4 : 0.5; for (const [f, m] of w.foes) if (!g.foes.includes(f)) { root.remove(m); w.foes.delete(f); }
  for (const f of g.foes) { let m = w.foes.get(f); if (!m) { m = w.inst(f.kind === 'chaser' ? 'mite' : f.kind); m.userData = { lamp: 1 }; if (f.kind === 'turret') m.scale.setScalar(1.25); if (f.kind === 'mine') m.scale.setScalar(1.15); w.foes.set(f, m); root.add(m); } const X = cx(f.s, g.b) + f.x, Y = cy(f.s, g.b) + f.y; m.userData.vx = X - (m.userData.X ?? X); m.userData.X = X; m.position.set(X, Y, -f.s);
    if (f.kind === 'turret') { m.quaternion.setFromUnitVectors(NZ, V.set(f.n[0], f.n[1], f.n[2]).normalize()); m.userData.lamp = f.cd < 0.4 ? 2.2 : 0.8; } else if (f.kind === 'mine') { m.rotation.set(t * 0.7, t * 0.9 + f.s, 0); m.userData.lamp = H; } else { m.rotation.set(0.1, 0, m.userData.vx * -0.9 + Math.sin(t * 2 + f.i) * 0.3); m.userData.lamp = f.cd < 0.35 ? 2.4 : 1; } }
  // racers and wings
  g.rivals.forEach((v, i) => { const m = w.rivals[i], u = v.s - s; m.visible = u > -22 && u < 1500; m.position.set(cx(v.s) + v.x, cy(v.s) + v.y, -v.s); const tx = (cx(v.s + 20) - cx(v.s)) / 20, ty = (cy(v.s + 20) - cy(v.s)) / 20; m.rotation.set(ty, -tx, -(v.bank || 0) * 0.035 + (v.stun > 0 ? v.stun * 9 : 0)); m.userData.hot = v.stun > 0 ? 0.8 : v.heat || 0; });
  g.wing.forEach((v, i) => { const m = w.wings[i], u = v.s - s; m.visible = u > -22 && !(v.out && v.y > 55); m.position.set(cx(v.s, g.b) + v.x, cy(v.s, g.b) + v.y, -v.s); m.rotation.set(0, -(cx(v.s + 20, g.b) - cx(v.s, g.b)) / 20, -(v.bank || 0) * 0.04); });
  // gates
  for (const q of g.lv.gates) { const u = q.s - s; let m = w.gates.get(q); if (u < -20 || u > 900 || cave && q.s > TUN[1]) { if (m) { root.remove(m); w.gates.delete(q); } continue; } if (!m) { m = w.inst('gate'); m.userData = { lamp: 1 }; w.gates.set(q, m); root.add(m); } m.position.set(cx(q.s, q.b) + q.x, cy(q.s, q.b) + q.y, -q.s); m.rotation.z = q.s * 0.7 + t * 0.12; m.userData.lamp = q.got ? 3.4 : 1; m.scale.setScalar(1.06); if (u < 480 && u > 4) fx.put(GLOW, m.position.x - X0, m.position.y - Y0, -u, 7.5, ...VIOLET, 0.10 + 0.05 * Math.sin(t * 5 + q.s)); }
  // harvester
  const B = g.boss && !g.boss.dead ? g.boss : null; w.boss.visible = !!B || !!g.hulk; w.petals.forEach(p => { p.visible = false; }); let pi = 0; const petal = (b, hot) => { const m = w.petals[pi++]; if (!m) return; m.visible = true; m.position.set(b.x, b.y, -b.s); m.quaternion.set(...b.q); m.scale.set(...b.k); m.userData.hot = hot; };
  if (B) { for (const p of B.petals) if (p.alive) petal(p, 0.25 + (1 - p.hp / 24) * 0.7); w.boss.position.set(B.hub.x, B.hub.y, -B.hub.s); w.boss.quaternion.setFromUnitVectors(Z1, V.set(...sun.d).negate()); w.boss.rotateZ(B.rot * 0.6); w.core.userData.lamp = B.open ? 1.2 + 0.8 * Math.sin(t * 14) : 0.22; }
  if (g.hulk) { petal(g.hulk, 0.8); w.boss.position.set(g.hulk.x, g.hulk.y, -g.hulk.s - 1); w.boss.quaternion.setFromUnitVectors(Z1, V.set(...sun.d).negate()); w.boss.rotateZ(g.hulk.t * 0.3); w.core.userData.lamp = 0; }
  if (g.para > 0 && g.paraB) petal(g.paraB, 0);
  // shards
  for (const h of w.shards) { h.t += dt; const im = w.shardMesh[h.k], a = h.t < h.life ? h.z0 * Math.min(1, (h.life - h.t) * 2.5) : 0; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.q.multiply(Q.set(h.w.x * dt / 2, h.w.y * dt / 2, h.w.z * dt / 2, 1).normalize()); im.setMatrixAt(h.id, M.compose(V.set(h.x, h.y, h.z), h.q, S3.set(a, a * h.sx, a * h.sy))); im.instanceMatrix.needsUpdate = true; } w.shards = w.shards.filter(h => h.t < h.life + 0.05);
  // ship
  const sh = w.ship, k = 1 - Math.exp(-dt * 14); sh.visible = g.state === 'down' ? g.downT > 1.55 : g.state !== 'lost'; sh.position.set(x, y, 0); const tx = (cx(s + 30, g.b) - X0) / 30, ty = (cy(s + 30, g.b) - Y0) / 30; w.bank = (w.bank || 0) + (-g.vx * 0.0185 - w.bank || 0) * k; w.yaw = (w.yaw || 0) + (-tx - g.ax * 1.15 - (w.yaw || 0)) * k; w.pit = (w.pit || 0) + (ty + g.ay * 1.25 - (w.pit || 0)) * k;
  const rl = g.roll > 0 ? (1 - g.roll / 0.5) : 0, ro = rl * rl * (3 - 2 * rl) * Math.PI * 2 * -g.rollDir, hv = Math.sin(t * 1.7) * 0.012; sh.rotation.set(w.pit + hv, w.yaw, w.bank + ro, 'YXZ');
  w.fold = (w.fold || 0) + ((g.boost ? 1 : g.brake ? -0.7 : 0) - (w.fold || 0)) * (1 - Math.exp(-dt * 7)); w.blades.forEach((p, i) => { const f = w.fold, j = i >> 1; p.rotation.z = p.userData.a * (1 - Math.max(0, f) * 0.25) + Math.min(0, f) * -0.12 * (j - 1); p.rotation.y = -Math.max(0, f) * 0.62 + Math.min(0, f) * -0.12; p.rotation.x = 0.72 - f * 0.34 + Math.sin(t * 23 + i) * 0.006 * (1 + f); });
  w.lamp.position.set(x, y + 0.4, -3); w.lamp.target.position.set(x + (w.yaw * -40), y + w.pit * 40, -43); w.lamp.target.updateMatrixWorld(); U.cave.value += ((cave ? 1 : 0) - U.cave.value) * Math.min(1, dt * 2); w.lamp.intensity = U.cave.value * 60 + (P === 0 && s > 6700 ? 25 : 0); w.engineGlow.position.set(x, y + 0.5, 4.8); w.engineGlow.intensity = (g.boost ? 5 : 0.6) * (sh.visible ? 1 : 0);
  // sky
  w.sky.position.copy(fr.cam); const n = V.set(...sun.d); U.sun.value.copy(n); U.sunRad.value = sun.rad; w.loops.visible = sun.rad > 0.35; if (w.loops.visible) { w.loops.position.copy(fr.cam); const D = 3000 / Math.cos(sun.rad), sc = Math.sin(sun.rad) * 3000 / 1; w.loops.scale.setScalar(sc); w.loops.position.addScaledVector(n, 3000 * Math.cos(sun.rad)); w.loops.quaternion.setFromUnitVectors(Z1, n.clone().negate()); }
}
const NZ = new THREE.Vector3(0, 0, 1);

// ---- light that moves: fire, exhaust, vapour
export function drawFx(w, g, fr, fx) {
  const { s, x, y, t } = fr, X0 = cx(s, g.b), Y0 = cy(s, g.b), at = (o, b = g.b) => [cx(o.s, b) + o.x - X0, cy(o.s, b) + o.y - Y0, s - o.s];
  if (w.ship.visible) { const f = 0.9 + 0.1 * Math.sin(t * 61) + 0.08 * Math.sin(t * 97), b = g.boost ? 1 : g.brake ? -0.45 : 0, L = (g.boost ? 6.4 : 3 + b * 3) * f; w.ship.updateMatrixWorld(); for (const e of [-1.56, 1.56]) { for (let i = 0; i < 17; i++) { const u = i / 16; V.set(e, 0, 2.75 + u * L).applyMatrix4(w.ship.matrixWorld); const kn = 1 + 0.28 * Math.sin(u * 26 - t * 45), r = (0.36 - u * 0.25) * kn * (g.boost ? 1.05 : 0.8), h = (1 - u) ** 2; fx.put(GLOW, V.x, V.y, V.z, r * 1.55, 0.12 + h * 1.1, 0.8 + h * 0.9, 0.36 + h * 1.0, (g.boost ? 0.34 : 0.23) * (1 - u) ** 0.8); } V.set(e, 0, 2.9).applyMatrix4(w.ship.matrixWorld); fx.put(GLOW, V.x, V.y, V.z, g.boost ? 1.3 : 0.9, ...GREEN, g.boost ? 0.3 : 0.2); } if (g.boost) { V.set(0, 0.07, 2.9).applyMatrix4(w.ship.matrixWorld); fx.put(GLOW, V.x, V.y, V.z, 0.8, ...GREEN, 0.3); } }
  const jet = (m, xs, L, r, a) => { for (const [ex, ey, ez] of xs) for (let i = 0; i < 10; i++) { V.set(ex, ey, ez + i / 9 * L).applyMatrix4(m.matrixWorld); fx.put(GLOW, V.x, V.y, V.z, r * (1.4 - i * 0.05), 1, 0.74, 0.5, a * 0.62 * (1 - i / 10)); } };
  g.rivals.forEach((v, i) => { const m = w.rivals[i]; if (!m.visible) return; const f = v.boost ? 2.4 : 1; jet(m, i === 0 ? [[0, 0, 3.6]] : i === 1 ? [[-1, -0.36, 3.1], [1, -0.36, 3.1], [-1, 0.44, 3.1], [1, 0.44, 3.1]] : [[0, 0, 2.5]], 2.2 * f, i === 1 ? 0.42 : 0.6, 0.6); if (v.stun > 0) fx.spawn({ type: PUFF, x: m.position.x, y: m.position.y, z: m.position.z, size: 0.8, grow: 3, life: 0.8, c: [0.1, 0.09, 0.085], a: 0.4, vz: -60, lit: 1 }); }); w.wings.forEach(m => { if (m.visible) jet(m, [[0, 0, 2.8]], 2, 0.5, 0.55); });
  for (const f of g.foes) { const p = at(f); if (f.kind === 'mite' || f.kind === 'chaser') { fx.put(GLOW, p[0], p[1], p[2] + 1.6, 1.5, ...RED, f.cd < 0.35 ? 1.4 : 0.5); if (f.t < 1.6) fx.put(STREAK, p[0], p[1], p[2], 0.3, 1, 0.8, 0.7, 0.5, { vz: 1, vx: -(f.side || 1) * 0.6, len: 7 }); } else fx.put(GLOW, p[0], p[1], p[2] + 0.8, f.kind === 'mine' ? 2.6 : 1.9, ...RED, f.kind === 'mine' ? (Math.sin(t * 9) > 0 ? 0.65 : 0.22) : f.cd < 0.4 ? 1.3 : 0.35); }
  for (const b of g.shots) { const p = at(b); fx.put(BOLT, ...p, b.big ? 0.9 : 0.2, ...GREEN, 1, { vx: b.vx, vy: b.vy, vz: -BOLTV, len: b.big ? 5 : 3.6 }); if (b.big || b.back) fx.put(GLOW, ...p, 2.8, ...GREEN, 0.8); }
  for (const b of g.lances) { if (b.t < 0) continue; const p = at(b); fx.put(BOLT, ...p, 0.34, ...GREEN, 1, { vx: b.vx, vy: b.vy, vz: -330, len: 4 }); fx.put(GLOW, ...p, 0.9, ...GREEN, 0.6); fx.spawn({ type: GLOW, x: p[0] + X0, y: p[1] + Y0, z: -b.s, size: 0.28, life: 0.26, c: GREEN, a: 0.5 }); }
  for (const b of g.bolts) { const p = at(b), q = 1 + 0.25 * Math.sin(t * 50 + b.s); fx.put(BOLT, ...p, 0.85, ...RED, 1.1, { vx: b.vx * 0.2, vy: b.vy * 0.2, vz: 30, len: 2.3 }); fx.put(GLOW, ...p, 2.6 * q, ...RED, 0.95); }
  for (const v of g.lv.vents) { const u = v.s - s; if (u < -10 || u > 420) continue; const c = Math.cos(v.a), n = Math.sin(v.a), bx = cx(v.s) + c * (v.T - 1.2), by = cy(v.s) + n * (v.T - 1.2), on = ventOn(v, t), wr = ventWarn(v, t); fx.put(GLOW, bx - X0, by - Y0, -u, 3, ...RED, on ? 1.2 : wr ? (Math.sin(t * 30) > 0 ? 1.3 : 0.2) : 0.35); if (on || wr) for (let i = 0; i < (on ? 3 : 1); i++) { const p = on ? 46 + Math.random() * 26 : 9; fx.spawn({ type: PUFF, x: bx + (Math.random() - 0.5) * 1.5, y: by + (Math.random() - 0.5) * 1.5, z: -v.s + (Math.random() - 0.5) * 1.5, vx: -c * p + (Math.random() - 0.5) * 7, vy: -n * p + (Math.random() - 0.5) * 7, vz: (Math.random() - 0.5) * 7, drag: 0.5, size: 1.3, grow: 3.6, life: on ? v.len / 46 : 0.4, c: [0.62, 0.7, 0.76], a: 0.42, lit: 0.72 }); } }
  if (g.beam && g.boss && !g.boss.dead) { const m = g.beam, on = m.on, r = on ? 1.5 : 0.10 + 0.05 * Math.sin(t * 60), c = g.boss.core, a = [c.x + cx(c.s, g.b) - X0, c.y + cy(c.s, g.b) - Y0, s - c.s]; for (let i = -8; i <= 8; i++) { const e = m.h ? [i * 5, m.k] : [m.k, i * 3.2], d = [e[0] - a[0], e[1] - a[1], 10 - a[2]]; fx.put(on ? BOLT : STREAK, a[0] + d[0] / 2, a[1] + d[1] / 2, a[2] + d[2] / 2, r, ...RED, on ? 0.75 : 0.5 + m.t * 0.6, { vx: d[0], vy: d[1], vz: d[2], len: Math.hypot(...d) / 2 }); } }
  if (g.heat > 0.72 && w.ship.visible && Math.random() < (g.heat - 0.6) * 1.6) { const b = w.blades[Math.random() * 6 | 0]; V.set(2, 0, 0.2).applyMatrix4(b.matrixWorld); fx.spawn({ type: STREAK, x: V.x + X0, y: V.y + Y0, z: V.z - s, vz: -s * 0 - g.v + 40, size: 0.045, len: 0.5, life: 0.4, c: [1.6, 0.7, 0.2], vx: (Math.random() - 0.5) * 6, vy: Math.random() * 5 }); }
}
const BOLTV = 430;
export function sparks(fx, X, Y, s, n, c, v = 26, wind = -40) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 2 - 1, k = Math.sqrt(1 - b * b), q = v * (0.3 + Math.random()); fx.spawn({ type: STREAK, x: X, y: Y, z: -s, vx: Math.cos(a) * k * q, vy: Math.sin(a) * k * q, vz: b * q + wind, size: 0.05 + Math.random() * 0.05, len: 0.45 + Math.random() * 0.7, life: 0.25 + Math.random() * 0.45, drag: 1.6, c }); } }
export function boom(fx, X, Y, s, z, wind) {
  fx.spawn({ type: GLOW, x: X, y: Y, z: -s, size: z * 3.4, life: 0.16, c: [3, 2.4, 1.7], a: 1.3, vz: wind }); fx.spawn({ type: RING, x: X, y: Y, z: -s, size: z * 0.8, grow: 5, life: 0.42, c: [1.1, 0.8, 0.55], a: 0.8, vz: wind });
  for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, q = z * (1 + Math.random() * 2.4); fx.spawn({ type: PUFF, x: X, y: Y, z: -s, vx: Math.cos(a) * q, vy: Math.sin(a) * q, vz: wind + (Math.random() - 0.5) * 8, size: z * 0.5, grow: 2.6, life: 0.7 + Math.random() * 0.6, c: i < 4 ? [1.3, 0.5, 0.16] : [0.14, 0.13, 0.12], a: 0.8, lit: i < 4 ? 0 : 0.9 }); }
  sparks(fx, X, Y, s, 26, [2.6, 1.5, 0.7], 34, wind);
}
