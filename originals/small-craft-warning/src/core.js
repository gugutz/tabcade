// The race: hulls floating on src/water.js at a fixed 60 Hz, six crews, no drawing.
import { Water, makeWaves, rng, G, WC, HALF } from './water.js';
import { COURSES, buildCourse, project } from './courses.js';
export { COURSES, buildCourse, project };
export const DT = 1 / 60, MEDALS = ['', 'Gold', 'Silver', 'Bronze'], SURGE = { top: 1.55, push: 2.4 }, CARRY = 0.5;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ang = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

// pts: right, forward, keel depth below the origin. The ski darts, leaps and skims shoals. The boat is heavy, faster flat out, slides, and needs water under it.
export const CRAFT = {
  ski: { name: 'Ski', pts: [[0, 1.35, 0.10], [0.45, 0.35, 0.18], [-0.45, 0.35, 0.18], [0.42, -1.3, 0.2], [-0.42, -1.3, 0.2]], draft: 0.24, soft: 5.2, hard: 9.5, ip: 0.85, ir: 0.22, vmax: 50, push: 25, turn: 1.8, turnHi: 1.25, slew: 9, grip: 3.6, air: 3.4, mass: 1, r: 1.35, half: 0.9, slope: 1.5, chop: 1, wake: 0.55, beam: 0.6 },
  boat: { name: 'Boat', pts: [[0, 3.0, 0.12], [0.9, 0.9, 0.3], [-0.9, 0.9, 0.3], [0.85, -3.0, 0.42], [-0.85, -3.0, 0.42]], draft: 0.40, soft: 4.0, hard: 7.0, ip: 3.4, ir: 0.75, vmax: 51.5, push: 20, turn: 1.45, turnHi: 1.2, slew: 5, grip: 2.6, air: 1.5, mass: 4.5, r: 1.5, half: 2.3, slope: 1.05, chop: 0.55, wake: 1.15, beam: 1.15 },
};
// Rivals drive the same hulls through the same physics; only their habits differ.
export const RIVALS = [
  { name: 'Brandt', craft: 'boat', no: 7, line: 0.25, skill: 0.975, lean: 0.55, cut: 0, block: 1, surge: 'straight', bio: 'Parks a big wake in front of you.' },
  { name: 'Sorrel', craft: 'ski', no: 23, line: 0.95, skill: 0.987, lean: 0.95, cut: 1, block: 0, surge: 'air', bio: 'Takes every shortcut that floats.' },
  { name: 'Okonedo', craft: 'boat', no: 40, line: 0.8, skill: 0.997, lean: 0.9, cut: 0, block: 0, surge: 'saved', bio: 'Clean lines. Saves it all for the end.' },
  { name: 'Pike', craft: 'ski', no: 88, line: 0.5, skill: 1.01, lean: 0.35, cut: 0.5, block: 0.4, surge: 'always', bio: 'Fastest here, until the landing.' },
  { name: 'Halloran', craft: 'ski', no: 5, line: 1.1, skill: 0.96, lean: 0.85, cut: 0, block: 0, surge: 'straight', bio: 'Hugs the marks and never falls.' },
];

function craft(kind, who) { return { kind, K: CRAFT[kind], who, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0, wy: 0, wp: 0, wr: 0, wet: 1, stern: 1, air: 0, top: 0, st: 0, th: 0, lean: 0, surge: 0.35, on: 0, limp: 0, wipe: 0, wipes: 0, i: 0, route: -1, s: 0, lat: 0, lap: 0, dist: 0, gate: 0, missed: 0, off: 0, place: 0, done: 0, foam: 0, slope: 0, stuck: 0, clean: 0, best: 0, cd: 0, v: 0, vf: 0, d: 0, high: 0, p: {} }; }

export function newRace(course, seed, kind = 'ski', opt = {}) {
  const water = new Water(course.map, makeWaves(course.C.waves, seed)), g = { course, seed, water, t: 0, clock: -3.2, state: 'grid', boats: [], ev: [], rnd: rng(seed * 31 + 11), god: opt.god, finishers: 0, closing: null, cx: 0, cz: 0, n: 0 }, line = course.line;
  const crew = [{ name: 'You', craft: kind, no: 12, me: true }, ...RIVALS]; const order = [0, 1, 2, 3, 4, 5]; for (let i = 4; i > 0; i--) { const j = g.rnd() * (i + 1) | 0;[order[i + 1], order[j + 1]] = [order[j + 1], order[i + 1]]; }
  crew.forEach((c, n) => { const b = craft(c.craft, c), slot = n ? order.indexOf(n) - 1 : 5, s = course.start - 8 - (slot >> 1) * 11 + (course.C.laps === 1 ? 26 : 0), i = line.I(Math.round(s / course.L * line.n)), o = slot % 2 ? 5 : -5; b.i = i; b.x = line.x[i] - line.tz[i] * o; b.z = line.z[i] + line.tx[i] * o; b.yaw = Math.atan2(-line.tx[i], -line.tz[i]); b.jit = (g.rnd() - 0.5) * 2; b.mood = g.rnd() * 9; place(g, b); b.y = water.at(b.x, b.z).h + 0.1; b.dist = b.s > course.L / 2 && course.C.laps > 1 ? b.s - course.L : b.s; b.lap = b.dist < 0 ? -1 : 0; b.gate = 0; b.seen = b.dist; b.cutOK = c.cut > g.rnd(); save(b); g.boats.push(b); });
  g.me = g.boats[0]; water.wake.center(g.me.x, g.me.z); rank(g); return g;
}
const save = b => { const p = b.p; p.x = b.x; p.y = b.y; p.z = b.z; p.yaw = b.yaw; p.pitch = b.pitch; p.roll = b.roll; };
const routeOf = (g, b) => b.route < 0 ? g.course.line : g.course.cuts[b.route];
function place(g, b) {   // progress along the course, on the main line or on a cut
  const c = g.course; let l = routeOf(g, b), q = project(l, b.x, b.z, b.i, 14);
  if (b.route < 0) c.cuts.forEach((k, n) => { if (q.s > k.s[0] - 10 && q.s < k.s.at(-1) - 30 && !b.off) { const e = project(k, b.x, b.z, b.ci ?? -1, 20); b.ci = e.i; if (e.d < 24 && e.d + 14 < q.d && e.i > 3) { b.route = n; q = e; if (b.who.me) g.ev.push({ k: 'cut', name: k.name }); } } });
  else if (q.i >= l.n - 3 || q.d > 45) { const at = c.line.I(Math.round(b.s / c.L * c.line.n)); b.route = -1; q = project(c.line, b.x, b.z, at, 60); b.ci = undefined; b.jump = 1; }
  b.i = q.i; b.lat = q.lat; b.d = q.d; b.s = q.s;
}
export function rank(g) { [...g.boats].sort((a, b) => (a.done && b.done) ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.dist - a.dist).forEach((b, i) => { b.place = i + 1; }); }
function respawn(g, b, v = 30) { const l = g.course.line, L = g.course.L, s = g.course.C.laps > 1 ? (b.dist % L + L) % L : b.dist, i = l.I(Math.round(s / L * l.n)); b.route = -1; b.i = i; b.ci = undefined; b.aim = 0; b.cutT = g.clock + 8; b.x = l.x[i]; b.z = l.z[i]; b.yaw = Math.atan2(-l.tx[i], -l.tz[i]); b.vx = l.tx[i] * v; b.vz = l.tz[i] * v; b.y = g.water.at(b.x, b.z).h + 0.3; b.vy = b.pitch = b.roll = b.wp = b.wr = b.wy = b.air = b.off = b.stuck = b.wipe = 0; b.cd = 1.6; save(b); g.ev.push({ k: 'respawn', b }); }
function wipe(g, b, why) { if (b.wipe || b.cd > 0) return; b.wipe = 1.35; b.wipes++; b.on = 0; b.surge = Math.max(0, b.surge - 0.25); g.ev.push({ k: 'wipe', b, why }); }

function hull(g, b, u) {
  const K = b.K, W = g.water, sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), fx = -sy, fz = -cy, rx = cy, rz = -sy, sp = Math.sin(b.pitch), cp = Math.cos(b.pitch), sr = Math.sin(b.roll); b.cd = Math.max(0, b.cd - DT);
  let ay = b.air > 0 ? -G * (b.on ? 2.5 : 2.1) : -G, tp = 0, tr = 0, wet = 0, stern = 0, sx = 0, sz = 0, foam = 0, slam = 0, gf = 0, wx = 0, wz = 0, sub = 0, fX = 0, fZ = 0, high = 1e9, bow = 0, bed = -1e9;
  const plane = clamp(Math.hypot(b.vx, b.vz) / 16, 0, 1), k = G / K.draft / 5, draft = 0.5 * plane;
  for (let n = 0; n < 5; n++) {
    const [px, pf, keel] = K.pts[n], X = b.x + rx * px + fx * pf * cp, Z = b.z + rz * px + fz * pf * cp, Y = b.y + pf * sp - px * sr - keel, o = W.at(X, Z), d = o.h - Y, vy = b.vy + pf * b.wp * cp - px * b.wr, up = o.ht + (b.vx - 0) * o.gx + (b.vz - 0) * o.gz;   // how fast the water climbs under this point
    high = Math.min(high, -d); sx += o.gx / 5; sz += o.gz / 5; fX += o.fx / 5; fZ += o.fz / 5; foam += o.foam / 5; let F = 0;
    if (d > 0) { const e = Math.min(d, K.draft * 4), rel = vy - up; F = k * e * (1 + draft) - (rel < 0 ? K.hard : K.soft) * rel / 5 * Math.min(1, d / 0.12); F = clamp(F, -2, 26); if (rel < 0) slam = Math.max(slam, -rel); wet += 0.2; if (n > 2) stern += 0.5; if (n === 0) bow = d; sub += d / 5; }
    const deep = o.ground - Y; bed = Math.max(bed, o.ground - (o.h - K.draft));
    if (deep > 0) { F += Math.min(30, deep * 70) - 3 * Math.min(0, vy); gf += 0.2; const i = 2.2, a = W.at(X + i, Z, false).ground, c = W.at(X - i, Z, false).ground, e = W.at(X, Z + i, false).ground, f = W.at(X, Z - i, false).ground, qx = (a - c) / (2 * i), qz = (e - f) / (2 * i), m = Math.hypot(qx, qz); if (m > 0.35) { wx -= qx / m * Math.min(1, m); wz -= qz / m * Math.min(1, m); } }
    ay += F; tp += F * pf * cp; tr -= F * px;
  }
  const air = wet < 0.05 && gf === 0, vf = b.vx * fx + b.vz * fz, sF = sx * fx + sz * fz, sR = sx * rx + sz * rz; b.slope = Math.atan(sF); b.foam = foam; b.wet = wet; b.high = high; b.bow = bow;
  // ---- take-off and landing
  if (air) { b.air += DT; b.top = Math.max(b.top, high); } else {
    if (b.air > 0.32 && !b.wipe) {
      const rel = -(b.vy - (W.at(b.x, b.z).ht + b.vx * sx + b.vz * sz)), off = Math.abs(ang(b.pitch - b.slope * 0.8 - 0.05)), bad = Math.max(0, off - 0.24) * 1.5 + Math.max(0, rel - 12) * 0.045 + Math.abs(b.roll) * 0.35, q = clamp(bad, 0, 1), clean = q < 0.13;
      const keep = 1 - q * 0.12 * (K.chop * 0.35 + 0.65); b.vx *= keep; b.vz *= keep; if (clean) { b.clean++; b.surge = Math.min(1, b.surge + 0.07 + b.air * 0.13); const p = 1 + Math.min(0.07, b.air * 0.05); b.vx *= p; b.vz *= p; } b.best = Math.max(b.best, b.air); g.ev.push({ k: 'land', b, air: b.air, q, clean, v: rel }); if ((off > 1.0 || Math.abs(b.roll) > 1.15) && b.air > 0.5) wipe(g, b, 'landing');
      W.wake.push(b.x, b.z, 1.6 + K.wake, -1.6 * Math.min(1.5, rel / 6) * K.wake, 0.95);
    } b.air = 0; b.top = 0;
  }
  // ---- along the water: thrust needs a wet stern, slopes pull you, the current carries you
  const ctl = b.wipe ? 0 : 1; b.th += (u.th * ctl - b.th) * Math.min(1, DT * 7); b.st += clamp(u.st * ctl - b.st, -DT * K.slew, DT * K.slew); b.lean += (u.lean * ctl - b.lean) * Math.min(1, DT * 10);
  if (u.surge && b.surge > (b.on ? 0 : 0.12) && ctl) { if (!b.on) g.ev.push({ k: 'surge', b }); b.on = 1; b.surge = Math.max(0, b.surge - DT / 3.4); if (b.surge <= 0) b.on = 0; } else b.on = 0;
  const lim = b.limp > 0 ? 0.55 : 1, top = K.vmax * (b.kind === 'boat' ? g.course.C.boat || 1 : 1) * (b.who.skill || 1) * (b.pace || 1) * (b.on ? SURGE.top : 1) * lim; b.limp = Math.max(0, b.limp - DT); if (b.who.me && b.wet > 0.3 && !b.on) b.surge = Math.min(1, b.surge + DT * 0.012 + Math.max(0, -sF) * DT * 0.16);
  const wv = Math.min(1, wet * 1.4), bite = Math.max(CARRY, Math.min(1, stern) * (1 - 0.26 * foam)), rvx = b.vx - fX * wv, rvz = b.vz - fZ * wv, rf = rvx * fx + rvz * fz, rr = rvx * rx + rvz * rz, push = K.push * (b.on ? SURGE.push : 1) * lim;
  let af = b.th * push * bite - (u.brake * ctl ? 9 * wv * clamp(rf / 6, -0.35, 1) : 0) - push * (rf * Math.abs(rf) / (top * top)) * Math.max(CARRY, 0.12 + 0.88 * wv) - (1 - b.th) * rf * 0.16 * wv; af -= Math.max(0, bow - K.draft * 2.6) * 1.2 * K.chop * plane;   // stuffing the bow
  af -= Math.abs(b.lean > 0 ? b.lean * 0.45 : 0) * wv; const gs = G * wv * K.slope * 0.72; af -= sF * gs * (sF > 0 ? 0.28 : 1.12);
  const grip = K.grip * (0.35 + 0.65 * wv) * (wet > 0.1 ? 1 : 0.04) * (1 + Math.max(0, -b.lean) * 0.55) * (1 - 0.25 * foam) * (u.brake ? 0.55 : 1), ar = -rr * grip - sR * G * 0.55 * wv; b.slip = rr;
  af += Math.abs(rr) * grip * 0.42 * Math.sign(rf || 1) * clamp(Math.abs(b.st), 0, 1);    // a carve gives back part of what it scrubs
  b.vx += (fx * af + rx * ar) * DT; b.vz += (fz * af + rz * ar) * DT; b.vy += ay * DT; b.vy = clamp(b.vy, -26, b.kind === "ski" ? 10.5 : 8);
  if (gf > 0) { const drag = Math.exp(-DT * (2.2 * gf + (wx || wz ? 1 : 0)) * (b.kind === 'boat' ? 1.7 : 1)); b.vx *= drag; b.vz *= drag; const m = Math.hypot(wx, wz); if (m > 0) { wx /= m; wz /= m; const vn = b.vx * wx + b.vz * wz; if (vn < 0) { b.vx -= wx * vn * 1.35; b.vz -= wz * vn * 1.35; if (vn < -3 && !b.hitT) { b.hitT = 0.4; g.ev.push({ k: 'bump', b, v: -vn }); if (vn < -33) wipe(g, b, 'wall'); } } b.vx += wx * 7 * DT; b.vz += wz * 7 * DT; } if (!b.scr) { b.scr = 0.12; g.ev.push({ k: 'scrape', b, v: Math.hypot(b.vx, b.vz) }); } } b.hitT = Math.max(0, (b.hitT || 0) - DT); b.scr = Math.max(0, (b.scr || 0) - DT);
  // ---- turning: the ski steers with its jet, so off the throttle it goes numb. The boat answers late and skids.
  const sp2 = clamp(vf / K.vmax, 0, 1.2), auth = (b.kind === 'ski' ? 0.42 + 0.58 * Math.max(b.th, u.brake ? 0.7 : 0) : 0.75 + 0.25 * b.th) * clamp(Math.max(Math.abs(rf) / 5, b.th * Math.min(1, stern) * 0.55), 0, 1), rate = (K.turn + (K.turnHi - K.turn) * clamp((sp2 - 0.35) / 0.65, 0, 1)) * auth * (1 + Math.max(0, -b.lean) * 0.18) * (u.brake ? 1.3 : 1), want = -b.st * rate * (b.th > 0.3 ? 1 : Math.sign(rf + 0.01)) * (wet > 0.1 ? 1 : 0);
  b.wy += (want - b.wy) * Math.min(1, DT * (wet > 0.1 ? (b.kind === 'ski' ? 7.5 : 3.2) : 0.7)) + (wet > 0.1 ? sR * K.chop * 0.55 * DT * plane : 0); if (wet <= 0.1) b.wy -= b.st * K.air * 0.16 * DT; b.yaw += b.wy * DT;
  // ---- pitch and roll: float points, crew weight, and a bank into the turn
  if (wet > 0 || gf > 0) { b.wp += tp / K.ip / 5 * DT + (b.lean * 2.6 * clamp(b.v / 12, 0.15, 1) + plane * 0.35) * DT * Math.min(1, wet * 1.5); b.wr += tr / K.ir / 5 * DT; b.wr += (b.st * plane * (b.kind === 'ski' ? 0.62 : 0.30) - b.roll) * (b.kind === 'ski' ? 26 : 10) * DT; const dm = Math.exp(-DT * (b.kind === 'ski' ? 5.6 : 4.2)); b.wp *= dm; b.wr *= dm; }
  else { b.wp += (b.lean * K.air - b.wp * 1.5 - b.pitch * 0.35) * DT; b.wr += (b.st * 1.3 - b.roll * 5 - b.wr * 2.2) * DT; }
  if (b.wipe) { b.wr += (b.jit > 0 ? 9 : -9) * DT; } b.pitch = clamp(b.pitch + b.wp * DT, -1.35, 1.35); b.roll = b.wipe ? b.roll + b.wr * DT : clamp(b.roll + b.wr * DT, -1.3, 1.3); b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; if (b.x !== b.x) throw new Error('hull lost');
  b.stern = stern; b.v = Math.hypot(b.vx, b.vz); b.vf = vf; b.gf = gf;
  // ---- what the hull does to the water
  if (wet > 0.05 && g.water.wake.inside(b.x, b.z)) { const q = clamp((rf - 2.5) / 12, 0, 1) * wv * K.wake, L = K.pts[3][1] - 1.6, X = b.x + fx * L, Z = b.z + fz * L, w = W.wake; w.push(X, Z, K.beam * 1.25, -q * 0.62, Math.min(0.95, 0.30 * plane + b.th * 0.65 * stern)); for (const e of [-1, 1]) { const o = K.beam * 1.9; w.push(X + rx * o * e, Z + rz * o * e, K.beam * 0.9, q * (0.55 + 0.35 * clamp(b.st * e, 0, 1)), 0.26 * plane * wv); } }
}
function solids(g) {
  const B = g.boats; for (const b of B) {
    for (const o of g.course.solid) { const dx = b.x - o.x; if (dx > 32 || dx < -32) continue; const dz = b.z - o.z, d = Math.hypot(dx, dz), R = o.r + b.K.half * 0.8; if (d < R && b.y < o.y + o.k * (o.kind ? 9 : 1.2)) { const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x = o.x + nx * R; b.z = o.z + nz * R; if (vn < 0) { b.vx -= nx * vn * 1.5; b.vz -= nz * vn * 1.5; if (vn < -2 && !b.hitT) { b.hitT = 0.35; g.ev.push({ k: 'bump', b, v: -vn }); b.vx *= 0.8; b.vz *= 0.8; if (vn < -33) wipe(g, b, 'rock'); } } } }
    for (const o of g.course.gates) for (const e of [-1, 1]) { const x = o.x - o.tz * o.w * e, z = o.z + o.tx * o.w * e, dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz), R = 1.1 + b.K.r; if (d < R && d > 0) { const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x = x + nx * R; b.z = z + nz * R; if (vn < 0) { b.vx -= nx * vn * 1.25; b.vz -= nz * vn * 1.25; if (!b.hitT) { b.hitT = 0.4; g.ev.push({ k: 'bump', b, v: -vn * 0.6, mark: 1 }); } } } }
  }
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = B[i], b = B[j]; if (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 14 || Math.abs(a.y - b.y) > 1.5) continue; for (const p of [-1, 1]) for (const q of [-1, 1]) { const ax = a.x - Math.sin(a.yaw) * a.K.half * p, az = a.z - Math.cos(a.yaw) * a.K.half * p, bx = b.x - Math.sin(b.yaw) * b.K.half * q, bz = b.z - Math.cos(b.yaw) * b.K.half * q, dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz) || 0.01, R = (a.K.r + b.K.r) * 0.72; if (d > R) continue; const nx = dx / d, nz = dz / d, m = a.K.mass + b.K.mass, w = b.K.mass / m, o = (R - d) * 0.5; a.x += nx * o * w; a.z += nz * o * w; b.x -= nx * o * (1 - w); b.z -= nz * o * (1 - w); const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn < 0) { const J = -vn * 1.25; a.vx += nx * J * w; a.vz += nz * J * w; b.vx -= nx * J * (1 - w); b.vz -= nz * J * (1 - w); if (vn < -1.5 && !a.hitT) { a.hitT = 0.3; g.ev.push({ k: 'bump', b: a, o: b, v: -vn }); } } } }
}
function progress(g, b) {
  const c = g.course; place(g, b); let d = b.s - ((b.dist % c.L) + c.L) % c.L; if (c.C.laps > 1) { if (d > c.L / 2) d -= c.L; if (d < -c.L / 2) d += c.L; } const lost = !(Math.abs(d) < 90 || b.route >= 0 || b.jump); if (!lost) b.dist += d; b.jump = 0; const lap = Math.floor(b.dist / c.L);
  if (c.C.laps > 1 && lap > b.lap) { b.lap = lap; if (b.who.me && lap > 0 && lap < c.C.laps) g.ev.push({ k: 'lap', n: lap + 1 }); b.cutOK = (b.who.cut || 0) > g.rnd(); }
  const n = c.gates.length, q = c.gates[b.gate % n], at = q.s + Math.floor(b.gate / n) * c.L; if (b.dist > at) { b.gate++; if (b.dist - at < 40 && b.route < 0) { const lat = (b.z - q.z) * q.tx - (b.x - q.x) * q.tz, ok = Math.abs(lat) < q.w + 2.5; if (b.who.me) { if (ok) g.ev.push({ k: 'gate' }); else { b.missed++; if (!g.god) b.limp = 2.6; g.ev.push({ k: 'miss' }); } } else if (!ok) b.limp = 1.6; } }
  const river = c.id === 'river'; b.off = !b.done && (lost || b.d > (river ? 60 : 85)) ? b.off + DT : 0; if (b.off > 3.5) respawn(g, b); b.stuck = !b.done && g.clock > 3 && b.v < 2.2 ? b.stuck + DT : Math.max(0, b.stuck - DT * 3); if (b.stuck > (b.who.me ? 4 : 1.8)) { b.wipes += b.who.me ? 0 : 0.001; respawn(g, b, 9); }
  if (!b.done && b.dist >= c.total) { b.done = g.clock + g.boats.indexOf(b) * 1e-6; g.finishers++; rank(g); g.ev.push({ k: 'finish', b, place: b.place }); if (g.finishers >= 3 && g.closing === null) g.closing = g.clock + 30; }
}
export function step(g, u) {
  g.ev.length = 0; g.t += DT; g.clock += DT; g.water.setTime(g.t); if (g.state === 'grid') { const n = Math.ceil(-g.clock); if (n !== g.cd && n > 0 && n < 4) { g.cd = n; g.ev.push({ k: 'count', n }); } if (g.clock >= 0) { g.state = 'race'; g.ev.push({ k: 'go' }); } }
  const go = g.state !== 'grid', me = g.me; for (const b of g.boats) { save(b); let i = b.who.me ? (u && !b.done ? u : drive(g, b)) : drive(g, b); if (!go) i = { st: i.st * 0.3, th: b.who.me ? i.th * 0.0 : 0, lean: 0, surge: false, brake: 1 }; if (b.wipe) { b.wipe -= DT; if (b.wipe <= 0) respawn(g, b); } hull(g, b, i); if (!go) { b.vx *= 0.9; b.vz *= 0.9; b.yaw = b.p.yaw; b.wy = 0; } } solids(g); for (const b of g.boats) progress(g, b); rank(g);
  const W = g.water.wake, fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), o = g.water.at(me.x, me.z, false); W.ox += o.fx * 0.8 * DT; W.oz += o.fz * 0.8 * DT; g.cx += (me.x + fx * 26 - g.cx) * (g.t < 0.1 ? 1 : 0.05); g.cz += (me.z + fz * 26 - g.cz) * (g.t < 0.1 ? 1 : 0.05); W.center(g.cx, g.cz); if (++g.n & 1) W.step(DT * 2);
  if (g.state === 'race') { if (me.done) { g.state = 'done'; g.won = me.place <= 3; g.endT = g.t; } else if (g.closing !== null && g.clock > g.closing) { g.state = 'done'; g.won = false; g.late = true; g.endT = g.t; g.ev.push({ k: 'late' }); } }
}
// ---- one driver for rivals, attract mode and tests
export function drive(g, b) {
  const w = b.who, c = g.course, main = c.line, cut = c.cuts[0]; if (b.route < 0 && (b.cutOK || w.cut === 1) && !b.aim && !(g.clock < b.cutT) && b.s > cut.s[0] - 40 && b.s < cut.s[0] + 12) b.aim = 1; if (b.aim && b.s > cut.s.at(-1) - 20) b.aim = 0; if (b.aim && b.route < 0 && b.s > cut.s[0] + 130 && b.d < 14) b.aim = 0;
  const l = b.aim ? cut : routeOf(g, b), P = l === main && b.route < 0 ? { i: b.i } : project(l, b.x, b.z, b.route >= 0 ? b.i : (b.ai ?? -1), 14); if (b.aim) b.ai = P.i; else b.ai = undefined;
  const look = 3 + b.v * (b.kind === 'boat' ? 0.30 : 0.23), i = l.I(Math.round(P.i + look)), far = l.I(Math.round(P.i + look * 1.8)), river = c.id === 'river'; let o = clamp(l.bend[far] * 900, -1, 1) * (river ? 7 : 11) * (w.line ?? 1); if (l === cut) o = 0;
  if (w.me === undefined || true) o += Math.sin(g.t * 0.23 + (b.mood || 0)) * (l === cut ? 0.6 : 2.2) * (1.2 - (w.line ?? 1) * 0.6); if (w.block && b.place < g.me.place && b.dist - g.me.dist < 40 && l !== cut) o += clamp(g.me.lat - o, -9, 9) * 0.6 * w.block;
  for (const q of c.gates) { const d = q.s - b.s; if (d > -4 && d < 30 + b.v && l !== cut) o = clamp(o, -(q.w - 4.5), q.w - 4.5); }
  for (const q of g.boats) { if (q === b) continue; const dx = q.x - b.x, dz = q.z - b.z, f = dx * main.tx[b.i % main.n] + dz * main.tz[b.i % main.n]; if (f > 1 && f < 20) { const s = q.lat - b.lat; if (Math.abs(s) < 3.6) o += (s > 0 ? -1 : 1) * 4.2; } }
  for (const q of c.solid) { const dx = q.x - b.x, dz = q.z - b.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) continue; const F = dx * -Math.sin(b.yaw) + dz * -Math.cos(b.yaw), R = dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw); if (F > 0 && F < 20 + b.v * 0.9 && Math.abs(R) < q.r + 3.2) o += (R > 0 ? -1 : 1) * (q.r + 3.5 - Math.abs(R)) * 1.2; }
  o = clamp(o, river ? -12 : -26, river ? 12 : 26); const tx = l.x[i] - l.tz[i] * o, tz = l.z[i] + l.tx[i] * o, err = ang(Math.atan2(-(tx - b.x), -(tz - b.z)) - b.yaw), bendy = Math.abs(l.bend[far]);
  const st = clamp(-err * 2.4 + b.wy * 0.22, -1, 1); let lean = 0; const A = w.lean ?? 0.95; if (b.air > 0.05) { const fall = clamp(b.high / 6, 0, 1), q = g.water.at(b.x + b.vx * 0.35 * (1 + fall), b.z + b.vz * 0.35 * (1 + fall), false), sl = Math.atan(-(q.gx * Math.sin(b.yaw) + q.gz * Math.cos(b.yaw))) * 0.8 + 0.05; lean = clamp((sl - b.pitch) * 3 - b.wp * 0.8, -1, 1) * A; } else lean = b.slope > 0.10 ? 0.5 * A : b.slope < -0.08 ? -0.35 * A : Math.abs(st) > 0.7 ? -0.6 * A : 0;
  if (!w.me) { const gap = b.dist - g.me.dist; b.pace = 1 - clamp(gap / 260, -0.05, 0.075); if (g.me.done) b.pace = 1; }
  const calm = Math.abs(err) < 0.25 && bendy < 0.011, S = w.surge || 'straight', surge = calm && (b.route < 0 || b === g.me) && (S === 'always' ? b.surge > 0.3 || b.on : S === 'saved' ? b.dist > c.total * 0.72 && (b.surge > 0.3 || b.on) : S === 'air' ? b.slope > 0.06 && (b.surge > 0.5) || b.on && b.surge > 0.2 : b.surge > 0.55 || b.on); if (!w.me) b.surge = Math.min(1, b.surge + DT * 0.022);
  return { st, th: Math.abs(err) > 0.9 ? 0.55 : 1, lean, surge: !!surge, brake: Math.abs(err) > 1.15 && b.v > 14 ? 1 : 0 };
}
