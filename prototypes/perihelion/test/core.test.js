import assert from 'node:assert';
import { newRun, step, bot, END, sunAt, lit, cx, cy, buildLevel, MEDALS, PHASES, phaseAt } from '../src/core.js';
import { dist } from '../src/shapes.js';
const run = (seed, opt, b) => { const g = newRun(seed, opt); let heat = 0, over = 0; const log = [], hp = [0, 0, 0, 0]; for (let i = 0; i < 60 * 900 && (g.state === 'run' || g.state === 'down'); i++) { step(g, bot(g, b)); const p = phaseAt(g.s); hp[p] = Math.max(hp[p], g.heat); heat = Math.max(heat, g.heat); for (const e of g.ev) if (['hurt', 'wreck'].includes(e.k)) log.push(`${e.why}@${g.s | 0}`); } return { g, heat, hp, log }; };
// node test/core.test.js [seeds]  runs three independent parts in parallel; [seeds] [part] [first] runs one
const N = +(process.argv[2] || 24), part = process.argv[3], A0 = +(process.argv[4] || 1), t0 = Date.now();
if (!part) { const { spawn } = await import('node:child_process'), h = Math.ceil(N / 2); const jobs = [[h, 'safe', 1], [h, 'safe', h + 1], [h, 'race', 1], [h, 'race', h + 1], [1, 'rest', 1]]; let bad = 0; const next = async () => { for (let j; j = jobs.shift();) await new Promise(r => spawn(process.execPath, [process.argv[1], ...j], { stdio: 'inherit' }).on('exit', c => { bad ||= c; r(); })); }; await Promise.all([next(), next(), next()]); console.log(bad ? 'FAILED' : 'all ok', ((Date.now() - t0) / 1000).toFixed(1) + 's'); process.exit(bad); }
// 1. The safe line exists on every seed: no shooting, no turbo, no luck. Never touches a body, never overheats, not even with the harvester's shade missing
if (part === 'safe') { let worst = 0; const by = [0, 0, 0, 0];
for (let s = A0; s < A0 + N; s++) { const a = run(s, { foes: false }, { safe: true }); assert.equal(a.g.state, 'won', `seed ${s} ${a.log}`); assert.equal(a.log.length, 0, `seed ${s}: ${a.log}`); worst = Math.max(worst, a.heat); a.hp.forEach((h, i) => by[i] = Math.max(by[i], h)); }
console.log(`safe line: ${N} seeds clean, peak heat ${worst.toFixed(2)}, by phase ${by.map(v => v.toFixed(2))}`); assert(worst < 0.97); }
// 2. The full race, armed and dangerous
if (part === 'race') { const res = []; for (let s = A0; s < A0 + N; s++) { const { g, log } = run(s, {}, { forks: s % 2 }); res.push(g); if (process.env.V) console.log(s, g.state, 'place', g.place, 'score', g.score, 'wrecks', g.wrecks, 'boss', g.boss?.killed, 't', g.t.toFixed(0), 'saved', g.saved, 'sun', (g.stats.sun / g.t).toFixed(2), 'turbo', g.stats.turbo.toFixed(0), log.length, log.slice(-6).join(' ')); }
const won = res.filter(g => g.state === 'won'); console.log(`race: ${won.length}/${N} finished, times ${Math.min(...won.map(g => g.t)) | 0}-${Math.max(...won.map(g => g.t)) | 0}s, places ${won.map(g => g.place).join('')}, medals ${won.map(g => g.medal).join('')}`); assert(won.length >= N * 0.75); }
// 3. Same seed, same inputs, same race
if (part === 'rest') { const a = run(3, {}, { forks: 1 }).g, b = run(3, {}, { forks: 1 }).g; assert.equal(a.score, b.score); assert.equal(a.t, b.t);
// 4. Shooting changes the light: removing a reef's ice lets the sun through
{ const g = newRun(2, { foes: false }), lv = g.lv; let gained = 0; for (const [s0, s1] of lv.reefs) for (let s = s0; s < s1; s += 8) { const l = lv.lane(s), sun = sunAt(s), A = lv.blocks, X = cx(s) + l[0], Y = cy(s) + l[1]; if (!lit(lv, X, Y, s, sun, A) && lit(lv, X, Y, s, sun, A.filter(b => !b.ice))) gained++; } console.log('reef points that depend on breakable ice:', gained); assert(gained > 10); } }
