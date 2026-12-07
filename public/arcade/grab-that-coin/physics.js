// V1 replay format and rules. Keep this simulation available to older challenge links.
export const TABLE = {
  width: 400,
  height: 300,
  ball: { x: 76, y: 222, r: 8 },
  coin: { x: 326, y: 78, r: 12 }
}
export const DEFAULT_SPRING = Object.freeze({ x: 198, y: 150 })
export const SPRING_RADIUS = 23
export const SCALE = 32
export const MAX_SPEED = 256
export const TICK_MS = 1000 / 120
const MAX_TICKS = 600
const sq = x => x * x

export function legalSpring({ x, y }) {
  // Keep a ball-wide route around the bumper, clear of the rails, tee and coin.
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 52 &&
    x <= 348 &&
    y >= 52 &&
    y <= 248 &&
    [TABLE.ball, TABLE.coin].every(p => sq(x - p.x) + sq(y - p.y) >= sq(SPRING_RADIUS + p.r + 12))
  )
}

export function legalShot({ vx, vy }) {
  const speed2 = sq(vx) + sq(vy)
  return Number.isInteger(vx) && Number.isInteger(vy) && speed2 > 0 && speed2 <= sq(MAX_SPEED)
}

export function launch({ vx, vy }) {
  return { x: TABLE.ball.x * SCALE, y: TABLE.ball.y * SCALE, vx, vy, tick: 0, hits: 0, result: 'moving' }
}

function rail(state, axis, size) {
  const low = TABLE.ball.r * SCALE,
    high = (size - TABLE.ball.r) * SCALE
  const pos = state[axis]
  if (pos >= low && pos <= high) return
  state[axis] = 2 * (pos < low ? low : high) - pos
  const velocity = 'v' + axis
  state[velocity] = -Math.trunc((state[velocity] * 15) / 16)
}

export function step(s, spring) {
  if (s.result !== 'moving') return
  s.tick++
  s.x += s.vx
  s.y += s.vy
  rail(s, 'x', TABLE.width)
  rail(s, 'y', TABLE.height)
  const dx = s.x - spring.x * SCALE,
    dy = s.y - spring.y * SCALE
  const distance2 = sq(dx) + sq(dy)
  const dot = s.vx * dx + s.vy * dy
  if (distance2 <= sq((SPRING_RADIUS + TABLE.ball.r) * SCALE) && dot < 0) {
    // Reflect along the contact normal, push off the compressed spring, then add drag.
    s.vx += Math.trunc((-2 * dot * dx) / distance2) + Math.trunc(dx / 24)
    s.vy += Math.trunc((-2 * dot * dy) / distance2) + Math.trunc(dy / 24)
    s.hits++
  }
  s.vx = Math.trunc((s.vx * 255) / 256)
  s.vy = Math.trunc((s.vy * 255) / 256)
  if (
    sq(s.x - TABLE.coin.x * SCALE) + sq(s.y - TABLE.coin.y * SCALE) <=
    sq((TABLE.ball.r + TABLE.coin.r) * SCALE)
  )
    s.result = 'won'
  else if ((!s.vx && !s.vy) || s.tick >= MAX_TICKS) s.result = 'miss'
}

export function encode(spring, shot) {
  return [1, spring.x, spring.y, shot.vx, shot.vy].join('.')
}

export function decode(hash) {
  if (hash.length > 32 || !/^#1(?:\.-?\d{1,3}){4}$/.test(hash)) return null
  const [, x, y, vx, vy] = hash.slice(1).split('.').map(Number)
  const spring = { x, y },
    shot = { vx, vy }
  if (!legalSpring(spring) || !legalShot(shot)) return null
  const replay = launch(shot)
  while (replay.result === 'moving') step(replay, spring)
  return replay.result === 'won' ? spring : null
}
