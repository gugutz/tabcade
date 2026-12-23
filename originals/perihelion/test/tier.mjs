// A machine too slow for its tier is told so and gets the next one down on reload; a tier the player chose stays. node test/tier.mjs  (needs a GPU slow in Ultra)
import { chromium } from 'playwright-core'; import assert from 'node:assert';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), url = `file://${process.cwd()}/dist/index.html?god`, ready = () => p.waitForFunction(() => window.__kr && document.querySelector('#load.off'), null, { timeout: 60000 });
await p.goto(url); await ready(); console.log('detected', await p.evaluate(() => __kr.tier));
await p.evaluate(() => localStorage.setItem('kreutz.auto', '"ultra"')); await p.reload(); await ready(); assert.equal(await p.evaluate(() => __kr.tier), 'ultra');
await p.keyboard.press('Space'); await p.waitForFunction(() => localStorage.getItem('kreutz.auto') === '"high"', null, { timeout: 60000 }); console.log(await p.textContent('#radio'));
await p.reload(); await ready(); assert.equal(await p.evaluate(() => __kr.tier), 'high');
await p.evaluate(() => localStorage.setItem('kreutz.q', '"ultra"')); await p.reload(); await ready(); assert.equal(await p.evaluate(() => __kr.tier), 'ultra'); console.log('ok'); await b.close();
