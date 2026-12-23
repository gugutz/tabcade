// Rules only: fixed 60 Hz, seeded, no DOM and no three. Render reads `g`, and `g.ev` tells it what just happened.
import { rng, dist, inside, DISC } from './shapes.js';
import { buildLevel, FORKS, PHASES, CHECKPOINTS, END, TUN, BOSS, FX, FY, SHIP_R, phaseAt, sunAt, lit, cx, cy, tubeR, inTube, ZQ, ss } from './level.js';
export * from './level.js';
export const DT = 1 / 60, V0 = 92, VT = 168, VB = 56, BOLT = 430, AIM = 110;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot;
export const RIVALS = [
  { name: 'VANTA', style: 'needle' },      // lives in the sun: fast, straight, cooks itself
  { name: 'OSTROV', style: 'bulwark' },    // heavy, holds the shade, drops mines
  { name: 'KITE', style: 'skitter' },      // weaves, never where you aimed, fires backwards
];
export const WINGS = ['HALE', 'IMANI'];

export function newRun(seed = 1, opt = {}) {
  const g = { seed, opt, state: 'run', t: 0, score: 0, kills: 0, gates: 0, grazes: 0, lives: 3, wrecks: 0, n: 0, ev: [], saved: [0, 0], owed: [0, 0], stats: { sun: 0, shade: 0, turbo: 0 } };
  g.rivals = RIVALS.map((r, i) => ({ ...r, i, s: 55 + i * 34, x: [-9, 9, 2][i], y: [3, -2, 6][i], v: 60, stun: 0, hits: 0, heat: 0, cd: 3, b: 0 }));
  place(g, 0); return g;
}
function place(g, s) {
  const lv = g.lv = buildLevel(g.seed), r = g.r = rng(g.seed + s + g.wrecks * 77);
  Object.assign(g, { s, x: 0, y: 0, vx: 0, vy: 0, v: s ? V0 : 40, b: 0, hull: 1, heat: 0.15, turbo: s ? 0.5 : 0.35, exp: 1, expT: 1, boost: false, brake: false, over: 0, inv: s ? 2.5 : 0, roll: 0, rollDir: 1, rollCd: 0, cd: 0, gun: 0, lockT: 0, locks: [], lockCd: 0, chain: 0, flow: 1, cp: s, shots: [], lances: [], bolts: [], foes: [], beam: null, boss: g.boss?.dead ? g.boss : null, para: 0, hulk: null, fi: 0, bi: 0, gi: 0, i0: 0, near: [], px: 0, py: 0, ps: s, ax: 0, ay: 0 });
  g.wing = WINGS.map((n, i) => ({ name: n, i, s: s + 34 + i * 16, x: i ? 11 : -11, y: 4, out: 0, help: 0 }));
  while (g.fi < lv.foes.length && lv.foes[g.fi].trig < s - 5) g.fi++; while (g.bi < lv.beats.length && lv.beats[g.bi].s < s) g.bi++; while (g.gi < lv.gates.length && lv.gates[g.gi].s < s) g.gi++;
  if (g.opt.foes === false) g.fi = 1e9;
}
const say = (g, who, text, tone = '') => g.ev.push({ k: 'radio', who, text, tone });
const ev = (g, k, o) => g.ev.push({ k, ...o });

function hurt(g, d, why) {
  if (g.inv > 0 || g.state !== 'run' || g.opt.god) return; g.hull -= d; g.chain = 0; ev(g, 'hurt', { d, why });
  if (g.hull <= 0) { g.hull = 0; g.wrecks++; g.lives--; g.why = why; ev(g, 'wreck', { why }); g.state = g.lives > 0 ? 'down' : 'lost'; g.downT = 1.7; }
}
export function kill(g, f, by) {
  if (f.dead) return; f.dead = true; g.kills++; g.chain++; const pts = { mite: 100, chaser: 150, turret: 200, mine: 60 }[f.kind] * (by === 'lance' ? Math.min(6, f.nth || 1) : 1); g.score += pts;
  ev(g, 'boom', { s: f.s, x: f.x, y: f.y, size: f.kind === 'mine' ? 3.4 : 2.4, pts, kind: f.kind });
  if (f.kind === 'mine') for (const o of g.foes) if (!o.dead && o !== f && hyp(o.x - f.x, o.y - f.y, o.s - f.s) < 14) o.hp = 0;
  if (f.kind === 'chaser' && !g.foes.some(o => o.kind === 'chaser' && !o.dead)) { const w = g.wing[f.who]; if (w.help > 0) { w.help = 0; g.saved[f.who]++; g.owed[f.who]++; g.score += 500; ev(g, 'saved', { who: f.who }); say(g, w.name, f.who ? 'Clear. I will remember that.' : 'They are gone. I owe you one.', 'good'); } }
}
export function breakBlock(g, b) { b.alive = false; g.score += b.kind === 'petal' ? 400 : 40; ev(g, 'shatter', { X: b.x, Y: b.y, s: b.s, rad: b.rad, k: b.k, id: b.id, ice: b.ice, petal: b.kind === 'petal' }); }
function hitBlock(g, b, d, X, Y, s) { ev(g, b.hp > 1e8 ? 'spark' : 'chip', { X, Y, s }); if (b.hp > 1e8) return; b.hp -= d; if (b.hp <= 0) breakBlock(g, b); }
const bodyAt = (g, f) => g.lv.blocks.find(b => b.id === f.on);
const solid = g => g.near;

export function targets(g) {                     // everything the sight can hold on to, in rail coordinates
  const o = []; for (const f of g.foes) if (!f.dead && f.s > g.s + 14) o.push(f);
  for (const v of g.rivals) if (v.s > g.s + 14 && v.stun <= 0) o.push(v);
  if (g.boss && !g.boss.dead) { for (const p of g.boss.petals) if (p.alive) o.push(p.t); if (g.boss.open) o.push(g.boss.core); }
  return o;
}

export function step(g, inp) {
  g.ev = []; if (g.state === 'down') { g.t += DT; g.v *= 0.97; g.ps = g.s; g.s += g.v * DT; g.px = g.x; g.py = g.y; if ((g.downT -= DT) <= 0) { g.state = 'run'; const gap = g.rivals.map(v => v.s - g.s); const cp = CHECKPOINTS.filter(c => c <= g.s).pop(); g.score = Math.max(0, g.score - 500); if (g.boss && !g.boss.dead) g.boss = null; place(g, cp); g.rivals.forEach((v, i) => { v.s = cp + clamp(gap[i] + 110, -200, 620); v.b = 0; }); ev(g, 'respawn'); } return; }
  if (g.state !== 'run') return;
  const lv = g.lv; g.t += DT; g.inv -= DT; g.px = g.x; g.py = g.y; g.ps = g.s;
  const P = phaseAt(g.s), ph = PHASES[P], sun = g.sun = sunAt(g.s), fork = g.b ? FORKS[g.b - 1] : null;

  // ---- speed
  const want = inp.turbo && g.turbo > (g.boost ? 0 : 0.12); if (want && !g.boost) ev(g, 'boost'); g.boost = want && g.turbo > 0; g.brake = !!inp.brake && !g.boost;
  g.flow += ((fork ? fork.flow : 1) - g.flow) * 0.02; const vt = (g.boost ? VT : g.brake ? VB : V0) * g.flow; g.v += (vt - g.v) * (g.boost ? 0.075 : 0.05); g.s += g.v * DT;
  if (g.boost) { g.turbo = Math.max(0, g.turbo - 0.27 * DT); g.stats.turbo += DT; }

  // ---- steering: quick, with a short glide
  let sx = clamp(inp.x || 0, -1, 1), sy = clamp(inp.y || 0, -1, 1); const m = hyp(sx, sy); if (m > 1) { sx /= m; sy /= m; }
  const top = g.boost ? 34 : g.brake ? 48 : 43; g.vx += (sx * top - g.vx) * 0.17; g.vy += (sy * top * 0.86 - g.vy) * 0.17; g.x += g.vx * DT; g.y += g.vy * DT;
  if (Math.abs(g.x) > FX) { g.x = clamp(g.x, -FX, FX); g.vx *= 0.6; } if (Math.abs(g.y) > FY) { g.y = clamp(g.y, -FY, FY); g.vy *= 0.6; }
  g.ax += (g.vx / 43 * 0.2 - g.ax) * 0.25; g.ay += (g.vy / 37 * 0.15 - g.ay) * 0.25;
  g.rollCd -= DT; if (g.roll > 0) g.roll -= DT; if (inp.roll && g.rollCd <= 0) { g.roll = 0.5; g.rollCd = 0.72; g.rollDir = Math.abs(sx) > 0.15 ? Math.sign(sx) : 1; ev(g, 'roll'); }

  // ---- forks: where you are when the line splits is the choice
  for (let i = 0; i < FORKS.length; i++) { const f = FORKS[i]; if (g.ps < f.s && g.s >= f.s) { const side = Math.abs(f.ox) > 40 ? g.x * Math.sign(f.ox) : g.y * Math.sign(f.oy); if (side > 4) { g.b = i + 1; g.score += 300; ev(g, 'fork', { name: f.name }); } } if (g.b === i + 1 && g.s > f.s + f.len) { g.b = 0; ev(g, 'merge'); } }
  const X = cx(g.s, g.b) + g.x, Y = cy(g.s, g.b) + g.y;

  // ---- moving bodies, active window
  while (g.i0 < lv.blocks.length && lv.blocks[g.i0].s < g.s - 160) g.i0++; const act = g.near = [];
  for (let i = g.i0; i < lv.blocks.length && lv.blocks[i].s < g.s + 1350; i++) { const b = lv.blocks[i]; if (!b.alive) continue; act.push(b);
    if (b.mv && b.s - g.s < b.mv.at) { b.mt = (b.mt || 0) + DT; if (b.mt < (b.mv.max || 1e9)) { b.x += b.mv.x * DT; b.y += b.mv.y * DT; } }
    if (b.spin) { const [x, y, z, w] = b.q, h = DT / 2, [a, c, d] = b.spin; const q = [x + h * (w * a + c * z - d * y), y + h * (w * c + d * x - a * z), z + h * (w * d + a * y - c * x), w - h * (x * a + y * c + z * d)], n = hyp(...q); b.q = q.map(v => v / n); } }
  if (g.para > 0) { g.para -= DT; const b = g.paraB ||= { id: -5, shape: DISC, k: [3.7, 3.7, 0.3], rad: 3.7, alive: true, hp: 1e9, soft: true, q: [0, 0, 0, 1] }; b.x = X + sun.d[0] * 27; b.y = Y + sun.d[1] * 27; b.s = g.s - sun.d[2] * 27; b.q = face(sun.d); act.push(b); }
  if (g.boss && !g.boss.dead) { for (const p of g.boss.petals) if (p.alive) act.push(p); act.push(g.boss.hub); }
  if (g.hulk) { const b = g.hulk; b.t += DT; const u = g.s < BOSS[1] ? 100 : 100 + (g.s - BOSS[1]), k = u / -sun.d[2]; b.s = g.s + u; b.x = X - g.x + Math.sin(b.t * 0.4) * 8 + sun.d[0] * k; b.y = Y - g.y + Math.sin(b.t * 0.27) * 4 + sun.d[1] * k; b.q = mul(face(sun.d), ZQ(b.t * 0.3)); if (u < 700) act.push(b); else g.hulk = null; }

  // ---- light and heat: five points on the hull against the same bodies the shadow map draws
  if (++g.n & 1) { let n = 0; for (const [dx, dy, ds] of HULL) n += lit(lv, X + dx, Y + dy, g.s + ds, sun, act); g.expT = n / HULL.length; } g.exp += (g.expT - g.exp) * 0.3;
  const lit1 = g.exp; g.stats[lit1 > 0.5 ? 'sun' : 'shade'] += DT; const hb = fork?.heat || 1;
  g.heat = clamp(g.heat + (lit1 * ph.heat * hb - (1 - lit1) * 0.25 + (g.boost ? 0.018 : 0)) * DT, 0, 1); if (!g.boost) g.turbo = Math.min(1, g.turbo + lit1 * 0.15 * DT * (P === 3 ? 1.25 : 1));
  if (g.heat >= 1) { g.over += DT; if (!g.opt.god) { g.hull -= 0.075 * DT; if (g.hull <= 0) { g.inv = 0; hurt(g, 0.01, 'heat'); } } if (g.over % 0.5 < DT) ev(g, 'burn'); } else g.over = 0;
  if (g.state !== 'run') return;

  // ---- walls and bodies
  if (g.s > TUN[0] && g.s < TUN[1]) { const a = Math.atan2(g.y, g.x), T = tubeR(g.s, a, g.b), r = hyp(g.x, g.y), other = g.b ? inTube(X, Y, g.s, 0, 2) : g.s > FORKS[1].s && inTube(X, Y, g.s, 2, 2); if (r > T - 1.8 && !other) { const k = (T - 2) / r; g.x *= k; g.y *= k; g.vx = -g.x / r * 16; g.vy = -g.y / r * 16; ev(g, 'scrape', { a }); if (!(g.wallT > g.t)) { hurt(g, 0.09, 'wall'); g.wallT = g.t + 0.5; } } }
  for (const b of act) {
    if (b.soft || b.kind === 'petal' || b.s - b.rad - 4 > g.s || b.s + b.rad + 4 < g.s) continue; const d = dist(b, X, Y, g.s);
    if (d < SHIP_R && !(b.hitT > g.t)) { b.hitT = g.t + 0.8; const w = hyp(X - b.x, Y - b.y) || 1, nx = (X - b.x) / w, ny = (Y - b.y) / w; g.vx = nx * 38; g.vy = ny * 32; g.v *= 0.62; ev(g, 'crash', { X: X - nx, Y: Y - ny, s: g.s, ice: b.ice }); hurt(g, b.ice ? 0.2 : 0.3, 'rock'); if (b.ice && b.rad < 26) breakBlock(g, b); g.inv = Math.max(g.inv, 0.35); }
    else if (d < 4.6 && !b.gz && g.s > b.s - 2 && g.v > 80) { b.gz = 1; g.grazes++; g.score += 25; g.turbo = Math.min(1, g.turbo + 0.02); ev(g, 'graze', { side: Math.sign(b.x - X) }); }
    if (g.state !== 'run') return;
  }
  for (const v of lv.vents) { if (v.s > g.s + 4 || v.s < g.s - 4 || g.b) continue; if (ventOn(v, g.t) && !(v.hitT > g.t)) { const c = Math.cos(v.a), n = Math.sin(v.a), along = g.x * c + g.y * n, off = Math.abs(-g.x * n + g.y * c); if (along > v.T - v.len - 1 && off < 3.6) { v.hitT = g.t + 0.7; g.vx -= c * 30; g.vy -= n * 30; hurt(g, 0.15, 'geyser'); } } }

  // ---- gates
  while (g.gi < lv.gates.length && lv.gates[g.gi].s <= g.s) { const q = lv.gates[g.gi++]; if (q.b !== g.b) continue; if (hyp(q.x - g.x, q.y - g.y) < q.r + 1.2) { g.gates++; g.gateRun = (g.gateRun || 0) + 1; g.turbo = Math.min(1, g.turbo + 0.14); g.heat = Math.max(0, g.heat - 0.07); g.score += 100 * Math.min(8, g.gateRun); q.got = 1; ev(g, 'gate', { n: g.gateRun }); } else g.gateRun = 0; }

  // ---- story beats
  while (g.bi < lv.beats.length && lv.beats[g.bi].s <= g.s) { const b = lv.beats[g.bi++]; if (b.k === 'help' && g.opt.foes !== false) { g.wing[b.who].help = 11; say(g, WINGS[b.who], ['Three on my tail. Little help?', 'I cannot shake them. Shoot past me!'][b.who], 'help'); }
    else if (b.k === 'repay' && g.owed[b.who]) { g.owed[b.who]--; if (b.who) { g.heat = Math.max(0, g.heat - 0.6); g.para = 5; say(g, 'IMANI', 'Opening my sail for you. Stay under it.', 'good'); } else { say(g, 'HALE', 'Returning the favor. Lane is yours.', 'good'); g.foes.filter(f => f.s > g.s && f.kind !== 'mine').slice(0, 5).forEach(f => kill(g, f)); g.turbo = 1; } ev(g, 'repay', { who: b.who }); }
    else ev(g, b.k, b); }
  const np = phaseAt(g.s); if (np !== phaseAt(g.ps)) { ev(g, 'phase', { p: np }); g.score += 1000; g.wing.forEach(w => { w.out = 0; }); }
  const cp = CHECKPOINTS.filter(c => c <= g.s).pop(); if (cp > g.cp) { g.cp = cp; g.hull = Math.min(1, g.hull + 0.35); ev(g, 'checkpoint'); }

  // ---- foes
  while (g.fi < lv.foes.length && lv.foes[g.fi].trig <= g.s) spawn(g, lv.foes[g.fi++]);
  for (const f of g.foes) foe(g, f); g.foes = g.foes.filter(f => !f.dead && !f.gone && f.s > g.s - 25);
  if (g.s > BOSS[0] && !g.boss && g.s < BOSS[1] - 1200) g.boss = makeBoss(g); if (g.boss && !g.boss.dead) boss(g, g.boss);
  if (g.state !== 'run') return;
  rivals(g); wings(g); guns(g, inp, act);
  if (g.state !== 'run') return;

  // ---- fire coming back
  for (const b of g.bolts) { b.s += (g.v + b.vs) * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.t += DT; const u = b.s - g.s; if (u < -12) b.dead = true; if (Math.abs(u) > 3.4) continue; const d = hyp(b.x - g.x, b.y - g.y);
    if (g.roll > 0.04 && d < 5.2) { b.dead = true; g.score += 50; const t = b.from && !b.from.dead ? b.from : null; g.shots.push({ s: g.s + 3, x: g.x, y: g.y, vx: 0, vy: 0, t: 0, tgt: t, back: 1 }); ev(g, 'deflect', { x: b.x, y: b.y, s: b.s }); } else if (d < 2.1) { b.dead = true; hurt(g, 0.08, "fire"); g.inv = Math.max(g.inv, 0.25); } }
  g.bolts = g.bolts.filter(b => !b.dead);
  g.place = 1 + g.rivals.filter(v => v.s > g.s).length;
  if (g.s >= END) { g.state = 'won'; g.score += [5000, 3000, 1500, 500][g.place - 1] + Math.round(g.hull * 1000) + g.lives * 500 + Math.max(0, Math.round((400 - g.t) * 20)); g.medal = medal(g); ev(g, 'finish'); }
}
export const MEDALS = ['FINISHER', 'BRONZE', 'SILVER', 'GOLD', 'SUNGRAZER'];
export const medal = g => { const s = g.score; let m = s > 100000 ? 3 : s > 65000 ? 2 : s > 35000 ? 1 : 0; if (m === 3 && g.place === 1 && !g.wrecks) m = 4; return m; };
const HULL = [[0, 0, 0], [-2.2, 0.2, -1], [2.2, 0.2, -1], [0, 0, 3], [0, 0.4, -3]];
export const face = d => { const w = 1 - d[2] * -1 * -1, q = [-d[1], d[0], 0, 1 + d[2]], n = hyp(...q) || 1; return n < 1e-3 ? [0, 1, 0, 0] : q.map(v => v / n); };   // turns +z onto d
export const ventOn = (v, t) => ((t + v.ph) % v.per) / v.per < 0.42;
export const ventWarn = (v, t) => ((t + v.ph) % v.per) / v.per > 0.76;

function spawn(g, d) {
  const o = { ...d, t: 0, hp: { mite: 2, chaser: 3, turret: 4, mine: 1 }[d.kind], cd: 1.3 + (d.i || 0) * 0.45, x: 0, y: 0, s: d.s ?? g.s + 420, r: 2.6 };
  if (d.kind === 'turret') { const b = bodyAt(g, d); if (!b?.alive) return; const X = cx(b.s) - b.x, Y = cy(b.s) - b.y, l = hyp(X, Y) || 1; let q = b.rad; const n = [X / l * 0.8, Y / l * 0.8, 0.6]; while (q > 1 && !inside(b, b.x + n[0] * q, b.y + n[1] * q, b.s - n[2] * q)) q -= 0.4; o.s = b.s - n[2] * q; o.x = b.x + n[0] * q - cx(o.s); o.y = b.y + n[1] * q - cy(o.s); o.n = n; o.body = b; }
  if (d.kind === 'mite' || d.kind === 'chaser') { o.u = 420; o.x = (d.side || 1) * 60; o.y = 26; if (!d.i) ev(g, 'spawn', { n: d.n }); }
  g.foes.push(o);
}
export function shootAt(g, f, vs = -105, spread = 0) { if (f.s - g.s < 45 || g.bolts.length > 5 + phaseAt(g.s) * 3) return; const T = (f.s - g.s) / -vs, r = g.r; g.bolts.push({ s: f.s, x: f.x, y: f.y, vs, vx: (g.x + g.vx * T * 0.35 + (r() - 0.5) * spread - f.x) / T, vy: (g.y + g.vy * T * 0.35 + (r() - 0.5) * spread - f.y) / T, t: 0, from: f }); ev(g, 'foeShot', { s: f.s, x: f.x, y: f.y }); }
function foe(g, f) {
  f.t += DT; f.cd -= DT; const cave = g.s > TUN[0] - 300 && g.s < TUN[1], q = cave ? 0.6 : 1;
  if (f.kind === 'mite') {
    const hold = f.easy ? 60 : 9, a = f.t * 1.1 + f.i * 6.2832 / f.n; let x, y, u = 118 + f.i * 7;
    if (f.easy) { x = (f.i - 1) * 9; y = 2 + (f.i === 1 ? 2 : 0); u = 100; } else if (f.form === 0) { x = (f.i - (f.n - 1) / 2) * 8.5 + Math.sin(f.t * 0.8) * 7; y = Math.sin(f.t * 1.3 + f.i) * 5; } else if (f.form === 1) { x = Math.cos(a) * 12; y = Math.sin(a) * 9; } else { x = f.side * (16 - f.t * 3.6) + Math.sin(f.i) * 3; y = (f.i - (f.n - 1) / 2) * 5 + Math.sin(f.t * 2) * 2; }
    const k = f.t < 1.5 ? 0.06 : 0.09; if (f.t > hold) { f.u += 2.4; f.y += 0.5; f.x += f.side * 0.6; if (f.u > 520) f.gone = true; } else { f.u += (u - f.u) * 0.045; f.x += (x * q - f.x) * k; f.y += (y * q - f.y) * k; } f.s = g.s + f.u;
    if (f.cd <= 0 && f.t < hold && !(f.easy && f.t < 9)) { shootAt(g, f, -105, 3); f.cd = 2.6 - phaseAt(g.s) * 0.25 + f.i * 0.1; }
  } else if (f.kind === 'chaser') {
    const w = g.wing[f.who]; if (w.help <= 0) { f.u += 3; f.y += 0.6; if (f.u > 500) f.gone = true; } else { const a = f.t * 1.4 + f.i * 2.1; f.u += (70 + f.i * 8 - f.u) * 0.05; f.x += (w.x + Math.cos(a) * 6 - f.x) * 0.08; f.y += (w.y + Math.sin(a) * 4.5 - f.y) * 0.08; if (f.cd <= 0) { f.cd = 0.8; ev(g, 'wingShot', { s: f.s, x: f.x, y: f.y, who: f.who }); } } f.s = g.s + f.u;
  } else if (f.kind === 'turret') { if (f.body && !f.body.alive) return kill(g, f, 'fall'); const u = f.s - g.s; if (f.cd <= 0 && u < 330 && u > 70) { shootAt(g, f, -100, 2); f.cd = 1.7 - phaseAt(g.s) * 0.15; } }
  else if (f.kind === 'mine') { if (Math.abs(f.s - g.s) < 6 && hyp(f.x - g.x, f.y - g.y) < 6) { f.dead = true; ev(g, 'boom', { s: f.s, x: f.x, y: f.y, size: 4.5, kind: 'mine' }); hurt(g, 0.18, 'mine'); } }
  if (f.hp <= 0) kill(g, f, f.by);
}

// ---- the parasol engine: its petals are the only shade left at perihelion
function makeBoss(g) {
  ev(g, 'bossIn'); say(g, 'RACE CONTROL', 'Salvage harvester on the line. It is taking racers.', 'warn');
  const b = { t: 0, u: 520, x: 0, y: 0, rot: 0, open: false, cd: 3, atk: 0, petals: [], hub: { id: -21, shape: DISC, k: [4.4, 4.4, 1], rad: 4.4, alive: true, hp: 1e9, soft: true, q: [0, 0, 0, 1], x: 0, y: 0, s: 0 }, core: { kind: 'core', s: 0, x: 0, y: 0, hp: 150, max: 150, r: 4.6 } };
  for (let i = 0; i < 6; i++) b.petals.push({ id: -10 - i, i, kind: 'petal', shape: DISC, k: [6.6, 5.4, 0.7], rad: 6.6, alive: true, hp: 24, q: [0, 0, 0, 1], x: 0, y: 0, s: 0, t: { kind: 'petal', s: 0, x: 0, y: 0, r: 5.2 } });
  b.petals.forEach(p => { p.t.p = p; }); return b;
}
function boss(g, b) {
  b.t += DT; const d = g.sun.d, leave = g.s > BOSS[1]; b.u += ((leave ? 700 : 108) - b.u) * (leave ? 0.02 : 0.018); b.rot += DT * (0.25 + (6 - b.petals.filter(p => p.alive).length) * 0.07);
  b.sx = Math.sin(b.t * 0.62) * 13; b.sy = Math.sin(b.t * 0.41 + 0.6) * 6.5;                // where its shadow falls on the racing line
  const s = g.s + b.u, k = b.u / -d[2], bx = cx(g.s, g.b) - cx(s), by = cy(g.s, g.b) - cy(s); b.x = bx + b.sx + d[0] * k; b.y = by + b.sy + d[1] * k; Object.assign(b.core, { x: b.x, y: b.y, s });
  const Q = face(d); Object.assign(b.hub, { x: cx(s) + b.x, y: cy(s) + b.y, s, q: Q }); for (const p of b.petals) { if (!p.alive) continue; const a = b.rot + p.i * Math.PI / 3, c = Math.cos(a) * 9.6, n = Math.sin(a) * 9.6; p.x = cx(s) + b.x + c; p.y = cy(s) + b.y + n; p.s = s - 1.5 + (c * d[0] + n * d[1]) / -d[2] * -1; p.q = mul(Q, ZQ(a)); Object.assign(p.t, { x: b.x + c, y: b.y + n, s: p.s }); }
  const up = b.petals.filter(p => p.alive).length; if (!b.open && up <= 3) { b.open = true; ev(g, 'coreOpen'); say(g, 'IMANI', 'Core is open. Mind your heat, that was your shade.', 'warn'); }
  if (b.core.hp <= 0) { b.dead = true; b.killed = true; g.heat *= 0.4; g.hulk = { id: -20, shape: DISC, k: [9, 7.5, 1.6], rad: 9, alive: true, hp: 1e9, soft: true, q: [0, 0, 0, 1], t: 0 }; g.score += 5000; g.kills++; ev(g, 'bossDead', { s, x: b.x, y: b.y }); g.beam = null; for (const p of b.petals) if (p.alive) { p.alive = false; ev(g, 'shatter', { X: p.x, Y: p.y, s: p.s, rad: p.rad, k: p.k, id: p.id, petal: true }); } return; }
  if (leave && b.u > 480) { b.dead = true; ev(g, 'bossGone'); g.beam = null; return; }
  if (b.t > 7 && !b.w0 && g.saved[1]) { b.w0 = 1; g.para = 6; say(g, 'IMANI', 'Sail out. You have six seconds of cold.', 'good'); } if (b.t > 14 && !b.w1 && g.saved[0]) { b.w1 = 1; const p = b.petals.find(p => p.alive); if (p) { breakBlock(g, p); say(g, 'HALE', 'Took one panel for you.', 'good'); } }
  b.cd -= DT; if (b.cd <= 0 && !leave && g.opt.foes !== false) { const a = b.atk++ % 3; if (a === 0) { for (let i = 0; i < 5; i++) { const r = b.rot + i * 1.2566; shootAt(g, { s: s - 8, x: b.x + Math.cos(r) * 7, y: b.y + Math.sin(r) * 7, core: 1, boss: b }, -95, i ? 12 : 0); g.bolts.at(-1) && (g.bolts.at(-1).from = b.open ? b.core : b.petals.find(p => p.alive)?.t); } b.cd = 2; } else if (a === 1) { const h = g.r() < 0.5; g.beam = { h, k: h ? clamp(g.y, -9, 9) : clamp(g.x, -16, 16), t: 0 }; ev(g, 'beamWarn'); b.cd = 3; } else { for (let i = 0; i < 3; i++) spawn(g, { kind: 'mite', i, n: 3, side: i & 1 ? 1 : -1, form: 1 }); b.cd = 3.4; } }
  if (g.beam) { const m = g.beam; m.t += DT; if (m.t > 1.15 && !m.on) { m.on = true; ev(g, 'beam'); } if (m.on && !m.hit && Math.abs((m.h ? g.y : g.x) - m.k) < 2.6) { m.hit = true; hurt(g, 0.17, 'beam'); } if (m.t > 1.9) g.beam = null; }
}
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];

function rivals(g) {
  const P = phaseAt(g.s);
  for (const v of g.rivals) {
    const u = v.s - g.s, t = g.t + v.i * 7.3; v.stun -= DT; v.cd -= DT; let sp;
    if (v.style === 'needle') { v.heat += (Math.sin(t * 0.42) > -0.35 ? 0.1 : -0.3) * DT; v.heat = clamp(v.heat, 0, 1); v.boost = Math.sin(t * 0.42) > 0.1; sp = v.boost ? 152 : 104; } else if (v.style === 'bulwark') { v.boost = false; sp = 126; } else { v.boost = Math.sin(t * 1.1) > 0.55; sp = v.boost ? 150 : 116; }
    sp *= u > 420 ? 0.84 : u > 200 ? 0.94 : u < -160 ? 1.2 : u < -40 ? 1.08 : 1; if (v.s < 400) sp *= 0.55 + v.s / 890; if (v.stun > 0) sp *= 0.55; v.v += (sp - v.v) * 0.03; v.s += v.v * DT;
    const l = g.lv.lane(v.s + 20); let x, y; if (v.style === 'needle') { const n = sunAt(v.s).d; x = l[0] + n[0] * 5; y = l[1] + n[1] * 5; } else if (v.style === 'bulwark') { x = l[0] - 4; y = l[1] - 2.5; } else { x = l[0] + Math.sin(t * 1.9) * 5; y = l[1] + Math.cos(t * 2.6) * 3.5; }
    const near = Math.abs(u) < 26; if (near && hyp(x - g.x, y - g.y) < 8) { const q = Math.sign(x - g.x) || 1; x = g.x + q * 8; } v.ox = v.x; v.x += (x - v.x) * 0.06; v.y += (y - v.y) * 0.06; v.bank = (v.x - v.ox) * 60;
    if (near && hyp(v.x - g.x, v.y - g.y) < 3.4 && Math.abs(u) < 5 && !(v.bump > g.t)) { v.bump = g.t + 1.2; const q = Math.sign(g.x - v.x) || 1; g.vx = q * 30; v.x -= q * 3; ev(g, 'bump'); hurt(g, v.style === 'bulwark' ? 0.1 : 0.05, 'rival'); }
    if (v.was !== undefined && (v.was > 0) !== (u > 0) && g.t > 6) { ev(g, 'pass', { up: u < 0, who: v.name }); if (u < 0 && !v.passed) { v.passed = 1; g.score += 400; } } v.was = u;
    if (g.opt.foes !== false && P >= 2 && v.cd <= 0 && u > 60 && u < 260 && v.stun <= 0 && !g.boss) { if (v.style === 'bulwark') { g.foes.push({ kind: 'mine', s: v.s - 6, x: v.x, y: v.y, t: 0, hp: 1, r: 2.6, cd: 0 }); v.cd = 3.4; } else { shootAt(g, v, -90, 5); v.cd = v.style === 'skitter' ? 1.5 : 2.6; } if (!v.angry) { v.angry = 1; say(g, v.name, { needle: 'You are in my light.', bulwark: 'This lane is closed.', skitter: 'Catch me or eat it.' }[v.style], 'rival'); } }
  }
}
export function hitRival(g, v, d) { v.hits += d; if (v.hits >= 6 && v.stun <= 0) { v.hits = 0; v.stun = 2.8; g.score += 250; ev(g, 'stun', { s: v.s, x: v.x, y: v.y, who: v.name }); } }
function wings(g) {
  for (const w of g.wing) {
    if (w.help > 0) { w.help -= DT; if (w.help <= 0) { w.out = 1; say(g, w.name, 'I am hit. Breaking off, go on without me.', 'warn'); ev(g, 'wingDown', { s: w.s, x: w.x, y: w.y }); for (const f of g.foes) if (f.kind === 'chaser') f.t = 0; } }
    const u = w.help > 0 ? 105 : g.boss && !g.boss.dead ? 40 + w.i * 12 : 46 + w.i * 20; w.s += (g.s + u + (w.out ? 260 : 0) - w.s) * (w.out ? 0.02 : 0.07) + g.v * DT * 0.93; const l = g.lv.lane(w.s + 15, g.b), t = g.t * 1.1 + w.i * 3, q = w.help > 0 ? 7 : 3.2, sd = w.i ? 1 : -1;
    let x = l[0] + sd * 5 + Math.sin(t * (w.help > 0 ? 2.2 : 1)) * q, y = l[1] + 3 + Math.cos(t * 1.3) * q * 0.6; if (hyp(x - g.x, y - g.y) < 7 && !w.help) x = g.x + (Math.sign(x - g.x) || sd) * 8; if (w.out) y += 70; w.ox = w.x; w.x += (x - w.x) * 0.05; w.y += (y - w.y) * 0.05; w.bank = (w.x - w.ox) * 60;
  }
}

function guns(g, inp, act) {
  g.cd -= DT; g.lockCd -= DT; const T = targets(g);
  if (inp.lock) {                                              // sweep the sight across targets, release to send the lances
    g.lockT += DT; g.locks = g.locks.filter(t => !t.dead && t.s > g.s && !(t.p && !t.p.alive));
    if (g.lockCd <= 0 && g.locks.length < 6 && g.lockT > 0.12) { let best = null, bd = 1; for (const t of T) { const u = t.s - g.s; if (u > 430 || g.locks.filter(l => l === t).length >= (t.kind === 'core' || t.kind === 'petal' ? 3 : 1)) continue; const d = hyp(t.x - g.x - g.ax * u, t.y - g.y - g.ay * u) / (7 + u * 0.085); if (d < bd) { bd = d; best = t; } } if (best) { g.locks.push(best); g.lockCd = 0.09; ev(g, 'lock', { n: g.locks.length }); } }
  } else if (g.lockT > 0) {
    if (g.locks.length) { g.locks.forEach((t, i) => { const a = i / g.locks.length * 6.28 + 0.6; g.lances.push({ s: g.s + 2, x: g.x, y: g.y, vx: Math.cos(a) * 34, vy: Math.sin(a) * 26, t: -i * 0.035, tgt: t, nth: i + 1 }); }); ev(g, 'lances', { n: g.locks.length }); } else if (g.lockT > 0.45) { g.shots.push({ s: g.s + 4, x: g.x, y: g.y, vx: g.ax * BOLT, vy: g.ay * BOLT, t: 0, big: 1 }); ev(g, 'heavy'); }
    g.lockT = 0; g.locks = []; g.cd = 0.12;
  } else if (inp.fire && g.cd <= 0) {
    g.cd = 0.085; g.gun ^= 1; let tgt = null, bd = 1; for (const t of T) { const u = t.s - g.s; if (u > 400) continue; const d = hyp(t.x - g.x - g.ax * u, t.y - g.y - g.ay * u) / (3.4 + u * 0.035); if (d < bd) { bd = d; tgt = t; } }
    g.shots.push({ s: g.s + 3, x: g.x + (g.gun ? 1.35 : -1.35), y: g.y - 0.1, vx: g.ax * BOLT, vy: g.ay * BOLT, t: 0, tgt }); ev(g, 'shot', { gun: g.gun });
  }
  const strike = (b, t, d, by) => { b.dead = true; if (t.style) hitRival(g, t, d); else if (t.kind === 'petal') hitBlock(g, t.p, d, t.p.x, t.p.y, t.p.s - 1); else { t.hp -= d; t.by = by; t.nth = b.nth; } ev(g, 'hit', { s: t.s, x: t.x, y: t.y, kill: t.hp <= 0, by }); };
  for (const b of g.shots) {
    b.t += DT; const v = BOLT + 40; if (b.tgt && (b.tgt.dead || b.tgt.p && !b.tgt.p.alive || b.tgt.s < b.s)) b.tgt = null;
    if (b.tgt) { const T = Math.max(0.03, (b.tgt.s - b.s) / v); b.vx = (b.tgt.x - b.x) / T; b.vy = (b.tgt.y - b.y) / T; }
    const s0 = b.s; b.s += (v + g.v) * DT; b.x += b.vx * DT; b.y += b.vy * DT; if (b.t > 1.5) { b.dead = true; continue; }
    for (const t of T) if (!t.dead && t.s >= s0 - 2 && t.s <= b.s + 2 && hyp(t.x - b.x, t.y - b.y) < (t.r || 3) + (b.big ? 5 : 0)) { strike(b, t, b.big || b.back ? 8 : 1, b.big ? 'heavy' : 'bolt'); break; }
    if (!b.dead) for (let j = 1; j <= 3 && !b.dead; j++) { const q = s0 + (b.s - s0) * j / 3, X = cx(q, g.b) + b.x, Y = cy(q, g.b) + b.y; for (const o of act) if (o.alive && !o.soft && Math.abs(o.s - q) < o.rad && inside(o, X, Y, q)) { b.dead = true; hitBlock(g, o, b.big ? 10 : 1, X, Y, q); break; } if (!b.dead && q > TUN[0] && q < TUN[1] && !inTube(X, Y, q, 0) && !inTube(X, Y, q, 2)) { b.dead = true; ev(g, 'chip', { X, Y, s: q }); } }
  }
  g.shots = g.shots.filter(b => !b.dead);
  for (const b of g.lances) { b.t += DT; if (b.t < 0) { b.s = g.s + 2; b.x = g.x; b.y = g.y; continue; } const t = b.tgt; if (t.dead || t.gone || t.p && !t.p.alive || b.t > 2) { b.dead = true; continue; } const u = t.s - b.s, v = 330, T = Math.max(0.02, u / v), k = Math.min(1, b.t * 3.2); b.vx += ((t.x - b.x) / T - b.vx) * k * 0.35; b.vy += ((t.y - b.y) / T - b.vy) * k * 0.35; b.s += (v + g.v) * DT; b.x += b.vx * DT; b.y += b.vy * DT; if (b.s >= t.s - 2) strike(b, t, 8, 'lance'); }
  g.lances = g.lances.filter(b => !b.dead);
}

// ---- the robot. `safe` only follows the clear line; otherwise it races, hides, shoots and takes forks
export function bot(g, o = {}) {
  const lane = g.lv.lane(g.s + 22, g.b), inp = { x: 0, y: 0 }; let tx = lane[0], ty = lane[1]; const bs = g.boss && !g.boss.dead ? g.boss : null; if (bs && o.safe) { tx = bs.sx; ty = bs.sy; } if (g.hulk && g.s < BOSS[1]) { tx = Math.sin(g.hulk.t * 0.4) * 8; ty = Math.sin(g.hulk.t * 0.27) * 4; }
  if (!o.safe) {
    const T = targets(g), boss = g.boss && !g.boss.dead; inp.turbo = (g.boost ? g.turbo > 0.02 : g.turbo > 0.55) && g.heat < 0.8;
    if (boss) { if (g.heat > 0.45 || g.hide) { g.hide = g.heat > 0.12; tx = g.boss.sx; ty = g.boss.sy; } else { const t = T.find(t => t.kind === 'core') || T.find(t => t.kind === 'petal'); if (t) { tx = clamp(t.x, -20, 20); ty = clamp(t.y, -12, 12); } } inp.turbo = false; if (g.beam && Math.abs((g.beam.h ? g.y : g.x) - g.beam.k) < 6) g.beam.h ? ty = g.beam.k > 0 ? g.beam.k - 9 : g.beam.k + 9 : tx = g.beam.k > 0 ? g.beam.k - 9 : g.beam.k + 9; }
    const f = o.forks && FORKS.find(f => f.s > g.s && f.s - g.s < 90); if (f) { Math.abs(f.ox) > 40 ? tx = Math.sign(f.ox) * 8 : ty = Math.sign(f.oy) * 8; }
    if (g.bolts.some(b => b.s - g.s < 22 && b.s > g.s && hyp(b.x + b.vx * 0.15 - g.x, b.y + b.vy * 0.15 - g.y) < 5) && (g.t * 60 | 0) % 3) inp.roll = true;
    const cyc = g.t % 2.2; inp.lock = T.length > 1 && cyc < 0.7; inp.fire = !inp.lock && (T.length > 0 || g.b === 2 && g.s < FORKS[1].s + 340); if (g.b === 2) inp.lock = false;
  }
  inp.x = clamp((tx - g.x) * 0.16, -1, 1); inp.y = clamp((ty - g.y) * 0.18, -1, 1); return inp;
}
