import { newRun, step, score, daySeed, clamp, floorOf, H, W, UL } from './sim.js'
import { createRenderer } from './render.js'

const $ = s => document.querySelector(s)
const q = new URLSearchParams(location.search)
const seed = Number(q.get('seed')) || daySeed()
const canvas = $('canvas'),
  menu = $('#menu'),
  hud = $('#hud')

let gfx
try {
  gfx = createRenderer(canvas, { maxPixelRatio: Number(q.get('pr')) || 2 })
} catch (e) {
  $('#tag').textContent = 'This game needs WebGL 2.'
  $('#play').hidden = true
  throw e
}
gfx.setSeed(seed)

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
let mode = 'menu',
  s = newRun(seed),
  t = 0,
  last = 0,
  acc = 0,
  camX = 0,
  camY = 0.5,
  fogAll = 0.92,
  textAmt = 1,
  flash = 0,
  nextFlash = 6,
  nextGust = 4,
  lastDeep = 0,
  pointerX = null,
  flashAt = -9,
  rafId = 0,
  danger = 0
const keys = new Set()

function fit() {
  gfx.resize(innerWidth, innerHeight)
  writeFog()
}
function writeFog() {
  if (mode === 'menu') gfx.writeText([['last drop', 0.3, 0.15]])
  else if (mode === 'done')
    gfx.writeText(
      s.dried
        ? [[`${score(s)} floors`, 0.28, 0.14]]
        : [['street level', 0.28, 0.12]]
    )
}
new ResizeObserver(fit).observe(document.body)

// ---------- audio ----------
let ac, master, bed, bedLp, body, noise
const VOL = 0.45
// Soft rain: a pink-noise bed rolled off above ~2.5 kHz, slowly breathing, plus a few gentle drops.
function pinkBuffer(sec) {
  const sr = ac.sampleRate,
    b = ac.createBuffer(2, sr * sec, sr)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.969 * b2 + w * 0.153852
      b3 = 0.8665 * b3 + w * 0.3104856
      b4 = 0.55 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.016898
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.11
    }
    // crossfade the ends so the loop has no seam
    const f = sr * 0.5
    for (let i = 0; i < f; i++) {
      const k = i / f
      d[i] = d[i] * k + d[d.length - f + i] * (1 - k)
    }
  }
  return b
}
function audio() {
  if (!window.AudioContext) return
  if (!ac) {
    ac = new AudioContext()
    master = ac.createGain()
    master.gain.value = VOL
    master.connect(ac.destination)
    const pink = pinkBuffer(9)
    noise = pink
    const layer = (lo, hi, gain) => {
      const src = ac.createBufferSource(),
        hp = ac.createBiquadFilter(),
        lp = ac.createBiquadFilter(),
        g = ac.createGain()
      src.buffer = pink
      src.loop = true
      src.loopEnd = 9 - 0.5
      hp.type = 'highpass'
      hp.frequency.value = lo
      lp.frequency.value = hi
      lp.Q.value = 0.3
      g.gain.value = gain
      src.connect(hp).connect(lp).connect(g).connect(master)
      src.start(0, Math.random() * 8)
      return [g, lp]
    }
    ;[bed, bedLp] = layer(250, 3200, 0.26) // the downpour
    ;[body] = layer(90, 520, 0.05) // weight of heavy rain on the building, kept low so it never reads as wind
    const lfo = ac.createOscillator(),
      depth = ac.createGain()
    lfo.frequency.value = 0.07 // the shower swells and eases every ~15 s
    depth.gain.value = 0.06
    lfo.connect(depth).connect(bed.gain)
    lfo.start()
  }
  ac.resume()
}
function blip(f0, f1, dur, vol) {
  if (!ac || muted) return
  const o = ac.createOscillator(),
    g = ac.createGain(),
    n = ac.currentTime
  o.frequency.setValueAtTime(f0, n)
  o.frequency.exponentialRampToValueAtTime(f1, n + dur)
  g.gain.setValueAtTime(vol, n)
  g.gain.exponentialRampToValueAtTime(0.0001, n + dur)
  o.connect(g).connect(master)
  o.start(n)
  o.stop(n + dur)
}
function tick() {
  if (!ac || muted) return
  const n = ac.currentTime,
    o = ac.createOscillator(),
    g = ac.createGain(),
    f = 900 + Math.random() * 900
  o.type = 'sine'
  o.frequency.setValueAtTime(f, n)
  o.frequency.exponentialRampToValueAtTime(f * 1.6, n + 0.05)
  g.gain.setValueAtTime(0, n)
  g.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.015, n + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, n + 0.09)
  o.connect(g).connect(master)
  o.start(n)
  o.stop(n + 0.1)
}
// A gust drives the rain harder for a few seconds and throws sheets of water at the glass.
let level = 1, // storm intensity, grows on the lower floors
  gustEnd = 0
function rainLevel(k) {
  level = 1 + k * 0.6
  if (!ac || ac.currentTime < gustEnd) return
  bed.gain.setTargetAtTime(0.26 * level, ac.currentTime, 1.5)
  body.gain.setTargetAtTime(0.05 * level, ac.currentTime, 1.5)
}
function gust() {
  if (!ac || muted) return
  const n = ac.currentTime,
    up = 1.2 + Math.random() * 1.5,
    hold = 1.5 + Math.random() * 3,
    peak = 1.6 + Math.random() * 0.8
  gustEnd = n + up + hold + 3
  for (const [g, base] of [[bed, 0.26], [body, 0.05]]) {
    g.gain.setTargetAtTime(base * level * peak, n, up / 3)
    g.gain.setTargetAtTime(base * level, n + up + hold, 1.2)
  }
  bedLp.frequency.setTargetAtTime(5200, n, up / 3)
  bedLp.frequency.setTargetAtTime(3200, n + up + hold, 1.2)
  const slaps = 1 + ((Math.random() * 3) | 0)
  for (let i = 0; i < slaps; i++) splash(n + up * 0.6 + Math.random() * hold)
}
function splash(at) {
  const src = ac.createBufferSource(),
    bp = ac.createBiquadFilter(),
    g = ac.createGain(),
    len = 0.5 + Math.random() * 0.7
  src.buffer = noise
  bp.type = 'bandpass'
  bp.frequency.value = 1400 + Math.random() * 1600
  bp.Q.value = 0.6
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(0.35 + Math.random() * 0.25, at + 0.03)
  g.gain.exponentialRampToValueAtTime(0.001, at + len)
  src.connect(bp).connect(g).connect(master)
  src.start(at, Math.random() * 7, len + 0.1)
}
function thunder(delay) {
  if (!ac || muted) return
  const n = ac.currentTime + delay,
    sr = ac.sampleRate,
    len = 7
  const b = ac.createBuffer(2, sr * len, sr)
  // a crack, then rolls that come and go as the sound bounces between buildings
  const rolls = Array.from({ length: 4 }, () => [Math.random() * 4 + 0.3, 0.4 + Math.random() * 0.6])
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    let v = 0
    for (let i = 0; i < d.length; i++) {
      const t = i / sr
      let env = Math.exp(-t * 12) * 1.2 + Math.exp(-t * 0.6) * 0.25
      for (const [at, k] of rolls) env += k * Math.exp(-((t - at) ** 2) * 4) * Math.exp(-t * 0.3)
      v = 0.96 * v + 0.04 * (Math.random() * 2 - 1)
      d[i] = v * 5 * env * Math.min(1, t * 40)
    }
  }
  const src = ac.createBufferSource(),
    lp = ac.createBiquadFilter(),
    g = ac.createGain()
  src.buffer = b
  lp.frequency.value = 300
  g.gain.value = 0.35
  src.connect(lp).connect(g).connect(master)
  src.start(n)
  if (delay < 0.7) {
    // close strike: a dry tearing crack on top of the rumble
    const c = ac.createBufferSource(),
      hp = ac.createBiquadFilter(),
      cg = ac.createGain()
    c.buffer = noise
    hp.type = 'highpass'
    hp.frequency.value = 900
    cg.gain.setValueAtTime(0.0001, n)
    cg.gain.exponentialRampToValueAtTime(0.5, n + 0.015)
    cg.gain.exponentialRampToValueAtTime(0.001, n + 0.6)
    c.connect(hp).connect(cg).connect(master)
    c.start(n, Math.random() * 7, 0.7)
    g.gain.value = 0.5
  }
}
let muted = false
$('#sound').onclick = () => {
  muted = !muted
  if (master) master.gain.value = muted ? 0 : VOL
  $('#sound').setAttribute('aria-pressed', muted)
  $('#sound').textContent = muted ? 'Sound off' : 'Sound on'
}

// ---------- flow ----------
function start() {
  audio()
  s = newRun(seed)
  mode = 'play'
  menu.hidden = true
  hud.hidden = false
  $('#over').hidden = true
  acc = 0
  danger = 0
  canvas.focus()
}
function finish() {
  mode = 'done'
  writeFog()
  textAmt = 0
  const key = 'lastdrop-best-' + seed
  let best = 0
  try {
    best = Math.max(score(s), Number(localStorage.getItem(key)) || 0)
    localStorage.setItem(key, best)
  } catch {}
  $('#result').textContent = s.dried
    ? `Dried up on floor ${H - floorOf(s)}, ${score(s)} of ${H} floors down. Today's best: ${best}.`
    : `You reached the street with ${Math.round(s.m * UL)} µL to spare.`
  $('#over').hidden = false
  hud.hidden = true
  menu.hidden = false
  $('#play').textContent = 'Again'
  $('#tag').hidden = true
}
function bump() {
  const w = $('#water')
  w.classList.remove('gulp')
  void w.offsetWidth
  w.classList.add('gulp')
}
function pause(on) {
  if (mode !== 'play' && mode !== 'pause') return
  mode = on ? 'pause' : 'play'
  $('#paused').hidden = !on
  if (!on) last = performance.now()
}
$('#play').onclick = start
$('#pause').onclick = () => pause(mode === 'play')
$('#resume').onclick = () => pause(false)
$('#share').onclick = async () => {
  const date = new Date().toISOString().slice(0, 10)
  const text = `Last Drop ${date} · ${s.dried ? score(s) + '/' + H + ' floors' : 'reached the street'} 💧 https://tabcade.app/play/last-drop`
  try {
    if (navigator.share) await navigator.share({ text })
    else await navigator.clipboard.writeText(text), ($('#share').textContent = 'Copied')
  } catch {}
}
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) keys.add(e.code), e.preventDefault()
  if ((e.code === 'Escape' || e.code === 'KeyP') && mode !== 'menu') pause(mode === 'play')
  if ((e.code === 'Enter' || e.code === 'Space') && (mode === 'menu' || mode === 'done') && document.activeElement?.tagName !== 'BUTTON') start()
})
addEventListener('keyup', e => keys.delete(e.code))
addEventListener('blur', () => (keys.clear(), (pointerX = null), pause(true)))
document.addEventListener('visibilitychange', () => document.hidden && pause(true))
const toPane = clientX => camX + (clientX / innerWidth - 0.5) * gfx.view.w
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'play') return
  canvas.setPointerCapture(e.pointerId)
  pointerX = toPane(e.clientX)
})
canvas.addEventListener('pointermove', e => pointerX !== null && (pointerX = toPane(e.clientX)))
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => (pointerX = null))

function input() {
  let u = 0
  if (keys.has('ArrowLeft') || keys.has('KeyA')) u -= 1
  if (keys.has('ArrowRight') || keys.has('KeyD')) u += 1
  if (pointerX !== null) u = clamp((pointerX - s.x) * 12, -1, 1)
  return u
}

function frame(now) {
  rafId = requestAnimationFrame(frame)
  const dt = Math.min((now - (last || now)) / 1000, 0.1)
  last = now
  if (mode === 'pause') return
  t += dt
  if (mode === 'play') {
    acc += dt
    const u = input()
    while (acc >= 1 / 120) {
      step(s, u, 1 / 120)
      acc -= 1 / 120
    }
    for (const ev of s.events) {
      if (ev.type === 'merge') blip(500 + 300 / (ev.m + 0.3), 900 + 500 / (ev.m + 0.3), 0.08, Math.min(0.12, 0.03 + ev.m * 0.2))
      if (ev.type === 'rain' && Math.random() < 0.6) tick()
      if (ev.type === 'merge') bump()
      if (ev.type === 'floor') blip(1800, 1700, 0.05, 0.03)
    }
    s.events.length = 0
    if (s.done) finish()
    fogAll = Math.max(0, fogAll - dt * 0.8)
    $('#water').textContent = `${Math.round(s.m * UL)} µL`
    $('#floor').textContent = `Floor ${H - floorOf(s)}`
    danger += (clamp((0.75 - s.m) / 0.4, 0, 1) - danger) * Math.min(1, dt * 4)
    hud.classList.toggle('low', danger > 0.4)
    $('#bar').style.height = `${(s.y / H) * 100}%`
  } else {
    fogAll += (0.9 - fogAll) * Math.min(1, dt * (mode === 'done' ? 0.8 : 3))
    if (mode === 'done') textAmt = Math.min(1, textAmt + dt * 0.7)
  }
  // lightning: a double flicker, thunder follows
  const deep = mode === 'play' ? s.y / H : 0
  if (t > nextGust) (nextGust = t + 7 + Math.random() * 12 * (1 - deep * 0.5)), gust()
  if (Math.abs(deep - lastDeep) > 0.02) rainLevel((lastDeep = deep))
  if (!reduced && t > nextFlash) {
    nextFlash = t + (10 + Math.random() * 16) * (1 - deep * 0.4)
    thunder(Math.random() < 0.35 ? 0.15 + Math.random() * 0.4 : 1 + Math.random() * 2.5)
    flashAt = t
  }
  const ft = t - flashAt
  flash = ft >= 0 && ft < 0.6 ? Math.max(Math.exp(-ft * 18), 0.7 * Math.exp(-Math.max(0, ft - 0.16) * 10) * (ft > 0.16)) : 0

  const vw = gfx.view.w,
    vh = gfx.view.h
  const span = W + 0.24
  const tx = vw < span ? clamp(s.x, -(span - vw) / 2, (span - vw) / 2) : 0
  const ty = mode === 'menu' ? vh / 2 - 0.08 : clamp(s.y + vh * 0.2, vh / 2 - 0.08, H - vh / 2 + 0.17)
  const k = Math.min(1, dt * 4)
  camX += (tx - camX) * k
  camY += (ty - camY) * k
  gfx.render({ s, t, camX, camY, flash, fogAll, danger: mode === 'play' ? danger : 0, text: mode === 'play' ? Math.max(0, fogAll) : textAmt, menu: mode === 'menu' })
}

fit()
$('#play').disabled = false
rafId = requestAnimationFrame(frame)

// test hook for automated play-throughs
window.__lastdrop = { get state() { return { mode, s } }, start, pause, step: (u, n) => { for (let i = 0; i < n; i++) step(s, u, 1 / 120) } }
