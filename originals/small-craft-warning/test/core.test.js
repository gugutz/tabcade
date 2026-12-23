// node test/core.test.js [seeds=1] [from=1] [course]   whole races with the robot on every course and craft: finishes, stays afloat, repeats exactly
import assert from 'node:assert'; import { COURSES, buildCourse, newRace, step, DT, drive } from '../src/core.js'; import { half } from '../src/water.js';
const n = +(process.argv[2] || 1), from = +(process.argv[3] || 1), only = process.argv[4]; let bad = 0; assert.equal(half(1), 0x3c00); assert.equal(half(-2), 0xc000);
for (const C of COURSES) {
  if (only && only !== C.id) continue; const course = buildCourse(C.id);
  for (let seed = from; seed < from + n; seed++) for (const kind of ['ski', 'boat']) {
    const g = newRace(course, seed, kind), T = { air: 0, lands: 0, clean: 0, top: 0, v: 0, n: 0, bumps: 0, miss: 0, resp: 0, high: 0 }; g.me.who = { ...g.me.who, line: 0.9, lean: 0.95, surge: 'straight', cut: +(process.env.CUT || 0) }; g.me.cutOK = !!+(process.env.CUT || 0);
    while (g.state !== 'done' && g.clock < 420) { step(g); if (g.me.air) T.air += DT; T.high = Math.max(T.high, g.me.top); T.v += g.me.v; T.n++; for (const e of g.ev) { if (e.b !== g.me && e.b) continue; if (e.k === 'land') { T.lands++; if (e.clean) T.clean++; } if (e.k === 'bump') T.bumps++; if (e.k === 'miss') T.miss++; if (e.k === 'respawn') T.resp++; } }
    let k = 0; while (g.boats.some(b => !b.done) && k++ < 60 * 90) step(g); const ok = g.me.done && g.boats.every(b => b.done); if (!ok) bad++;
    console.log(C.id, seed, kind, ok ? 'ok ' : 'BAD', 'time', g.me.done.toFixed(1), 'P' + g.me.place, 'avg', (T.v / T.n).toFixed(1), 'air', (T.air / g.me.done * 100).toFixed(0) + '%', 'top', T.high.toFixed(1), 'lands', T.lands, 'clean', T.clean, 'bump', T.bumps, 'miss', T.miss, 'resp', T.resp, 'wipes', g.boats.map(b => Math.round(b.wipes)).join(''), '|', g.boats.slice(1).map(b => b.who.name.slice(0, 2) + (b.done ? b.done.toFixed(0) : '--' + (b.dist | 0))).join(' '));
  }
  if (from === 1) { const run = () => { const g = newRace(course, 3, 'ski'); for (let i = 0; i < 900; i++) step(g); return g.boats.map(b => [b.x, b.y, b.z]).join(); }; assert.equal(run(), run()); console.log(C.id, 'repeats exactly'); }
}
assert.equal(bad, 0);
