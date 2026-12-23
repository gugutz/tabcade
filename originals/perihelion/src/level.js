// Track, sun and seeded level layout. Rail coordinates: s forward, x right, y up. World: X = cx(s)+x, Y = cy(s)+y, Z = -s.
import { rng, fbm, dist, blocks as rayHits, ROCKS, ICES, DISC } from './shapes.js';
const ss = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); }, L = (a, b, t) => a + (b - a) * t;
export { ss };
export const FX = 24, FY = 14, SHIP_R = 1.7;
export const PHASES = [
  { name: 'THE TAIL', s: 0, heat: 0.056, dust: 1 },
  { name: 'THE NUCLEUS', s: 7000, heat: 0.15, dust: 1.1 },
  { name: 'THE BREAKUP', s: 13300, heat: 0.1, dust: 1 },
  { name: 'PERIHELION', s: 21000, heat: 0.135, dust: 0.13 },
];
export const END = 33000, TUN = [7600, 12900], CAVE_R = 1200, BOSS = [26900, 31000];
export const CHECKPOINTS = [0, 3600, 7100, 10250, 13350, 17300, 21000, 24900, 26600];
export const phaseAt = s => s < 7000 ? 0 : s < 13300 ? 1 : s < 21000 ? 2 : 3;
export const FORKS = [
  { s: 4900, len: 1300, ox: 95, oy: 14, flow: 1.22, name: "NEEDLE'S EYE" },
  { s: 10600, len: 1500, ox: 64, oy: -8, flow: 1.22, name: 'THE VEIN' },
  { s: 16600, len: 1400, ox: -95, oy: 12, flow: 1.25, name: 'THE JAWS' },
  { s: 23500, len: 1300, ox: 10, oy: -90, flow: 1.35, name: 'LOW PASS', heat: 1.35 },
];
const bump = (f, s) => ss(f.s, f.s + 380, s) * (1 - ss(f.s + f.len - 380, f.s + f.len, s));
const mx = s => ss(300, 1500, s) * (120 * Math.sin(s / 950 + 0.4) + 55 * Math.sin(s / 430 + 1)), my = s => ss(300, 1500, s) * (55 * Math.sin(s / 760 + 2) + 18 * Math.sin(s / 330));
export const cx = (s, b = 0) => mx(s) + (b ? FORKS[b - 1].ox * bump(FORKS[b - 1], s) : 0);
export const cy = (s, b = 0) => my(s) + (b ? FORKS[b - 1].oy * bump(FORKS[b - 1], s) : 0);

// [s, azimuth, elevation, angular radius, shade reach]: the reach is both the near plane of the shadow map and the limit of the rule's ray
const SUN = [[0, 38, 15, 1.4, 900], [6900, 36, 18, 2.2, 900], [8300, 40, 44, 2.6, 900], [12300, 40, 44, 3, 900], [12900, -36, 15, 2.6, 420], [20300, -32, 9, 4.5, 420], [22300, -22, -34, 30, 170], [25600, -16, -28, 33, 170], [26900, -8, -11, 35, 210], [31000, -8, -11, 38, 210], [32300, 12, -46, 46, 210], [1e9, 12, -46, 46, 210]];
export function sunAt(s) {
  let i = 0; while (SUN[i + 1][0] < s) i++; const a = SUN[i], b = SUN[i + 1], t = ss(a[0], b[0], s), az = L(a[1], b[1], t) * Math.PI / 180, el = L(a[2], b[2], t) * Math.PI / 180;
  return { d: [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)], rad: L(a[3], b[3], t) * Math.PI / 180, reach: L(a[4], b[4], t) };
}

// ---- the caves: a radius per tube, holes in the ice let the sun in
const main = s => { const t = s - TUN[0]; return L(46, 25, ss(0, 350, t)) + 38 * ss(1300, 1750, t) * (1 - ss(2500, 2900, t)) - 5 * ss(700, 900, t) * (1 - ss(1100, 1300, t)) + 14 * ss(2850, 3050, t) * (1 - ss(3400, 3650, t)) + 34 * ss(4550, 5300, t); };
const vein = s => 19 + 10 * ss(12100 - 300, 12100, s) + 16 * (1 - ss(10600, 10950, s));
export const tubeR = (s, a, b = 0) => { const c = Math.cos(a), d = Math.sin(a), R = b ? vein(s) : main(s); return R * (1 + 0.24 * fbm(c * 1.5 + b * 9, d * 1.5, s / 46, 3) + 0.05 * Math.abs(fbm(c * 5, d * 5, s / 13 + b * 5, 2))); };
export const holeField = (lv, s, a, b) => { let m = 9; for (const h of lv.holes) { if (h.b !== b || Math.abs(s - h.s) > h.ds * 1.8) continue; let da = Math.abs(a - h.a) % 6.2832; if (da > Math.PI) da = 6.2832 - da; const u = (s - h.s) / h.ds, v = da / h.da; m = Math.min(m, u * u + v * v + 0.55 * fbm(s / 14, a * 3, h.s, 2) - 1); } return m; };
export const holeAt = (lv, s, a, b) => holeField(lv, s, a, b) < 0;
export const inTube = (X, Y, s, b, pad = 0) => { if (b && (s < FORKS[1].s || s > FORKS[1].s + FORKS[1].len)) return false; if (s < TUN[0] || s > TUN[1]) return false; const x = X - cx(s, b), y = Y - cy(s, b), r = Math.hypot(x, y); return r < 14 || r < tubeR(s, Math.atan2(y, x), b) - pad; };
export const faceDepth = (r, a) => { const q = Math.min(1, r / CAVE_R); return CAVE_R * 0.75 * (1 - Math.sqrt(1 - q * q * 0.998)) + Math.min(1, Math.max(0, r - 46) / 90) * 60 * fbm(r * Math.cos(a) / 150, r * Math.sin(a) / 150, 3.3, 5); };

// is a point lit? Same geometry as the shadow map: bodies, cave walls with their holes, the face of the nucleus
export function lit(lv, X, Y, s, sun, bodies) {
  const d = sun.d, reach = sun.reach;
  if (s > TUN[0] - reach && s < TUN[1]) {
    if (s >= TUN[0]) {
      const v = 2; let pb = inTube(X, Y, s, 0) ? 0 : 2;
      for (let t = 0; t < reach; t += 2.5) {
        const x = X + d[0] * t, y = Y + d[1] * t, q = s - d[2] * t; if (q > TUN[1]) break;
        if (inTube(x, y, q, 0)) { pb = 0; continue; } if (inTube(x, y, q, v)) { pb = v; continue; }
        if (!holeAt(lv, q, Math.atan2(y - cy(q, pb), x - cx(q, pb)), pb)) return false; break;
      }
    } else {
      let t = (TUN[0] - s) / -d[2], r = 0, a = 0;
      for (let i = 0; i < 6; i++) { const x = X + d[0] * t - cx(TUN[0]), y = Y + d[1] * t - cy(TUN[0]); r = Math.hypot(x, y); a = Math.atan2(y, x); if (r > CAVE_R) break; t = (TUN[0] + faceDepth(r, a) - s) / -d[2]; }
      if (r < CAVE_R && t > 0 && t < reach) return false;
    }
  }
  for (const b of bodies) if (b.alive && rayHits(b, X, Y, s, d, reach)) return false;
  return true;
}

const quat = (r, tilt = 1) => { const a = r() * 6.2832, z = r() * 2 - 1, q = Math.sqrt(1 - z * z), h = r() * 3.1416 * tilt / 2; return [q * Math.cos(a) * Math.sin(h), q * Math.sin(a) * Math.sin(h), z * Math.sin(h), Math.cos(h)]; };
export const ZQ = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];

export function buildLevel(seed) {
  const r = rng(seed * 7919 + 13), lv = { seed, blocks: [], gates: [], foes: [], vents: [], holes: [], reefs: [], beats: [] }; let id = 0;
  const R = (a, b) => a + (b - a) * r();
  // ---- the safe line: always clear, never closer than CLEAR to anything solid
  const STEP = 260, pts = [], ptsB = []; let k = 0;
  for (let s = 0; s <= END + 800; s += STEP) { const cave = s > 7300 && s < 13100, m = cave ? 9 : 14; pts.push([R(-m, m), R(cave ? -5 : -7.5, cave ? 5 : 7.5)]); ptsB.push([R(-7, 7), R(-5, 5)]); }
  pts[0] = [0, 0]; pts[1] = [0, 0]; pts[2] = [4, 1];
  const lock = {}; for (const f of FORKS) for (let i = Math.floor(f.s / STEP) - 1; i <= Math.floor(f.s / STEP) + 2; i++) { pts[i] = [-Math.sign(f.ox) * (Math.abs(f.ox) > 40 ? 9 : 0), Math.abs(f.oy) > 40 ? 7 : 0]; ptsB[i] = [0, 0]; lock[i] = 1; }
  for (let i = Math.floor(BOSS[0] / STEP) - 1; i < pts.length; i++) pts[i] = [0, 0];
  // shelters: a reef on the sun side, laid so that its shadow falls on the safe line
  const reefs = [[1500, 340], [2900, 340], [4300, 300], [5600, 380], [13560, 220], [14250, 330], [15150, 330], [16050, 330], [17150, 330], [18150, 330], [19150, 330], [20150, 380], [21020, 240], [21680, 380], [22400, 340], [23050, 330], [23780, 300], [24350, 300], [25050, 330], [25750, 330], [26350, 330], [31280, 260], [32080, 300]];
  for (const [s0, len] of reefs) { const a = Math.floor(s0 / STEP) - 1, e = Math.ceil((s0 + len) / STEP) + 1; let p = pts[a + 1]; for (let i = a; i <= e; i++) if (lock[i]) p = pts[i]; for (let i = a; i <= e; i++) pts[i] = [p[0], p[1]]; }
  const at = (P, s) => { const i = Math.max(0, Math.min(P.length - 2, Math.floor(s / STEP))), t = ss(0, 1, s / STEP - i); return [L(P[i][0], P[i + 1][0], t), L(P[i][1], P[i + 1][1], t)]; };
  lv.lane = (s, b = 0) => at(b ? ptsB : pts, s);
  const CLEAR = 6.2, MT = Array.from({ length: 19 }, (_, i) => i * 0.45);
  const clear = o => {
    for (const b of [0, forkAt(o.s, o.rad + 60)]) { if (b === -1) continue;
      for (const T of o.mv ? MT : [0]) { const q = o.mv ? { ...o, x: o.x + o.mv.x * T, y: o.y + o.mv.y * T } : o;
        for (let s = q.s - q.rad - 9; s <= q.s + q.rad + 9; s += Math.min(5, q.rad)) { const l = lv.lane(s, b), X = cx(s, b) + l[0], Y = cy(s, b) + l[1]; if ((q.spin || q.mv ? Math.hypot(X - q.x, Y - q.y, s - q.s) - q.rad : dist(q, X, Y, s)) < CLEAR) return false; } } }
    return true;
  };
  const forkAt = (s, pad) => { const i = FORKS.findIndex(f => s > f.s - pad && s < f.s + f.len + pad); return i < 0 ? -1 : i + 1; };
  const add = (s, x, y, size, o = {}) => {
    const ice = o.ice ?? r() < 0.5, k = o.k || [size * R(0.75, 1), size * R(0.7, 1), size * R(0.8, 1.15)], b = { id: id++, s, x: cx(s, o.b || 0) + x, y: cy(s, o.b || 0) + y, q: o.q || quat(r), k, shape: ice ? ROCKS + Math.floor(r() * ICES) : Math.floor(r() * ROCKS), rad: Math.max(...k), ice, hp: ice ? Math.ceil(Math.min(14, 1 + size * 0.55)) : 1e9, alive: true, ...o.x };
    if (o.force || clear(b)) { lv.blocks.push(b); return b; } return null;
  };
  // ---- shelters
  for (const [s0, len] of reefs) {
    let s = s0; const P4 = s0 > 21000, big = P4 ? 11 : s0 > 13000 ? 15 : 21; let n = 0;
    while (s < s0 + len) {
      const l = lv.lane(s), sun = sunAt(s), size = big * R(0.9, 1.15), sin = Math.hypot(sun.d[0], sun.d[1]), d = (size * 1.05 + 9.5) / sin, S = s - sun.d[2] * d;
      const ice = n % 3 === 1; const b = add(S, cx(s) + l[0] + sun.d[0] * d - cx(S), cy(s) + l[1] + sun.d[1] * d - cy(S), size, { ice, q: quat(r, 0.5), k: [size * 0.95, size * 0.95, size * 1.35], x: { reef: true } });
      if (!b) add(S + 6, cx(s) + l[0] + sun.d[0] * d * 1.15 - cx(S), cy(s) + l[1] + sun.d[1] * d * 1.15 - cy(S), size * 0.95, { ice: false, q: quat(r, 0.3), x: { reef: true } });
      s += size * 1.15 / sin * 0.95; n++;
    }
    lv.reefs.push([s0, s0 + len]);
  }
  // ---- field obstacles and giants
  const cave = s => s > TUN[0] - 260 && s < TUN[1] + 60;
  for (let s = 420; s < END - 900;) {
    const p = phaseAt(s), gap = [40, 60, 27, 40][p];
    if (!cave(s) && !(s > BOSS[0] - 150 && s < BOSS[1] + 250)) {
      const size = R(2.6, 7) * (r() < 0.16 ? 1.9 : 1), mv = p === 2 && r() < 0.4 ? { x: R(-5, 5), y: R(-4, 4), at: 420 } : null;
      add(s, R(-34, 34), R(-21, 21), size, { x: { spin: r() < 0.6 ? [R(-1, 1), R(-1, 1), R(-1, 1)] : null, mv } });
      if (r() < 0.8) { const a = r() * 6.2832, q = R(48, 130); add(s, Math.cos(a) * q, Math.sin(a) * q, R(6, 19)); }
    } else if (cave(s) && s > TUN[0] + 420 && s < TUN[1] - 200 && r() < 0.8) {
      const a = r() * 6.2832, T = tubeR(s, a), n = R(0.5, 0.85) * T; add(s, Math.cos(a) * n, Math.sin(a) * n, R(3, 7), { ice: r() < 0.62, k: [R(2.4, 4.4), R(8, 17), R(2.4, 4.4)], q: ZQ(a + Math.PI / 2 + R(-0.4, 0.4)) });
    }
    s += gap * R(0.6, 1.4);
  }
  for (let s = 700; s < END - 500; s += R(330, 620)) { if (s > 6200 && s < TUN[1] + 350 || s > BOSS[0] - 300 && s < BOSS[1] + 200) continue; const a = R(-0.5, 0.5) + (r() < 0.5 ? 0 : Math.PI), q = R(210, 430), z = R(45, 125) * (s > 21000 ? 0.6 : 1); add(s, Math.cos(a) * q, Math.sin(a) * q * 1.3, z, { ice: r() < 0.3, x: { giant: true } }); }
  // ---- set pieces
  { // P1: a slab three hundred metres long that you fly through as it opens
    const s = 3300; for (const d of [-1, 1]) add(s, d * 62, 6, 50, { ice: true, force: true, q: ZQ(d * 0.2), k: [44, 60, 130], x: { giant: true, slab: d, hp: 1e9, mv: { x: d * 3.2, y: d * 0.6, at: 900 } } }); lv.beats.push({ s: s - 620, k: 'slab' });
  }
  { // P3: two mountains meet overhead
    const s = 19700; for (const d of [-1, 1]) add(s, d * 215, 112, 90, { ice: false, force: true, k: [92, 74, 110], x: { giant: true, mv: { x: -d * 29, y: 0, at: 700, max: 4.3 } } }); lv.beats.push({ s: s - 250, k: 'collide', at: [s, 112] });
    for (let i = 0; i < 16; i++) add(s + R(-60, 420), R(-30, 30), R(50, 100), R(2, 5), { ice: true, x: { mv: { x: 0, y: -R(9, 15), at: 330 } } });
  }
  // ---- forks: a harder line with gates and a slipstream
  FORKS.forEach((f, i) => {
    const b = i + 1; for (let j = 0; j < 7; j++) { const s = f.s + (j ? 200 + j * (f.len - 480) / 6 : 150), l = lv.lane(s, b); lv.gates.push({ s, b, x: l[0], y: l[1], r: 5.5 }); }
    if (i === 0) for (let j = 0; j < 5; j++) { const s = f.s + 420 + j * 130, l = lv.lane(s, b); for (const d of [-1, 1]) add(s, l[0] + d * 19, l[1] + R(-3, 3), 12, { b, ice: j % 2 === 0, k: [11.5, 24, 9], q: ZQ(R(-0.2, 0.2)) }); add(s, l[0], l[1] + 21, 12, { b, ice: false, k: [20, 11, 9], q: ZQ(0) }); }
    if (i === 1) add(f.s + 330, 0, 0, 20, { b, ice: true, force: true, q: ZQ(0), k: [22, 22, 7], x: { hp: 9, plug: true } });
    if (i === 2) for (const d of [-1, 1]) add(f.s + 520, d * 44, 0, 30, { b, ice: false, force: true, q: ZQ(0), k: [27, 34, 24], x: { jaw: true, mv: { x: -d * 5.2, y: 0, at: 500, max: 4.6 } } });
    if (i > 1) for (let j = 0; j < 9; j++) { const s = f.s + 380 + j * 90; add(s, R(-26, 26), R(-15, 15), R(3, 6), { b }); }
  });
  // ---- bonus line, caves, danger
  for (let s = 260; s < END - 200; s += R(420, 760)) { if (forkAt(s, 60) > 0 || s > BOSS[0] - 200 && s < BOSS[1]) continue; const l = lv.lane(s); lv.gates.push({ s, b: 0, x: l[0] + (s > 900 ? R(-4, 4) : 0), y: l[1] + (s > 900 ? R(-3, 3) : 0), r: 5.5 }); }
  lv.gates.sort((a, b) => a.s - b.s);
  for (let s = TUN[0] + 480; s < TUN[1] - 350; s += R(210, 330)) { const sun = sunAt(s); lv.holes.push({ s: s + 24, a: Math.atan2(sun.d[1], sun.d[0]), ds: R(26, 58), da: R(0.45, 0.8), b: 0 }); }
  for (let s = FORKS[1].s + 420; s < FORKS[1].s + 1200; s += 230) { const sun = sunAt(s); lv.holes.push({ s: s + 15, a: Math.atan2(sun.d[1], sun.d[0]), ds: 40, da: 0.7, b: 2 }); }
  for (let s = TUN[0] + 650; s < TUN[1] - 300; s += R(250, 420)) { if (s > 10500 && s < 12200) continue; const l = lv.lane(s), a = Math.atan2(-l[1], -l[0]) + R(-0.5, 0.5); const T = tubeR(s, a), reach = Math.max(4, T - 7 + Math.max(0, -(Math.cos(a) * l[0] + Math.sin(a) * l[1])) - 1); lv.vents.push({ s, a, T, len: Math.min(reach, T * 1.1), per: R(2.4, 3.4), ph: R(0, 3) }); }
  const F = (trig, kind, o) => lv.foes.push({ trig, kind, ...o });
  const wave = (s, n, o = {}) => { const side = r() < 0.5 ? -1 : 1, form = Math.floor(r() * 3); for (let i = 0; i < n; i++) F(s, 'mite', { i, n, side, form, ...o }); };
  F(60, 'mite', { i: 0, n: 3, side: 1, form: 0, easy: true }); F(60, 'mite', { i: 1, n: 3, side: 1, form: 0, easy: true }); F(60, 'mite', { i: 2, n: 3, side: 1, form: 0, easy: true });
  for (let s = 1000; s < END - 1700; s += R(620, 880) * [1, 1, 0.78, 0.85][phaseAt(s)]) { if ([3900, 10000, 16950].some(m => Math.abs(m - s) < 480) || s > BOSS[0] - 500 && s < BOSS[1] || s > 6300 && s < 7500 || s > 20300 && s < 21800) continue; wave(s, 3 + phaseAt(s) + (r() < 0.3 ? 1 : 0)); }
  for (const [s, who] of [[3900, 0], [10000, 1], [16950, 0]]) { for (let i = 0; i < 3; i++) F(s, 'chaser', { i, n: 3, who }); lv.beats.push({ s, k: 'help', who }); }
  for (const b of lv.blocks) if (!b.giant && !b.mv && !b.spin && b.rad > 6 && r() < 0.22 && b.s > 1500 && Math.hypot(b.x - cx(b.s), b.y - cy(b.s)) < 44) F(b.s - 420, 'turret', { on: b.id });
  for (let s = 2100; s < BOSS[0] - 200; s += R(260, 520)) { const l = lv.lane(s), a = r() * 6.2832, q = R(9, 17), x = l[0] + Math.cos(a) * q, y = l[1] + Math.sin(a) * q * 0.8; if (Math.abs(x) < FX && Math.abs(y) < FY && (!cave(s) || inTube(cx(s) + x, cy(s) + y, s, 0, 3))) F(s - 600, 'mine', { s, x, y }); }
  lv.beats.push({ s: 14700, k: 'repay', who: 1 }, { s: 19000, k: 'repay', who: 0 });
  lv.foes.sort((a, b) => a.trig - b.trig); lv.beats.sort((a, b) => a.s - b.s); lv.blocks.sort((a, b) => a.s - b.s);
  lv.maxRad = Math.max(...lv.blocks.map(b => b.rad)); return lv;
}
