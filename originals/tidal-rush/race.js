import { cars, layouts, route } from './tracks.js'
export const finish = layouts[0][1],
  fork = 180,
  merge = 400,
  gate = 284,
  deadline = 4.98
export const cruise = 64,
  topSpeed = 91,
  tankSeconds = 6.5,
  refillSeconds = 5
export const cornerPull = (s, v) =>
  s > merge ? Math.cos((s - merge) * 0.014) * v * v * 0.00115 : 0
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = t => t * t * (3 - 2 * t)
export const split = s =>
  smooth(clamp(Math.min(s - fork, merge - s) / 94, 0, 1))
export const center = s =>
  s < merge ? 0 : 32 * (1 - Math.cos((s - merge) * 0.014))
export const lane = (s, side) => center(s) + side * (4 + split(s) * 15)
export const height = (s, side) => (side < 0 ? split(s) * 10 : -split(s) * 1.35)
export const trackX = (s, x) => center(s) + x + Math.sign(x) * split(s) * 15

export const courses = layouts.map((_, id) => {
  const c = route(id)
  const path = c.center
  const turn = s => path(s + 1) - 2 * path(s) + path(s - 1)
  const gap = s => (id === 0 ? 15 * split(s) : 0)
  return {
    ...c,
    turn,
    height: id === 0 ? height : c.height,
    lane: (s, k) => path(s) + k * (4 + gap(s)),
    trackX: (s, x) => path(s) + x + Math.sign(x) * gap(s),
    pull: (s, v) => (id === 0 ? cornerPull(s, v) : turn(s) * v * v * 0.155)
  }
})
export const points = [10, 6, 4, 2]
export function newRace(stage = 0, difficulty = 1, car = 0, endless = false) {
  return {
    stage,
    difficulty,
    car,
    endless,
    laps: 0,
    lives: 3,
    drifting: false,
    drift: 0,
    drifts: 0,
    gates: 0,
    lastPad: -1,
    damageDelay: 0,
    s: 0,
    x: 0,
    v: 0,
    dx: 0,
    time: 0,
    fuel: 1,
    rechargeDelay: 0,
    cooling: false,
    boost: false,
    side: 0,
    notice: '',
    ttl: 0,
    hit: 0,
    done: false,
    impact: 0,
    hits: 0,
    draft: false,
    charge: 0,
    penalty: 0,
    waveResult: '',
    bots: [-5, 4.8, -1.6].map((x, i) => ({
      x,
      home: x,
      s: [14, 24, 39][i],
      dx: 0,
      v: 0,
      side: 0,
      pace:
        72 +
        3 * ((i + courses[stage].rank + courses[stage].family) % 3) +
        courses[stage].rank * 0.75 +
        courses[stage].family * 0.65 +
        [-9, 0, 5][difficulty],
      boost: false
    }))
  }
}
export function order(a) {
  return [a, ...a.bots]
    .map((car, id) => ({ id, s: car.s, time: car.finishTime }))
    .sort((x, y) => (x.time && y.time ? x.time - y.time : y.s - x.s))
    .map(c => c.id)
}
export function place(a) {
  return order(a).indexOf(0) + 1
}

const laneClamp = (car, x) =>
  clamp(x, car.side === 1 ? 1 : -7, car.side === -1 ? -1 : 7)
function branch(car, stage) {
  if (stage !== 0 || car.s < fork || car.s >= merge) car.side = 0
  else if (!car.side) car.side = car.x > 0 ? 1 : -1
}

// Resolve penetration along the shortest axis in road space. An overpass has its own lane.
export function collide(a, b) {
  if (a.side * b.side < 0) return false
  const lateral = b.x - a.x,
    longitudinal = b.s - a.s
  const width = 2.38 - Math.abs(lateral),
    length = 4.82 - Math.abs(longitudinal)
  if (width <= 0 || length <= 0) return false
  if (width < length) {
    const k = lateral >= 0 ? 1 : -1
    const push = Math.max(0, (a.dx - b.dx) * k) * 0.78
    const before = a.x
    a.x = laneClamp(a, a.x - k * width * 0.5)
    b.x = laneClamp(b, b.x + k * width + (a.x - before))
    a.x = laneClamp(a, b.x - k * 2.38)
    a.dx -= k * push
    b.dx += k * push
    if (push < 0.55) return false
    a.v *= 0.97
    b.v *= 0.97
  } else {
    const back = longitudinal > 0 ? a : b,
      front = back === a ? b : a
    back.s -= length * 0.5
    front.s += length * 0.5
    const closing = back.v - front.v
    if (closing <= 0) return false
    back.v -= closing * 0.68
    front.v += closing * 0.48
    if (closing < 1) return false
    const k = back.x > front.x ? 1 : -1
    back.dx += k * 5
    front.dx -= k * 4
  }
  return true
}
// Look up only the next gate in the fixed-step hot path, including replay validation.
function nextGate(course, s) {
  let lo = 0,
    hi = course.pads.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (course.pads[mid][0] <= s) lo = mid + 1
    else hi = mid
  }
  return course.pads[lo]
}
function opponents(a, dt, course) {
  const fleet = [a, ...a.bots]
  for (const [i, b] of a.bots.entries()) {
    const ahead = fleet.find(
      c =>
        c !== b &&
        c.s > b.s &&
        c.s - b.s < 20 &&
        Math.abs(c.x - b.x) < 2.6 &&
        c.side * b.side >= 0
    )
    let target =
      b.home + Math.sin(b.s * 0.024 + i) * (0.65 + course.family * 0.48)
    if (ahead) target = laneClamp(b, ahead.x + (ahead.x > 0 ? -3.6 : 3.6))
    const next = nextGate(course, b.s)
    if (next && next[0] - b.s < 82 && !ahead) target = next[1] + (i - 1) * 2.64
    b.dx += (clamp((target - b.x) * 3, -9, 9) - b.dx) * dt * 5
    b.boost = b.s > 370 && Math.sin(b.s * 0.012 + i * 2) > 0.62
    const surge = Math.sin(b.s * 0.005 + i * 2.1 + course.id) * 4
    b.v += (b.pace + surge + (b.boost ? 12 : 0) - b.v) * dt * 1.6
    b.s += b.v * dt
    if (next && b.s >= next[0]) {
      const x = next[1]
      if (b.x * Math.sign(x) < 0.7) b.v = 38
      else if (Math.abs(b.x - x) < 1.95) b.v = 99
    }
    if (!a.endless && !b.finishTime && b.s >= course.finish)
      b.finishTime = a.time - (b.s - course.finish) / b.v
    branch(b, a.stage)
    b.x = laneClamp(b, b.x + b.dx * dt)
  }
  for (let i = 0; i < fleet.length; i++)
    for (let j = i + 1; j < fleet.length; j++) {
      const b = fleet[j]
      if (collide(fleet[i], b) && i === 0 && a.impact <= 0) {
        a.impact = 0.32
        a.hit = 0.21
        a.hits++
        a.impactSide = Math.sign(b.x - a.x) || 1
      }
    }
  for (const car of fleet) {
    branch(car, a.stage)
    car.x = laneClamp(car, car.x)
  }
  a.draft = a.bots.some(
    b =>
      b.side * a.side >= 0 &&
      b.s - a.s > 5 &&
      b.s - a.s < 26 &&
      Math.abs(b.x - a.x) < 1.6
  )
}
export function step(a, input, dt) {
  if (a.done) return
  const course = courses[a.stage]
  const model = cars[a.car]
  const priorHits = a.hits
  a.damageDelay -= dt
  const sliding =
    input.brake && input.turn !== 0 && a.v > 39 && a.penalty <= 0 && a.hit <= 0
  if (sliding) {
    a.drift += dt
    if (Math.abs(course.turn(a.s)) > 0.0014)
      a.fuel = Math.min(1, a.fuel + dt * 0.34)
  } else {
    if (a.drift > 0.26 && a.hit <= 0 && a.penalty <= 0) {
      a.drifts++
      a.charge = Math.max(a.charge, 0.48)
      a.v = Math.max(a.v, 79)
    }
    a.drift = 0
  }
  a.drifting = sliding
  a.impact -= dt
  a.charge -= dt
  a.penalty -= dt
  a.time += dt
  a.ttl -= dt
  a.hit -= dt
  const old = a.s
  // A depleted tank must recover a usable burst before a held key can fire again.
  a.boost = input.boost && !a.cooling && !input.brake && a.penalty <= 0
  if (a.boost) {
    a.fuel = Math.max(0, a.fuel - dt / tankSeconds)
    a.rechargeDelay = 0.45
    if (a.fuel < 1e-8) {
      a.fuel = 0
      a.cooling = true
    }
  } else {
    a.rechargeDelay -= dt
    if (a.rechargeDelay <= 0)
      a.fuel = Math.min(1, a.fuel + ((a.draft ? 2 : 1) * dt) / model.refill)
    if (a.fuel >= 0.4) a.cooling = false
  }
  const target = sliding
    ? 55
    : input.brake
      ? 22
      : a.penalty > 0
        ? 44
        : a.charge > 0
          ? 99
          : a.boost
            ? model.nitro
            : model.speed + (a.draft ? 6 : 0)
  const response = input.brake ? 4 : a.boost ? 2.75 : a.v > cruise ? 0.82 : 1.72
  a.v += (target - a.v) * dt * response
  a.s = a.s + dt * a.v
  if (!a.stage && old < fork && a.s >= fork) {
    a.side = a.x > 0 ? 1 : -1
    if (Math.abs(a.x) < 0.95) {
      a.v *= 0.75
      a.hit = 0.28
    }
  }
  if (a.s >= merge) a.side = 0
  const wind = [4, 8].includes(a.stage) ? Math.sin(a.s * 0.026) * 2.6 : 0
  const control = sliding ? model.handling * 1.28 : model.handling
  const inertia = a.stage === 7 ? 4.8 : sliding ? 5.5 : 8
  a.dx +=
    (input.turn * control +
      wind -
      course.pull(a.s, a.v) * (sliding ? 0.52 : 1) -
      a.dx) *
    dt *
    inertia
  a.x += a.dx * dt
  const bound = clamp(a.x, a.side === 1 ? 1 : -7, a.side === -1 ? -1 : 7)
  if (a.x !== bound) {
    a.x = bound
    if (a.hit <= 0 && Math.abs(a.dx) > 2) a.v *= 0.85
    a.dx = 0
    a.v -= a.v * 0.42 * dt
    a.hit = 0.11
  }
  if (!a.stage && old < gate && a.s >= gate && a.side === 1) {
    const clear = a.time < deadline
    a.waveResult = a.notice = clear ? 'clear' : 'wave'
    a.ttl = 1.35
    a.v = clear ? 103 : 28
    if (!clear) a.hit = 0.45
  }
  const next = nextGate(course, old)
  if (next && a.s >= next[0] && a.lastPad < next[0]) {
    const [s, x] = next
    a.lastPad = s
    if (a.x * Math.sign(x) < 0.7) {
      a.penalty = [0.75, 1.28, 1.55][a.difficulty]
      a.v = Math.min(a.v, 38)
      a.charge = 0
      a.notice = course.theme === 'surf' ? 'wave' : 'brake'
      a.ttl = 0.95
      a.hit = 0.21
    } else if (Math.abs(a.x - x) < 1.95) {
      a.fuel = Math.min(1, a.fuel + 0.3)
      a.cooling = false
      a.charge = 1.05
      a.v = 99
      a.gates++
      a.notice = 'pad'
      a.ttl = 0.95
    }
  }
  opponents(a, dt, course)
  if (a.endless) {
    if (
      a.damageDelay <= 0 &&
      (a.hits > priorHits || a.penalty > 0 || a.hit > 0)
    ) {
      a.lives--
      a.damageDelay = 2.15
    }
    a.done = a.lives <= 0
    if (a.s >= course.finish && !a.done) {
      a.laps++
      a.s -= course.finish
      a.lastPad = -1
      a.bots = newRace(a.stage, a.difficulty).bots
      for (const b of a.bots) {
        b.v = 65
        b.pace += Math.min(10, a.laps * 2)
      }
    }
    return
  }
  a.done = a.s >= course.finish
  if (a.done) {
    a.finishTime = a.time - (a.s - course.finish) / a.v
    a.s = course.finish
  }
}
