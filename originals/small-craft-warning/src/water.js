// The one description of the water. The hulls sample it here; src/ocean.js draws the same waves, the same map and the same wake grid.
export const G = 9.81, N = 1024, CELL = 2, HALF = N * CELL / 2;            // course map: 2048 m, one texel every 2 m
export const WN = 320, WC = 0.6, WSIZE = WN * WC, WSPEED = 5.6;             // wake grid: 192 m that travels with you
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- swell: sharpened travelling waves, deep-water speed for their length
export function makeWaves(defs, seed) {
  const r = rng(seed * 7919 + 3), turn = (r() - 0.5) * 0.2;
  return defs.map(([len, amp, deg, q], i) => { const a = deg * Math.PI / 180 + turn + (r() - 0.5) * 0.12, k = 2 * Math.PI / (len * (0.96 + r() * 0.08)), n = 2 / (1 - Math.exp(-2 * q)), A = amp * (0.93 + r() * 0.14) * n; let m = 0; for (let j = 0; j < 64; j++) m += Math.exp(q * (Math.sin(j / 64 * 2 * Math.PI) - 1)) / 64; return { kx: k * Math.cos(a), kz: k * Math.sin(a), k, w: Math.sqrt(G * k), q, A, m, ph: r() * 6.283 }; });
}
export const phase = (w, t) => (w.ph - w.w * t) % (2 * Math.PI);

export class Water {
  constructor(map, waves) { this.map = map; this.waves = waves; this.t = 0; this.wake = new Wake(); this.ph = waves.map(() => 0); this.o = { h: 0, gx: 0, gz: 0, ht: 0, foam: 0, ground: 0, fx: 0, fz: 0, turb: 0 }; }
  setTime(t) { this.t = t; for (let i = 0; i < this.waves.length; i++) this.ph[i] = phase(this.waves[i], t); }
  // height, slope, vertical speed, foam, bed and current at a point. The returned object is reused.
  at(x, z, wake = true) {
    const o = this.o, m = this.map, u = Math.min(N - 1.001, Math.max(0, (x + HALF) / CELL - 0.5)), v = Math.min(N - 1.001, Math.max(0, (z + HALF) / CELL - 0.5)), i = u | 0, j = v | 0, a = u - i, b = v - j, p = j * N + i, w0 = (1 - a) * (1 - b), w1 = a * (1 - b), w2 = (1 - a) * b, w3 = a * b;
    const S = A => A[p] * w0 + A[p + 1] * w1 + A[p + N] * w2 + A[p + N + 1] * w3, amp = S(m.amp); let h = 0, gx = 0, gz = 0, ht = 0;
    for (let n = 0; n < this.waves.length; n++) { const w = this.waves[n], th = w.kx * x + w.kz * z + this.ph[n], s = Math.sin(th), e = Math.exp(w.q * (s - 1)), d = w.A * w.q * Math.cos(th) * e; h += w.A * (e - w.m); gx += d * w.kx; gz += d * w.kz; ht -= d * w.w; }
    o.ground = S(m.ground); o.h = S(m.level) + h * amp; o.gx = S(m.lx) + gx * amp; o.gz = S(m.lz) + gz * amp; o.ht = ht * amp; o.fx = S(m.fx); o.fz = S(m.fz); o.turb = S(m.turb); o.foam = o.turb; if (wake) this.wake.add(x, z, o); return o;
  }
}

// ---- wake: a real wave equation on a grid that follows the race and drifts with the current. Hulls push it; it pushes hulls.
export class Wake {
  constructor() { this.h = new Float32Array(WN * WN); this.v = new Float32Array(WN * WN); this.f = new Float32Array(WN * WN); this.ox = this.oz = 0; this.ci = this.cj = null; }
  clear() { this.h.fill(0); this.v.fill(0); this.f.fill(0); this.ci = null; this.ox = this.oz = 0; }
  center(x, z) {
    const ci = Math.floor((x - this.ox) / WC), cj = Math.floor((z - this.oz) / WC), W = n => ((n % WN) + WN) % WN; if (this.ci === null || Math.abs(ci - this.ci) > WN / 2 || Math.abs(cj - this.cj) > WN / 2) { this.h.fill(0); this.v.fill(0); this.f.fill(0); this.ci = ci; this.cj = cj; return; }
    const col = i => { i = W(i); for (let j = 0; j < WN; j++) { const p = j * WN + i; this.h[p] = this.v[p] = this.f[p] = 0; } }, row = j => { const p = W(j) * WN; this.h.fill(0, p, p + WN); this.v.fill(0, p, p + WN); this.f.fill(0, p, p + WN); };
    while (this.ci < ci) col(++this.ci + WN / 2 - 1); while (this.ci > ci) col(--this.ci - WN / 2); while (this.cj < cj) row(++this.cj + WN / 2 - 1); while (this.cj > cj) row(--this.cj - WN / 2); col(ci + WN / 2 - 1); col(ci - WN / 2); row(cj + WN / 2 - 1); row(cj - WN / 2);
  }
  inside(x, z, m = 6) { const i = (x - this.ox) / WC - this.ci, j = (z - this.oz) / WC - this.cj, e = WN / 2 - m; return this.ci !== null && Math.abs(i) < e && Math.abs(j) < e; }
  // pour: vertical speed (m/s) over a soft disc, foam 0..1
  push(x, z, r, v, foam) {
    if (!this.inside(x, z, 4 + r / WC)) return; const u = (x - this.ox) / WC - 0.5, w = (z - this.oz) / WC - 0.5, R = Math.max(r / WC, 0.8), n = Math.ceil(R * 1.6), i0 = Math.round(u), j0 = Math.round(w);
    for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) { const q = ((i - u) ** 2 + (j - w) ** 2) / (R * R); if (q > 2.5) continue; const g = Math.exp(-q * 1.6), p = (((j % WN) + WN) % WN) * WN + ((i % WN) + WN) % WN; this.v[p] += v * g; const F = foam * g; if (F > this.f[p]) this.f[p] += (F - this.f[p]) * 0.6; }
  }
  step(dt) {
    const { h, v, f } = this, c = (WSPEED / WC) ** 2 * dt, dv = Math.exp(-dt * 0.30), dh = Math.exp(-dt * 0.10), df = Math.exp(-dt / 4.6), k = 0.006;
    for (let j = 0; j < WN; j++) {
      const p = j * WN, U = (j ? j - 1 : WN - 1) * WN, D = (j < WN - 1 ? j + 1 : 0) * WN;
      for (let i = 0; i < WN; i++) { const q = p + i, l = i ? q - 1 : p + WN - 1, r = i < WN - 1 ? q + 1 : p, H = h[q], F = f[q], A = h[l], B = h[r], C = h[U + i], E = h[D + i]; if (F === 0 && H === 0 && A === 0 && B === 0 && C === 0 && E === 0 && v[q] === 0) continue; v[q] = (v[q] + (A + B + C + E - 4 * H) * c) * dv; f[q] = (F + (f[l] + f[r] + f[U + i] + f[D + i] - 4 * F) * k) * df; }
    }
    for (let q = 0; q < h.length; q++) { const a = v[q]; if (a === 0 && h[q] === 0) continue; const b = (h[q] + a * dt) * dh; if (b < 2e-5 && b > -2e-5 && a < 2e-4 && a > -2e-4) { h[q] = v[q] = 0; if (f[q] < 1e-3) f[q] = 0; } else h[q] = b; }
  }
  add(x, z, o) {
    if (!this.inside(x, z, 2)) return; const u = (x - this.ox) / WC - 0.5, w = (z - this.oz) / WC - 0.5, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, W = n => ((n % WN) + WN) % WN, i0 = W(i), i1 = W(i + 1), j0 = W(j) * WN, j1 = W(j + 1) * WN, { h, v, f } = this;
    const A = h[j0 + i0], B = h[j0 + i1], C = h[j1 + i0], D = h[j1 + i1]; o.h += A * (1 - a) * (1 - b) + B * a * (1 - b) + C * (1 - a) * b + D * a * b; o.gx += ((B - A) * (1 - b) + (D - C) * b) / WC; o.gz += ((C - A) * (1 - a) + (D - B) * a) / WC; o.ht += v[j0 + i0]; o.foam = Math.min(1, o.foam + f[j0 + i0] * (1 - a) * (1 - b) + f[j0 + i1] * a * (1 - b) + f[j1 + i0] * (1 - a) * b + f[j1 + i1] * a * b);
  }
}
// float -> half float, for the texture that carries the grid to the GPU: height, slope x, slope z, foam
const F32 = new Float32Array(1), I32 = new Uint32Array(F32.buffer);
export const half = x => { F32[0] = x; const i = I32[0], e = (i >>> 23 & 255) - 112; return e <= 0 ? 0 : e > 30 ? (i >>> 16 & 0x8000) | 0x7bff : (i >>> 16 & 0x8000) | e << 10 | i >>> 13 & 1023; };
export function packWake(w, out) {
  const { h, f } = w, s = 0.5 / WC;
  for (let j = 0; j < WN; j++) { const p = j * WN, U = (j ? j - 1 : WN - 1) * WN, D = (j < WN - 1 ? j + 1 : 0) * WN; for (let i = 0; i < WN; i++) { const q = p + i, o = q * 4; if (h[q] === 0 && f[q] === 0) { out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0; continue; } out[o] = half(h[q]); out[o + 1] = half((h[i < WN - 1 ? q + 1 : p] - h[i ? q - 1 : p + WN - 1]) * s); out[o + 2] = half((h[D + i] - h[U + i]) * s); out[o + 3] = half(f[q]); } }
}
