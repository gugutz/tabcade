import {
  cups,
  cars as models,
  series,
  dayKey,
  dailyStage,
  encode
} from './tracks.js'
import { career, save, lineup, record } from './championship.js'
import { ranking } from './board.js'
import { soundtrack } from './music.js'
import { velocityPass, engine } from './velocity.js'
import * as T from 'three'
import { world, disposeWorld } from './world.js'
import { car, lightStudio, configure, tireMist } from './vehicle.js'
import { newRace, step, place, courses, deadline, fork, gate } from './race.js'
const $ = s => document.querySelector(s)
const pt = new URLSearchParams(location.search).get('lang') === 'pt'
document.documentElement.lang = pt ? 'pt' : 'en'
const tr = (en, br) => (pt ? br : en)
const canvas = $('canvas'),
  play = $('#play'),
  section = $('section')
let renderer
try {
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance'
  })
} catch (e) {
  $('#desc').textContent = tr('WebGL 2 required', 'Requer WebGL 2')
  play.hidden = true
  throw e
}
const render = velocityPass(renderer)
const camera = new T.PerspectiveCamera(60, 1, 0.12, 370)
const vehicles = new T.Group()
const player = car(vehicles, 0xff7400, true),
  cars = [0x0867ff, 0x9aff17, 0xff1475].map(c => car(vehicles, c))
const sparks = new T.BufferGeometry()
const streaks = new T.BufferAttribute(new Float32Array(216), 3)
sparks.setAttribute('position', streaks)
const flash = new T.LineSegments(
  sparks,
  new T.LineBasicMaterial({
    color: 0xffb330,
    transparent: true,
    blending: T.AdditiveBlending
  })
)
flash.frustumCulled = false
player.add(flash)
const mist = tireMist(player)
let course, scene, updateWorld
function loadStage(id) {
  if (course?.id !== id) {
    const env = scene?.environment
    if (scene) {
      scene.remove(vehicles)
      disposeWorld(scene)
    }
    course = courses[id]
    scene = new T.Scene()
    if (!env) lightStudio(scene, renderer)
    else scene.environment = env
    updateWorld = world(scene, course)
    scene.add(vehicles)
  }
  race = newRace(id)
  t = 0
  thrust = 0
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const mobile = () => matchMedia('(pointer:coarse),(max-width:740px)').matches
function resize() {
  camera.aspect = innerWidth / innerHeight
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      2,
      Math.sqrt(8294400 / (innerWidth * innerHeight))
    )
  )
  renderer.setSize(innerWidth, innerHeight, false)
  camera.updateProjectionMatrix()
  if (mode === 'pause' || mode === 'done') draw()
  if (play.disabled === false) $('#keys').textContent = hint()
}
addEventListener('resize', resize)
let mode = 'ready',
  race = newRace(),
  last = 0,
  acc = 0,
  t = 0,
  ctx,
  motor,
  thrust = 0,
  music
const keys = new Set()
resize()
function audio() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    motor = engine(ctx)
    music = soundtrack(ctx)
  }
  ctx.resume()
}
function volume() {
  motor?.volume(mode === 'race' && profile.effects)
  music?.(mode === 'race' && profile.music, course.family)
}
function clock(v) {
  const ticks = Math.round(v * 100)
  return (
    String(Math.floor(ticks / 6000)).padStart(2, '0') +
    ':' +
    ((ticks % 6000) / 100).toFixed(2).padStart(5, '0')
  )
}
const names = [tr('YOU', 'VOCÊ'), 'COBALT', 'LIME', 'ROSE']
const levels = pt ? ['Iniciante', 'Esporte', 'Pro'] : ['Rookie', 'Sport', 'Pro']
const profile = career()
let run,
  result,
  proof = '',
  preview = profile.car,
  menu = 'home',
  pending = false
const dist = s => (s / 1000).toFixed(2).replace('.', pt ? ',' : '.') + ' km'
const tag = () => cups[course.family].name.toUpperCase()
const touchLabel = tr(
  'Steer + brake to drift  ·  Hold N₂O for boost',
  'Vire e freie para derrapar  ·  Segure N₂O para turbo'
)
const hint = () =>
  mobile()
    ? touchLabel
    : tr(
        '← → Steer   ·   ↓ + turn Drift   ·   Space Nitro   ·   Esc Pause',
        '← → Virar   ·   ↓ + virar Drift   ·   Espaço Nitro   ·   Esc Pausa'
      )
const label = (id, en, br) => ($(id).textContent = tr(en, br))
label('#cup', 'Cup', 'Copa')
label('#daily', 'Daily', 'Diário')
label('#endless', 'Endless', 'Infinito')
label('#garage', 'Garage', 'Garagem')
label('#back', 'Menu', 'Menu')
label('#close', 'Back', 'Voltar')
label('#how', 'Guide', 'Guia')
label('#pause', 'Ⅱ', 'Ⅱ')
label('#race-again', 'Restart', 'Reiniciar')
$('#sound').ariaLabel = tr('Game effects', 'Efeitos')
$('#music').ariaLabel = tr('Music', 'Música')
$('#pause').ariaLabel = tr('Pause', 'Pausar')
const bestTime = () => profile.best[course.id + '-' + profile.level]
function audioButtons() {
  for (const el of document.querySelectorAll('[data-audio]')) {
    const music = el.dataset.audio === 'music'
    const enabled = profile[el.dataset.audio]
    el.setAttribute('aria-pressed', String(enabled))
    el.textContent = (music ? '♫' : 'FX') + (enabled ? '' : ' ×')
    el.title = music ? tr('Music', 'Música') : tr('Effects', 'Efeitos')
  }
  volume()
}
for (const el of document.querySelectorAll('[data-audio]'))
  el.onclick = () => {
    const key = el.dataset.audio
    profile[key] = !profile[key]
    save(profile)
    audioButtons()
  }
function loading(fn) {
  if (pending) return
  pending = true
  $('#loading').hidden = false
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      try {
        fn()
      } finally {
        pending = false
        $('#loading').hidden = true
      }
    })
  )
}
function choose(id) {
  menu = 'home'
  loading(() => {
    loadStage(id)
    profile.stage = id
    save(profile)
    preview = profile.car
    configure(player, models[preview], preview)
    screen('ready')
    draw()
  })
}
function showMenu(which) {
  menu = which
  $('#home').hidden = which !== 'home'
  $('#drawer').hidden = which === 'home'
  const pane = $('#choices')
  pane.replaceChildren()
  const add = (text, action, selected = false) => {
    const b = document.createElement('button')
    b.textContent = text
    if (selected) b.className = 'active'
    b.onclick = action
    pane.append(b)
    return b
  }
  $('#panelText').textContent = ''
  $('#close').hidden = which === 'home'
  $('#drawer').scrollTop = 0
  if (which === 'home') return
  if (which === 'tracks' || which === 'cups') {
    $('#panelTitle').textContent =
      which === 'tracks'
        ? tr('Choose track', 'Pistas')
        : tr('Cup series', 'Copas')
    for (const [i, cup] of cups.entries()) {
      const rank = profile.trophies[i + '-' + profile.level]
      const b = add(cup.name + (rank ? '  #' + rank : ''), () =>
        launch('cup', cup.stages[0])
      )
      b.className = 'cupName'
      if (which === 'tracks') {
        b.disabled = true
        for (const id of cup.stages)
          add(courses[id].name, () => choose(id), id === course.id)
      } else {
        const list = document.createElement('small')
        list.textContent = cup.stages
          .map(id => courses[id].name)
          .join('   /   ')
        b.append(list)
      }
    }
    if (which === 'cups')
      $('#panelText').textContent =
        levels[profile.level] +
        '   ·   ' +
        tr(
          '4 races   ·   10 / 6 / 4 / 2 points',
          '4 corridas   ·   10 / 6 / 4 / 2 pontos'
        )
  } else if (which === 'garage') {
    const model = models[preview]
    const locked = model.cost > profile.xp
    configure(player, model, preview)
    $('#panelTitle').textContent = model.name + '   ·   ' + (preview + 1) + '/9'
    $('#panelText').textContent =
      tr('Cruise', 'Cruzeiro') +
      ' ' +
      Math.round(model.speed * 3.6) +
      ' km/h   ·   N₂O ' +
      Math.round(model.nitro * 3.6) +
      ' km/h\n' +
      tr('Handling', 'Direção') +
      ' ' +
      model.handling +
      '/19   ·   ' +
      tr('Refill', 'Recarga') +
      ' ' +
      model.refill +
      's\n' +
      profile.xp +
      ' XP'
    const next = models.find(item => item.cost > profile.xp)
    if (next)
      $('#panelText').textContent +=
        '   ·   ' + next.name + ' +' + (next.cost - profile.xp) + ' XP'
    for (const [i, item] of models.entries()) {
      const b = add(
        item.name,
        () => {
          preview = i
          showMenu('garage')
        },
        preview === i
      )
      b.style.setProperty(
        '--paint',
        '#' + item.color.toString(16).padStart(6, '0')
      )
      b.classList.add('paint')
      b.setAttribute('aria-label', item.name)
    }
    const b = add(
      locked
        ? model.cost + ' XP'
        : preview === profile.car
          ? tr('Equipped', 'Em uso')
          : tr('Equip', 'Equipar'),
      () => {
        if (locked) return
        profile.car = preview
        save(profile)
        screen('ready')
      }
    )
    b.classList.add('equip')
    b.disabled = locked
  } else if (which === 'guide') {
    $('#panelTitle').textContent = tr('Race guide', 'Guia de corrida')
    $('#panelText').textContent = tr(
      'Auto throttle. Use ← → or A/D. Brake with ↓ or S. Hold brake while turning, then release to exit the drift faster.\n\nHold Space for nitro. Drift through a bend or follow a rival to refill faster. Green arrows give a boost. Red crosses slow you down.\n\nFinish races for XP and new cars. In Endless, you have three shields. Avoid walls, rivals and red gates. Esc pauses.',
      'Aceleração automática. Vire com ← → ou A/D e freie com ↓ ou S. Freie enquanto vira e solte para sair do drift mais rápido.\n\nSegure Espaço para o nitro. Derrape nas curvas ou siga no vácuo para recarregar. As setas verdes dão impulso. Os X vermelhos reduzem a velocidade.\n\nComplete corridas para ganhar XP e carros. No Infinito, proteja os três escudos evitando batidas e portais vermelhos. Esc pausa.'
    )
  } else if (which === 'daily') {
    const id = dailyStage(dayKey())
    $('#panelTitle').textContent = courses[id].name
    $('#panelText').textContent =
      dayKey() +
      ' UTC   ·   Tempest   ·   ' +
      levels[1] +
      '\n' +
      tr(
        'Same car and track for every driver.',
        'Todos correm com o mesmo carro e pista.'
      )
    add(tr('Race today', 'Correr hoje'), () => launch('daily', id)).className =
      'active'
    const board = document.createElement('div')
    pane.append(board)
    showScores(board)
  }
}
async function showScores(el, payload) {
  el.textContent = tr('Loading times…', 'Buscando tempos…')
  try {
    const data = await ranking(payload)
    if (!data) {
      const best = profile.best['daily-' + dayKey()]
      el.textContent =
        tr('Online standings on Tabcade', 'Ranking online no Tabcade') +
        (best ? '\n' + tr('Personal best ', 'Recorde ') + clock(best) : '')
    } else {
      el.textContent =
        (data.rank
          ? tr('Your place ', 'Posição ') + '#' + data.rank + '\n'
          : '') +
        (data.rows.length
          ? data.rows
              .map(
                r =>
                  data.rows.findIndex(other => other.ticks === r.ticks) +
                  1 +
                  '  ' +
                  r.driver +
                  '   ' +
                  clock(r.ticks / 120)
              )
              .join('\n')
          : tr('No times today yet.', 'Sem tempos hoje.'))
    }
  } catch {
    el.textContent = tr(
      'Standings unavailable. Your time stays on this device.',
      'Ranking indisponível. O tempo fica neste aparelho.'
    )
  }
}
function screen(next) {
  mode = next
  keys.clear()
  acc = 0
  last = 0
  volume()
  section.hidden = mode === 'race'
  $('#hud').hidden = !section.hidden
  const paused = mode === 'pause',
    done = mode === 'done',
    ready = mode === 'ready'
  if (mode === 'race') {
    document.activeElement?.blur()
    return
  }
  section.classList.toggle('results', !ready)
  $('#utility').hidden = !ready
  $('#result').hidden = ready
  $('#result').scrollTop = 0
  $('#race-again').hidden = !paused
  $('#submit').hidden = true
  $('#board').hidden = true
  $('#keys').textContent = hint()
  if (ready) {
    showMenu('home')
    $('#brand').textContent = 'TABCADE   /   ORIGINALS'
    $('h1').innerHTML = 'TIDAL <em>RUSH</em>'
    $('#track').textContent = course.name + '  ›'
    $('#desc').textContent =
      tag() +
      '   /   ' +
      dist(course.finish) +
      (bestTime() ? '   /   ' + clock(bestTime()) : '')
    $('#difficulty').textContent = levels[profile.level] + '  ▾'
    $('#garage').textContent =
      models[profile.car].name + '   /   ' + tr('Garage', 'Garagem')
    $('#xp').textContent = profile.xp + ' XP'
    label('#play', 'Race  ▶', 'Correr  ▶')
    return
  }
  $('#home').hidden = true
  $('#drawer').hidden = true
  const cup = run.type === 'cup'
  $('#brand').textContent =
    (cup ? tag() + '  ' + (run.index + 1) + '/4   ·   ' : '') +
    course.name.toUpperCase()
  $('#table').hidden = !cup || paused
  if (paused) {
    $('h1').textContent = tr('PAUSED', 'PAUSA')
    $('#summary').textContent = hint()
    label('#advance', 'Resume', 'Continuar')
    return
  }
  if (done) {
    result = record(run, race, course, profile)
    const persisted = save(profile)
    const { position, distance, final, reward, best, unlocked, standings } =
      result
    $('h1').innerHTML = race.endless
      ? dist(distance)
      : '#' + (position + 1) + ' <em>' + clock(race.time) + '</em>'
    $('#table').textContent = standings
      .map(id => names[id] + ' ' + run.scores[id])
      .join('   ·   ')
    $('#summary').textContent =
      (cup && final
        ? tr('Cup winner  ', 'Campeão  ') + names[standings[0]] + '   ·   '
        : '') +
      (best
        ? tr('New best', 'Novo recorde')
        : tr('Best ', 'Recorde ') +
          (race.endless ? dist(result.record) : clock(result.record))) +
      '   ·   +' +
      reward +
      ' XP' +
      (unlocked.length
        ? '\n' +
          tr('Unlocked  ', 'Desbloqueado  ') +
          unlocked.map(m => m.name).join(', ')
        : '') +
      (persisted
        ? ''
        : '\n' + tr('Save unavailable', 'Sem acesso ao armazenamento'))
    $('#advance').textContent = cup
      ? final
        ? tr('New cup', 'Nova copa')
        : tr('Next race', 'Próxima')
      : tr('Retry', 'Repetir')
    if (
      run.type === 'daily' &&
      location.protocol !== 'file:' &&
      proof.length <= 28800
    ) {
      $('#submit').hidden = false
      label('#submit', 'Submit to leaderboard', 'Enviar ao ranking')
      $('#summary').textContent +=
        '\n' +
        tr(
          'Submit to share your inputs for verification. Only an alias and time are saved.',
          'Envie os comandos para validar a corrida. Só guardamos apelido e tempo.'
        )
    }
  }
}
function launch(type, id) {
  run = lineup(type, id, profile, courses[id])
  begin()
}
function begin() {
  audio()
  const id = run.list[run.index]
  const start = () => {
    if (course.id !== id) loadStage(id)
    configure(player, models[run.car], run.car)
    race = newRace(id, run.level, run.car, run.type === 'endless')
    proof = ''
    t = 0
    thrust = 0
    screen('race')
    hud()
  }
  if (id !== course.id) loading(start)
  else start()
}
function advance() {
  if (mode === 'pause') {
    audio()
    screen('race')
    return
  }
  if (run.type === 'cup') {
    if (result.final) {
      run.index = 0
      run.scores.fill(0)
    } else run.index++
  } else if (run.type === 'daily' && dayKey() !== run.day) {
    launch('daily', dailyStage(dayKey()))
    return
  }
  begin()
}
$('#submit').onclick = () => {
  $('#submit').hidden = true
  $('#board').hidden = false
  showScores($('#board'), { day: run.day, proof })
}
play.onclick = () => launch('single', course.id)
$('#cup').onclick = () => showMenu('cups')
$('#daily').onclick = () => showMenu('daily')
$('#endless').onclick = () => launch('endless', course.id)
$('#garage').onclick = () => showMenu('garage')
$('#track').onclick = () => showMenu('tracks')
$('#how').onclick = () => showMenu('guide')
$('#difficulty').onclick = () => {
  profile.level = (profile.level + 1) % 3
  save(profile)
  screen('ready')
}
$('#close').onclick = () => {
  preview = profile.car
  configure(player, models[preview], preview)
  screen('ready')
}
$('#back').onclick = () => choose(profile.stage)
$('#race-again').onclick = begin
$('#advance').onclick = advance
$('#pause').onclick = () => screen('pause')
addEventListener('keydown', e => {
  if (
    mode === 'race' &&
    ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'Space'].includes(e.code)
  )
    e.preventDefault()
  if (e.repeat || pending) return
  if (e.code === 'Escape') {
    e.stopPropagation()
    if (mode === 'race') screen('pause')
    else if (mode === 'pause') advance()
    else if (mode === 'ready' && menu !== 'home') $('#close').click()
    else if (mode === 'done') $('#back').click()
    return
  }
  if (
    mode === 'ready' &&
    menu === 'home' &&
    ['ArrowLeft', 'ArrowRight'].includes(e.code)
  ) {
    e.preventDefault()
    choose(
      series[
        (series.indexOf(course.id) + (e.code === 'ArrowRight' ? 1 : 11)) % 12
      ]
    )
    return
  }
  if (e.code === 'Enter' && mode !== 'race' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    if (mode === 'ready' && menu === 'home') play.click()
    else if (mode !== 'ready') advance()
    return
  }
  if (mode !== 'race') return
  keys.add(e.code)
})
addEventListener('keyup', e => keys.delete(e.code))
for (const b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = e => {
    b.setPointerCapture(e.pointerId)
    keys.add(b.dataset.key)
  }
  b.onpointerup =
    b.onpointercancel =
    b.onlostpointercapture =
      () => keys.delete(b.dataset.key)
}
function blur() {
  if (mode === 'race') screen('pause')
}
addEventListener('blur', blur)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) blur()
})
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault()
  blur()
  $('#desc').textContent = tr(
    'Graphics interrupted. Reload to retry.',
    'Recarregue para tentar de novo.'
  )
  play.hidden = true
})
canvas.addEventListener('webglcontextrestored', () => location.reload())
function pose(obj, s, x, dx, boost) {
  const { height, trackX } = course
  const side = Math.sign(x)
  const yaw = -Math.atan((trackX(s + 1, x) - trackX(s - 1, x)) / 2)
  const pitch = Math.atan((height(s + 1, side) - height(s - 1, side)) / 2)
  obj.position.set(trackX(s, x), height(s, side) + 0.022, -s)
  obj.rotation.set(pitch, yaw - dx * 0.016, -dx * 0.004, 'YXZ')
  for (const jet of obj.userData.jets) {
    jet.visible = boost
    jet.scale.z = 0.85 + 0.15 * Math.sin(t * 73) + 0.12 * Math.sin(t * 46)
  }
  return yaw
}
function hud() {
  const next = course.pads.find(([s]) => s > race.s && s - race.s < 129)
  const { finish } = course
  $('#place').textContent = race.endless
    ? '◆'.repeat(Math.max(0, race.lives))
    : place(race) + ' / 4'
  $('#stage').textContent = race.endless
    ? dist(race.laps * finish + race.s)
    : course.name +
      '   ·   ' +
      Math.min(100, Math.floor((race.s / finish) * 100)) +
      '%'
  $('#clock').textContent = clock(race.time)
  $('#speed span').textContent = Math.round(race.v * 3.6)
  $('#tank div').style.width = race.fuel * 100 + '%'
  $('#progress div').style.width = (race.s / finish) * 100 + '%'
  $('#message').textContent =
    race.ttl > 0
      ? race.notice === 'brake'
        ? tr('SLOW ZONE', 'ZONA LENTA')
        : race.notice === 'pad'
          ? tr('BOOST  +30%', 'TURBO  +30%')
          : race.notice === 'clear'
            ? tr('SURGE!', 'TURBO!')
            : tr('WASHED OUT', 'ONDA!')
      : course.id === 0 && race.s < fork
        ? tr(
            '↖ BRIDGE     /     SURF + N₂O ↗',
            '↖ PONTE     /     ONDA + N₂O ↗'
          )
        : race.side === 1 && race.s < gate
          ? tr('WAVE IN ', 'ONDA EM ') +
            Math.max(0, deadline - race.time).toFixed(1) +
            's'
          : next
            ? (next[1] < 0 ? '◀  ' : '') +
              tr('BOOST', 'TURBO') +
              '  ' +
              Math.ceil(next[0] - race.s) +
              ' m' +
              (next[1] > 0 ? '  ▶' : '')
            : race.draft
              ? tr('SLIPSTREAM', 'VÁCUO')
              : race.time < 2.4
                ? course.name.toUpperCase()
                : ''
  if (race.drifting && !next)
    $('#message').textContent =
      Math.abs(course.turn(race.s)) > 0.0014 ? 'DRIFT  + N₂O' : 'DRIFT'
  music?.(profile.music, course.family)
  motor?.drive(race.v, race.boost, race.hit > 0)
  $('#nitro').textContent = race.cooling
    ? tr('CHARGING', 'RECARGA')
    : race.boost
      ? 'N₂O  »»'
      : race.fuel === 1
        ? 'N₂O  MAX'
        : race.rechargeDelay > 0
          ? 'N₂O'
          : 'N₂O  +'
  $('#tank div').style.background = race.cooling
    ? '#ffb530'
    : race.boost
      ? '#bcffff'
      : '#5affd4'
}
function draw(dt = 0) {
  const { trackX, height } = course
  const intro = mode === 'ready'
  const { s, x, dx, boost } = intro
    ? { s: [161, 115, 80][course.id] ?? 110, x: 0, dx: 0, boost: true }
    : race
  const yaw = pose(player, s, x, dx, boost || race.charge > 0)
  if (race.drifting) player.rotateY(-dx * 0.017)
  mist(
    t,
    reduced || intro
      ? 0
      : race.drifting
        ? 1
        : course.theme === 'rain'
          ? 0.4
          : 0.07
  )
  flash.visible = race.impact > 0 && !reduced
  if (flash.visible) {
    const elapsed = 0.32 - race.impact
    flash.material.opacity = race.impact / 0.32
    for (let i = 0; i < streaks.count; i++) {
      const j = i >> 1,
        u = elapsed + (i % 2) * 0.017
      streaks.setXYZ(
        i,
        race.impactSide * (1.15 + u * (4 + Math.sin(j * 33) * 4)),
        0.41 + u * (3 + Math.sin(j * 6.7) * 4) - 9 * u * u,
        -0.5 + u * (12 + Math.sin(j * 47) * 8)
      )
    }
    streaks.needsUpdate = true
  }
  cars.forEach((obj, i) => {
    const b = intro
      ? { x: [-5, 4, -2][i], s: s + [25, 41, 53][i] }
      : race.bots[i]
    obj.visible =
      !(intro && menu === 'garage') && b.s >= s - 2.6 && b.s - s < 315
    pose(obj, b.s, b.x, b.dx || 0, b.boost)
  })
  const speed = intro ? 0 : Math.min(1, race.v / 64)
  thrust = T.MathUtils.damp(
    thrust,
    boost && !intro ? 1 : 0,
    boost ? 8 : 3.8,
    dt
  )
  const push = reduced ? 0 : thrust
  const pace = reduced ? 0 : speed
  const portrait = Math.max(0, 1.45 - camera.aspect)
  const distance =
    (intro ? 8.3 : 6.28 - 0.58 * pace + 0.14 * push) + portrait * 4.7
  const shake = !reduced && race.hit > 0 ? Math.sin(t * 93) * 0.054 : 0
  const pitch = player.rotation.x
  const px = player.position.x,
    py = player.position.y
  camera.position.set(
    px + Math.sin(yaw) * distance + shake - dx * 0.042,
    py +
      (intro ? 2.8 : 2.74 - 0.54 * pace) -
      Math.sin(pitch) * distance +
      portrait * 1.32,
    -s + Math.cos(yaw) * distance
  )
  const ahead = 12
  camera.lookAt(
    trackX(s + ahead, x) + dx * 0.06,
    height(s + ahead, Math.sign(x)) + (intro ? -0.9 : 0.71),
    -s - ahead
  )
  if (intro && menu === 'garage') {
    const theta = reduced ? 0.66 : t * 0.36
    const r = portrait * 2.3 + 4.9
    camera.position.set(
      px + r * Math.sin(theta),
      py + 1.81,
      -s + Math.cos(theta) * r
    )
    camera.lookAt(px, py + 0.76, -s)
  }
  if (!reduced) camera.rotateZ(-0.0022 * dx)
  camera.fov = intro ? 54 : 56 + pace * 10 + push * 9
  camera.clearViewOffset()
  if (intro && camera.aspect > 1.18) {
    const w = innerWidth,
      h = innerHeight
    camera.setViewOffset(w, h, -w * 0.19, h * 0.025, w, h)
  }
  camera.updateProjectionMatrix()
  updateWorld(camera, t, race.time)
  render(scene, camera, pace, push, t)
}
function frame(now) {
  requestAnimationFrame(frame)
  if (mode === 'pause' || mode === 'done' || pending) return
  const dt = last ? Math.min(0.14, (now - last) / 1000) : 0
  last = now
  t += dt
  if (mode === 'race') {
    acc += dt
    const input = {
      turn:
        Number(keys.has('ArrowRight') || keys.has('KeyD')) -
        Number(keys.has('ArrowLeft') || keys.has('KeyA')),
      boost: keys.has('Space'),
      brake: keys.has('ArrowDown') || keys.has('KeyS')
    }
    const contacts = race.hits
    while (acc >= 1 / 120) {
      if (run.type === 'daily' && !race.done && proof.length <= 28800)
        proof += encode(input)
      step(race, input, 1 / 120)
      acc -= 1 / 120
    }
    if (race.hits > contacts) motor?.impact()
    hud()
  }
  draw(dt)
  if (race.done) screen('done')
}
loadStage(profile.stage)
configure(player, models[profile.car], profile.car)
audioButtons()
screen('ready')
$('#loading').hidden = true
draw()
play.disabled = false
requestAnimationFrame(frame)
