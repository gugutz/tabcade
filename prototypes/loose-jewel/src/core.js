// Loose Jewel: movement layout + deterministic simulation. No rendering in here.
export const TOTAL = 60;          // wheels to bring back = seconds on the dial
export const RAIL = 0.72;         // distance from pitch circle to the rail the jewel rides
export const MOD = 0.2;           // gear module: teeth = 2R / MOD
export const HOP_T = 0.46;        // seconds in the air
export const HOP_H = 1.2;
export const XFER_T = 0.34;       // seconds to cross onto the next wheel
export const STEP = 1 / 120;
const WINDOW_T = 0.175, GRACE_T = 0.05, PERFECT_T = 0.052;
const LEVER_HALF = 0.42, LEVER_H = 0.4, GEM_R = 0.5;
const TAU = Math.PI * 2;

export function rng(seed) {       // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mod = (x, n) => ((x % n) + n) % n;
export const speedAt = i => 5.4 + Math.min(i, TOTAL) * 0.055;
export const windowAt = w => w.V * WINDOW_T;
export const angleAt = (w, s) => w.inA + (w.dir * s) / w.R;
export function railPoint(w, s) {
  const a = angleAt(w, s), r = w.R - RAIL;
  return { x: w.x + Math.cos(a) * r, z: w.z + Math.sin(a) * r };
}

export function makeMovement(seed) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const m = layout(rng(seed + attempt * 7919));
    if (m) return { ...m, seed };
  }
  throw new Error('no layout for seed ' + seed);
}

function layout(rand) {
  const SIZES = [2.4, 2.8, 3.2, 3.6, 4.0, 4.4];
  const wheels = [{ i: 0, x: 0, z: 0, R: 3.6, dir: 1, inA: Math.PI * 0.75, V: speedAt(0) }];
  const wobble = rand() * TAU;
  for (let i = 0; i < TOTAL; i++) {
    const w = wheels[i];
    const heading = -Math.PI / 2 + 0.42 * Math.sin(wobble + i * 0.23);
    let ok = false;
    for (let t = 0; t < 80 && !ok; t++) {
      const outA = heading + (rand() * 2 - 1) * 1.1;
      const R = i === TOTAL - 1 ? 5.6 : SIZES[(rand() * SIZES.length) | 0];
      const L = w.R * mod(w.dir * (outA - w.inA), TAU);
      if (L < w.V * 1.05 || L > w.V * 2.5) continue;
      const x = w.x + Math.cos(outA) * (w.R + R), z = w.z + Math.sin(outA) * (w.R + R);
      if (wheels.some(k => k !== w && Math.hypot(k.x - x, k.z - z) < k.R + R + 1.3)) continue;
      w.outA = outA; w.L = L; ok = true;
      wheels.push({ i: i + 1, x, z, R, dir: -w.dir, inA: outA + Math.PI, V: speedAt(i + 1) });
    }
    if (!ok) return null;
  }
  for (const w of wheels) {       // tooth phase so neighbours really mesh
    w.N = Math.round((2 * w.R) / MOD);
    const p = wheels[w.i - 1];
    w.rot0 = p ? w.inA - (Math.PI - p.N * (p.outA - p.rot0)) / w.N : 0;
    w.levers = []; w.gems = []; w.stop = null;
    w.C = TAU * w.R; w.W = windowAt(w);
  }
  const clear = (w, s) => {       // is there deck outside the wheel here to hold a lever?
    const a = angleAt(w, s);
    return [1.2, 2.1].every(d => {
      const x = w.x + Math.cos(a) * (w.R + d), z = w.z + Math.sin(a) * (w.R + d);
      return wheels.every(k => k === w || Math.hypot(k.x - x, k.z - z) > k.R + 0.75);
    });
  };
  for (const w of wheels) {
    if (w.i === TOTAL) break;
    const { V, W, L } = w, first = W + V * (XFER_T + 0.42), last = L - V * HOP_T + LEVER_HALF * 1.4;
    const want = w.i < 3 ? 0 : w.i === 3 ? 1 : rand() < 0.42 + w.i * 0.006 ? (rand() < 0.35 && w.i > 14 ? 2 : 1) : 0;
    for (let n = 0, t = 0; n < want && t < 40; t++) {
      const s = first + rand() * (last - first);
      if (last < first || !clear(w, s) || w.levers.some(o => Math.abs(o - s) < V * (HOP_T + 0.28))) continue;
      w.levers.push(s); n++;
    }
    w.levers.sort((a, b) => a - b);
    if (w.i > 6 && rand() < 0.3 + w.i * 0.004) {
      const s = L + W + 1.5 + rand() * 1.5;
      if (s < w.C - W - 2 && clear(w, s)) w.stop = s;
    }
    for (const s of w.levers) if (rand() < 0.75) w.gems.push({ s, h: 1.25 });
    const free = [];
    for (let s = W + V * XFER_T + 0.8; s < L - W - 0.4; s += 0.95)
      if (w.levers.every(o => Math.abs(o - s) > V * HOP_T * 0.75)) free.push(s);
    if (free.length >= 3 && rand() < 0.6) {
      const k = (rand() * (free.length - 2)) | 0;
      if (free[k + 2] - free[k] < 2) for (let j = 0; j < 3; j++) w.gems.push({ s: free[k + j], h: 0.3 });
    }
    // temptation: a richer arc past the exit costs a whole extra lap
    if (w.i > 4 && w.stop === null && w.R < 3.4 && rand() < 0.45)
      for (let j = 0; j < 5; j++) { const s = L + W + 1 + j * 0.95; if (s < w.C - 0.5) w.gems.push({ s, h: 0.3, bonus: true }); }
  }
  return { wheels };
}

export function newRun(movement) {
  return {
    m: movement, i: 0, s: 0.01, D: 0, V: speedAt(0), t: 0, h: 0, air: -1, xfer: null, dead: 0, buffer: 0,
    tension: 100, score: 0, chain: 0, best: 0, perfects: 0, goods: 0, gems: 0, crashes: 0, winding: false,
    state: 'run', taken: new Set(), events: [],
  };
}

// offset from the exit mesh point (negative = still approaching)
export function exitOffset(w, s) { return mod(s - w.L + w.C / 2, w.C) - w.C / 2; }

export function press(g) {
  if (g.state !== 'run' || g.dead > 0) return;
  if (g.air >= 0 || g.xfer) { g.buffer = 0.13; return; }
  const w = g.m.wheels[g.i], d = exitOffset(w, g.s);
  if (d >= -w.W - GRACE_T * g.V && d <= w.W) {
    const perfect = Math.abs(d) <= PERFECT_T * g.V;
    g.xfer = { t: 0, d, perfect };
    g.winding = true;
    if (perfect) { g.chain++; g.perfects++; g.tension += 11; } else { g.chain = 0; g.goods++; g.tension += 5; }
    g.best = Math.max(g.best, g.chain);
    g.tension = Math.min(100, g.tension);
    g.score += 100 * Math.min(5, 1 + g.chain * 0.5) | 0;
    g.events.push({ type: 'leap', perfect, late: d > 0, d });
  } else {
    g.air = 0;
    // near miss feedback: only when the player was clearly aiming for the exit
    g.events.push({ type: 'hop', miss: d > w.W && d < w.W + 0.9 ? 'late' : d < -w.W && d > -w.W - 0.9 ? 'early' : null });
  }
}

export function step(g, dt = STEP) {
  if (g.state !== 'run') return;
  g.t += dt;
  if (g.dead > 0) {
    g.dead -= dt;
    if (g.dead <= 0) {
      const w = g.m.wheels[g.i];
      g.dead = 0; g.s = w.W + w.V * XFER_T; g.air = -1; g.h = 0; g.buffer = 0;
      g.events.push({ type: 'respawn' });
    }
    return;
  }
  if (g.winding) g.tension -= (4.9 + g.i * 0.055) * dt;
  if (g.tension <= 0) { g.tension = 0; g.state = 'stopped'; g.events.push({ type: 'stopped' }); return; }
  let w = g.m.wheels[g.i];
  g.V += (w.V - g.V) * Math.min(1, dt * 4);
  g.s += g.V * dt; g.D += g.V * dt;
  g.buffer = Math.max(0, g.buffer - dt);
  if (g.xfer) {
    g.xfer.t += dt; g.xfer.d += g.V * dt;
    g.h = 0.75 * 4 * (g.xfer.t / XFER_T) * (1 - g.xfer.t / XFER_T);
    if (g.xfer.t >= XFER_T) {
      const { d, perfect } = g.xfer;
      g.i++; g.s = d; g.xfer = null; g.h = 0;
      g.events.push({ type: 'land', i: g.i, perfect });
      if (g.i === TOTAL) {
        g.score += Math.round(g.tension) * 20;
        g.state = 'won'; g.events.push({ type: 'won' });
      } else if (g.buffer > 0) { g.buffer = 0; press(g); }
    }
    return;
  }
  if (g.air >= 0) {
    g.air += dt;
    const u = g.air / HOP_T;
    g.h = Math.max(0, HOP_H * 4 * u * (1 - u));
    if (u >= 1) {
      g.air = -1; g.h = 0; g.events.push({ type: 'touch' });
      if (g.buffer > 0) { g.buffer = 0; press(g); }
    }
  }
  const near = p => { const d = mod(g.s - p + w.C / 2, w.C) - w.C / 2; return Math.abs(d); };
  if (g.xfer) return;
  w.gems.forEach((q, k) => {
    const id = g.i + ':' + k;
    if (!g.taken.has(id) && near(q.s) < GEM_R && Math.abs(g.h - q.h) < 0.85) {
      g.taken.add(id); g.gems++; g.score += 25; g.tension = Math.min(100, g.tension + 1.6);
      g.events.push({ type: 'gem', k, i: g.i });
    }
  });
  const hitLever = g.h < LEVER_H && w.levers.some(p => near(p) < LEVER_HALF);
  const hitStop = w.stop !== null && near(w.stop) < LEVER_HALF + 0.1;
  if (hitLever || hitStop) {
    g.dead = 0.95; g.chain = 0; g.crashes++; g.tension -= 20; g.xfer = null; g.air = -1;
    g.events.push({ type: 'crash', stop: hitStop });
  }
}

// world position of the jewel for a run state
export function jewelPos(g) {
  const w = g.m.wheels[g.i];
  const a = railPoint(w, g.s);
  if (!g.xfer) return { x: a.x, y: g.h, z: a.z };
  const b = railPoint(g.m.wheels[g.i + 1], g.xfer.d);
  const u = Math.min(1, g.xfer.t / XFER_T), k = u * u * (3 - 2 * u);
  return { x: a.x + (b.x - a.x) * k, y: g.h, z: a.z + (b.z - a.z) * k };
}

// bot used by tests and the attract mode. err = reaction error in seconds for this decision
export function botWants(g, err = 0) {
  if (g.dead > 0 || g.xfer || g.air >= 0 || g.state !== 'run') return false;
  const w = g.m.wheels[g.i], s = g.s - err * g.V;
  const next = w.levers.find(p => p + LEVER_HALF > g.s);
  if (next !== undefined && s >= next - g.V * HOP_T * 0.5 && s < next) return true;
  const d = exitOffset(w, s);
  return d >= -0.02 * g.V && d < 0.5;
}
