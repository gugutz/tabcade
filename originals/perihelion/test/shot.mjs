// node test/shot.mjs <url> <outdir> name:query:advanceSeconds ...   renders frames with the real GPU through headless Chrome
import { chromium } from 'playwright-core';
import { rmSync } from 'node:fs';
const [, , url, out, ...jobs] = process.argv, W = +(process.env.W || 1280), H = +(process.env.H || 720);
const seen = new Set(), log = (...a) => { const k = a.slice(1).join(' ').replace(/\d+/g, ''); if (!seen.has(k) && seen.add(k)) console.log(...a); };
const gl = process.env.GL ? ['--use-angle=gl'] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan'];
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome-stable', headless: true, args: [...gl, '--ignore-gpu-blocklist', '--mute-audio'] });
for (const j of jobs) {
  const [name, query, adv] = j.split(':'); rmSync(`${out}/${name}.png`, { force: true }); const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) log(name, m.type(), m.text().slice(0, 1500)); }); p.on('pageerror', e => console.log(name, 'PAGEERROR', e.stack?.slice(0, 900)));
  await p.goto(`${url}?test&fixed&${query}`); const t0 = Date.now();
  await p.waitForFunction(() => window.__kr && document.querySelector('#load.off') || document.querySelector('#err').textContent, null, { timeout: 60000 }).catch(() => console.log(name, 'not ready'));
  if (await p.evaluate(() => !document.querySelector('#load.off'))) { console.log(name, 'BOOT FAILED'); await p.close(); process.exitCode = 1; continue; }
  const ready = Date.now() - t0;
  if (+adv) await p.evaluate(s => { __kr.advance(s); }, +adv);
  if (j.split(':')[3]) await p.evaluate(j.split(':')[3]);
  if (!process.env.MOTION) await p.evaluate(() => { __kr.hold = __kr.live = true; });
  const r = await p.evaluate(() => new Promise(res => { let n = 0; const ts = []; const f = t => { ts.push(t); ++n > 24 ? res({ ms: (ts.at(-1) - ts[4]) / (ts.length - 5), gpu: __kr.renderer.backend.isWebGPUBackend, tier: __kr.tier, calls: __kr.renderer.info.render.drawCalls, tris: __kr.renderer.info.render.triangles, s: __kr.g.s | 0, heat: +__kr.g.heat.toFixed(2), exp: +__kr.g.exp.toFixed(2), st: __kr.g.state }) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  await p.screenshot({ path: `${out}/${name}.png`, timeout: 120000 }); console.log(name, 'ready', ready, JSON.stringify(r)); await p.close();
}
await b.close();
