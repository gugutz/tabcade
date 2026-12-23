import * as T from 'three'

// Simulate a longer exposure at the frame edges without smearing the steering target.
export function velocityPass(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    colorSpace: T.SRGBColorSpace
  })
  const uniforms = {
    source: { value: target.texture },
    pace: { value: 0 },
    nitro: { value: 0 },
    time: { value: 0 },
    aspect: { value: 1 }
  }
  const pass = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform float pace,nitro,time,aspect;
  uniform sampler2D source;
  varying vec2 v;
  void main(){
    vec2 ray=v-vec2(.5,.565);
    float radius=length(ray);
    float edge=smoothstep(.19,.59,radius);
    float mask=smoothstep(.13,.23,abs(ray.x)*min(1.,aspect/.96));
    float strength=edge*mask*(.054*pace+.093*nitro);
    vec3 c=texture2D(source,v).rgb;
    if(strength>.001){
      for(int i=1;i<9;i++)c+=texture2D(source,v-ray*strength*float(i)/8.).rgb;
      c/=9.;
    }
    // Soft light spill around tail lamps, track lights and the sun.
    vec3 halo=vec3(0.);
    for(int i=0;i<12;i++){
      float theta=float(i)*2.4;
      vec2 offset=vec2(cos(theta)/aspect,sin(theta))*(.002+.0016*float(i));
      vec3 sampleColor=texture2D(source,v+offset).rgb;
      halo+=max(sampleColor-.49,vec3(0.));
    }
    c+=halo*.036;
    float a=atan(ray.y,ray.x)*24.;
    float r=fract(sin(floor(a)*43.)*635.234);
    float dust=smoothstep(.80,.999,fract(a))*smoothstep(.72,1.,fract(radius*1.53-time*(1.89+r)+r*15.));
    c+=edge*mask*dust*(.09*pace+.29*nitro)*vec3(.72,.89,1.);
    c*=1.-edge*(.19-.07*nitro);
    c+=vec3(.0,.105,.176)*nitro*edge*edge;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`
    })
  )
  pass.frustumCulled = false
  return function render(scene, camera, pace, nitro, time) {
    const { width, height } = renderer.domElement
    if (target.width !== width || target.height !== height)
      target.setSize(width, height)
    uniforms.pace.value = pace
    uniforms.nitro.value = nitro
    uniforms.time.value = time
    uniforms.aspect.value = camera.aspect
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(pass, camera)
  }
}

// Three engine harmonics, a filtered air rush and a separate turbine whistle.
export function engine(ctx) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const tone = (shape, level) => {
    const wave = ctx.createOscillator(),
      gain = ctx.createGain()
    wave.type = shape
    gain.gain.value = level
    wave.connect(gain).connect(master)
    wave.start()
    return { wave, gain }
  }
  const low = tone('triangle', 0.49),
    mid = tone('sine', 0.29),
    high = tone('triangle', 0.11),
    turbo = tone('sine', 0)
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = buf.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const air = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    wind = ctx.createGain()
  filter.type = 'lowpass'
  filter.Q.value = 0.15
  air.buffer = buf
  air.loop = true
  air.connect(filter).connect(wind).connect(master)
  air.start()
  const adjust = (param, value, delay = 0.07) =>
    param.setTargetAtTime(value, ctx.currentTime, delay)
  return {
    volume: on => adjust(master.gain, on ? 0.18 : 0, 0.035),
    impact() {
      const now = ctx.currentTime
      const sample = ctx.createBufferSource(),
        lowpass = ctx.createBiquadFilter(),
        amp = ctx.createGain()
      sample.buffer = buf
      lowpass.frequency.setValueAtTime(2100, now)
      lowpass.frequency.exponentialRampToValueAtTime(110, now + 0.19)
      amp.gain.setValueAtTime(3.5, now)
      amp.gain.exponentialRampToValueAtTime(0.002, now + 0.25)
      sample.connect(lowpass).connect(amp).connect(master)
      sample.start(now)
      sample.stop(now + 0.26)
    },
    drive(v, boost, hit) {
      const gear = [0, 17, 31, 46, 62, 79].filter(n => v >= n).pop()
      const pitch = 45 + v * 0.85 + (v - gear) * 1.87
      adjust(low.wave.frequency, pitch)
      adjust(mid.wave.frequency, pitch * 2.015)
      adjust(high.wave.frequency, pitch * 3.04)
      adjust(turbo.wave.frequency, 340 + v * 4)
      adjust(turbo.gain.gain, boost ? 0.09 : 0)
      adjust(filter.frequency, 280 + v * 18 + (boost ? 1660 : 0))
      adjust(wind.gain, hit ? 1.8 : v * 0.01 + (boost ? 0.6 : 0))
    }
  }
}
