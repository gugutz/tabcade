import * as THREE from 'three/webgpu';
import { uniform, texture } from 'three/tsl';
import * as G from './geometry.js';
import { makeMaterials, STAGES, U } from './materials.js';
import { rng, railPoint, angleAt, RAIL, TOTAL } from './core.js';

export const stageOf = i => Math.min(3, Math.floor(i / 15));
export const JEWEL_R = 0.36, REST_Y = JEWEL_R + 0.01;
const GEAR_K = 0.5;               // wheels turn slower than the jewel runs, so it visibly rolls

function engravingAtlas(label) {
  const lines = ['LOOSE JEWEL', 'SIXTY JEWELS', 'MOVEMENT ' + label, 'ADJUSTED TO 6 POSITIONS', 'WIND WITH CARE', 'ONE MINUTE'];
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1536;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((t, k) => { x.font = '500 150px Jost, Futura, sans-serif'; x.letterSpacing = '26px'; const w = x.measureText(t).width; x.save(); x.translate(1024, 128 + k * 256); const s = Math.min(1, 1940 / w); x.scale(s, s); x.fillText(t, 13, 0); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return { t, n: lines.length };
}

export function buildWorld(scene, movement, env, label) {
  const mats = makeMaterials(env), { wheels } = movement, rand = rng(movement.seed ^ 0x5bd1e995);
  const root = new THREE.Group(); scene.add(root);
  const add = (geo, mat, parent = root, cast = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  // ---- shared geometry
  const cache = new Map(), wheelGeo = (R, st) => { const k = R + ':' + st; if (!cache.has(k)) cache.set(k, G.wheelGeometry(R, st)); return cache.get(k); };
  const railGeo = R => { const k = 'r' + R; if (!cache.has(k)) cache.set(k, G.railGeometry(R)); return cache.get(k); };
  const hub = G.hubGeometry(), hubJ = G.hubJewelGeometry(), pivot = G.pivotGeometry(), lever = G.leverGeometry(false), leverT = G.leverGeometry(true), post = G.stopPostGeometry();
  const gem = G.gemGeometry(), screw = G.screwGeometry(), sink = G.sinkGeometry(), chaton = G.chatonGeometry(), chatonJ = G.chatonJewelGeometry();
  const lumeMat = mats.lume();
  const level = uniform(1).onObjectUpdate(({ object }) => object.userData.level ?? 0);
  lumeMat.userData.level = level;
  lumeMat.emissiveNode = lumeMat.emissiveNode.mul(level);

  // ---- floor
  const zEnd = wheels[TOTAL].z, floorG = new THREE.PlaneGeometry(90, Math.abs(zEnd) + 120);
  { const p = floorG.attributes.position, uv = floorG.attributes.uv; const cx = (wheels[0].x + wheels[TOTAL].x) / 2; for (let k = 0; k < p.count; k++) { const x = p.getX(k) * 2 + cx, y = p.getY(k) - zEnd / 2; p.setXYZ(k, x, y, 0); uv.setXY(k, x, y); } }
  floorG.rotateX(-Math.PI / 2); floorG.translate(0, -2.1, 0);
  add(floorG, mats.floor, root, false).frustumCulled = false;

  // ---- bridges
  const decks = G.deckGeometries(wheels, rand).map(d => { const m = add(d.geometry, mats.decks[stageOf(d.first)]); m.userData.first = d.first; return m; });

  // ---- wheels
  const nodes = wheels.map(w => {
    const g = new THREE.Group(); g.position.set(w.x, 0, w.z); root.add(g);
    const spin = new THREE.Group(); g.add(spin);
    const st = stageOf(w.i), n = { w, g, spin, gems: [], level: 0 };
    if (w.i === TOTAL) {
      const b = G.balanceGeometries(w.R);
      add(b.rim, mats.wheels[0], spin); n.spring = add(b.spring, mats.blue, spin);
      for (let k = 0; k < 14; k++) { const s = add(screw, mats.gold, spin), a = ((k + 0.5) / 14) * Math.PI * 2; s.position.set(Math.cos(a) * (w.R - 1.2), 0.02, Math.sin(a) * (w.R - 1.2)); s.scale.setScalar(0.55); s.rotation.y = k; }
      const h = add(hub, mats.gold, spin); h.scale.setScalar(1.5); h.position.y = 0.05;
    } else {
      add(wheelGeo(w.R, w.i * 7 + (w.R * 5 | 0)), mats.wheels[st], spin);
      add(hub, st === 3 ? mats.steel : mats.gold, spin); add(hubJ, mats.ruby, g, false); add(pivot, mats.steel, spin);
    }
    add(railGeo(w.R), mats.rail, spin);
    if (w.i < TOTAL) {
      // slower train running in the shadows below
      const R2 = [2.6, 3.4, 4.2][w.i % 3], u = add(wheelGeo(R2, w.i), mats.under, root), a = w.outA + 1.9;
      u.position.set(w.x + Math.cos(a) * 1.5, -1.25, w.z + Math.sin(a) * 1.5); n.under = u;
      // lume marks: the exit window, with the perfect notch in the middle
      const r = w.R - RAIL, aa = d => angleAt(w, w.L + d), P = 0.052 * w.V, parts = [];
      const W = w.W;
      parts.push(G.arcRibbon(w, aa(-W), aa(W), r - 0.52, r - 0.42, 0.09), G.arcRibbon(w, aa(-W), aa(W), r + 0.42, r + 0.52, 0.09));
      parts.push(G.arcRibbon(w, aa(-P), aa(P), r - 0.76, r - 0.42, 0.095, 8));
      parts.push(G.arcRibbon(w, aa(-P), aa(P), r + 0.42, r + 0.68, 0.095, 8));
      const v = wheels[w.i + 1], rv = v.R - RAIL, vv = d => angleAt(v, d);
      parts.push(G.arcRibbon(v, vv(-P), vv(P), rv - 0.52, rv - 0.42, 0.09, 8));
      n.lume = add(G.mergeGeometries(parts), lumeMat, root, false);
    }
    const arm = (s, tall) => {
      const a = angleAt(w, s), p = new THREE.Group(); p.position.set(w.x + Math.cos(a) * (w.R + 1.25), 0.06, w.z + Math.sin(a) * (w.R + 1.25)); p.rotation.y = Math.PI - a; root.add(p);
      add(tall ? leverT : lever, mats.blue, p);
      const sc = add(screw, mats.gold, p); sc.position.y = tall ? 0.5 : 0.38; sc.scale.setScalar(0.8); sc.rotation.y = a * 3;
      if (tall) { add(post, mats.steel, p); const cap = add(chatonJ, mats.blue, p); cap.position.set(1.25 + RAIL, 2.08, 0); }
      return p;
    };
    n.arms = w.levers.map(s => arm(s, false)); if (w.stop !== null) n.arms.push(arm(w.stop, true));
    n.gems = w.gems.map(q => { const p = railPoint(w, q.s), m = add(gem, mats.diamond, root); m.position.set(p.x, q.h + 0.25, p.z); m.userData.base = q.h + 0.25; return m; });
    return n;
  });

  // ---- bridge furniture: blued screws, gold chatons, engraving
  const spots = [], armsAt = nodes.flatMap(n => n.arms.map(p => p.position));
  const roomAt = (x, z, r, own) => own.every(w => Math.hypot(w.x - x, w.z - z) > w.R + 0.62 + r && (w.outA === undefined || Math.hypot(w.x + Math.cos(w.outA) * w.R - x, w.z + Math.sin(w.outA) * w.R - z) > 1.5 + r))
    && spots.every(s => Math.hypot(s.x - x, s.z - z) > s.r + r + 0.35) && armsAt.every(p => Math.hypot(p.x - x, p.z - z) > 0.75 + r);
  const flat = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const onDeck = (x, z, r) => [0, 1, 2, 3, 4, 5].every(k => { flat.set(new THREE.Vector3(x + Math.cos(k * 1.047) * r, 5, z + Math.sin(k * 1.047) * r), down); const h = flat.intersectObjects(decks, false)[0]; return h && Math.abs(h.point.y - 0.06) < 0.01; });
  root.updateMatrixWorld(true);
  const atlas = engravingAtlas(label), engraveMats = mats.engrave;
  engraveMats.forEach(m => { m.opacityNode = texture(atlas.t).a; m.alphaTest = 0.45; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; });
  const lists = { screw: [], sink: [], chaton: [], chatonJ: [], pivot: [] };
  for (const w of wheels) {
    const own = wheels.slice(Math.max(0, w.i - 6), w.i + 7), st = stageOf(w.i);
    for (let t = 0, words = 0; t < 14 && words < 1 && w.i % 2 === 0; t++) {
      const a = rand() * 6.283, d = w.R + 3 + rand() * 4, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d, r = 1.9;
      if (z > w.z + 3 || !roomAt(x, z, r, own) || !onDeck(x, z, r + 0.2)) continue;
      const k = (w.i / 2) % atlas.n | 0, g = new THREE.PlaneGeometry(4.6, 0.575), u = g.attributes.uv;
      for (let q = 0; q < u.count; q++) u.setY(q, 1 - (k + 1 - u.getY(q)) / atlas.n);
      g.rotateX(-Math.PI / 2);
      const m = add(g, engraveMats[st], root, false); m.position.set(x, 0.068, z); m.userData.i = w.i;
      spots.push({ x, z, r: 1.2 }, { x: x - 1.6, z, r: 0.8 }, { x: x + 1.6, z, r: 0.8 }); words++;
    }
    for (let t = 0, n = 0; t < 40 && n < 6; t++) {
      const a = rand() * 6.283, big = n < 2, d = w.R + 1.4 + rand() * 6, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d, r = big ? 0.9 : 0.5;
      if (!roomAt(x, z, r, own) || !onDeck(x, z, r + 0.12)) continue;
      const o = new THREE.Object3D(); o.position.set(x, 0.062, z); o.rotation.y = rand() * 6.283; o.scale.setScalar(big ? 0.95 : 1.05); o.updateMatrix(); spots.push({ x, z, r }); n++;
      if (big) { lists.chaton.push(o.matrix.clone()); lists.chatonJ.push(o.matrix.clone()); o.position.y = -0.25; o.updateMatrix(); lists.pivot.push(o.matrix.clone()); } else { lists.sink.push(o.matrix.clone()); o.position.y = 0.05; o.updateMatrix(); lists.screw.push(o.matrix.clone()); }
    }
  }
  const inst = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, k) => m.setMatrixAt(k, x)); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };
  inst(screw, mats.steel, lists.screw).castShadow = true; inst(sink, mats.steel, lists.sink); inst(chaton, mats.gold, lists.chaton); inst(chatonJ, mats.ruby, lists.chatonJ); inst(pivot, mats.steel, lists.pivot);

  // ---- hero
  const jewel = add(G.jewelGeometry(JEWEL_R), mats.hero, scene);
  const glow = new THREE.PointLight(0xff1020, 5, 5, 2); scene.add(glow);

  // ---- flecks of light: landings, crashes, gem pickups
  const FL = 90, fleckMat = new THREE.MeshStandardNodeMaterial({ metalness: 1, roughness: 0.2 });
  fleckMat.colorNode = uniform(new THREE.Color(1, 0.8, 0.5)); fleckMat.emissiveNode = uniform(new THREE.Color(1.6, 0.9, 0.35));
  const flecks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.03), fleckMat, FL); flecks.frustumCulled = false; flecks.castShadow = false; scene.add(flecks);
  const fs = Array.from({ length: FL }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), life: 0 })); let fi = 0;
  const burst = (p, n, power, up = 1) => { for (let k = 0; k < n; k++) { const f = fs[fi++ % FL], a = Math.random() * 6.283, s = power * (0.3 + Math.random()); f.p.copy(p); f.v.set(Math.cos(a) * s, (0.5 + Math.random()) * power * up, Math.sin(a) * s); f.life = 0.35 + Math.random() * 0.5; } };
  const o = new THREE.Object3D();

  let shown = -1;
  const world = {
    root, nodes, jewel, glow, burst, mats, decks,
    // only what the lens can see is drawn
    show(i, taken) {
      shown = i;
      nodes.forEach(n => {
        const on = n.w.i >= i - 3 && n.w.i <= i + 6;
        n.g.visible = on; if (n.under) n.under.visible = on; if (n.lume) n.lume.visible = n.w.i >= i - 1 && n.w.i <= i + 3;
        n.arms.forEach(a => (a.visible = on)); n.gems.forEach((m, k) => (m.visible = on && !taken.has(n.w.i + ':' + k)));
      });
      decks.forEach(d => (d.visible = d.userData.first + 3 >= i - 6 && d.userData.first <= i + 11));
    },
    // draw every material and mesh once behind the loading screen, so nothing compiles mid-run
    warm(render) { const back = []; root.traverse(o => { back.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); render(); back.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; }); },
    update(g, dt, now, balance = 0) {
      if (g.i !== shown) world.show(g.i, g.taken);
      for (const n of nodes) {
        if (!n.g.visible) continue;
        n.spin.rotation.y = -(n.w.rot0 + (n.w.dir * GEAR_K * g.D) / n.w.R) + (n.w.i === TOTAL ? balance : 0);
        if (n.under) n.under.rotation.y = (n.w.dir * g.D * 0.35) / 3;
        if (n.lume) {
          const target = n.w.i === g.i && !g.xfer ? 1.9 : n.w.i === g.i + 1 ? (g.xfer ? 1.9 : 0.3) : 0.1;
          n.level += (target - n.level) * Math.min(1, dt * 12); n.lume.userData.level = n.level;
        }
        n.gems.forEach((m, k) => { if (m.visible) { m.rotation.y = now * 1.6 + k; m.position.y = m.userData.base + Math.sin(now * 2.4 + k) * 0.05; } });
      }
      fs.forEach((f, k) => {
        if (f.life > 0) { f.life -= dt; f.v.y -= 11 * dt; f.p.addScaledVector(f.v, dt); if (f.p.y < 0.1 && f.v.y < 0) { f.v.y *= -0.35; f.v.x *= 0.6; f.v.z *= 0.6; } }
        o.position.copy(f.p); o.rotation.set(f.life * 20, f.life * 13, 0); o.scale.setScalar(f.life > 0 ? Math.min(1, f.life * 4) : 0.0001); o.updateMatrix(); flecks.setMatrixAt(k, o.matrix);
      });
      flecks.instanceMatrix.needsUpdate = true;
    },
  };
  return world;
}
export { STAGES, U };
