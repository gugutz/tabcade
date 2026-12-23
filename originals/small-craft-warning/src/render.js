import * as THREE from 'three/webgpu';
import { pass, mrt, output, velocity, uniform, texture, screenUV, screenCoordinate, screenSize, vec2, vec3, vec4, float, Fn, dot, max, min, mix, pow, fract, sin, smoothstep, length, interleavedGradientNoise, convertToTexture, renderOutput, luminance, lightShadowMatrix, step, perspectiveDepthToViewZ, positionWorld, normalize, saturate } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { U, T, TIER, skyAt } from './shared.js';
export async function makeRenderer(canvas, forceWebGL) { const r = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; await r.init(); r.toneMapping = THREE.NoToneMapping; return r; }
const SH = 46;
export function makeSun(tier) { const l = new THREE.DirectionalLight(0xffffff, 1), c = l.shadow.camera, s = TIER[tier].shadow; l.castShadow = true; c.left = c.bottom = -SH; c.right = c.top = SH; c.near = 1; c.far = 320; l.shadow.mapSize.set(s, s); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.05; l.shadow.radius = 2; l.shadow.autoUpdate = false; return l; }
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function aimSun(l, at, tier) { const D = U.sun.value, tx = SH * 2 / TIER[tier].shadow; _r.crossVectors(D, UP).normalize(); _u.crossVectors(_r, D); const a = at.dot(_r), b = at.dot(_u), c = at.dot(D); _c.copy(_r).multiplyScalar(Math.round(a / tx) * tx).addScaledVector(_u, Math.round(b / tx) * tx).addScaledVector(D, c); l.target.position.copy(_c); l.position.copy(_c).addScaledVector(D, 160); l.target.updateMatrixWorld(); l.updateMatrixWorld(); l.shadow.needsUpdate = true; l.color.setRGB(...U.sunE.value.toArray()); }
export const makeVis = l => p => { const s = lightShadowMatrix(l).mul(vec4(p, 1)).xyz.toVar(), q = vec2(s.x, s.y.oneMinus()), e = min(min(s.x, s.x.oneMinus()), min(s.y, s.y.oneMinus())); return mix(1, texture(l.shadow.map.depthTexture, q).level(0).compare(s.z.sub(0.0006)).r, smoothstep(0, 0.03, e).mul(step(s.z, 1))); };
// the scene without water, drawn small first: what the sea refracts and mirrors
export function makePre(tier) { const rt = new THREE.RenderTarget(8, 8, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); rt.depthTexture = new THREE.DepthTexture(8, 8); rt.depthTexture.type = THREE.FloatType; return { rt, color: texture(rt.texture), depth: texture(rt.depthTexture) }; }

export function makePipeline(renderer, scene, camera, tier) {
  const Q = TIER[tier], pipe = new THREE.RenderPipeline(renderer), low = tier === 'low'; pipe.outputColorTransform = false; const main = low ? pass(scene, camera, { samples: 4 }) : pass(scene, camera); if (!low) { main.setMRT(mrt({ output, velocity: vec4(velocity, 0, 1) })); main.getTexture('velocity').type = THREE.HalfFloatType; }
  const col = main.getTextureNode('output'), depth = main.getTextureNode('depth'), zAt = u => perspectiveDepthToViewZ(depth.sample(u).r, float(camera.near), float(camera.far)).negate(); pipe.zAt = zAt;
  pipe.finish = fx => {
    let img = vec4(min(col.rgb, vec3(14)), 1);
    if (!low) {
      const vel = main.getTextureNode('velocity'); img = traa(convertToTexture(img), depth, vel, camera); const src = convertToTexture(img), v0 = vel.sample(screenUV).xy.mul(vec2(0.5, -0.5)).mul(U.shutter), z0 = zAt(screenUV);
      img = Fn(() => { const v = v0.toVar(), m = length(v).toVar(); v.mulAssign(min(m, 0.045).div(max(m, 1e-5))); const j = interleavedGradientNoise(screenCoordinate).sub(0.5), s = src.sample(screenUV).rgb.toVar(), w = float(1).toVar(), n = Q.blur; for (let i = 0; i < n; i++) { const u = screenUV.add(v.mul(float((i + 0.5) / n - 0.5).add(j.div(n)))), k = step(13, zAt(u)).max(step(z0, 13)); s.addAssign(src.sample(u).rgb.mul(k)); w.addAssign(k); } return vec4(s.div(w), 1); })();
    }
    const F = pass(fx.scene, camera, { samples: 0 }).getTextureNode(), lt = convertToTexture(vec4(min(img.rgb.mul(F.a.clamp(0, 1).oneMinus()).add(F.rgb), vec3(12)), 1)), bl = bloom(lt, 0.13, 0.7, 1.6);
    // ---- lens: water on the glass, a little fringe, grade
    const o = Fn(() => {
      const c = screenUV.sub(0.5), r2 = dot(c, c), asp = screenSize.x.div(screenSize.y), q = screenUV.mul(vec2(asp, 1)).mul(0.36).add(vec2(0, U.time.mul(0.004))), H = u => { const s = T.foam.sample(u).level(1.5); return smoothstep(float(0.99).sub(U.wet.mul(0.42)), 1.0, s.y.mul(s.z.mul(0.7).add(0.62))); }, h = H(q).toVar(), e = 0.0022, off = vec2(H(q.add(vec2(e, 0))).sub(h), H(q.add(vec2(0, e))).sub(h)).mul(0.09).mul(step(0.02, U.wet)).toVar();
      const ca = c.mul(r2).mul(float(0.0008).add(U.pulse.mul(0.006))), u = screenUV.add(off), pull = c.mul(smoothstep(0.035, 0.42, r2)).mul(U.rush).mul(0.21).toVar(), jit = interleavedGradientNoise(screenCoordinate), tap = i => u.sub(pull.mul(jit.add(i).div(6))), rushed = Fn(() => { const s = vec3(0).toVar(); for (let i = 0; i < 6; i++) { const q = tap(i), d = ca.mul(i % 2 ? 1 : -1); s.addAssign(i % 2 ? vec3(0, lt.sample(q).g, lt.sample(q.add(d)).b) : vec3(lt.sample(q.add(d)).r, lt.sample(q).g, 0)); } return s.mul(vec3(1 / 3, 1 / 6, 1 / 3)); })(), im = rushed.add(bl.rgb).mul(U.expo).add(U.flash).toVar(); im.mulAssign(smoothstep(0.16, 1.1, r2.mul(1.7)).mul(0.5).oneMinus());
      const g = renderOutput(vec4(im, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb, l = luminance(g), pn = mix(vec3(l), g, U.sat.mul(1.26)).clamp(0, 1), cv = pn.mul(pn).mul(pn.mul(-2).add(3)), gr = fract(sin(dot(screenUV.mul(vec2(1931.7, 1187.3)).add(fract(U.time.mul(7.13)).mul(91)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5); return vec4(mix(pn, cv, 0.55).add(gr.mul(0.018)).mul(U.fade.oneMinus()), 1);
    })(); pipe.outputNode = o;
  }; return pipe;
}
export function makeEnv(renderer) {   // the sky above, dark water below: what paint and rock reflect
  const s = new THREE.Scene(), m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }), d = normalize(positionWorld); m.colorNode = Fn(() => mix(U.scatter.mul(1.2).add(U.sky.mul(0.10)), min(skyAt(d, 3), vec3(5)), smoothstep(-0.06, 0.03, d.y)))(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m)); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, 0.1, 100, { size: 256 }); return t;
}
export function skyMean(tex) { const c = document.createElement('canvas'); c.width = 64; c.height = 16; const g = c.getContext('2d'); g.drawImage(tex.image, 0, 0, 64, 16); const d = g.getImageData(0, 0, 64, 16).data, o = [0, 0, 0]; let w = 0; for (let j = 0; j < 15; j++) { const k = Math.cos((90 - (j + 0.5) / 16 * 94) * Math.PI / 180) * Math.sin((90 - (j + 0.5) / 16 * 94) * Math.PI / 180); for (let i = 0; i < 64; i++) { w += k; for (let n = 0; n < 3; n++) { const v = (d[(j * 64 + i) * 4 + n] / 255) ** 2.2; o[n] += Math.min(4, v / (1.02 - v)) * k; } } } return o.map(v => v / w); }
