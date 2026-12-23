// Procedural watch parts. Shapes live in the XY plane and are laid flat: shape y = -world z.
import * as THREE from 'three/webgpu';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import pc from 'polygon-clipping';
import { MOD, RAIL, rng } from './core.js';

const TAU = Math.PI * 2;
const V2 = (x, y) => new THREE.Vector2(x, y);

function extrude(shapes, top, thick, bevel, crease = 0.6, curveSegments = 48) {
  let g = new THREE.ExtrudeGeometry(shapes, {
    depth: thick - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
    bevelSegments: 1, curveSegments,
  });
  g = toCreasedNormals(g, crease);
  g.translate(0, 0, top - thick + bevel);
  g.rotateX(-Math.PI / 2);
  return g;
}

function gearOutline(R, N) {
  const pts = [], root = R - MOD * 1.2, tip = R + MOD * 0.95, p = TAU / N;
  // half widths (fraction of pitch) going up a rounded cycloidal tooth
  const prof = [[root, 0.27], [R - MOD * 0.3, 0.235], [R + MOD * 0.35, 0.185], [R + MOD * 0.75, 0.11], [tip, 0.035]];
  for (let k = 0; k < N; k++) {
    const a = k * p;
    for (const [r, h] of prof) pts.push(V2(Math.cos(a - h * p) * r, Math.sin(a - h * p) * r));
    for (const [r, h] of [...prof].reverse()) pts.push(V2(Math.cos(a + h * p) * r, Math.sin(a + h * p) * r));
  }
  return pts;
}

// a spoke window with filleted corners
function windowPath(ri, ro, a0, a1, half, sweep, fillet) {
  const poly = [], n = 22, side = (r, sign, base) => base + sign * Math.asin(half / r) + sweep * ((r - ri) / (ro - ri));
  for (let k = 0; k <= n; k++) { const r = ri + ((ro - ri) * k) / n, a = side(r, 1, a0); poly.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const o0 = side(ro, 1, a0), o1 = side(ro, -1, a1);
  for (let k = 1; k < n * 2; k++) { const a = o0 + ((o1 - o0) * k) / (n * 2); poly.push([Math.cos(a) * ro, Math.sin(a) * ro]); }
  for (let k = n; k >= 0; k--) { const r = ri + ((ro - ri) * k) / n, a = side(r, -1, a1); poly.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const i1 = side(ri, -1, a1), i0 = side(ri, 1, a0);
  for (let k = 1; k < n; k++) { const a = i1 + ((i0 - i1) * k) / n; poly.push([Math.cos(a) * ri, Math.sin(a) * ri]); }
  return roundCorners(poly, fillet, 0.5);
}

// replace corners sharper than `limit` rad with a quadratic fillet of radius ~r
export function roundCorners(poly, r, limit = 0.5) {
  const n = poly.length, cum = [], out = [];
  const at = i => poly[((i % n) + n) % n];
  const corners = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i - 1), [bx, by] = at(i), [cx, cy] = at(i + 1);
    let d = Math.atan2(cy - by, cx - bx) - Math.atan2(by - ay, bx - ax);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > limit) corners.push(i);
  }
  const drop = new Map();
  const walk = (i, dir) => {        // point at arc distance r from corner i
    let left = r, k = i;
    for (let c = 0; c < n / 2; c++) {
      const p = at(k), q = at(k + dir), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d >= left) { const u = left / d; return { p: [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], k }; }
      left -= d; k += dir;
    }
    return { p: at(k), k };
  };
  for (const i of corners) {
    const a = walk(i, -1), b = walk(i, 1), arc = [];
    for (let t = 0; t <= 8; t++) { const u = t / 8, v = 1 - u; arc.push([v * v * a.p[0] + 2 * u * v * at(i)[0] + u * u * b.p[0], v * v * a.p[1] + 2 * u * v * at(i)[1] + u * u * b.p[1]]); }
    for (let k = a.k; k <= b.k; k++) drop.set(((k % n) + n) % n, null);
    drop.set(((i % n) + n) % n, arc);
  }
  for (let i = 0; i < n; i++) { if (!drop.has(i)) out.push(at(i)); else if (drop.get(i)) out.push(...drop.get(i)); }
  return out;
}

const circlePoly = (x, y, r, n = 96) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * TAU) * r, y + Math.sin((k / n) * TAU) * r]);
const toPath = (P, pts) => new P(pts.map(p => V2(p[0], p[1])));

// groups: 0 = brushed cap, 1 = polished sides and bevels
export function wheelGeometry(R, style) {
  const N = Math.round((2 * R) / MOD), shape = new THREE.Shape(gearOutline(R, N));
  const spokes = [5, 4, 6, 3][style % 4], half = [0.17, 0.2, 0.13, 0.26][style % 4] * (0.8 + R * 0.07);
  const sweep = [0, 0.55, 0, 0.9][style % 4], ri = 0.98, ro = R - 1.22;
  if (ro - ri > 0.3) for (let k = 0; k < spokes; k++)
    shape.holes.push(toPath(THREE.Path, windowPath(ri, ro, (k * TAU) / spokes, ((k + 1) * TAU) / spokes, half, sweep, 0.16)));
  return extrude(shape, 0, 0.36, 0.035);
}

export function railGeometry(R) {      // twin lips with a polished channel the jewel sits in
  const r = R - RAIL, p = [[-0.36, -0.01], [-0.34, 0.07], [-0.27, 0.07], [-0.2, 0.035], [-0.1, 0.012], [0, 0.005], [0.1, 0.012], [0.2, 0.035], [0.27, 0.07], [0.34, 0.07], [0.36, -0.01]];
  return toCreasedNormals(new THREE.LatheGeometry(p.reverse().map(([x, y]) => V2(r + x, y)), 160), 0.45);
}

const lathe = (pts, seg = 64, crease = 0.5) => toCreasedNormals(new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg), crease);

export const hubGeometry = () => lathe([[0.86, -0.02], [0.86, 0.1], [0.8, 0.16], [0.66, 0.16], [0.62, 0.12], [0.5, 0.12], [0.46, 0.3], [0.41, 0.34], [0.3, 0.34], [0.27, 0.31]]);
export const hubJewelGeometry = () => lathe([[0.29, 0.28], [0.28, 0.33], [0.2, 0.335], [0.12, 0.27], [0.07, 0.25], [0, 0.25]]);
export const pivotGeometry = () => lathe([[0.075, 0.2], [0.075, 0.42], [0.05, 0.46], [0, 0.47]], 24);
export const chatonGeometry = () => lathe([[0.86, -0.02], [0.84, 0.02], [0.72, 0.035], [0.66, 0.0], [0.6, 0.0], [0.56, 0.05], [0.5, 0.06], [0.46, 0.02]]);
export const chatonJewelGeometry = () => lathe([[0.47, 0.0], [0.46, 0.03], [0.4, 0.045], [0.3, 0.02], [0.18, -0.09], [0.1, -0.11], [0, -0.11]]);
export const sinkGeometry = () => lathe([[0.5, 0.0], [0.48, 0.012], [0.4, 0.002], [0.38, -0.02]]);

export function screwGeometry(r = 0.36) {
  const half = s => {
    const w = 0.055, a = Math.asin(w / r), pts = [];
    for (let k = 0; k <= 28; k++) { const t = a + ((Math.PI - 2 * a) * k) / 28; pts.push(V2(Math.cos(t) * r, s * Math.sin(t) * r)); }
    if (s < 0) pts.reverse();
    return new THREE.Shape(pts);
  };
  const a = extrude([half(1), half(-1)], 0.13, 0.16, 0.03);
  const floor = extrude(new THREE.Shape(circlePoly(0, 0, r * 0.97, 40).map(p => V2(...p))), 0.03, 0.05, 0.0);
  return mergeGeometries([a, floor]);
}

export function leverGeometry(tall) {
  // pivot at origin, blade runs along +x over the rail
  const len = 1.25 + RAIL, up = [], w = tall ? 0.3 : 0.2;
  const prof = [[0.35, 0.44], [0.6, 0.26], [0.9, w * 0.8], [len - 0.75, w * 0.85], [len - 0.35, w * 1.35], [len + 0.1, w * 1.55], [len + 0.4, w * 1.1], [len + 0.55, 0.03]];
  const curve = new THREE.SplineCurve([V2(0.1, 0.55), ...prof.map(p => V2(...p))]).getPoints(60);
  for (const p of curve) up.push([p.x, Math.max(p.y, 0.02)]);
  const tail = [];
  for (let k = 1; k < 20; k++) { const a = Math.PI * 0.45 + (k / 20) * Math.PI * 1.1; tail.push([Math.cos(a) * 0.56, Math.sin(a) * 0.56]); }
  const pts = [...tail, ...up.map(([x, y]) => [x, -y]), ...[...up].reverse()];
  const s = toPath(THREE.Shape, pts);
  return extrude(s, tall ? 0.52 : 0.4, 0.26, 0.055);
}
export function stopPostGeometry() {   // a pillar far too tall to hop
  const g = lathe([[0.34, 0.1], [0.4, 0.14], [0.4, 0.5], [0.3, 0.6], [0.3, 1.0], [0.38, 1.08], [0.38, 1.2], [0.3, 1.28], [0.3, 1.62], [0.42, 1.72], [0.42, 1.95], [0.34, 2.05], [0.12, 2.08], [0, 2.05]], 48);
  return g.translate(1.25 + RAIL, 0, 0);
}

export function gemGeometry(r = 0.24) { // brilliant cut
  const g = new THREE.CylinderGeometry(r * 0.56, r, r * 0.34, 8, 1).toNonIndexed();
  const b = new THREE.ConeGeometry(r, r * 0.86, 8, 1, true).toNonIndexed(); b.rotateX(Math.PI); b.translate(0, -r * 0.6, 0);
  const m = mergeGeometries([g, b]); m.computeVertexNormals(); return m;
}
export function jewelGeometry(r) { const g = new THREE.IcosahedronGeometry(r, 3); g.computeVertexNormals(); return g; }

// The bridges: big plates with a polished bevel, bored out around every wheel
export function deckGeometries(wheels, rand) {
  const PER = 4, chunks = [], n = Math.ceil(wheels.length / PER);
  const cutZ = [];
  for (let c = 0; c <= n; c++) {
    const a = wheels[Math.min(c * PER, wheels.length - 1)], b = wheels[Math.max(0, Math.min(c * PER, wheels.length) - 1)];
    cutZ.push(c === 0 ? wheels[0].z + 22 : c === n ? wheels[wheels.length - 1].z - 30 : (a.z + b.z) / 2);
  }
  const wave = Array.from({ length: n + 1 }, () => [rand() * TAU, 0.6 + rand() * 1.2, (rand() - 0.5) * 0.35]);
  const cut = (c, x) => -(cutZ[c] + Math.sin(x * 0.28 + wave[c][0]) * wave[c][1] + (x - wheels[Math.min(c * PER, wheels.length - 1)].x) * wave[c][2]);
  for (let c = 0; c < n; c++) {
    const own = wheels.slice(Math.max(0, c * PER - 5), c * PER + PER + 5), mid = own.reduce((s, w) => s + w.x, 0) / own.length;
    const x0 = mid - 26, x1 = mid + 26, S = 60, ring = [], g = 0.07;
    for (let k = 0; k <= S; k++) { const x = x0 + ((x1 - x0) * k) / S; ring.push([x, cut(c, x) + g]); }
    for (let k = S; k >= 0; k--) { const x = x0 + ((x1 - x0) * k) / S; ring.push([x, cut(c + 1, x) - g]); }
    const holes = own.flatMap(w => {
      const h = [[circlePoly(w.x, -w.z, w.R + 0.42)]];
      if (w.outA !== undefined) h.push([circlePoly(w.x + Math.cos(w.outA) * w.R, -(w.z + Math.sin(w.outA) * w.R), 1.35, 48)]);
      return h;
    });
    const res = pc.difference([ring], ...holes), shapes = [];
    for (const poly of res) {
      const outer = poly[0].slice(0, -1);
      let A = 0; outer.forEach((p, k) => { const q = outer[(k + 1) % outer.length]; A += p[0] * q[1] - q[0] * p[1]; });
      if (Math.abs(A / 2) < 2) continue;
      const s = toPath(THREE.Shape, roundCorners(outer, 0.45, 0.55));
      for (const h of poly.slice(1)) s.holes.push(toPath(THREE.Path, roundCorners(h.slice(0, -1), 0.4, 0.55)));
      shapes.push(s);
    }
    chunks.push({ c, first: c * PER, geometry: extrude(shapes, 0.06, 1.5, 0.12, 0.5) });
  }
  return chunks;
}

// flat ribbon following an arc in world angles (a = atan2(z, x))
export function arcRibbon(w, a0, a1, r0, r1, y, seg = 48) {
  const pos = [], idx = [], uvs = [];
  for (let k = 0; k <= seg; k++) {
    const u = k / seg, a = a0 + (a1 - a0) * u, c = Math.cos(a), s = Math.sin(a);
    pos.push(w.x + c * r0, y, w.z + s * r0, w.x + c * r1, y, w.z + s * r1); uvs.push(u, 0, u, 1);
    if (k < seg) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

export function balanceGeometries(R) { // the final wheel: smooth rim, two arms, timing screws, hairspring
  const rim = new THREE.Shape(gearOutline(R, Math.round((2 * R) / MOD)));
  for (let k = 0; k < 2; k++) rim.holes.push(toPath(THREE.Path, windowPath(1.3, R - 1.3, k * Math.PI, (k + 1) * Math.PI, 0.42, 0, 0.3)));
  const spring = [];
  for (let k = 0; k <= 900; k++) { const u = k / 900, a = u * TAU * 11, r = 1.05 + u * (R - 2.75); spring.push(new THREE.Vector3(Math.cos(a) * r, 0.5, Math.sin(a) * r)); }
  const path = new THREE.CatmullRomCurve3(spring);
  const tube = new THREE.TubeGeometry(path, 1400, 0.045, 6);
  return { rim: extrude(rim, 0, 0.5, 0.05), spring: tube };
}
export { mergeGeometries, rng };
