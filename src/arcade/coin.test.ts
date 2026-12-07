import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_SPRING,
  TICK_MS,
  decode,
  encode,
  launch,
  legalShot,
  legalSpring,
  step
} from '../../public/arcade/grab-that-coin/physics.js'

test('v1 grazing replay wins on the same tick at different frame rates', () => {
  const shot = { vx: 150, vy: 201 }
  for (const fps of [30, 60, 120, 144]) {
    const ball = launch(shot)
    let debt = 0
    while (ball.result === 'moving') {
      debt += 1000 / fps
      while (debt >= TICK_MS) {
        step(ball, DEFAULT_SPRING)
        debt -= TICK_MS
      }
    }
    assert.deepEqual([ball.tick, ball.hits, ball.result, ball.x, ball.y], [57, 1, 'won', 10376, 3055])
  }
  assert.deepEqual(decode('#' + encode(DEFAULT_SPRING, shot)), DEFAULT_SPRING)
})

test('shared layouts leave the tee, goal and passage clear and require a legal winning shot', () => {
  for (const spring of [
    { x: 76, y: 222 },
    { x: 326, y: 78 },
    { x: 200, y: 28 },
    { x: 399, y: 220 }
  ]) {
    assert.equal(legalSpring(spring), false)
  }
  for (const shot of [
    { vx: 256, vy: 1 },
    { vx: -240, vy: -240 },
    { vx: 0, vy: 0 },
    { vx: 1.5, vy: 0 }
  ]) {
    assert.equal(legalShot(shot), false)
  }
  for (const hash of [
    '',
    '#2.198.150.150.201',
    '#1.198.150.1.0',
    '#1.198.150.300.0',
    '#oops',
    '#' + '1'.repeat(60)
  ]) {
    assert.equal(decode(hash), null)
  }
})
