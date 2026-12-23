// Schedule a 16-bar synth score on the audio clock. Every cup has its own harmony and tempo.
const charts = [
  { bpm: 136, roots: [38, 34, 41, 36], lead: [12, 19, 24, 22, 15, 19, 10, 17] },
  { bpm: 148, roots: [33, 36, 29, 32], lead: [12, 15, 19, 15, 22, 20, 19, 10] },
  { bpm: 128, roots: [35, 31, 38, 33], lead: [24, 19, 15, 22, 10, 17, 12, 19] }
]
export function soundtrack(ctx) {
  const bus = ctx.createGain(),
    filter = ctx.createBiquadFilter()
  bus.gain.value = 0
  filter.frequency.value = 4100
  bus.connect(filter).connect(ctx.destination)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.15, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const freq = n => 440 * 2 ** ((n - 69) / 12)
  function note(at, pitch, duration, volume, shape = 'triangle', end = 0) {
    const src = ctx.createOscillator(),
      env = ctx.createGain()
    src.type = shape
    src.frequency.setValueAtTime(freq(pitch), at)
    if (end) src.frequency.exponentialRampToValueAtTime(end, at + 0.095)
    env.gain.setValueAtTime(0.00001, at)
    env.gain.exponentialRampToValueAtTime(volume, at + 0.009)
    env.gain.exponentialRampToValueAtTime(0.00001, at + duration)
    src.connect(env).connect(bus)
    src.start(at)
    src.stop(at + duration)
  }
  function percussion(at, snare) {
    const src = ctx.createBufferSource(),
      eq = ctx.createBiquadFilter(),
      env = ctx.createGain()
    src.buffer = noise
    eq.type = 'highpass'
    eq.frequency.value = snare ? 1400 : 6600
    env.gain.setValueAtTime(snare ? 0.09 : 0.045, at)
    env.gain.exponentialRampToValueAtTime(0.0001, at + (snare ? 0.14 : 0.047))
    src.connect(eq).connect(env).connect(bus)
    src.start(at)
  }
  let playing = false,
    last = -1,
    i = 0,
    next = 0
  return function update(active, family) {
    if (playing !== active || last !== family) {
      bus.gain.setTargetAtTime(active ? 0.36 : 0, ctx.currentTime, 0.045)
      playing = active
      if (last !== family) {
        last = family
        i = 0
        next = ctx.currentTime + 0.04
      }
    }
    if (!playing) return
    const { roots, lead, bpm } = charts[family],
      beat = 60 / bpm
    next = Math.max(next, ctx.currentTime)
    while (next < ctx.currentTime + 0.15) {
      const bar = Math.floor(i / 16) % 16,
        k = i % 16,
        root = roots[bar % 4]
      if (k % 4 === 0) note(next, 52, 0.31, 0.67, 'sine', 42)
      if (k % 8 === 4) percussion(next, true)
      if (k % 4 === 2 || (bar % 4 === 3 && k > 12)) percussion(next, false)
      if (k % 4 !== 0)
        note(next, root + (k === 11 ? 12 : 0), beat * 0.52, 0.21, 'triangle')
      if (k === 0 || k === 10) {
        for (const n of [0, 7, 15])
          note(next, root + 12 + n, beat * 2.4, 0.062, 'sawtooth')
      }
      if ([2, 5, 7, 10, 13].includes(k) && bar % 8 !== 7) {
        const tone = root + 12 + lead[(Math.floor(k / 2) + bar) % 8]
        note(next, tone, beat * 0.99, 0.119)
        note(next + beat * 0.75, tone, beat * 0.6, 0.031, 'sine')
      }
      next += beat / 4
      i++
    }
  }
}
