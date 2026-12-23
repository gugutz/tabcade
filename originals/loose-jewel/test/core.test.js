import assert from 'node:assert';
import { makeMovement, newRun, step, press, botWants, rng, TOTAL } from '../src/core.js';

function play(m, sigma, seed) {
  const g = newRun(m), r = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r());
  let err = 0;
  for (let n = 0; n < 120 * 400 && g.state === 'run'; n++) {
    if (botWants(g, err)) { press(g); err = gauss() * sigma; }
    step(g);
  }
  return g;
}
let L = 0, stops = 0, levers = 0;
for (let seed = 1; seed <= 300; seed++) {
  const m = makeMovement(20260000 + seed);
  assert.equal(m.wheels.length, TOTAL + 1);
  for (const w of m.wheels) for (const k of m.wheels)
    if (k.i > w.i) assert(Math.hypot(w.x - k.x, w.z - k.z) > w.R + k.R - 1e-6, 'wheels overlap');
  m.wheels.forEach(w => { levers += w.levers.length; stops += w.stop !== null; });
  const g = play(m, 0, seed);
  assert.equal(g.state, 'won', 'perfect bot must finish seed ' + seed + ' got ' + g.i);
  assert.equal(g.crashes, 0, 'perfect bot must never crash, seed ' + seed);
  L += g.t;
}
// doing nothing at all must not run forever once wound
const idle = newRun(makeMovement(5)); idle.winding = true;
for (let n = 0; n < 120 * 60; n++) step(idle);
assert.equal(idle.state, 'stopped');
console.log('perfect run avg', (L / 300).toFixed(1), 's, levers', levers / 300, 'stops', stops / 300);
for (const s of [0.03, 0.05, 0.07, 0.09, 0.12]) {
  let win = 0, reach = 0, t = 0;
  for (let k = 1; k <= 200; k++) { const g = play(makeMovement(k), s, k * 31); win += g.state === 'won'; reach += g.i; t += g.t; }
  console.log(`human error ${s * 1000}ms: win ${win / 2}%  avg wheel ${(reach / 200).toFixed(1)}  time ${(t / 200).toFixed(0)}s`);
}
console.log('ok');
