// Everything is synthesised: a music box driven by the movement itself, so it slows and stops with the watch.
const SCALES = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 3, 7, 8], [0, 4, 7, 9, 11]];
const ROOTS = [62, 60, 57, 65];
let ctx, out, wet, roll, rollGain, pad, noise, muted = false;
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; out.connect(comp).connect(ctx.destination);
  const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len) ** 3.2; }
  const rev = ctx.createConvolver(); rev.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.32; wet.connect(rev).connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = noise.getChannelData(0); for (let k = 0; k < n.length; k++) n[k] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true; roll = ctx.createBiquadFilter(); roll.type = 'bandpass'; roll.Q.value = 2.5; roll.frequency.value = 900;
  rollGain = ctx.createGain(); rollGain.gain.value = 0; src.connect(roll).connect(rollGain).connect(out); src.start();
  pad = ctx.createGain(); pad.gain.value = 0; pad.connect(wet);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(pad);
  pad.osc = [0, 7, 12].map((iv, k) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.detune.value = (k - 1) * 6; o.connect(lp); o.start(); o.iv = iv; return o; });
}
export const setMuted = m => { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.03); };
export const suspend = on => { if (ctx) on ? ctx.suspend() : ctx.resume(); };

function tine(midi, vol, when = 0, decay = 1.3) {      // struck steel comb
  const t = ctx.currentTime + when, f = hz(midi), g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  g.connect(out); g.connect(wet);
  [[1, 1, 1], [3.01, 0.22, 0.4], [6.27, 0.12, 0.15]].forEach(([m, a, d]) => { const o = ctx.createOscillator(), q = ctx.createGain(); o.frequency.value = f * m; q.gain.setValueAtTime(a, t); q.gain.exponentialRampToValueAtTime(0.0001, t + decay * d); o.connect(q).connect(g); o.start(t); o.stop(t + decay); });
}
function click(freq, vol, dur = 0.03, q = 6) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g); g.connect(out); g.connect(wet); s.start(t, Math.random()); s.stop(t + dur);
}
const note = (stage, k) => { const s = SCALES[stage]; return ROOTS[stage] + s[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5); };
const PATTERN = [0, 4, 2, 5, 1, 4, 3, 7, 0, 5, 2, 4, 1, 3, 6, 4];

export const sfx = {
  tick(n, stage) { if (!ctx) return; click(n % 2 ? 3100 : 2500, 0.16, 0.025); if (n % 2 === 0) tine(note(stage, PATTERN[(n / 2) % 16]), 0.075, 0, 1.0); if (n % 16 === 0) tine(note(stage, 0) - 12, 0.13, 0, 2.2); },
  leap(perfect) { if (ctx) click(perfect ? 4200 : 1700, 0.3, 0.05, 3); },
  land(i, perfect, chain, stage) { if (!ctx) return; const k = 5 + (i % 5) + Math.min(chain, 5); tine(note(stage, k), perfect ? 0.26 : 0.16); if (perfect) { tine(note(stage, k + 2), 0.15, 0.05); tine(note(stage, k + 5), 0.1, 0.1, 1.8); } click(700, 0.25, 0.04, 2); },
  hop() { if (ctx) click(1300, 0.2, 0.05, 2); }, touch() { if (ctx) click(900, 0.22, 0.045, 3); },
  gem(k, stage) { if (ctx) tine(note(stage, 12 + (k % 6)), 0.12, 0, 0.7); },
  crash() { if (!ctx) return; click(420, 1, 0.25, 1); [0, 0.07, 0.16, 0.3].forEach((d, k) => tine(83 + k * 1.37, 0.16 / (k + 1), d, 0.35)); },
  stopped() { if (ctx) [0, 0.3, 0.72, 1.35].forEach((d, k) => tine(69 - k * 3, 0.17, d, 2)); },
  won() { if (ctx) [0, 2, 4, 5, 7, 9, 10, 12].forEach((n, k) => tine(note(3, n), 0.2, k * 0.13, 3)); },
  quarter(q) { if (ctx) for (let k = 0; k < q; k++) { tine(79, 0.2, k * 0.42, 2); tine(74, 0.2, k * 0.42 + 0.19, 2); } },   // ding-dong quarter repeater
  state(rolling, V, stage, on) { if (!ctx) return; const t = ctx.currentTime; rollGain.gain.setTargetAtTime(rolling ? 0.05 : 0, t, 0.02); roll.frequency.setTargetAtTime(500 + V * 90, t, 0.1); pad.gain.setTargetAtTime(on ? 0.05 : 0, t, 0.5); pad.osc.forEach(o => o.frequency.setTargetAtTime(hz(ROOTS[stage] - 24 + o.iv), t, 0.8)); },
};
