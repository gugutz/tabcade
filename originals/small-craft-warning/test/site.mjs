// node test/site.mjs <origin> [outdir]   the game inside its page, in English on a computer and in Portuguese on a phone
import { chromium } from 'playwright-core'; import assert from 'node:assert';
const [, , origin, out] = process.argv, b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const [path, w, h, mobile] of [['/play/small-craft-warning', 1440, 900], ['/pt/play/small-craft-warning', 844, 390, true]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!mobile, isMobile: !!mobile, locale: mobile ? 'pt-BR' : 'en-US' }), errs = [], bad = [], shot = async n => out && await p.screenshot({ path: `${out}/site-${w}-${n}.png`, timeout: 90000 });
  p.on('pageerror', e => errs.push(e.message)); p.on('response', r => r.status() >= 400 && r.url().startsWith(origin) && bad.push(r.url()));
  await p.goto(origin + path); assert.equal(new URL(p.url()).pathname, path); await shot('page'); const start = p.locator('[data-start]'), f = p.frameLocator('.stage iframe'); if (await start.isVisible()) await start[mobile ? 'tap' : 'click']();
  await f.locator('#load.off').waitFor({ state: 'attached', timeout: 120000 }); await shot('title'); const fr = p.frames().find(x => x.url().includes('/arcade/small-craft-warning')); await f.locator('#go')[mobile ? 'tap' : 'click']();
  await fr.waitForFunction(() => __sc.mode === 'run' && __sc.g.clock > 3, null, { timeout: 90000 }); if (!mobile) { await p.keyboard.down('KeyD'); await fr.waitForFunction(() => __sc.g.me.st > 0.5, null, { timeout: 30000 }); await p.keyboard.up('KeyD'); }
  await shot('run'); if (mobile) await f.locator('#pauseBtn').tap(); else await p.keyboard.press('Escape'); await fr.waitForFunction(() => __sc.mode === 'pause'); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll');
  console.log(path, w, 'ok', await fr.evaluate(() => __sc.tier), errs, bad); assert.equal(errs.length + bad.length, 0); await p.close();
}
await b.close();
