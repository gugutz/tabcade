// Three passes: the defocused city behind the glass, a metaball water field, and the glass composite.
import * as T from 'three'
import { W, H, radius, rng } from './sim.js'

const MARGIN = 1.35 // city target covers more than the screen so refraction can look past the edges
const MAXD = 1600,
  MAXL = 700

const quad = new T.PlaneGeometry(2, 2)

// ---------- city ----------
const skyFrag = /* glsl */ `
uniform vec2 uOff; uniform float uAspect, uTime, uFlash, uSeed;
varying vec2 vUv;
float h1(float n){ return fract(sin(n*91.7+uSeed)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453); }
// soft rounded rect lit window, blurred by the lens
float blob(vec2 p, vec2 c, vec2 s, float b){ vec2 d = abs(p-c)-s; return 1.0 - smoothstep(-b, b, length(max(d,0.0)) + min(max(d.x,d.y),0.0)); }
vec4 layer(vec2 p, float scale, float base, float depth, float blur){
  float col = floor(p.x/scale); float fx = fract(p.x/scale);
  float top = base + h1(col*1.7+depth)*0.42*depth + step(0.82,h1(col+9.))*0.25;
  float inside = smoothstep(top+blur, top-blur, p.y) * smoothstep(-0.02, 0.06, fx) * smoothstep(1.02, 0.94, fx);
  return vec4(vec3(0.0), inside);
}
void main(){
  vec2 p = (vUv-0.5)*vec2(uAspect,1.0)*${MARGIN.toFixed(2)} + uOff;
  float y = p.y;
  vec3 sky = mix(vec3(0.05,0.035,0.035), vec3(0.008,0.010,0.022), smoothstep(-0.1, 0.55, y));
  sky += vec3(0.14,0.06,0.025) * exp(-max(y+0.05,0.0)*5.0); // sodium haze over the street
  sky += uFlash * vec3(0.55,0.62,0.9) * smoothstep(-0.2, 0.6, y);
  vec3 c = sky;
  vec4 far = layer(p*0.8+vec2(3.1,0.02), 0.11, 0.1, 0.7, 0.035);
  c = mix(c, vec3(0.012,0.012,0.018) + sky*0.3, far.a*0.85) + far.rgb*0.9;
  vec4 near = layer(p, 0.19, 0.0, 1.0, 0.04);
  c = mix(c, vec3(0.006,0.006,0.009) + sky*0.12, near.a) + near.rgb*1.6;
  // wet street with streaky reflections
  float street = smoothstep(-0.1, -0.13, y);
  c = mix(c, vec3(0.02,0.016,0.016), street);
  c += street * vec3(0.12,0.05,0.02) * (0.6+0.4*sin(p.x*7.0)) * exp((y+0.13)*6.0);
  gl_FragColor = vec4(c, 1.0);
}`

const bokehVert = /* glsl */ `
attribute vec3 aColor; attribute vec2 aShape;
varying vec3 vColor; varying vec2 vP; varying vec2 vScreen; varying vec2 vShape;
void main(){
  vP = position.xy; vColor = aColor; vShape = aShape;
  vec4 wp = instanceMatrix * vec4(position,1.0);
  gl_Position = projectionMatrix * modelViewMatrix * wp;
  vScreen = gl_Position.xy / gl_Position.w;
}`
const bokehFrag = /* glsl */ `
varying vec3 vColor; varying vec2 vP; varying vec2 vScreen; varying vec2 vShape;
void main(){
  // 7-blade aperture, slightly rotated
  float a = atan(vP.y, vP.x) + 0.3; float n = 7.0; float k = 6.2831853/n;
  float poly = cos(3.14159/n) / cos(mod(a, k) - k*0.5);
  float d = length(vP) / mix(1.0, poly, 0.55);
  // optical vignetting: cat's-eye clip towards the frame edges
  float cat = length(vP + vScreen*0.55);
  float soft = vShape.x;
  float disk = smoothstep(1.0, 1.0-soft, d) * smoothstep(1.0, 1.0-soft, cat*0.92);
  float rim = smoothstep(0.55, 0.97, d);
  float onion = 1.0 + 0.02*sin(d*38.0);
  vec3 c = vColor * (0.62 + 0.55*rim) * onion;
  c *= vec3(smoothstep(1.0, 0.9, d), 1.0, 1.0 + 0.6*smoothstep(0.85, 1.0, d)); // longitudinal fringe
  gl_FragColor = vec4(c * disk * vShape.y, 1.0);
}`

function makeCity(seed) {
  const r = rng(seed * 7 + 3)
  const lights = []
  const add = (x, y, c, k, s = 1, soft = 0.06) => lights.push({ x, y, c, k, s, soft, sy: 1, a: 1 })
  // streetlights: sodium, receding to the right
  for (let i = 0; i < 9; i++) add(-1.3 + i * 0.36, -0.02 + i * 0.012, [1, 0.5, 0.16], 'street', 5 - i * 0.25)
  // traffic lights
  add(0.32, -0.03, [1, 0.1, 0.05], 'trafR', 3)
  add(0.32, -0.03, [0.1, 1, 0.55], 'trafG', 3)
  add(-0.5, -0.05, [1, 0.1, 0.05], 'trafR', 2.5)
  add(-0.5, -0.05, [0.1, 1, 0.55], 'trafG', 2.5)
  // neon sign: magenta and cyan
  for (let i = 0; i < 5; i++) add(-0.95 + i * 0.05 + r() * 0.02, 0.18 + r() * 0.03, i % 2 ? [0.1, 0.9, 1] : [1, 0.1, 0.6], 'neon', 2.4)
  for (let i = 0; i < 4; i++) add(0.7 + i * 0.045, 0.26 + r() * 0.02, [0.15, 1, 0.8], 'neon', 2)
  // windows and far lamps
  for (let i = 0; i < 170; i++)
    add((r() - 0.5) * 3.2, 0.0 + r() ** 1.3 * 0.85, r() < 0.7 ? [1, 0.68, 0.38] : [0.7, 0.82, 1], 'win', 0.05 + r() ** 3 * 0.35, 0.05)
  // aircraft warning lights
  add(-0.2, 0.47, [1, 0.05, 0.02], 'blink', 3)
  add(1.1, 0.4, [1, 0.05, 0.02], 'blink', 3)
  // cars: headlights moving right on far lane, taillights left on near lane
  for (let i = 0; i < 7; i++) {
    const head = i % 2 == 0
    const car = { x: r() * 4 - 2, v: (head ? 1 : -1) * (0.18 + r() * 0.12), lane: head ? -0.095 : -0.125 }
    for (const side of [-1, 1])
      for (const refl of [0, 1]) {
        const l = { car, side, refl, c: head ? [1, 0.9, 0.75] : [1, 0.05, 0.02], k: 'car', s: head ? 4 : 2.6, soft: 0.06, sy: 1, a: 1, x: 0, y: 0 }
        lights.push(l)
      }
  }
  return lights
}

// ---------- water ----------
const waterVert = /* glsl */ `
attribute vec4 aData; varying vec2 vP; varying vec4 vData;
void main(){ vP = position.xy; vData = aData; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.0); }`
const waterFrag = /* glsl */ `
varying vec2 vP; varying vec4 vData;
void main(){
  float q = dot(vP,vP); if (q > 1.0) discard;
  float k = (1.0-q); k = k*k*k;
  // R: field, G: wet glass, B: field-weighted radius
  gl_FragColor = vec4(k*vData.x, k*vData.y, k*vData.x*vData.z, 1.0);
}`

// ---------- composite ----------
const compFrag = /* glsl */ `
uniform sampler2D tCity, tWater, tText;
uniform vec2 uRes, uCam, uView; uniform float uTime, uFlash, uFogAll, uText, uSeed, uExposure, uMenu, uDanger;
uniform vec3 uDust[12];
varying vec2 vUv;
#define TH 0.3
// sin-free hashes: pane coordinates get large 40 floors down
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx + uSeed) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash2(vec2 p){ vec3 p3 = fract(vec3(p.xyx + uSeed) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=0.5; } return s; }
vec2 cityUv(vec2 uv){ return (uv-0.5)/${MARGIN.toFixed(2)}+0.5; }
vec3 city(vec2 uv, float lod){ return textureLod(tCity, cityUv(uv), lod).rgb; }
vec3 cityBlur(vec2 uv, float lod){
  vec2 px = exp2(lod) / uRes * 0.7;
  vec3 s = city(uv,lod)*0.36;
  s += city(uv+vec2( px.x, px.y*0.4),lod)*0.16; s += city(uv+vec2(-px.x*0.4, px.y),lod)*0.16;
  s += city(uv+vec2(-px.x,-px.y*0.4),lod)*0.16; s += city(uv+vec2( px.x*0.4,-px.y),lod)*0.16;
  return s;
}
vec4 water(vec2 uv){ return texture(tWater, uv); }
float hgt(float f){ return sqrt(clamp((f-TH)/(1.0-TH),0.0,1.0)); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c,vec3(1.0/2.4))-0.055, step(0.0031308,c)); }

void main(){
  vec2 uv = vUv;
  float aspect = uRes.x/uRes.y;
  vec2 p = uCam + (uv-0.5)*uView*vec2(1.0,-1.0); // pane coords, y down
  float pxu = uView.y/uRes.y; // pane units per pixel
  vec3 col;

  // ---- window frame outside the pane ----
  float fx = abs(p.x) - ${(W / 2).toFixed(3)};
  float fy = max(-p.y, p.y - ${H.toFixed(3)});
  float frame = max(fx, fy);
  // ---- glass ----
  vec4 wa = water(uv);
  vec2 e = vec2(1.0/uRes.x, 1.0/uRes.y)*1.5;
  float fxp = water(uv+vec2(e.x,0)).r, fxm = water(uv-vec2(e.x,0)).r;
  float fyp = water(uv+vec2(0,e.y)).r, fym = water(uv-vec2(0,e.y)).r;
  float f = wa.r;
  float rl = wa.b / max(f, 1e-4); // local radius, pane units
  float rpx = rl / pxu;
  vec2 grad = vec2(hgt(fxp)-hgt(fxm), hgt(fyp)-hgt(fym)) / 3.0 * rpx; // slope per unit radius
  grad = clamp(grad, -6.0, 6.0);
  float aa = max(fwidth(f), 1e-3);
  float mask = smoothstep(TH-aa, TH+aa, f);
  float wet = clamp(wa.g, 0.0, 1.0);

  // condensation field: colder edges and lower glass fog more
  float edgeCold = smoothstep(0.25, 0.6, abs(p.x)/${W.toFixed(2)}*2.0 - 0.4);
  float fogN = fbm(p*vec2(2.2,1.6) + vec2(0.0, uSeed*0.01));
  float fog = smoothstep(0.55, 0.85, fogN + edgeCold*0.25 + 0.06*sin(p.y*0.9));
  fog = max(fog, uFogAll);
  // dust patches (dry, so no condensation)
  float dust = 0.0;
  for (int i=0;i<12;i++){ vec3 d = uDust[i]; float q = length(p-d.xy)/d.z;
    dust = max(dust, smoothstep(1.05, 0.55, q + (fbm(p*24.0+float(i))-0.5)*0.5)); }
  fog *= 1.0 - dust;
  fog *= 1.0 - wet*0.97;
  vec2 tuv = vec2(uv.x, 1.0-uv.y);
  float txt = texture(tText, uv).r * uText;
  fog *= 1.0 - txt;

  // micro droplets of condensation (voronoi on the pane)
  vec2 mp = vec2(p.x, mod(p.y, 16.0)) * 230.0; vec2 ip = floor(mp), fp = fract(mp);
  float mdrop = 0.0; vec2 mn = vec2(0);
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
    vec2 g = vec2(i,j); vec2 o = hash2(ip+g);
    float rr = mix(0.18, 0.62, hash(ip+g+3.7)) * (0.55 + 0.45*fog);
    vec2 dv = g + o - fp; float dd = length(dv)/rr;
    if (dd < 1.0 && hash(ip+g+9.1) < fog*1.15) { mdrop = max(mdrop, smoothstep(1.0, 0.82, dd)); mn = -dv/rr; }
  }
  mdrop *= 1.0 - mask;

  // base background through glass: sharp-ish where clean, heavy blur under fog
  float lod = mix(0.6, 5.2, fog) + dust*1.5;
  vec3 bg = cityBlur(uv, lod);
  // fog veil: scattered light from the room and the street
  vec3 glow = city(uv, 7.5);
  bg = mix(bg, glow*0.55 + vec3(0.006,0.007,0.009), fog*0.7);
  // micro droplets refract a tiny inverted patch and catch a glint
  vec3 mcol = city(uv - mn*0.035, 3.5) * 0.9;
  float mspec = pow(max(dot(normalize(vec3(mn*1.4,1.0)), normalize(vec3(-0.35,0.55,1.0))),0.0), 40.0);
  bg = mix(bg, mcol*0.8 + mspec*glow*4.0 + glow*0.15, mdrop*0.8);
  // dust: grey matte film with sparkle
  float speck = step(0.985, hash(floor(p*900.0)));
  bg = mix(bg, glow*1.1 + vec3(0.012), dust*0.5) + dust*speck*glow*5.0;

  // silicone joints between the tower's glass panes, one per floor
  float seam = abs(p.y - floor(p.y + 0.5));
  float sw = 0.0035;
  float joint = smoothstep(sw + pxu, sw, seam) * step(0.5, p.y) * step(p.y, ${(H - 0.5).toFixed(1)});
  bg = mix(bg, vec3(0.004) + glow*0.05, joint);
  bg += glow * 0.5 * smoothstep(pxu*1.5, 0.0, abs(p.y - floor(p.y + 0.5) + sw + pxu)) * step(0.5, p.y);
  // dust edge: a dry rim that catches light so the hazard reads at a glance
  bg += glow * 0.6 * dust * (1.0 - dust) * 2.0;

  // ---- drops ----
  vec3 N = normalize(vec3(-grad*0.55, 1.0));
  float slope = length(grad);
  vec2 ruv = uv + grad*vec2(1.0/aspect, 1.0)*0.07;
  vec3 refr = cityBlur(ruv, 0.3 + 0.8*smoothstep(0.0, 4.0, slope)) * 1.15;
  vec3 L = normalize(vec3(-0.45, 0.6, 1.0));
  vec3 Hv = normalize(L + vec3(0,0,1));
  float spec = pow(max(dot(N,Hv),0.0), 420.0) * 9.0 + pow(max(dot(N,Hv),0.0), 40.0) * 0.12;
  float rimDark = smoothstep(3.0, 5.8, slope);
  // caustic: light gathered on the side away from the light
  float caustic = smoothstep(0.5, 2.2, slope) * max(dot(normalize(grad+1e-5), normalize(-L.xy)), 0.0) * (1.0-rimDark);
  vec3 dropc = refr * (1.0 - rimDark*0.9) + spec*vec3(1.0,0.97,0.92) + caustic*glow*3.5;
  dropc += uFlash * 0.4 * (1.0-rimDark);
  col = mix(bg, dropc, mask);

  // faint wet film where drops passed
  col += wet*(1.0-mask) * 0.015 * vec3(0.8,0.9,1.0) * smoothstep(0.2, 0.9, wet);

  // room lamp reflected in the glass
  vec2 lp = (uv - vec2(0.82, 0.86))*vec2(aspect,1.0);
  col += vec3(1.0,0.72,0.4) * 0.035 * exp(-dot(lp,lp)*28.0);

  // frame: dark painted wood with a sheen from the street
  if (frame > 0.0) {
    float bevel = smoothstep(0.0, 0.012, frame);
    vec3 wood = vec3(0.022,0.018,0.016) * (0.85 + 0.3*fbm(p*vec2(6.0,90.0)));
    wood += glow * 0.12 * (1.0-bevel) + glow*0.05*smoothstep(0.004,0.0,abs(frame-0.012));
    if (fy > 0.0 && p.y > 0.0) { // sill: wet, reflective
      wood += city(vec2(uv.x, 1.0-uv.y)+vec2(0.0,0.2), 4.0) * 0.12;
    }
    col = mix(col, wood, smoothstep(0.0, pxu*1.5, frame));
  }
  // shadow line where glass meets frame
  col *= 1.0 - 0.6*smoothstep(0.03, 0.0, -frame)*step(frame,0.0);

  // ---- camera ----
  col *= uExposure;
  col = aces(col);
  vec2 vq = (uv-0.5)*vec2(aspect,1.0);
  col *= 1.0 - (0.45 + 0.4*uDanger)*smoothstep(0.35 - 0.2*uDanger, 1.1, length(vq));
  col = srgb(col);
  col += (hash(uv*uRes + fract(uTime)*91.0) - 0.5) * 0.028;
  gl_FragColor = vec4(col, 1.0);
}`

export function createRenderer(canvas, opts = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.autoClear = true
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1)

  // city scene
  const cityScene = new T.Scene()
  const sky = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      uniforms: { uOff: { value: new T.Vector2() }, uAspect: { value: 1 }, uTime: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
      fragmentShader: skyFrag,
      depthTest: false,
      depthWrite: false
    })
  )
  sky.frustumCulled = false
  cityScene.add(sky)
  const bokehMat = new T.ShaderMaterial({
    vertexShader: bokehVert,
    fragmentShader: bokehFrag,
    blending: T.AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false
  })
  const bokehGeo = quad.clone()
  const bColor = new T.InstancedBufferAttribute(new Float32Array(MAXL * 3), 3)
  const bShape = new T.InstancedBufferAttribute(new Float32Array(MAXL * 2), 2)
  bokehGeo.setAttribute('aColor', bColor)
  bokehGeo.setAttribute('aShape', bShape)
  const bokeh = new T.InstancedMesh(bokehGeo, bokehMat, MAXL)
  bokeh.frustumCulled = false
  cityScene.add(bokeh)
  const cityCam = new T.OrthographicCamera(-1, 1, 0.5, -0.5, -1, 1)
  let lights = []

  // water scene
  const waterScene = new T.Scene()
  const waterGeo = quad.clone()
  const wData = new T.InstancedBufferAttribute(new Float32Array(MAXD * 4), 4)
  waterGeo.setAttribute('aData', wData)
  const waterMesh = new T.InstancedMesh(
    waterGeo,
    new T.ShaderMaterial({ vertexShader: waterVert, fragmentShader: waterFrag, blending: T.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false }),
    MAXD
  )
  waterMesh.frustumCulled = false
  waterScene.add(waterMesh)
  const waterCam = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1)

  // text mask for words wiped into the fog
  const tc = document.createElement('canvas')
  tc.width = 1024
  tc.height = 512
  const tex = new T.CanvasTexture(tc)

  const opt = { type: T.HalfFloatType, depthBuffer: false }
  const cityRT = new T.WebGLRenderTarget(4, 4, { ...opt, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter })
  const waterRT = new T.WebGLRenderTarget(4, 4, { ...opt, minFilter: T.LinearFilter, magFilter: T.LinearFilter })

  const comp = new T.ShaderMaterial({
    uniforms: {
      tCity: { value: cityRT.texture },
      tWater: { value: waterRT.texture },
      tText: { value: tex },
      uRes: { value: new T.Vector2() },
      uCam: { value: new T.Vector2() },
      uView: { value: new T.Vector2() },
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uFogAll: { value: 0 },
      uText: { value: 0 },
      uSeed: { value: 0 },
      uExposure: { value: 1 },
      uMenu: { value: 0 },
      uDanger: { value: 0 },
      uDust: { value: Array.from({ length: 12 }, () => new T.Vector3(0, -99, 0.01)) }
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader: compFrag,
    depthTest: false,
    depthWrite: false
  })
  const compScene = new T.Scene()
  const compMesh = new T.Mesh(quad, comp)
  compMesh.frustumCulled = false
  compScene.add(compMesh)

  const m4 = new T.Matrix4(),
    pos = new T.Vector3(),
    rot = new T.Quaternion(),
    scl = new T.Vector3(),
    zAxis = new T.Vector3(0, 0, 1)
  let w = 1,
    h = 1,
    aspect = 1,
    view = { w: 1, h: 1 }

  function resize(cw, ch) {
    const pr = Math.min(devicePixelRatio, opts.maxPixelRatio ?? 2)
    renderer.setPixelRatio(pr)
    renderer.setSize(cw, ch, false)
    w = Math.round(cw * pr)
    h = Math.round(ch * pr)
    aspect = cw / ch
    cityRT.setSize(Math.round(w * MARGIN), Math.round(h * MARGIN))
    waterRT.setSize(w, h)
    comp.uniforms.uRes.value.set(w, h)
    view.h = 1.0
    view.w = aspect
    comp.uniforms.uView.value.set(view.w, view.h)
    sky.material.uniforms.uAspect.value = aspect
    cityCam.left = (-aspect / 2) * MARGIN
    cityCam.right = (aspect / 2) * MARGIN
    cityCam.top = 0.5 * MARGIN
    cityCam.bottom = -0.5 * MARGIN
    cityCam.updateProjectionMatrix()
  }

  function setSeed(seed) {
    lights = makeCity(seed)
    const s = (seed % 1000) * 0.37
    sky.material.uniforms.uSeed.value = s
    comp.uniforms.uSeed.value = s
  }

  function drawCity(t, camX, camY, flash) {
    // a far city barely moves while we slide down the glass
    const ox = camX * 0.07,
      oy = 0.06 + 0.32 * (1 - camY / H) // from the top floor the street sits far below
    sky.material.uniforms.uOff.value.set(ox, oy)
    sky.material.uniforms.uTime.value = t
    sky.material.uniforms.uFlash.value = flash
    const B = 0.06 // every far light defocuses to about the same disc
    let n = 0
    const cyc = t % 14
    for (const l of lights) {
      let x = l.x,
        y = l.y,
        k = l.s,
        sx = B,
        sy = B
      if (l.k === 'car') {
        const c = l.car
        let cx = ((c.x + c.v * t + 2.2) % 4.4 + 4.4) % 4.4 - 2.2
        x = cx + l.side * 0.055
        y = c.lane
        if (l.refl) (y = c.lane - 0.1), (sy = B * 1.9), (sx = B * 0.55), (k *= 0.13)
      } else if (l.k === 'trafR') k *= cyc < 7 ? 1 : 0.02
      else if (l.k === 'trafG') k *= cyc >= 7.6 ? 1 : 0.02
      else if (l.k === 'neon') k *= Math.sin(t * 37 + l.x * 50) > 0.97 ? 0.2 : 0.85 + 0.15 * Math.sin(t * 2 + l.x * 9)
      else if (l.k === 'blink') k *= (t + l.x) % 2 < 0.25 ? 1 : 0.04
      else if (l.k === 'street') k *= 1 + flash * 0.5
      if (l.k === 'win') sx = sy = B * 0.85
      pos.set(x - ox, y - oy, 0)
      scl.set(sx, sy, 1)
      m4.compose(pos, rot.identity(), scl)
      bokeh.setMatrixAt(n, m4)
      bColor.setXYZ(n, l.c[0] * k, l.c[1] * k, l.c[2] * k)
      bShape.setXY(n, l.soft, 1)
      n++
    }
    bokeh.count = n
    bokeh.instanceMatrix.needsUpdate = true
    bColor.needsUpdate = bShape.needsUpdate = true
    renderer.setRenderTarget(cityRT)
    renderer.render(cityScene, cityCam)
  }

  function blob(n, x, y, r, sx, sy, angle, field, wet) {
    // the field reaches threshold 0.3 at q≈0.575 of the quad, so scale the quad to put the edge at r
    const R = r / 0.575
    pos.set(x, -y, 0)
    rot.setFromAxisAngle(zAxis, angle)
    scl.set(R * sx, R * sy, 1)
    m4.compose(pos, rot, scl)
    waterMesh.setMatrixAt(n, m4)
    wData.setXYZW(n, field, wet, r, 0)
  }

  function drawWater(s, t, camX, camY, menu) {
    waterCam.left = camX - view.w / 2
    waterCam.right = camX + view.w / 2
    waterCam.top = -(camY - view.h / 2)
    waterCam.bottom = -(camY + view.h / 2)
    waterCam.updateProjectionMatrix()
    const top = camY - view.h / 2 - 0.1,
      bot = camY + view.h / 2 + 0.1
    let n = 0
    // wet trail first
    const tr = s.trail
    for (let i = 0; i < tr.length && n < MAXD - 600; i += 3) {
      if (tr[i + 1] < top || tr[i + 1] > bot) continue
      blob(n++, tr[i], tr[i + 1], tr[i + 2] * 1.05, 1, 2.2, 0, 0, 1)
    }
    for (const d of s.drops) {
      if (d.y < top || d.y > bot || n >= MAXD - 8) continue
      const r = radius(d.m)
      const grow = Math.min(1, (s.t - d.born) / 0.07)
      const asp = 0.85 + d.seed * 0.3
      blob(n++, d.x, d.y, r * (0.4 + 0.6 * grow), asp, 2 - asp, d.seed * 6.28, 1, 0.2)
      if (d.m > 0.55) for (let k = 1; k <= 3; k++) blob(n++, d.x, d.y - r * k * 0.7, r * (1 - k * 0.22), 1, 1.15, 0, 1, 1)
    }
    if (!menu) {
      const R = radius(s.m)
      const sp = Math.hypot(s.vx, s.vy) + 1e-6
      const dx = s.vx / sp,
        dy = s.vy / sp
      const wob = 1 + 0.04 * Math.sin(t * 13)
      // head bulges along motion, tail thins behind it
      blob(n++, s.x, s.y, R, wob, 1.08 / wob, Math.atan2(-dy, dx) + Math.PI / 2, 1, 1)
      for (let k = 1; k <= 4; k++) {
        const f = k * 0.55
        blob(n++, s.x - dx * R * f, s.y - dy * R * f, R * (1 - k * 0.19), 1, 1.2, Math.atan2(-dy, dx) + Math.PI / 2, 1, 1)
      }
    }
    waterMesh.count = n
    waterMesh.instanceMatrix.needsUpdate = true
    wData.needsUpdate = true
    renderer.setRenderTarget(waterRT)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(waterScene, waterCam)
  }

  function writeText(lines) {
    tc.width = 1024
    tc.height = Math.round(1024 / aspect)
    const g = tc.getContext('2d')
    const unit = Math.min(tc.width, tc.height * 1.7)
    g.fillStyle = '#000'
    g.fillRect(0, 0, tc.width, tc.height)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.filter = `blur(${(unit / 300).toFixed(1)}px)`
    for (const [txt, y, size] of lines) {
      g.font = `600 ${Math.round(size * unit)}px "Segoe Print", "Bradley Hand", "Comic Neue", "Chalkboard SE", cursive`
      g.fillText(txt, tc.width / 2, y * tc.height)
    }
    g.filter = 'none'
    tex.dispose() // size may have changed
    tex.needsUpdate = true
  }

  function render({ s, t, camX, camY, flash, fogAll, text, menu, danger = 0 }) {
    comp.uniforms.uDanger.value = danger
    comp.uniforms.uTime.value = t
    comp.uniforms.uFlash.value = flash
    comp.uniforms.uFogAll.value = fogAll
    comp.uniforms.uText.value = text
    comp.uniforms.uCam.value.set(camX, camY)
    const near = s.dust.filter(d => Math.abs(d.y - camY) < 0.9).slice(0, 12)
    comp.uniforms.uDust.value.forEach((v, i) => (near[i] ? v.set(near[i].x, near[i].y, near[i].r) : v.set(0, -99, 0.01)))
    drawCity(t, camX, camY, flash)
    drawWater(s, t, camX, camY, menu)
    renderer.setRenderTarget(null)
    renderer.render(compScene, ortho)
  }

  return { renderer, resize, setSeed, render, writeText, view, get aspect() { return aspect } }
}
