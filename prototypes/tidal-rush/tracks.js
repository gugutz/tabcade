// IDs 0–2 preserve the preview courses. Cups use a separate presentation order.
export const cups = [
  { name: 'Coastal Cup', stages: [0, 3, 4, 5] },
  { name: 'Extreme Cup', stages: [1, 6, 7, 8] },
  { name: 'Midnight Cup', stages: [2, 9, 10, 11] }
]
export const series = cups.flatMap(c => c.stages)
export const cars = [
  // name, paint, unlock points, cruise, nitro, steering, recharge, width, height
  ['Tempest', 0xff7104, 0, 64, 91, 15, 5, 1, 1],
  ['Mako', 0x03e1cf, 5, 63, 90, 17, 4.6, 0.95, 0.93],
  ['Comet', 0xffce22, 14, 65, 94, 14, 5.4, 1.01, 0.91],
  ['Kestrel', 0x88abff, 26, 63, 92, 18, 4.8, 0.97, 1.09],
  ['Vortex', 0xd03dff, 40, 66, 91, 16, 5.2, 1.04, 0.89],
  ['Glacier', 0xe2faff, 56, 64, 93, 17, 4.6, 1, 1.04],
  ['Wildfire', 0xf62234, 76, 67, 97, 14, 5.6, 1.04, 0.95],
  ['Spectre', 0xb6fa39, 88, 65, 93, 19, 4.5, 0.97, 1.02],
  ['Eclipse', 0x222640, 100, 66, 96, 17, 4.7, 1, 0.86]
].map(([name, color, cost, speed, nitro, handling, refill, width, height]) => ({
  name,
  color,
  cost,
  speed,
  nitro,
  handling,
  refill,
  width,
  height
}))
// Length, bend amplitudes and frequencies, hill profile, gate pattern and scenery.
export const layouts = [
  ['Breakwater', 5500, 0, 32, 0.014, 0, 0, 0, 0, 'LRRLLRL', 'coast'],
  [
    'Ember Canyon',
    5580,
    1,
    -39,
    0.0108,
    8,
    0.022,
    9,
    0.012,
    'LRLRLR',
    'canyon'
  ],
  ['Aurora Bay', 5500, 2, 20, 0.018, 18, 0.009, 4, 0.015, 'LRLRRLR', 'aurora'],
  ['Coral Islands', 5550, 3, 27, 0.013, 9, 0.017, 3, 0.011, 'RRLLRLR', 'palm'],
  ['Storm Bay', 5650, 4, 32, 0.011, -6, 0.023, 5, 0.012, 'RLLRRL', 'rain'],
  ['Tsunami Run', 5750, 0, -26, 0.015, 5, 0.019, 0, 0, 'LRLLRRL', 'surf'],
  ['Volcano Ridge', 5550, 6, 30, 0.012, 9, 0.021, 11, 0.011, 'LLRRLRL', 'lava'],
  ['Frozen Peaks', 5730, 5, -34, 0.012, 7, 0.017, 8, 0.013, 'RLRLLRR', 'snow'],
  ['Sandstorm', 5680, 1, 24, 0.016, -11, 0.014, 7, 0.011, 'RLLRLRR', 'dust'],
  ['Neon District', 5740, 2, 19, 0.019, -7, 0.025, 2, 0.019, 'LLRRLR', 'neon'],
  [
    'Cyber Highway',
    5880,
    4,
    -35,
    0.011,
    8,
    0.023,
    5,
    0.016,
    'RLRRLLR',
    'tunnel'
  ],
  ['Skyfall', 6000, 2, -23, 0.016, 6, 0.022, 13, 0.013, 'LRLRRLL', 'sky']
]
export function route(id) {
  const [name, finish, sky, w, f, u, g, h, k, pattern, theme] = layouts[id]
  const family = cups.findIndex(c => c.stages.includes(id))
  const rank = cups[family].stages.indexOf(id)
  const pads = []
  const spacing = 365 - rank * 19 - family * 16
  for (
    let s = id === 0 ? 640 : 235, i = 0;
    s < finish - 125;
    s += spacing + Math.round(40 * Math.sin(i * 3.8 + id)), i++
  ) {
    pads.push([
      s,
      (pattern[i % pattern.length] === 'R' ? 1 : -1) * (i % 3 ? 4 : 3)
    ])
  }
  const center = s =>
    id === 0
      ? s < 400
        ? 0
        : 32 * (1 - Math.cos((s - 400) * f))
      : w * (1 - Math.cos(s * f)) +
        u * Math.sin(s * g) +
        4 * Math.sin(s * 0.008 + id)
  const height = s =>
    h * (1 - Math.cos(k * s)) + (h ? 1.9 * Math.sin(0.018 * s + id) : 0)
  return { id, name, finish, sky, family, rank, theme, pads, center, height }
}
export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10)
}
export function dailyStage(day) {
  return series[
    Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000) % series.length
  ]
}
export const encode = input =>
  String.fromCharCode(
    65 + input.turn + 1 + (input.brake ? 4 : 0) + (input.boost ? 8 : 0)
  )
export function decode(code) {
  const n = code.charCodeAt(0) - 65
  return { turn: (n & 3) - 1, brake: !!(n & 4), boost: !!(n & 8) }
}
