// The published page in both languages, through the site's iframe. node test/site.mjs <origin> [outdir]
import { chromium } from 'playwright-core';
import assert from 'node:assert';
const [, , origin, out] = process.argv;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const [path, w, h, start, paused] of [['/play/loose-jewel', 1440, 900, 'Start the watch', 'Paused'], ['/pt/play/loose-jewel', 1440, 900, 'Dar corda', 'Pausado'], ['/pt/play/loose-jewel', 390, 844, 'Dar corda', 'Pausado']]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, locale: path.startsWith('/pt') ? 'pt-BR' : 'en-US' }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(origin + path); const f = p.frameLocator('.player iframe');
  await f.locator('#load.off').waitFor({ state: 'attached', timeout: 120000 });
  assert.equal(await f.locator('#start').textContent(), start); await p.waitForTimeout(1200);
  const name = `${out}/site-${path.split('/')[1]}-${w}`;
  if (out) await p.screenshot({ path: name + '.png', timeout: 90000 });
  await f.locator('#start').click(); await f.locator('#hud').waitFor(); await p.waitForTimeout(1500);
  if (out) await p.screenshot({ path: name + '-run.png', timeout: 90000 });
  await p.keyboard.press('Escape'); await f.locator('#pause').waitFor(); assert.equal(await f.locator('#pause h2').textContent(), paused);
  if (out) await p.screenshot({ path: name + '-pause.png', timeout: 90000 });
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no sideways scroll');
  console.log(path, w, 'ok', errs); await p.close();
}
await b.close();
