// Pure simulation of one drop descending a glass tower. Pane units: x in [-W/2, W/2],
// y grows downward from 0 (top floor) to H (street). One unit is one floor.
export const W = 1.2,
  H = 40,
  START = 1.3,
  STICK = 0.3,
  UL = 30 // µL per unit of mass, for display

// Tuning knobs (sim.test.js checks the balance they produce).
export const K = {
  evap: 0.09, // evaporation per second, times m^(2/3): surface, not volume
  trail: 0.12, // water shed per unit of distance, times (0.5 + m)
  dust: 0.9, // extra soak per second inside dry dust
  steer: 0.75,
  rain: 1.5 // new drops per second around you
}

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const radius = m => 0.028 * Math.sqrt(Math.max(m, 0))
// small drops crawl (and keep evaporating), heavy ones race
export const slide = m => Math.min(0.06 + 0.26 * m, 1.1)
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const floorOf = s => Math.min(H, Math.floor(s.y))

export function newRun(seed) {
  const r = rng(seed)
  const dust = [],
    drops = []
  for (let f = 0; f < H; f++) {
    const k = f / (H - 1) // 0 at the top, 1 at the street: drier and dustier going down
    const nd = f < 2 ? 0 : Math.round(0.6 + k * 2.6 + r() * 1.2)
    for (let i = 0; i < nd; i++)
      dust.push({ x: (r() - 0.5) * W * 0.85, y: f + 0.3 + r() * 0.7, r: 0.05 + r() * (0.07 + k * 0.06) })
    const n = Math.round(14 - k * 7 + r() * 3)
    for (let i = 0; i < n; i++) {
      const big = r() < 0.12
      const d = {
        x: (r() - 0.5) * W * 0.95,
        y: f + (f ? 0 : 0.45) + r() * (f ? 1 : 0.55),
        m: big ? 0.35 + r() * 0.35 : 0.03 + r() ** 2 * 0.17,
        vy: 0,
        born: -9,
        seed: r()
      }
      if (!inDust(dust, d.x, d.y)) drops.push(d)
    }
  }
  return {
    seed,
    r: rng(seed ^ 0x9e3779b9),
    x: 0,
    y: 0.22,
    vx: 0,
    vy: 0,
    m: START,
    t: 0,
    acc: 0,
    wob: r() * 100,
    drops,
    dust,
    trail: [], // x, y, radius triples
    events: [],
    done: false,
    dried: false
  }
}

export function inDust(dust, x, y) {
  return dust.some(q => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r)
}

export function step(s, u, dt) {
  if (s.done) return
  s.t += dt
  const dusty = inDust(s.dust, s.x, s.y)
  s.vy += (slide(s.m) * (dusty ? 0.35 : 1) - s.vy) * Math.min(1, dt * 3)
  const wander = Math.sin(s.y * 9 + s.wob) * 0.05 + Math.sin(s.y * 23 + s.wob * 2) * 0.025
  s.vx += ((clamp(u, -1, 1) * K.steer) / (1 + 0.35 * s.m) + wander - s.vx) * Math.min(1, (dt * 7) / (1 + 0.3 * s.m))
  const R = radius(s.m),
    edge = W / 2 - R
  s.x += s.vx * dt
  s.y += s.vy * dt
  if (Math.abs(s.x) > edge) (s.x = Math.sign(s.x) * edge), (s.vx = 0)
  const floor0 = Math.floor(s.y - s.vy * dt)
  if (Math.floor(s.y) > floor0 && s.y < H) s.events.push({ type: 'floor', floor: Math.floor(s.y) })
  // Sliding drops shed a trail of tiny droplets.
  const dist = Math.hypot(s.vx, s.vy) * dt
  s.m -= dist * K.trail * (0.5 + s.m)
  s.acc += dist
  while (s.acc > 0.03) {
    s.acc -= 0.03
    s.drops.push({ x: s.x + (s.r() - 0.5) * R * 0.7, y: s.y - R * 1.4, m: 0.004 + s.r() * 0.012, vy: 0, born: s.t, seed: s.r(), trail: true })
    s.trail.push(s.x, s.y, R)
  }
  s.m -= dt * (K.evap * Math.cbrt(s.m * s.m) + (dusty ? K.dust : 0))
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i]
    if (d.m > 0.5 && !d.trail) d.y += slide(d.m) * 0.5 * dt // heavy drops run on their own
    if (d.y < s.y - 1.4 || d.y > H + 0.1) {
      s.drops.splice(i, 1)
      continue
    }
    if (d.trail) continue
    const reach = radius(s.m) + radius(d.m) * 0.9
    if ((d.x - s.x) ** 2 + (d.y - s.y) ** 2 < reach * reach) {
      s.m += d.m
      s.events.push({ type: 'merge', m: d.m })
      s.drops.splice(i, 1)
    }
  }
  if (s.r() < dt * K.rain) {
    const d = { x: (s.r() - 0.5) * W * 0.95, y: s.y + (s.r() - 0.4) * 1.3, m: 0.01 + s.r() ** 3 * 0.1, vy: 0, born: s.t, seed: s.r() }
    if (!inDust(s.dust, d.x, d.y)) s.drops.push(d), s.events.push({ type: 'rain', ...d })
  }
  if (s.m < STICK) (s.m = STICK), (s.done = s.dried = true), s.events.push({ type: 'dried' })
  else if (s.y >= H) (s.y = H), (s.done = true), s.events.push({ type: 'street' })
}

// Floors descended; reaching the street is the whole tower.
export const score = s => floorOf(s)

// Seed for the day's tower, shared by everyone (UTC).
export const daySeed = (d = new Date()) => Number(d.toISOString().slice(0, 10).replaceAll('-', ''))
