// node test/recover.test.js   spun round and stopped, bow down, with the crew leaning forward: every craft must be racing again soon
import assert from 'node:assert'; import { newRace, step, buildCourse, drive } from '../src/core.js';
for (const id of ['reef', 'river', 'sea']) { const c = buildCourse(id); for (const kind of ['ski', 'boat']) for (const seed of [1, 2, 3]) {
  const g = newRace(c, seed, kind), b = g.me; b.who = { ...b.who, line: 0.9, lean: 0.95, surge: 'none', cut: 0 }; b.cutOK = false; while (g.clock < 20) step(g); b.yaw += Math.PI; b.vx = b.vz = 0; b.pitch = -0.4; let t = 0, resp = 0; const at = b.dist;
  while ((b.vf < 15 || b.dist < at + 5) && t < 25) { step(g, { ...drive(g, b), lean: -0.3, surge: false }); t += 1 / 60; resp += g.ev.some(e => e.k === 'respawn' && e.b === b); }
  console.log(id, kind, seed, 'racing again after', t.toFixed(1), 's', resp ? 'with reset' : ''); assert(t < 15);
} }
// thrown 400 m ahead of the credited progress (a corner cut too far): put back and counting again, not lost for good
for (const id of ['reef', 'river', 'sea']) { const c = buildCourse(id), g = newRace(c, 2, 'ski'), b = g.me; b.who = { ...b.who, line: 0.9, lean: 0.95, surge: 'none', cut: 0 }; b.cutOK = false; while (g.clock < 12) step(g); const at = b.dist, i = c.line.I(b.i + 100); b.x = c.line.x[i]; b.z = c.line.z[i]; b.i = i; const t0 = g.clock; while (b.dist < at + 60 && g.clock < t0 + 15) step(g); console.log(id, 'credited again after', (g.clock - t0).toFixed(1), 's'); assert(b.dist >= at + 60 && b.dist < at + 200); }
