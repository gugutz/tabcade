// node test/shot.mjs <url> <outdir> name:query:advanceSeconds ...   renders frames with the real GPU through headless Chrome
import { chromium } from 'playwright-core';
const [, , url, out, ...jobs] = process.argv, W = +(process.env.W || 1280), H = +(process.env.H || 720);
const seen = new Set(), log = (...a) => { const k = a.slice(1).join(' ').replace(/\d+/g, ''); if (!seen.has(k) && seen.add(k)) console.log(...a); };
const gl = process.env.GL ? ['--use-angle=gl'] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'];
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: true, args: [...gl, '--ignore-gpu-blocklist', '--mute-audio'] });
for (const j of jobs) {
  const [name, query, adv] = j.split(':'), p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) log(name, m.type(), m.text().slice(0, 400)); }); p.on('pageerror', e => console.log(name, 'PAGEERROR', e.stack?.slice(0, 900)));
  await p.goto(`${url}?test&fixed&${query}`); const t0 = Date.now();
  await p.waitForFunction(() => window.__lj && document.querySelector('#load.off'), null, { timeout: 180000 }).catch(() => console.log(name, 'not ready'));
  const ready = Date.now() - t0;
  if (+adv) await p.evaluate(s => { __lj.advance(s); }, +adv);
  if (j.split(':')[3]) await p.evaluate(j.split(':')[3]);
  if (!process.env.MOTION) await p.evaluate(() => { __lj.hold = true; });
  const r = await p.evaluate(() => new Promise(res => { let n = 0; const ts = []; const f = t => { ts.push(t); ++n > 24 ? res({ ms: (ts.at(-1) - ts[4]) / (ts.length - 5), gpu: __lj.renderer.backend.isWebGPUBackend, tier: __lj.tier, calls: __lj.renderer.info.render.drawCalls, tris: __lj.renderer.info.render.triangles, i: __lj.g.i, st: __lj.g.state }) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  await p.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); console.log(name, 'ready', ready, JSON.stringify(r)); await p.close();
}
await b.close();
