// Where water leaves the surface: bows, chines, jets, landings, rapids, breaking reef
import { MIST, BURST, STRAND, DROPS, STREAK } from './fx.js';
const R = (a = 1) => (Math.random() - 0.5) * 2 * a;
export function landing(fx, b, f, q) {
  const n = Math.round(24 + q * 50) * (b.kind === 'boat' ? 1.3 : 1), w = b.K.beam, v = 3 + q * 5; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.sin(a), c = Math.cos(a), k = v * (0.5 + Math.random() * 0.8); fx.spawn(f.x + c * w * 0.8, f.y - 0.1, f.z + s * w * 1.4, f.vx * 0.55 + c * k, 2.2 + Math.random() * v * 1.1, f.vz * 0.55 + s * k, 0.7 + Math.random() * 0.8, 0.45 + Math.random() * 0.6, 2.4, i % 5 === 0 ? MIST : i % 3 === 0 ? DROPS : BURST, i % 5 === 0 ? 0.34 : 0.75); }
}
export function emit(fx, g, fr, cam, dt, tier) {
  const rich = tier === 'ultra' ? 1 : tier === 'high' ? 0.65 : 0.34;
  g.boats.forEach((b, n) => {
    const f = fr[n], d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d > 260 || b.wet < 0.12 || b.v < 4) return; const me = b.who.me, sy = Math.sin(f.yaw), cy = Math.cos(f.yaw), fx1 = -sy, fz1 = -cy, rx = cy, rz = -sy, big = b.kind === 'boat', v = Math.min(1.2, b.v / 28), near = d < 40 ? 1 : d < 110 ? 0.6 : 0.3, rate = (x) => { const e = x * dt * rich * near; return Math.floor(e) + (Math.random() < e % 1 ? 1 : 0); }, at = (px, pf, py = 0) => [f.x + rx * px + fx1 * pf, f.y + py + pf * Math.sin(f.pitch) - px * Math.sin(f.roll), f.z + rz * px + fz1 * pf];
    const hit = Math.max(0, b.bow) * 1.4 + Math.abs(b.slip || 0) * 0.10, wide = big ? 1.05 : 0.52, bw = big ? 1.2 : 0.55;
    for (const s of [-1, 1]) {      // sheets off the chines, heavier on the inside of a turn
      const turn = 1 + Math.max(0, b.st * s) * 1.5, k = v * b.wet * turn; for (let i = rate(105 * k * (1 + hit)); i > 0; i--) { const u = Math.random(), p = at(s * wide * (0.7 + u * 0.35), bw - u * (big ? 2.6 : 1.3), -0.12), out = (2.1 + Math.random() * 2.4 + hit * 1.6) * (0.6 + v * 0.6) * (0.8 + turn * 0.2), up = 0.9 + Math.random() * 1.7 + hit * 1.7; fx.spawn(p[0], p[1], p[2], f.vx * 0.62 + rx * s * out, up, f.vz * 0.62 + rz * s * out, 0.45 + Math.random() * 0.5, (big ? 0.60 : 0.42) * (0.55 + Math.random() * 0.9), 2.6, Math.random() < 0.22 ? DROPS : BURST, 0.62, Math.random() * dt); }
      for (let i = rate(7 * k * (big ? 1.5 : 1)); i > 0; i--) { const p = at(s * wide, -0.4, 0); fx.spawn(p[0], p[1], p[2], f.vx * 0.5 + rx * s * 2.6, 1.2, f.vz * 0.5 + rz * s * 2.6, 0.9 + Math.random() * 0.8, big ? 1.5 : 1.0, 2.2, MIST, 0.15); }
    }
    if (b.stern > 0.1) {            // jet and propellers
      const L = b.K.pts[3][1] - (big ? 1.1 : 0.55), th = b.th * (b.on ? 2.6 : 1); for (let i = rate((big ? 80 : 95) * v * th); i > 0; i--) { const x = big ? (Math.random() < 0.5 ? -0.4 : 0.4) + R(0.18) : R(0.14), p = at(x, L, -0.05), up = big ? 2.3 + Math.random() * 2.2 : 3.2 + Math.random() * 3.0; fx.spawn(p[0], p[1], p[2], f.vx * 0.42 + R(0.9) - fx1 * 1.5, up * (0.55 + v * 0.5) * (b.on ? 1.7 : 1), f.vz * 0.42 + R(0.9) - fz1 * 1.5, 0.6 + Math.random() * 0.6, 0.34 + Math.random() * 0.4, 2.8, Math.random() < 0.4 ? STRAND : BURST, 0.55, Math.random() * dt); }
      for (let i = rate(9 * v * th); i > 0; i--) { const p = at(R(0.4), L - 0.8, 0.3); fx.spawn(p[0], p[1], p[2], f.vx * 0.3 + R(0.7), 1.3 + Math.random(), f.vz * 0.3 + R(0.7), 1.1 + Math.random() * 0.9, big ? 1.5 : 1.1, 2.6, MIST, 0.13); }
    }
  });
  { // spray hanging in the air: nearly still, so it whips past the lens and gives the speed away
    const f = fr[0], v = Math.hypot(f.vx, f.vz), k = Math.min(1, Math.max(0, (v - 18) / 36)) * 190 + Math.min(1, Math.max(0, (v - 60) / 14)) * 200, e = k * Math.max(0.6, rich) * dt; if (v > 18) for (let i = Math.floor(e) + (Math.random() < e % 1 ? 1 : 0); i > 0; i--) { const a = 18 + Math.random() * 44, s = (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() ** 1.5 * 9), dx = f.vx / v, dz = f.vz / v, x = f.x + dx * a - dz * s, z = f.z + dz * a + dx * s; fx.spawn(x, g.water.at(x, z, false).h + 0.15 + Math.random() ** 1.6 * 3.2, z, R(0.8), 0.9 + Math.random(), R(0.8), 1.1, 0.07 + Math.random() * 0.09, 0.3, STREAK, 0.75); }
  }
  // standing waves and reef throw their own spray; wind tears the big crests
  const C = g.course, tries = Math.round((C.id === 'river' ? 34 : C.id === 'sea' ? 30 : 14) * rich * dt * 60), dx = -Math.sin(fr[0].yaw), dz = -Math.cos(fr[0].yaw); for (let i = 0; i < tries; i++) {
    const a = 6 + Math.random() ** 1.4 * 95, s = R(0.75) * a, x = fr[0].x + dx * a - dz * s, z = fr[0].z + dz * a + dx * s, o = g.water.at(x, z, false); if (o.ground > o.h - 0.1) continue;
    if (C.id === 'sea') { let c = 0; g.water.waves.slice(0, 3).forEach((w, k) => { c += Math.exp(w.q * (Math.sin(w.kx * x + w.kz * z + g.water.ph[k]) - 1)) * [0.62, 0.34, 0.24][k]; }); if (c > 0.90) { const w = g.water.waves[0]; fx.spawn(x, o.h + 0.1, z, w.kx / w.k * 9 + R(), 1.3 + Math.random(), w.kz / w.k * 9 + R(), 0.9 + Math.random() * 0.7, 0.9 + Math.random(), 2.4, Math.random() < 0.5 ? MIST : BURST, Math.random() < 0.5 ? 0.26 : 0.4); } }
    else if (o.turb > 0.5 && Math.random() < (o.turb - 0.4) * 1.3) { const m = Math.random() < 0.35; fx.spawn(x, o.h, z, o.fx * 0.7 + R(1.2), 1.6 + Math.random() * 2.4, o.fz * 0.7 + R(1.2), 0.55 + Math.random() * 0.6, m ? 1.3 : 0.6 + Math.random() * 0.5, 2, m ? MIST : BURST, m ? 0.12 : 0.55); }
  }
  if (C.id === 'river' && Math.hypot(C.line.x[0] - cam.x, C.line.z[0] - cam.z) < 260) for (let i = Math.round(3 * rich * dt * 60); i > 0; i--) { const t = C.line, x = R(13), s = Math.random(); fx.spawn(t.x[0] - t.tz[0] * x - t.tx[0] * 4, 0.5, t.z[0] + t.tx[0] * x - t.tz[0] * 4, t.tx[0] * 5 + R(2), 3 + Math.random() * 4, t.tz[0] * 5 + R(2), 1.4 + Math.random(), 2.2 + s * 2, 1.8, s < 0.6 ? MIST : BURST, s < 0.6 ? 0.2 : 0.5); }
}
