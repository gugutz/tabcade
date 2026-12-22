import * as THREE from 'three/webgpu';
import './style.css';
import { makeMovement, newRun, step, press, botWants, jewelPos, speedAt, exitOffset, STEP, TOTAL } from './core.js';
import { makeRenderer, makeEnvironment, makePipeline, lens } from './render.js';
import { buildWorld, stageOf, REST_Y, U } from './world.js';
import { sfx, unlock, setMuted, suspend } from './audio.js';

const pt = new URLSearchParams(location.search).get('lang') === 'pt', L = (en, br) => (pt ? br : en), loc = L('en', 'pt-BR');
if (pt) { document.documentElement.lang = 'pt-BR'; document.querySelectorAll('[data-pt]').forEach(e => (e.innerHTML = e.dataset.pt)); document.querySelectorAll('[data-pt-label]').forEach(e => e.setAttribute('aria-label', e.dataset.ptLabel)); }
const $ = id => document.getElementById(id), root = $('game'), q = new URLSearchParams(location.search);
const store = { get(k) { try { return localStorage.getItem('loose-jewel:' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('loose-jewel:' + k, v); } catch { /* private mode */ } } };
const today = new Date().toISOString().slice(0, 10), seed = +(q.get('seed') || today.replaceAll('-', ''));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, damp = (r, dt) => 1 - Math.exp(-r * dt);

let renderer, pipe, scene, camera, world, movement, g, mode = 'load', tier, key, acc = 0, last = 0, now = 0, paused = false, auto = q.has('auto');
let ghost = null, idleD = 0, slow = 1, endT = 0, shake = 0, tickN = 0, scale = 1, balance = 0, raf = 0;
const cam = { p: new THREE.Vector3(), t: new THREE.Vector3(), yaw: 0, dist: 9, pitch: 0.4, init: false };
const light = { env: 1, key: 1 };

boot().catch(e => { console.error(e); $('load').classList.remove('off'); $('load').firstElementChild.textContent = L('This browser could not start the 3D view. Update it or turn on hardware acceleration, then reload.', 'Este navegador não conseguiu abrir o 3D. Atualize o navegador ou ative a aceleração de hardware e recarregue.'); });

async function boot() {
  await document.fonts.load('500 40px Jost').catch(() => {});
  renderer = await makeRenderer($('view'), q.has('webgl'));
  const gpu = !!renderer.backend.isWebGPUBackend, info = renderer.backend.device?.adapterInfo, strong = gpu && /amd|nvidia|ati/i.test(info?.vendor || '') && !/Mobi|Android/i.test(navigator.userAgent);
  tier = q.get('q') || store.get('quality') || (strong ? 'ultra' : gpu && /apple/i.test(info?.vendor || '') ? 'high' : 'low');
  $('tech').textContent = (gpu ? 'WebGPU' : 'WebGL 2') + (info?.vendor ? ', ' + info.vendor : '');
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x050505);
  camera = new THREE.PerspectiveCamera(30, 1, 1, 130);
  const env = await makeEnvironment(renderer); scene.environment = env;
  key = new THREE.DirectionalLight(0xfff0dc, 3); key.castShadow = true; key.shadow.mapSize.set(tier === 'low' ? 1024 : 4096, tier === 'low' ? 1024 : 4096); key.shadow.radius = 3; key.shadow.normalBias = 0.03; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 }); scene.add(key, key.target);
  movement = makeMovement(seed); world = buildWorld(scene, movement, env, today.slice(2).replaceAll('-', '.'));
  g = newRun(movement);
  if (q.has('i')) jumpTo(+q.get('i'));
  resize(); new ResizeObserver(resize).observe(root);
  pipe = makePipeline(renderer, scene, camera, tier);
  buildDial(); $('quality').value = tier; $('sound').checked = store.get('mute') !== '1'; setMuted(!$('sound').checked);
  $('daily').textContent = L('A new movement every day, the same one for everybody. Today: ', 'Um mecanismo novo por dia, igual para todo mundo. Hoje: ') + new Date(today + 'T12:00').toLocaleDateString(loc, { month: 'long', day: 'numeric' }) + bestLine();
  place(1 / 60, true); world.warm(() => pipe.render()); frame(0, true); await renderer.backend.device?.queue?.onSubmittedWorkDone?.();
  setMode('title'); $('load').classList.add('off');
  if (auto) begin();
  renderer.setAnimationLoop(t => frame(t));
  if (q.has('test') || import.meta.env.DEV) window.__lj = { get g() { return g; }, get mode() { return mode; }, get tier() { return tier; }, renderer, world, cam, lens, THREE, scene, camera, advance(s) { for (let t = 0; t < s; t += 1 / 60) logic(1 / 60); place(1 / 60, true); }, exitOffset, begin, jumpTo, set auto(v) { auto = v; }, set hold(v) { hold = v; }, scale: () => scale };
}
let hold = false;
const bestLine = () => { const b = +store.get('best:' + today) || 0; return b ? L(`. Your best: ${b} of 60`, `. Seu recorde: ${b} de 60`) : ''; };
function jumpTo(i, st) { g = newRun(movement); g.i = i; g.s = 2.2; g.V = speedAt(i); g.winding = true; tickN = 0; cam.init = false; }

function setMode(m) {
  mode = m; for (const id of ['title', 'end']) $(id).hidden = id !== m; $('pause').hidden = true; paused = false;
  $('hud').hidden = m !== 'run'; root.classList.toggle('veil', m === 'title' || m === 'end');
  if (m !== 'run') { hint(''); const b = $(m === 'title' ? 'start' : 'again'); if (m === 'title' || m === 'end') b.focus({ preventScroll: true }); } else root.focus({ preventScroll: true });
}
function begin() {
  unlock(); const i = +(q.get('i') || 0); if (i) jumpTo(i); else g = newRun(movement);
  if (mode === 'title') g.D = idleD; ghost = null; slow = 1; endT = 0; tickN = 0; balance = 0; world.jewel.visible = true; world.show(g.i, g.taken);
  world.nodes.forEach(n => n.gems.forEach(m => (m.userData.gone = false)));
  hinted.clear(); setMode('run'); hudAll();
}
function setPause(on) {
  if (mode !== 'run' || g.state !== 'run' || paused === on) return;
  paused = on; $('pause').hidden = !on; root.classList.toggle('veil', on); suspend(on); acc = 0;
  if (on) $('resume').focus({ preventScroll: true }); else root.focus({ preventScroll: true });
}
function act() { if (mode === 'run' && !paused) { unlock(); press(g); drain(); } }

addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') { setPause(!paused); return; }
  if (e.code === 'KeyM') { $('sound').checked = !$('sound').checked; $('sound').onchange(); return; }
  if (!['Space', 'Enter', 'ArrowUp', 'KeyW'].includes(e.code)) return;
  if (mode === 'run' && !paused) { e.preventDefault(); if (!e.repeat) act(); }
  else if (e.code === 'Space' || e.code === 'Enter') { if (e.repeat || e.target.matches?.('select,input,#restart')) return; e.preventDefault(); if (paused) setPause(false); else if (mode === 'title' || (mode === 'end' && endT > 0.6)) begin(); }
});
root.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button,select,label,.panel')) return; if (mode === 'run' && !paused) { e.preventDefault(); act(); } });
root.addEventListener('contextmenu', e => e.preventDefault());
$('start').onclick = begin; $('again').onclick = begin; $('restart').onclick = begin0; $('resume').onclick = () => setPause(false); $('pauseBtn').onclick = () => setPause(true);
function begin0() { suspend(false); begin(); }
$('sound').onchange = () => { setMuted(!$('sound').checked); store.set('mute', $('sound').checked ? '0' : '1'); };
$('quality').onchange = () => { store.set('quality', $('quality').value); tier = $('quality').value; scale = 1; resize(); pipe.dispose?.(); pipe = makePipeline(renderer, scene, camera, tier); };
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); }); addEventListener('blur', () => { if (!q.has('test')) setPause(true); });
// host page hooks: postMessage({ game: 'loose-jewel', cmd: 'pause' | 'resume' })
addEventListener('message', e => { if (e.source === parent && e.data?.game === 'loose-jewel') { if (e.data.cmd === 'pause') setPause(true); if (e.data.cmd === 'resume') setPause(false); } });

function resize() {
  const w = root.clientWidth || 1, h = root.clientHeight || 1, cap = tier === 'ultra' ? 2 : tier === 'high' ? 1.5 : 1.25;
  renderer.setPixelRatio(Math.min(devicePixelRatio, cap) * scale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}

// ---- interface
const NS = 'http://www.w3.org/2000/svg';
function arcPath(r, a0, a1) { const p = a => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`; return `M${p(a0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`; }
function buildDial() {
  const t = $('ticks'), c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 59); t.append(c);
  for (let k = 0; k < 60; k++) { const l = document.createElementNS(NS, 'line'), a = ((k + 1) / 60) * Math.PI * 2 - Math.PI / 2, big = (k + 1) % 5 === 0; l.setAttribute('x1', Math.cos(a) * (big ? 46.5 : 49.5)); l.setAttribute('y1', Math.sin(a) * (big ? 46.5 : 49.5)); l.setAttribute('x2', Math.cos(a) * 55); l.setAttribute('y2', Math.sin(a) * 55); if (big) l.classList.add('big'); t.append(l); }
  $('reserveBg').setAttribute('d', arcPath(38, Math.PI * 0.8, Math.PI * 2.2));
}
let shownCount = -1, shownRes = -1, shownScore = -1;
function hudAll() { shownCount = shownRes = shownScore = -1; hud(); }
function hud() {
  if (g.i !== shownCount) { shownCount = g.i; $('count').textContent = g.i; document.querySelectorAll('#ticks line').forEach((l, k) => l.classList.toggle('on', k < g.i)); }
  const r = Math.round(g.tension * 2); if (r !== shownRes) { shownRes = r; $('reserve').setAttribute('d', arcPath(38, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * Math.max(0.004, g.tension / 100)))); $('reserve').classList.toggle('low', g.tension < 28); }
  if (g.score !== shownScore) { shownScore = g.score; $('score').textContent = g.score.toLocaleString(loc); }
  $('chain').textContent = g.chain > 1 ? L(`${g.chain} perfect in a row`, `${g.chain} perfeitos seguidos`) : '';
}
let hintT = 0; const hinted = new Set();
function hint(text, secs = 4) { $('hint').textContent = text || $('hint').textContent; $('hint').classList.toggle('on', !!text); hintT = secs; }
function hintOnce(id, text, secs) { if (hinted.has(id)) return; hinted.add(id); hint(text, secs); }
const wordV = new THREE.Vector3(); let wordT = 0;
function word(t, color) { $('word').textContent = t; $('word').style.color = color; wordV.copy(world.jewel.position); wordT = 0.75; }

// ---- simulation glue
const P = new THREE.Vector3();
function drain() {
  for (const e of g.events) {
    const st = stageOf(g.i);
    if (e.type === 'leap') { sfx.leap(e.perfect); if (e.perfect) lens.pulse.value = calm ? 0 : 1; word(e.perfect ? L('Perfect', 'Perfeito') : e.late ? L('A touch late', 'Um pouco tarde') : L('A touch early', 'Um pouco cedo'), e.perfect ? '#8dffb9' : '#f6f1e6'); }
    if (e.type === 'land') {
      sfx.land(g.i, e.perfect, g.chain, st); const j = jewelPos(g); world.burst(P.set(j.x, 0.2, j.z), e.perfect ? 16 : 5, e.perfect ? 2.6 : 1.4); U.hot.value = e.perfect ? 1.2 : 0.5;
      if (g.i % 15 === 0 && g.i < TOTAL) { sfx.quarter(g.i / 15); hint(L(['', 'Fifteen seconds', 'Thirty. Lights out', 'Forty-five. Nearly there'], ['', 'Quinze segundos', 'Trinta. Luzes apagadas', 'Quarenta e cinco. Quase lá'])[g.i / 15], 2.6); }
    }
    if (e.type === 'hop') { sfx.hop(); if (e.miss) word(e.miss === 'late' ? L('Too late', 'Tarde demais') : L('Too early', 'Cedo demais'), '#ffb0a6'); }
    if (e.type === 'touch') sfx.touch();
    if (e.type === 'gem') { sfx.gem(e.k, st); const m = world.nodes[e.i].gems[e.k]; world.burst(m.position, 7, 1.8, 0.6); m.visible = false; }
    if (e.type === 'crash') {
      sfx.crash(); const j = jewelPos(g), w = movement.wheels[g.i], a = Math.atan2(j.z - w.z, j.x - w.x), d = w.dir;
      ghost = { v: new THREE.Vector3(Math.sin(a) * d * g.V * 0.45 + (w.x - j.x) * 0.5, 5.5, -Math.cos(a) * d * g.V * 0.45 + (w.z - j.z) * 0.5), p: new THREE.Vector3(j.x, j.y + REST_Y, j.z) }; shake = calm ? 0 : 1; world.burst(ghost.p, 22, 4);
      if (e.stop) hintOnce('tall', L('That one is too tall to hop. Leave the wheel before you reach it.', 'Esse é alto demais para pular. Saia da roda antes de chegar nele.'), 4);
    }
    if (e.type === 'respawn') { ghost = null; }
    if (e.type === 'stopped' || e.type === 'won') { endT = 0; (e.type === 'won' ? sfx.won : sfx.stopped)(); }
  }
  g.events.length = 0;
}
function finish() {
  const won = g.state === 'won', prev = +store.get('best:' + today) || 0, prevT = +store.get('time:' + today) || 0;
  if (g.i > prev) store.set('best:' + today, g.i); if (won && (!prevT || g.t < prevT)) store.set('time:' + today, g.t.toFixed(2));
  $('endTitle').textContent = won ? L('It runs.', 'Funcionou.') : L(`Stopped at ${g.i}`, `Parou em ${g.i}`);
  const tries = g.perfects + g.goods, acc2 = tries ? Math.round((g.perfects / tries) * 100) : 0;
  $('endLead').textContent = won ? (acc2 > 80 && !g.crashes ? L('Sixty seconds, chronometer grade. The watch will outlive us both.', 'Sessenta segundos, precisão de cronômetro. Esse relógio vai durar mais que nós dois.') : L('Sixty seconds, one full minute. The balance swings on its own again.', 'Sessenta segundos, um minuto inteiro. O balanço voltou a oscilar sozinho.'))
    : g.i < 5 ? L('The spring ran down. Press as the jewel crosses the bright notch and every leap winds it further.', 'A corda acabou. Aperte quando o rubi cruzar a marca acesa: cada salto dá mais corda.') : g.crashes > 2 ? L('Every knock lets the spring slip. Watch for blue steel.', 'Cada batida solta a corda. Cuidado com o aço azul.') : L('The spring ran down. Only a perfect leap winds it faster than it unwinds.', 'A corda acabou. Só o salto perfeito dá mais corda do que se gasta.');
  $('stats').innerHTML = [[L('Score', 'Pontos'), g.score.toLocaleString(loc)], [L('Perfect leaps', 'Saltos perfeitos'), `${g.perfects} ${L('of', 'de')} ${tries}`], [L('Longest streak', 'Maior sequência'), g.best], [L('Diamonds', 'Diamantes'), g.gems], ...(won ? [[L('Time', 'Tempo'), g.t.toLocaleString(loc, { maximumFractionDigits: 1 }) + ' s']] : [])].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('endFoot').textContent = g.i > prev && prev ? L(`New best for today, up from ${prev}.`, `Novo recorde de hoje. O anterior era ${prev}.`) : prev ? L(`Best today: ${Math.max(prev, g.i)} of 60`, `Recorde de hoje: ${Math.max(prev, g.i)} de 60`) : '';
  setMode('end');
  if (parent !== window) parent.postMessage({ game: 'loose-jewel', type: 'gameover', seconds: g.i, score: g.score, won }, '*');
}

function logic(dt) {
  now += dt;
  if (mode === 'title') { idleD += dt * 0.5; g.D = idleD; }
  if (mode === 'run' && g.state === 'run') {
    acc += dt; let n = 0;
    while (acc >= STEP && n++ < 12) { acc -= STEP; if (auto && botWants(g)) press(g); step(g); if (g.events.length) drain(); }
    if (n > 12) acc = 0;
    const N = Math.floor(g.D / 1.35); if (N > tickN) { tickN = N; sfx.tick(N, stageOf(g.i)); }
    const w = movement.wheels[g.i], off = exitOffset(w, g.s);
    if (g.i === 0) hintOnce('a', L('Press when the jewel crosses the bright notch', 'Aperte quando o rubi cruzar a marca acesa'), 9); if (g.i === 1 && g.s > 2) hintOnce('b', L('Same again. Dead centre winds the spring.', 'De novo. Bem no centro dá mais corda.'), 3.5);
    if (w.levers.length && g.i < 8 && g.s > 1) hintOnce('lever', L('The same button hops over blue steel', 'O mesmo botão pula o aço azul'), 4);
    if (g.tension < 28) hintOnce('low', L('The spring is running down. Perfect leaps wind it.', 'A corda está acabando. Saltos perfeitos dão mais corda.'), 3);
    void off;
  } else if (mode === 'run' || mode === 'end') {
    endT += dt;
    if (g.state === 'stopped') { slow = Math.max(0, slow - dt * 0.6); g.D += g.V * slow * slow * dt; if (endT > 2.1 && mode === 'run') finish(); }
    if (g.state === 'won') { g.D += g.V * dt * 0.5; balance = Math.sin(endT * 5.2) * 2.1 * Math.min(1, endT / 2.5) * Math.min(1, endT); if (endT > 4.2 && mode === 'run') finish(); }
  }
  if (hintT > 0 && (hintT -= dt) <= 0) hint('');
}

const look = new THREE.Vector3(), prev = new THREE.Vector3(), axis = new THREE.Vector3(), spinQ = new THREE.Quaternion(), A = new THREE.Vector3();
function place(dt, snap = false) {
  const W = movement.wheels, w = W[g.i], n = W[Math.min(TOTAL, g.i + 1)], n2 = W[Math.min(TOTAL, g.i + 2)], j = jewelPos(g), J = world.jewel, st = stageOf(g.i), won = g.state === 'won';
  // jewel
  prev.copy(J.position);
  if (ghost) { ghost.v.y -= 20 * dt; ghost.p.addScaledVector(ghost.v, dt); if (ghost.p.y < -1.7) { ghost.p.y = -1.7; ghost.v.y *= -0.4; ghost.v.x *= 0.7; ghost.v.z *= 0.7; } J.position.copy(ghost.p); }
  else if (won) { const k = clamp(endT / 1.8, 0, 1), e = k * k * (3 - 2 * k); J.position.set(lerp(j.x, w.x, e), REST_Y + Math.sin(k * Math.PI) * 1.8 + 0.3 * e, lerp(j.z, w.z, e)); }
  else J.position.set(j.x, REST_Y + j.y, j.z);
  A.copy(J.position).sub(prev); const mv = A.length(); if (mv > 1e-4 && mv < 1.5) { axis.set(A.z, 0, -A.x).normalize(); if (axis.lengthSq() > 0.5) { spinQ.setFromAxisAngle(axis, mv / 0.36 * 0.6); J.quaternion.premultiply(spinQ); } }
  U.hot.value *= Math.exp(-dt * 3.5); lens.pulse.value *= Math.exp(-dt * 9);
  world.glow.position.copy(J.position).y += 0.5;
  // light: studio, evening, lights out, golden
  const dark = st === 2 && !won, dim = g.state === 'stopped' ? 0.35 : 1, k = snap ? 1 : damp(1.8, dt);
  light.env = lerp(light.env, (dark ? 0.12 : st === 1 ? 0.8 : 0.95) * dim, k); light.key = lerp(light.key, (dark ? 0.3 : st === 3 ? 1.7 : 1.35) * dim, k);
  scene.environmentIntensity = light.env; U.env.value = light.env; key.intensity = light.key; world.glow.intensity = (dark ? 6 : 2.6) * (1 + U.hot.value); U.lume.value = lerp(U.lume.value, dark ? 1.35 : 0.95, k);
  key.color.set(dark ? 0x86a8ff : st === 3 ? 0xffd9a0 : st === 1 ? 0xffe4d0 : 0xfff2e2);
  // camera
  const tall = clamp(1.5 / camera.aspect, 1, 2), head = Math.atan2(n2.x - w.x, -(n2.z - w.z));
  let T = look, dist, pitch, yaw, rate = 2.6;
  if (mode === 'title' || mode === 'load') { T.set(J.position.x * 0.75 + w.x * 0.25 - (camera.aspect > 1 ? 1.5 : 0), 0.1, J.position.z - 0.4 + (camera.aspect < 1 ? 2.6 : 0)); dist = 11.5 * Math.sqrt(tall); pitch = 0.46; yaw = 0.35 + Math.sin(now * 0.12) * 0.22; }
  else if (won) { const u = clamp((endT - 1.2) / 5, 0, 1); T.set(w.x - (mode === 'end' && camera.aspect > 1 ? 4 : 0), 0, w.z); dist = lerp(13, 30, u) * Math.sqrt(tall); pitch = lerp(0.6, 0.95, u); yaw = head * 0.4 + endT * 0.03; rate = 1.4; }
  else if (g.state === 'stopped') { T.set(J.position.x - (mode === 'end' && camera.aspect > 1 ? 2 : 0), 0.2, J.position.z); dist = 9.5 * tall; pitch = 0.42; yaw = head * 0.5 + 0.3; rate = 1.2; }
  else { T.set(j.x * 0.3 + w.x * 0.4 + n.x * 0.3, 0, j.z * 0.3 + w.z * 0.42 + n.z * 0.28 + 0.6); dist = 22 * Math.pow(tall, 0.75); pitch = 0.87; yaw = head * 0.45; }
  if (snap || !cam.init) { cam.t.copy(T); Object.assign(cam, { yaw, dist, pitch, init: true }); }
  const c = damp(rate, dt), c2 = damp(rate * 0.6, dt); cam.t.lerp(T, c); cam.yaw = lerp(cam.yaw, yaw, c2); cam.dist = lerp(cam.dist, dist, c2); cam.pitch = lerp(cam.pitch, pitch, c2);
  shake = Math.max(0, shake - dt * 2.6); const s = shake * shake * 0.35;
  camera.position.set(cam.t.x - Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist + Math.sin(now * 71) * s, Math.sin(cam.pitch) * cam.dist + Math.sin(now * 83) * s, cam.t.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
  camera.lookAt(cam.t.x + Math.sin(now * 67) * s, 0, cam.t.z);
  A.copy(J.position).sub(camera.position); lens.focus.value = A.dot(camera.getWorldDirection(axis));
  const close = clamp((18 - cam.dist) / 9, 0, 1); lens.range.value = lerp(15, 5.5, close); lens.bokeh.value = lerp(2.2, 4.5, close);
  key.target.position.set(cam.t.x, 0, cam.t.z - 2); key.position.set(cam.t.x - 13, 24, cam.t.z - 15);
  world.update(g, dt, now, balance);
  sfx.state(mode === 'run' && g.state === 'run' && g.air < 0 && !g.xfer && g.dead <= 0, g.V, st, mode === 'run');
  if (wordT > 0) { wordT -= dt; A.copy(wordV).project(camera); $('word').style.transform = `translate(${((A.x + 1) / 2) * root.clientWidth + 26}px, ${((1 - A.y) / 2) * root.clientHeight - 46 - (0.75 - wordT) * 40}px)`; $('word').style.opacity = clamp(wordT * 3, 0, 1); }
  if (mode === 'run') hud();
}

let slowN = 0, avg = 12, warm = 0;
function frame(t, first) {
  const raw = (t - last) / 1000; last = t; const dt = first || q.has('fixed') ? 1 / 60 : clamp(raw, 0, 0.05);
  if (!paused && !hold) { logic(dt); place(dt, first); }
  pipe.render();
  // dynamic resolution, one way with a long memory so it never flickers between sizes
  if (!first && !paused && raw < 0.4 && ++warm > 90 && !q.has('fixed')) { avg = lerp(avg, raw * 1000, 0.05); slowN = avg > 22 ? slowN + 1 : 0; if (slowN > 70 && scale > 0.5) { scale = Math.max(0.5, scale * 0.82); slowN = 0; avg = 14; warm = 0; resize(); } }
}
