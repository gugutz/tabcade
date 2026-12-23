// node test/clip.mjs out.jpg query startMetres seconds   (EVAL='js' runs before the first look) six consecutive looks at the real loop, every `gap` frames, fixed 60 Hz
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
const [, , out, query, s, adv, gap = 12, count = 6] = process.argv, dir = new URL('../shots/', import.meta.url).pathname, W = +(process.env.W || 1280), H = +(process.env.H || 720);
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: W, height: H } });
p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 800))); p.on('pageerror', e => console.log('PAGEERROR', e.stack));
await p.goto(`file://${process.env.PAGE || dir + '../dist/index.html'}?test&fixed&auto&${query}&s=${s}`); await p.waitForFunction(() => window.__sc && document.querySelector('#load.off'), null, { timeout: 60000 }); await p.evaluate(({ a, e }) => { __sc.advance(a); if (e) (0, eval)(e); }, { a: +adv, e: process.env.EVAL });
const f = []; for (let i = 0; i < +count; i++) { await p.evaluate(n => new Promise(r => { __sc.hold = false; let k = 0; const t = () => ++k > n ? (__sc.hold = true, r()) : requestAnimationFrame(t); requestAnimationFrame(t); }), +gap); const n = `${dir}${out}_${i}.png`; await p.screenshot({ path: n, timeout: 60000 }); f.push(n); }
await b.close(); execFileSync('montage', [...f, '-tile', '2x', '-geometry', '960x540+3+3', '-quality', '88', `${dir}${out}.jpg`]);
