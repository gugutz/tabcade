// Real keyboard, real build: title -> run -> pause -> finish -> restart. node test/play.mjs <file url>
import { chromium } from 'playwright-core';
import assert from 'node:assert';
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = [], net = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => /^https?:/.test(r.url()) && net.push(r.url()));
await p.goto(process.argv[2] + '?test&fixed&q=low'); await p.waitForFunction(() => window.__lj && document.querySelector('#load.off'), null, { timeout: 120000 });
await p.keyboard.press('Space'); assert.equal(await p.evaluate(() => __lj.mode), 'run');
await p.waitForFunction(() => __lj.g.t > 0.5); await p.keyboard.press('Escape'); const t0 = await p.evaluate(() => __lj.g.t); await p.waitForTimeout(500);
assert.equal(await p.evaluate(() => __lj.g.t), t0, 'pause freezes the simulation'); await p.keyboard.press('Escape');
await p.exposeFunction('hit', () => p.keyboard.press('Space'));
// the page decides when, the key itself is a trusted event with its natural latency (lead compensates about 1.5 frames)
await p.evaluate(async () => { const { g } = __lj, m = await 0; let last = -1; const loop = () => { const g = __lj.g; if (g.state !== 'run' || __lj.mode !== 'run') return; const w = g.m.wheels[g.i], s = g.s + g.V * 0.028; if (g.t - last > 0.12 && !g.xfer && g.air < 0 && g.dead <= 0) { const nx = w.levers.find(q => q + 0.42 > g.s), d = __lj.exitOffset(w, s); if ((nx !== undefined && s >= nx - g.V * 0.23 && s < nx) || (d >= -0.02 * g.V && d < 0.6)) { last = g.t; hit(); } } requestAnimationFrame(loop); }; loop(); });
await p.waitForFunction(() => __lj.mode === 'end', null, { timeout: 500000 });
const r = await p.evaluate(() => ({ state: __lj.g.state, i: __lj.g.i, t: __lj.g.t, perfects: __lj.g.perfects, goods: __lj.g.goods, crashes: __lj.g.crashes, score: __lj.g.score, tension: __lj.g.tension, title: document.querySelector('#endTitle').textContent, geo: __lj.renderer.info.memory.geometries, tex: __lj.renderer.info.memory.textures }));
console.log(r); await p.waitForTimeout(1500); await p.keyboard.press('Space'); await p.waitForFunction(() => __lj.mode === 'run' && __lj.g.i === 0);
// touch the button never again: the watch must stop by itself once wound, or idle safely
await p.mouse.click(300, 150); await p.waitForTimeout(200);
console.log('restart ok; memory', await p.evaluate(() => [__lj.renderer.info.memory.geometries, __lj.renderer.info.memory.textures]), 'errors', errs, 'network', net);
assert.equal(errs.length, 0); assert.equal(net.length, 0); await b.close(); console.log('ok');
