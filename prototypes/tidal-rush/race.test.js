import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  step,
  collide,
  courses,
  newRace,
  place,
  finish,
  fork,
  merge,
  clamp,
  trackX,
  cornerPull,
  tankSeconds,
  refillSeconds,
  cruise,
  topSpeed,
  height
} from './race.js'
function drive(x, nitro) {
  const a = newRace()
  while (!a.done && a.time < 180) {
    const next = courses[0].pads.find(([s]) => s > a.s && s - a.s < 110)
    const steer = ((next?.[1] ?? x) - a.x) * 0.5
    const compensate = cornerPull(a.s, a.v) / 15
    step(
      a,
      { turn: clamp(steer + compensate, -1, 1), boost: nitro && a.s > 140 },
      1 / 120
    )
    assert(Math.abs(a.x) <= 7)
    if (a.s > fork && a.s < merge) assert.equal(a.side, Math.sign(x))
  }
  assert.equal(a.s, finish)
  const end = { ...a }
  step(a, { turn: 1 }, 1 / 120)
  assert.deepEqual(a, end)
  return a
}
test('inside line with nitro clears high tide and wins', () => {
  const a = drive(2, true)
  assert.equal(a.waveResult, 'clear')
  assert.equal(place(a), 1)
  assert(a.fuel >= 0 && a.fuel <= 1)
  assert.deepEqual(a, drive(2, true))
})
test('missing the wave window costs time', () => {
  const a = drive(2, false)
  assert.equal(a.waveResult, 'wave')
  assert(a.time > drive(2, true).time)
})
test('upper road stays dry and rejoins at ground level', () => {
  assert.equal(drive(-2, false).waveResult, '')
  for (const s of [fork, merge]) {
    assert.equal(trackX(s, -2), -2)
    assert.equal(height(s, -1), 0)
  }
})
const run = (a, seconds, boost, turn) => {
  for (let i = 0; i < Math.round(seconds * 120); i++)
    step(
      a,
      {
        turn: turn ?? clamp((2 - a.x) * 0.5 + cornerPull(a.s, a.v) / 15, -1, 1),
        boost
      },
      1 / 120
    )
}
test('a tank lasts 6.5 seconds, coasts out and refills automatically', () => {
  const a = newRace()
  run(a, tankSeconds - 0.1, true)
  assert(a.boost && a.v > topSpeed - 1)
  run(a, 0.12, true)
  assert(a.cooling && !a.boost && a.fuel === 0 && a.v > cruise + 15)
  run(a, refillSeconds + 0.5, false)
  assert.equal(a.fuel, 1)
  run(a, 0.3, true)
  assert(a.boost && a.v > cruise)
})
test('holding nitro through depletion gives a second burst without stuttering', () => {
  const a = newRace()
  run(a, tankSeconds + 2, true)
  assert(a.cooling && !a.boost && a.fuel > 0.25)
  run(a, 0.6, true)
  assert(a.boost && !a.cooling)
})
test('scraping a barrier does not pin speed to walking pace', () => {
  const a = newRace()
  run(a, 4, false, -1)
  assert(a.v > cruise * 0.75)
})
test('rear contact separates both cars and transfers speed', () => {
  const a = newRace(),
    b = a.bots[0]
  Object.assign(a, { s: 100, v: 90, x: 0 })
  Object.assign(b, { s: 104.7, v: 61, x: 0.3 })
  assert(collide(a, b))
  assert(b.s - a.s > 4.81 && a.v < 90 && b.v > 61)
  assert(a.dx < 0 && b.dx > 0)
})
test('side contact pushes both cars, including at the road edge', () => {
  for (const x of [1, 7]) {
    const a = { s: 99, x: x - 2.25, dx: 9, v: 68 },
      b = { s: 100, x, dx: 0, v: 65 }
    assert(collide(a, b))
    assert(b.x <= 7 && b.x - a.x >= 2.379)
    assert(a.dx < 9 && b.dx > 0)
  }
})
test('opposite branches do not collide', () => {
  const a = { side: 1, x: 1, s: 273 },
    b = { side: -1, x: -1, s: 273 }
  assert.equal(collide(a, b), false)
})
test('gates reward green and slow down red', () => {
  for (const x of [-4, 4]) {
    const a = newRace(1)
    Object.assign(a, { s: 234.9, v: 70, x, fuel: 0.32 })
    step(a, { turn: 0 }, 1 / 120)
    if (x < 0) assert(a.v > 90 && a.fuel > 0.6)
    else assert(a.v < 40 && a.penalty > 1)
  }
})
for (const c of courses)
  test(c.name + ' rewards steering and is winnable', () => {
    const times = []
    for (const active of [false, true]) {
      const a = newRace(c.id)
      while (!a.done && a.time < 180) {
        const next = c.pads.find(([s]) => s > a.s && s - a.s < 120)
        const target = next?.[1] ?? 2
        step(
          a,
          {
            turn: active
              ? clamp((target - a.x) * 0.5 + c.pull(a.s, a.v) / 15, -1, 1)
              : 0,
            boost: true
          },
          1 / 120
        )
        assert(Math.abs(a.x) <= 7 && a.fuel >= 0 && a.fuel <= 1)
      }
      assert(a.done)
      times.push(a.time)
      if (active) assert.equal(place(a), 1)
      else assert(place(a) > 1)
    }
    assert(times[0] - times[1] > 1)
  })

import { career, lineup, record } from './championship.js'
import {
  cars,
  cups,
  series,
  dayKey,
  dailyStage,
  encode,
  decode
} from './tracks.js'

test('the daily rotation covers the three cups and normalizes the car and difficulty', () => {
  const days = Array.from({ length: 12 }, (_, i) =>
    dayKey(new Date(Date.UTC(2026, 11, 18 + i)))
  )
  assert.equal(new Set(days.map(dailyStage)).size, 12)
  const daily = lineup('daily', 0, { car: 8, level: 2 }, courses[0])
  assert.deepEqual(
    [daily.car, daily.level, daily.list],
    [0, 1, [dailyStage(daily.day)]]
  )
  for (const turn of [-1, 0, 1])
    for (const boost of [true, false])
      for (const brake of [true, false]) {
        const input = { turn, boost, brake }
        assert.deepEqual(decode(encode(input)), input)
      }
})

test('a drift on a bend refills nitro and releases a burst', () => {
  const a = newRace()
  Object.assign(a, { s: 450, v: 60, fuel: 0.2, rechargeDelay: 2 })
  for (let i = 0; i < 35; i++) step(a, { turn: 1, brake: true }, 1 / 120)
  assert(a.drifting && a.fuel > 0.24)
  step(a, { turn: 0 }, 1 / 120)
  assert(a.drifts === 1 && a.charge > 0 && a.v > 75)
})

test('endless rolls over the finish line and ends after three shield losses', () => {
  const a = newRace(0, 1, 0, true)
  a.s = finish - 0.01
  a.v = 60
  step(a, { turn: 0 }, 1 / 120)
  assert(a.laps === 1 && a.s < 1 && !a.done)
  while (!a.done && a.time < 15) step(a, { turn: 1 }, 1 / 120)
  assert(a.done && a.lives === 0 && a.time >= 4.3)
})

test('a perfect series unlocks the entire garage and awards three trophies', () => {
  const profile = career()
  for (const cup of cups) {
    const run = lineup('cup', cup.stages[0], profile, courses[cup.stages[0]])
    assert.deepEqual(run.list, cup.stages)
    for (const id of run.list) {
      const a = newRace(id)
      a.s = courses[id].finish
      a.time = 65
      record(run, a, courses[id], profile)
      run.index++
    }
    assert.equal(run.scores[0], 40)
  }
  assert.equal(cars.filter(c => c.cost <= profile.xp).length, 9)
  assert.deepEqual(Object.values(profile.trophies), [1, 1, 1])
})

test('discrete steering can win every race on Pro in a starter car', () => {
  for (const id of series) {
    const c = courses[id],
      a = newRace(id, 2)
    while (!a.done && a.time < 100) {
      const target = c.pads.find(([s]) => s > a.s && s - a.s < 120)?.[1] ?? 2
      const error = target - a.x - a.dx * 0.12
      const turn = Math.abs(error) > 0.13 ? Math.sign(error) : 0
      for (let j = 0; j < 7; j++) step(a, { turn, boost: true }, 1 / 120)
    }
    assert(a.done && place(a) === 1, c.name)
  }
})
