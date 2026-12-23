// One radius function per body. The mesh, the collision and the sun ray all read it, so the shadow you see is the shadow the rules use.
export const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const f = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = f(x - i), v = f(y - j), w = f(z - k);
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
}
export const fbm = (x, y, z, o = 3) => { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 5.3; z = z * 2.03 + 9.7; } return s / n; };

const sph = r => { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; };
// cleaved polyhedron: a rounded intersection of half spaces
function cleaved(seed, n, lo, sharp, rough) {
  const r = rng(seed), pl = []; for (let i = 0; i < n; i++) pl.push([...sph(r), 1 / (lo + (1 - lo) * r())]);
  return (x, y, z) => { let s = 0; for (const p of pl) { const d = (x * p[0] + y * p[1] + z * p[2]) * p[3]; if (d > 0.3) s += Math.pow(d, sharp); } return Math.pow(s + 1e-4, -1 / sharp) * (1 + rough * fbm(x * 4 + seed, y * 4, z * 4, 3)); };
}
function boulder(seed) {
  const r = rng(seed), cut = cleaved(seed + 7, 9, 0.62, 12, 0), craters = []; for (let i = 0; i < 9; i++) craters.push([...sph(r), 0.12 + r() * 0.3]);
  return (x, y, z) => {
    let R = Math.min(1.25, cut(x, y, z)) * 0.55 + 0.42 + 0.34 * fbm(x * 1.25 + seed, y * 1.25, z * 1.25, 2) + 0.13 * fbm(x * 3.4, y * 3.4 + seed, z * 3.4, 4);
    for (const c of craters) { const d = Math.acos(Math.min(1, Math.max(-1, x * c[0] + y * c[1] + z * c[2]))) / c[3]; if (d < 1.4) R += c[3] * (d < 1 ? (d * d - 1) * 0.3 + 0.05 : 0.05 * (1.4 - d) / 0.4); }
    return R;
  };
}
const unit = fn => { let m = 0; const r = rng(5); for (let i = 0; i < 4000; i++) m = Math.max(m, fn(...sph(r))); m *= 1.02; return (x, y, z) => fn(x, y, z) / m; };
export const ROCKS = 5, ICES = 5, DISC = ROCKS + ICES;
export const SHAPES = [...[11, 23, 37, 59, 71].map(s => unit(boulder(s))), ...[[3, 11], [13, 14], [29, 9], [41, 17], [53, 12]].map(([s, n]) => unit(cleaved(s, n, 0.5, 26, 0.03))), () => 1];

// ---- bodies: {x,y,s,q:[x,y,z,w],k:[sx,sy,sz],shape,rad}; world z is -s
export function toLocal(b, x, y, z, out) {        // inverse rotation, then inverse scale
  const a = -b.q[0], c = -b.q[1], d = -b.q[2], w = b.q[3], tx = 2 * (c * z - d * y), ty = 2 * (d * x - a * z), tz = 2 * (a * y - c * x);
  out[0] = (x + w * tx + c * tz - d * ty) / b.k[0]; out[1] = (y + w * ty + d * tx - a * tz) / b.k[1]; out[2] = (z + w * tz + a * ty - c * tx) / b.k[2];
  return out;
}
const P = [0, 0, 0], D = [0, 0, 0];
const field = (b, x, y, z) => { const l = Math.hypot(x, y, z) || 1e-6; return l - SHAPES[b.shape](x / l, y / l, z / l); };
export const inside = (b, x, y, s) => { toLocal(b, x - b.x, y - b.y, b.s - s, P); return Math.hypot(...P) < 1 && field(b, ...P) < 0; };
// first-order distance from a point to the surface (negative inside)
export function dist(b, x, y, s) {
  const c = Math.hypot(x - b.x, y - b.y, s - b.s); if (c > b.rad + 25) return c - b.rad;
  toLocal(b, x - b.x, y - b.y, b.s - s, P); const [u, v, w] = P, e = 0.02, f0 = field(b, u, v, w);
  const gx = (field(b, u + e, v, w) - f0) / e / b.k[0], gy = (field(b, u, v + e, w) - f0) / e / b.k[1], gz = (field(b, u, v, w + e) - f0) / e / b.k[2];
  return f0 / (Math.hypot(gx, gy, gz) || 1);
}
// does the ray from a point towards the sun hit the body before `reach`?
export function blocks(b, x, y, s, d, reach) {
  const ox = b.x - x, oy = b.y - y, oz = s - b.s, t = ox * d[0] + oy * d[1] + oz * d[2]; if (t < -b.rad || t - b.rad > reach) return false;
  if (ox * ox + oy * oy + oz * oz - t * t > b.rad * b.rad) return false;
  toLocal(b, x - b.x, y - b.y, b.s - s, P); const p0 = P[0], p1 = P[1], p2 = P[2]; toLocal(b, d[0], d[1], d[2], D);
  const A = D[0] * D[0] + D[1] * D[1] + D[2] * D[2], B = p0 * D[0] + p1 * D[1] + p2 * D[2], C = p0 * p0 + p1 * p1 + p2 * p2 - 1, q = B * B - A * C; if (q <= 0) return false;
  const r = Math.sqrt(q), a = Math.max(0, (-B - r) / A), e = Math.min(reach, (-B + r) / A), n = b.shape === DISC ? 3 : 18;
  for (let i = 0; i <= n; i++) { const m = a + (e - a) * (i + 0.5) / (n + 1); if (m < 0 || m > reach) continue; if (field(b, p0 + D[0] * m, p1 + D[1] * m, p2 + D[2] * m) < 0) return true; }
  return false;
}
