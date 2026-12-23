import * as THREE from 'three/webgpu';
import {
  pass, mrt, normalView, metalness, roughness, velocity, velocityViewZ, screenUV, sample, packNormalToOctahedral, unpackOctahedralToNormal,
  vec2, vec3, vec4, float, uniform, mix, builtinIndirectSpecularContext, builtinAOContext, renderOutput, convertToTexture, fract, sin, dot, smoothstep, time, luminance, min,
} from 'three/tsl';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { temporalReproject } from 'three/addons/tsl/display/TemporalReprojectNode.js';
import { recurrentDenoise } from 'three/addons/tsl/display/RecurrentDenoiseNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import hdrUrl from '../assets/studio_small_09_1k.hdr?inline';

export const lens = { focus: uniform(18), range: uniform(13), bokeh: uniform(3), vignette: uniform(0.5), fade: uniform(0), pulse: uniform(0) };

export async function makeRenderer(canvas, forceWebGL) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  await renderer.init();
  return renderer;
}

// A photographer's light tent: a real studio HDRI plus soft boxes and black flags for crisp metal gradients
export async function makeEnvironment(renderer) {
  const buf = await (await fetch(hdrUrl)).arrayBuffer(), d = new HDRLoader().parse(buf);
  const tex = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
  tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.flipY = true; tex.needsUpdate = true;
  const s = new THREE.Scene(); s.background = tex; s.backgroundIntensity = 0.16;
  const box = (w, h, x, y, z, color, power) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d'), g = k.createRadialGradient(32, 32, 6, 32, 32, 44);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#777'); k.fillStyle = g; k.fillRect(0, 0, 64, 64);
    const m = new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }); m.color = new THREE.Color(color).multiplyScalar(power);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q);
  };
  box(9, 3.2, -4, 7, -9, 0xfff2e0, 2.1);         // big key bank ahead of the lens: the long sweep across every bridge
  box(2, 9, 11, 5, -3, 0xffc890, 1.9);         // warm strip
  box(1.6, 9, -11, 4, 2, 0xa8c8ff, 1.5);         // cool strip
  box(5, 2, 3, 10, 5, 0xffffff, 0.7);
  box(14, 5, 0, 5.5, 11, 0x000000, 0);         // black flag behind the camera keeps contrast in the metal
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0, 0.1, 100, { size: 512 });
  tex.dispose();
  return rt.texture;
}

export function makePipeline(renderer, scene, camera, tier) {
  const pipe = new THREE.RenderPipeline(renderer); pipe.outputColorTransform = false;
  let color, viewZ, nodes = [];
  if (tier === 'low') {
    const beauty = pass(scene, camera, { samples: 4 }); color = beauty.getTextureNode(); viewZ = beauty.getViewZNode(); nodes = [beauty];
  } else {
    // pre-pass -> AO + stochastic SSR -> denoise -> beauty -> TRAA -> lens
    const pre = pass(scene, camera); pre.transparent = false;
    pre.setMRT(mrt({ output: packNormalToOctahedral(normalView), metalrough: vec2(metalness, roughness), velocity: vec3(velocity, velocityViewZ) }));
    const nt = pre.getTexture('output'); nt.format = THREE.RGFormat; nt.minFilter = nt.magFilter = THREE.NearestFilter;
    const mrT = pre.getTexture('metalrough'); mrT.type = THREE.UnsignedByteType; mrT.format = THREE.RGFormat;
    pre.getTexture('velocity').format = THREE.RGBAFormat;
    const preN = pre.getTextureNode(), depth = pre.getTextureNode('depth'), vel = pre.getTextureNode('velocity'), metalRough = pre.getTextureNode('metalrough');
    const decode = v => unpackOctahedralToNormal(v.rg), sceneN = sample(uv => decode(preN.sample(uv)));
    const beauty = pass(scene, camera), beautyColor = beauty.getTextureNode('output');
    const refl = ssr(reprojectedBeauty(beauty, pre), depth, sceneN, { camera, stochastic: true, roughnessNode: metalRough.g, binaryRefine: tier === 'ultra' });
    refl.quality.value = tier === 'ultra' ? 0.75 : 0.45; refl.maxDistance.value = 9; refl.thickness.value = 0.35; refl.maxLuminance.value = 6;
    if (tier !== 'ultra') refl.resolutionScale = 0.5;
    const rep = temporalReproject(refl, depth, preN, vel, camera, { mode: 'specular', accumulate: false, normalDecode: decode, hitDistance: refl.getHitDistanceNode() });
    rep.maxFrames.value = 16; rep.clampIntensity.value = 0.25;
    const den = recurrentDenoise(rep, camera, { depth, normal: sceneN, raw: refl, hitDistance: refl.getHitDistanceNode(), metalRoughness: metalRough, mode: 'specular', accumulate: true });
    den.depthPhi.value = 20; den.normalPhi.value = 0.3; den.radius.value = 1.5; den.alphaPhi.value = 5; den.strength.value = 0.725; den.adaptiveTrust.value = 1;
    rep.setHistoryTexture(den);
    const occ = ao(depth, sceneN, camera); occ.radius.value = 1.1; occ.thickness.value = 1; occ.samples.value = tier === 'ultra' ? 16 : 10; occ.resolutionScale = tier === 'ultra' ? 1 : 0.5; occ.useTemporalFiltering = true; occ.scale.value = 1.25;
    beauty.contextNode = builtinIndirectSpecularContext(den.getTextureNode().sample(screenUV)).builtinAOContext(occ.getTextureNode().sample(screenUV).r);
    color = traa(beautyColor, depth, vel, camera); viewZ = pre.getViewZNode(); nodes = [pre, beauty];
  }
  let lit = convertToTexture(vec4(min(color.rgb, vec3(7)), 1));
  if (tier !== 'low') lit = dof(lit, viewZ, lens.focus, lens.range, lens.bokeh);
  const lt = convertToTexture(lit);
  // lens: slight lateral colour towards the corners, bloom, vignette, grain
  const c = screenUV.sub(0.5), r2 = dot(c, c), off = c.mul(r2).mul(float(0.0012).add(lens.pulse.mul(0.005)));
  const img = vec3(lt.sample(screenUV.add(off)).r, lt.sample(screenUV).g, lt.sample(screenUV.sub(off)).b);
  const bl = bloom(lt, 0.1, 0.6, 1.6);
  let out = img.add(bl.rgb).mul(smoothstep(0.15, 1.0, r2.mul(1.7)).mul(lens.vignette).oneMinus()).mul(lens.fade.oneMinus());
  const graded = renderOutput(vec4(out, 1), THREE.AgXToneMapping, THREE.SRGBColorSpace);
  const l = luminance(graded.rgb), punch = mix(vec3(l), graded.rgb, 1.16);                 // AgX leaves room: put saturation and black back
  const curve = punch.mul(punch).mul(punch.mul(-2).add(3)).clamp(0, 1);
  const g = fract(sin(dot(screenUV.mul(vec2(1931.7, 1187.3)).add(fract(time.mul(7.13)).mul(91)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5);
  pipe.outputNode = vec4(mix(punch, curve, 0.5).add(g.mul(0.022)), 1);
  return pipe;
}
