// The published page in both languages, through the site's iframe. node test/site.mjs <origin> [outdir]
import { chromium } from 'playwright-core'; import assert from 'node:assert';
const [, , origin, out] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const [path, w, h, mobile] of [['/play/kreutz-run', 1440, 900], ['/pt/play/kreutz-run', 390, 844, true]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: !!mobile, isMobile: !!mobile }), errs = [], bad = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('response', r => r.status() >= 400 && r.url().startsWith(origin) && bad.push(r.url()));
  const t0 = Date.now(); await p.goto(origin + path); const f = p.frameLocator('.player iframe');
  await f.locator('#load.off').waitFor({ state: 'attached', timeout: 120000 }); const ready = Date.now() - t0; assert.equal(await p.evaluate(() => scrollY), 0, 'the game must not scroll the page');
  const name = `${out}/site-${w}`, shot = async n => out && await p.screenshot({ path: name + n + '.png', timeout: 90000 }), fr = p.frames().find(x => x.url().includes('/arcade/kreutz-run'));
  await shot(''); await f.locator('#go')[mobile ? 'tap' : 'click'](); await fr.waitForFunction(() => __kr.mode === 'run' && __kr.g.s > 60, null, { timeout: 60000 });
  if (!mobile) { await p.keyboard.down('KeyD'); await fr.waitForFunction(() => __kr.g.x > 3, null, { timeout: 30000 }); await p.keyboard.up('KeyD'); }
  await shot('-run'); const s = await fr.evaluate(() => ({ tier: __kr.tier, scale: __kr.scale }));
  if (mobile) await f.locator('#pauseBtn').tap(); else await p.keyboard.press('Escape'); await fr.waitForFunction(() => __kr.mode === 'pause'); await shot('-pause');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll');
  console.log(path, w, 'ok, ready', ready, JSON.stringify(s), errs, bad); assert.equal(errs.length + bad.length, 0); await p.close();
}
await b.close();
