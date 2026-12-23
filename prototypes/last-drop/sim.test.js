import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newRun, step, score, radius, W } from './sim.js'

// Greedy pilot: aim at the most valuable reachable drop ahead, swerve around dust.
function greedy(s) {
  let best = null,
    bv = 0
  for (const d of s.drops) {
    const dy = d.y - s.y
    if (d.trail || dy < 0.01 || dy > 0.7 || Math.abs(d.x - s.x) > dy * 2) continue
    const v = d.m / (0.15 + dy + Math.abs(d.x - s.x))
    if (v > bv) (bv = v), (best = d)
  }
  let u = best ? (best.x - s.x) * 10 : 0
  for (const q of s.dust)
    if (q.y > s.y - q.r && q.y - s.y < q.r + 0.35 && Math.abs(q.x - s.x) < q.r + radius(s.m) + 0.02)
      u += Math.sign(s.x - q.x || 1) * 2
  return u
}
function run(seed, pilot) {
  const s = newRun(seed)
  while (!s.done && s.t < 400) {
    step(s, pilot(s), 1 / 120)
    assert(Math.abs(s.x) <= W / 2)
  }
  return s
}
const median = a => a.sort((x, y) => x - y)[a.length >> 1]

test('same seed and inputs replay identically', () => {
  const a = run(20261221, greedy),
    b = run(20261221, greedy)
  assert.equal(a.t, b.t)
  assert.equal(a.m, b.m)
})

test('drifting dries within a few floors; steering for water goes much deeper', () => {
  const idle = [],
    good = []
  for (let seed = 1; seed <= 20; seed++) {
    const i = run(seed, () => 0)
    assert(i.dried)
    idle.push(score(i))
    good.push(score(run(seed, greedy)))
  }
  assert(Math.max(...idle) <= 8, `idle ${idle}`)
  assert(median(good) >= 12, `greedy ${good}`)
  assert(median(good) >= median(idle) * 3)
})

test('dust slows and soaks the drop', () => {
  const s = newRun(5),
    t = newRun(5)
  s.drops.length = t.drops.length = 0
  s.dust = [{ x: 0, y: 0.5, r: 0.5 }]
  t.dust = []
  for (let i = 0; i < 120; i++) step(s, 0, 1 / 120), step(t, 0, 1 / 120)
  assert(s.y < t.y)
  assert(s.m < t.m - 0.5)
})
