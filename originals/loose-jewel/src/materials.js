import * as THREE from 'three/webgpu';
import {
  uniform, uv, vec2, vec3, vec4, float, mix, dot, fract, floor, abs, max, min, sin, cos, smoothstep, clamp, pow, normalize, length, step,
  fwidth, transformNormalToView, positionWorld, positionLocal, positionViewDirection, cameraPosition, normalWorld, normalView,
  mx_noise_float, pmremTexture, refract, reflect, Fn, If, time, positionGeometry, normalGeometry, modelWorldMatrix, hash, attribute, texture,
} from 'three/tsl';

export const U = { env: uniform(1), lume: uniform(1), hot: uniform(0), low: uniform(0) };

const GOLD = [0.93, 0.7, 0.36], ROSE = [0.93, 0.6, 0.42], RHOD = [0.74, 0.735, 0.72], RUTH = [0.17, 0.175, 0.19], STEEL = [0.56, 0.57, 0.58];
const c3 = a => vec3(...a);

// brushed around the centre. uv() is the flat x/y of the part, so derivative tangents are +x and -z
const circular = (centre = vec2(0)) => {
  const p = uv().sub(centre), r = length(p).max(1e-3), dir = p.div(r);
  return { p, r, dir };
};
const fade = f => float(1).sub(smoothstep(0.25, 0.9, fwidth(f)));
const flatNormal = tilt => transformNormalToView(normalize(vec3(tilt.x, 1, tilt.y.negate())));
// a few hairline scratches and handling marks: only visible in the highlights
const wear = p => mx_noise_float(p.mul(0.55)).mul(0.5).add(mx_noise_float(p.mul(3.1)).mul(0.3));

function metal(params) { return new THREE.MeshPhysicalNodeMaterial({ metalness: 1, roughness: 0.3, ...params }); }

function wheelCap(color, rough = 0.27) {
  const m = metal();
  const { r, dir } = circular();
  const f1 = r.mul(34), f2 = r.mul(11);
  const n = mx_noise_float(vec2(f1, 3.1)).mul(fade(f1)).mul(0.10).add(mx_noise_float(vec2(f2, 9.7)).mul(fade(f2)).mul(0.05));
  m.colorNode = c3(color).mul(n.mul(0.7).add(1));
  m.normalNode = flatNormal(dir.mul(n));
  m.roughnessNode = float(rough).add(wear(positionLocal.xz).mul(0.06));
  m.anisotropyNode = dir.mul(0.82);
  return m;
}
function polish(color, rough = 0.13) {
  const m = metal({ roughness: rough });
  m.colorNode = c3(color);
  m.roughnessNode = float(rough).add(wear(positionWorld.xz.add(positionWorld.y)).mul(0.035)).max(0.05);
  return m;
}

// Geneva stripes: shallow waves, each with its own swirl of fine arcs
function deckCap(color, angle, rough, width = 1.7) {
  const m = metal();
  const p = uv(), d = vec2(Math.cos(angle), Math.sin(angle)), q = vec2(-Math.sin(angle), Math.cos(angle));
  const c = dot(p, d).div(width), f = fract(c).sub(0.5), id = floor(c);
  const along = dot(p, q);
  const arc = along.add(f.mul(f).mul(0.3)).mul(26).add(id.mul(17.3));
  const n = mx_noise_float(vec2(arc, id)).mul(fade(arc)).mul(0.13);
  const edge = smoothstep(0.44, 0.5, abs(f)).mul(float(1).sub(smoothstep(0.1, 0.45, fwidth(c))));
  const g = normalize(q.add(d.mul(f.mul(0.6))));        // across the arcs
  const tilt = d.mul(f.mul(0.06)).add(g.mul(n));
  m.colorNode = c3(color).mul(float(1).sub(edge.mul(0.35))).mul(n.mul(1.2).add(1));
  m.normalNode = flatNormal(tilt);
  m.roughnessNode = float(rough).add(wear(p).mul(0.05)).add(edge.mul(0.1));
  m.anisotropyNode = g.mul(0.72);
  return m;
}

// Perlage: overlapping spots, each a tiny spun disc
function perlage(color) {
  const m = metal();
  const S = 0.82, p = uv().div(S), cell = floor(p);
  const spot = Fn(() => {
  const best = vec2(0).toVar(), bestR = float(1).toVar(), order = float(-99).toVar();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const c = cell.add(vec2(i, j)), cc = c.add(0.5).add(vec2(hash(c.x.mul(7.1).add(c.y.mul(113))), hash(c.x.mul(31.7).add(c.y.mul(17)))).sub(0.5).mul(0.05));
      const v = p.sub(cc), r = length(v), hit = step(r, 0.72).mul(step(order, float(i + j * 3)));
      best.assign(mix(best, v, hit)); bestR.assign(mix(bestR, r, hit)); order.assign(mix(order, float(i + j * 3), hit));
    }
    return vec3(best, bestR);
  })().toVar();
  const best = spot.xy, bestR = spot.z;
  const dir = best.div(bestR.max(1e-3)), k = bestR.mul(22);
  const n = mx_noise_float(vec2(k, cell.x.add(cell.y.mul(3)))).mul(fade(k)).mul(0.12);
  const rim = smoothstep(0.62, 0.72, bestR);
  m.colorNode = c3(color).mul(float(1).sub(rim.mul(0.3)));
  m.normalNode = flatNormal(dir.mul(n.add(bestR.mul(0.1)).sub(rim.mul(0.12))));
  m.roughnessNode = float(0.3).add(rim.mul(0.1));
  m.anisotropyNode = dir.mul(0.75);
  return m;
}

function blued() {               // heat-blued steel, colour travels with the angle like a real oxide film
  const m = metal({ roughness: 0.16 });
  const nv = normalView.dot(positionViewDirection).clamp(0, 1);
  m.colorNode = mix(vec3(0.16, 0.05, 0.42), vec3(0.012, 0.075, 0.5), smoothstep(0.15, 0.85, nv)).mul(1.25);
  m.roughnessNode = float(0.23).add(wear(positionWorld.xz.mul(2)).mul(0.05));
  m.emissiveNode = vec3(0.003, 0.022, 0.15).mul(float(1).sub(U.env).max(0)).mul(pow(float(1).sub(nv), 2).mul(3).add(0.6));
  return m;
}

const seen = (env, dir, rough) => {   // what a refracted ray finds: studio above, warm brass below
  const up = pmremTexture(env, dir, rough), low = pmremTexture(env, vec3(dir.x, dir.y.abs(), dir.z), 0.45);
  return mix(low.mul(vec3(0.75, 0.52, 0.27)), up, smoothstep(-0.12, 0.12, dir.y)).mul(U.env);
};

function ruby(env, { core = 0, hero = false } = {}) {
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.04, ior: 1.77, clearcoat: 1, clearcoatRoughness: 0.02 });
  m.colorNode = vec3(0.09, 0.0, 0.006);
  if (hero) { m.clearcoatNormalNode = transformNormalToView(normalize(positionLocal)); m.specularIntensity = 0.25; }   // polished skin over a cut heart
  const V = normalize(positionWorld.sub(cameraPosition)), N = normalWorld;
  const d1 = refract(V, N, float(1 / 1.77)), t = dot(N, d1).mul(-2), n2 = normalize(N.add(d1.mul(t)));
  const d2 = refract(d1, n2.negate(), float(1.77));
  const safe = mix(reflect(d1, n2.negate()), d2, step(0.01, dot(d2, d2)));
  const body = seen(env, normalize(safe), 0.12).mul(vec3(1.0, 0.006, 0.02)).mul(pow(t.mul(0.5).clamp(0, 1), 0.6).oneMinus().mul(0.8).add(0.75));
  const nv = dot(N, V.negate()).clamp(0, 1);
  const glow = vec3(1.0, 0.004, 0.02).mul(pow(nv, 2.6)).mul(core);
  m.emissiveNode = (hero ? body.pow(vec3(1.35)).mul(1.5) : body.mul(1.1)).add(hero ? glow.mul(U.hot.mul(4).add(1).add(U.env.oneMinus().max(0).pow(3).mul(14))) : glow);
  return m;
}

function diamond(env) {
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, roughness: 0.02, ior: 2.33, specularIntensity: 1 });
  m.colorNode = vec3(0.01);
  const V = normalize(positionWorld.sub(cameraPosition)), N = normalWorld;
  const bounce = ior => {
    const d = refract(V, N, float(1 / ior)), k = normalize(vec3(N.z.mul(1.3).add(0.2), N.x.mul(0.8).add(0.5), N.y.negate().add(0.3)));
    return seen(env, normalize(reflect(reflect(d, k), N.yzx)), 0.03);
  };
  m.emissiveNode = vec3(bounce(2.38).x, bounce(2.42).y, bounce(2.47).z).pow(vec3(1.7)).mul(2.6).add(vec3(0.03, 0.045, 0.07));
  return m;
}

function lume() {                 // luminous paint; per-wheel brightness comes from the object
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  m.colorNode = vec3(0.22, 0.34, 0.25);
  m.userData.level = uniform(1);
  m.emissiveNode = vec3(0.10, 1.0, 0.42).mul(m.userData.level).mul(U.lume);
  m.side = THREE.DoubleSide;
  return m;
}

export const STAGES = [
  { name: 'First quarter', cap: RHOD, edge: RHOD, rough: 0.3, wheel: GOLD, angle: 0.62, engraving: GOLD },
  { name: 'Quarter past', cap: RUTH, edge: ROSE, rough: 0.3, wheel: ROSE, angle: -0.5, engraving: ROSE },
  { name: 'Lights out', cap: [0.3, 0.31, 0.33], edge: STEEL, rough: 0.28, wheel: RHOD, angle: 0.9, engraving: RHOD },
  { name: 'Last quarter', cap: [0.95, 0.74, 0.44], edge: [0.96, 0.78, 0.5], rough: 0.34, wheel: RHOD, angle: -0.8, engraving: STEEL },
];

export function makeMaterials(env) {
  return {
    decks: STAGES.map(s => [deckCap(s.cap, s.angle, s.rough), polish(s.edge, 0.11)]),
    wheels: STAGES.map(s => [wheelCap(s.wheel), polish(s.wheel, 0.12)]),
    engrave: STAGES.map(s => polish(s.engraving, 0.25)),
    under: [wheelCap([0.5, 0.42, 0.3], 0.36), polish([0.5, 0.42, 0.3], 0.2)],
    floor: perlage([0.6, 0.55, 0.47]),
    steel: polish(STEEL, 0.1), gold: polish(GOLD, 0.12), rail: polish([0.8, 0.79, 0.77], 0.075),
    blue: blued(), ruby: ruby(env, { core: 0.05 }), hero: ruby(env, { core: 0.07, hero: true }), diamond: diamond(env), lume,
  };
}
