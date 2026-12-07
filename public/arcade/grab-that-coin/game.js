import {
  DEFAULT_SPRING,
  SCALE,
  TABLE,
  MAX_SPEED,
  TICK_MS,
  legalSpring,
  legalShot,
  launch,
  step,
  encode,
  decode
} from './physics.js'
import { paint } from './paint.js'

if (window !== window.parent) document.querySelector('h1').hidden = true
const canvas = document.querySelector('canvas'),
  hint = document.querySelector('#hint')
const edit = document.querySelector('#edit'),
  share = document.querySelector('#share'),
  link = document.querySelector('#link')
const counter = document.querySelector('#counter')
// Language comes from the embed: ?lang=pt.
const pt = /[?&]lang=pt(&|$)/.test(location.search)
const T = pt
  ? {
      tee: 'Arraste em direção à moeda e solte. Quanto mais longe arrastar, mais forte.',
      keyHelp: 'Setas miram. Espaço taca. Ao editar, use as setas pra mover e Enter pra fixar a mola.',
      table: 'Mesa de minigolfe. ',
      edit: 'Mudar a mola',
      share: 'Desafiar um amigo',
      link: 'Link do desafio',
      friend: 'Um amigo passou desta mesa. ',
      invalid: 'Desafio inválido. Tente a mesa inicial! ',
      shots: 'Tacadas · ',
      proved: 'Provado! Quem consegue repetir sua tacada?',
      got: 'Pegou a moeda! Mude a mola de lugar pra criar um desafio.',
      missed: 'Errou! Ajuste a mira e tente de novo.',
      pick: 'Escolha outro ponto dentro da guia, longe da bola e da moeda.',
      sink: 'Acerte esta tacada pra liberar o link do desafio.',
      tap: 'Toque num ponto novo pra mola dentro da linha tracejada.',
      bet: 'Duvido você pegar essa moeda numa tacada só.',
      copied: 'Link copiado. Manda pra um amigo!',
      path: '/pt/play/grab-that-coin'
    }
  : {
      tee: 'Drag toward the coin and release. A longer drag hits harder.',
      keyHelp: 'Arrow keys aim. Space shoots. While editing, use arrows to move and Enter to place the spring.',
      table: 'Mini golf table. ',
      edit: 'Move spring',
      share: 'Challenge a friend',
      link: 'Challenge link',
      friend: 'A friend cleared this table. ',
      invalid: 'Invalid challenge. Try the starter table! ',
      shots: 'Shots · ',
      proved: 'You proved it. Who can match your shot?',
      got: 'Got the coin! Move the spring to make a challenge.',
      missed: 'Missed! Adjust your aim and shoot again.',
      pick: 'Pick a new spot inside the guide, clear of the ball and coin.',
      sink: 'Sink this shot to unlock your challenge link.',
      tap: 'Tap a new spot for the spring inside the dashed line.',
      bet: 'Bet you can’t get this coin in one shot.',
      copied: 'Link copied. Send it to a friend!',
      path: '/play/grab-that-coin'
    }
document.documentElement.lang = pt ? 'pt-BR' : 'en'
const tee = T.tee
canvas.setAttribute('aria-label', T.table + T.keyHelp)
edit.textContent = T.edit
share.textContent = T.share
link.setAttribute('aria-label', T.link)
const received = decode(location.hash)
let spring = received || DEFAULT_SPRING,
  placed = spring
let mode = 'ready',
  attempts = 0,
  firstMiss = false,
  unlocked = false,
  remixed = false
let ball = launch({ vx: 0, vy: 0 }),
  aim = { vx: 96, vy: -48 },
  proof = null,
  pointer = null,
  trail = []
let shot, lastFrame, elapsed
const counted = new Set()
function count(event) {
  if (counted.has(event)) return
  counted.add(event)
  const source = received ? 'challenge' : 'table'
  fetch('/api/coin-events/' + source + '/' + event, {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true
  }).catch(() => {})
}
if (received) count('open')
hint.textContent = received
  ? T.friend + tee
  : location.hash
    ? T.invalid + tee
    : tee

function draw() {
  paint(canvas, spring, ball, mode === 'ready' ? aim : null, mode === 'edit', trail)
  counter.textContent = T.shots + attempts
}
function resetBall() {
  ball = launch({ vx: 0, vy: 0 })
  trail = []
}
function startShot() {
  if (mode !== 'ready' || !legalShot(aim)) return
  shot = { ...aim }
  ball = launch(shot)
  trail = []
  mode = 'rolling'
  edit.hidden = true
  attempts++
  count('shot')
  if (firstMiss) count('retry')
  lastFrame = null
  elapsed = 0
  requestAnimationFrame(frame)
}
function frame(now) {
  elapsed += lastFrame === null ? 0 : Math.min(now - lastFrame, 200)
  lastFrame = now
  while (elapsed >= TICK_MS && ball.result === 'moving') {
    step(ball, spring)
    elapsed -= TICK_MS
    if (ball.tick % 3 === 0) {
      trail.push({ x: ball.x / SCALE, y: ball.y / SCALE })
      if (trail.length > 12) trail.shift()
    }
  }
  if (ball.result === 'moving') requestAnimationFrame(frame)
  else if (ball.result === 'won') {
    mode = 'won'
    unlocked = true
    edit.hidden = false
    if (remixed) {
      proof = encode(spring, shot)
      share.hidden = false
    }
    hint.textContent = remixed
      ? T.proved
      : T.got
  } else {
    if (attempts === 1) {
      firstMiss = true
      count('miss')
    }
    mode = 'ready'
    resetBall()
    edit.hidden = !unlocked
    hint.textContent = T.missed
  }
  draw()
}
function chooseSpring(point) {
  if (!legalSpring(point) || (point.x === placed.x && point.y === placed.y)) {
    hint.textContent = T.pick
    return
  }
  spring = point
  placed = point
  remixed = true
  mode = 'ready'
  edit.hidden = false
  hint.textContent = T.sink
  draw()
}
edit.onclick = () => {
  mode = 'edit'
  resetBall()
  proof = null
  share.hidden = true
  link.hidden = true
  edit.hidden = true
  hint.textContent = T.tap
  canvas.focus({ preventScroll: true })
  canvas.scrollIntoView({ block: 'nearest' })
  draw()
}
share.onclick = async () => {
  if (!proof) return
  const url = new URL(T.path, location.origin)
  url.hash = proof
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Grab That Coin',
        text: T.bet,
        url: url.href
      })
      return
    } catch (err) {
      if (err.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url.href)
    hint.textContent = T.copied
  } catch {
    link.hidden = false
    link.value = url.href
    link.select()
  }
}
function point(e) {
  const rect = canvas.getBoundingClientRect()
  return {
    x: Math.round(((e.clientX - rect.left - canvas.clientLeft) * TABLE.width) / canvas.clientWidth),
    y: Math.round(((e.clientY - rect.top - canvas.clientTop) * TABLE.height) / canvas.clientHeight)
  }
}
function setAim(e) {
  const p = point(e),
    vx = (p.x - pointer.x) * 3,
    vy = (p.y - pointer.y) * 3
  // Input quantization only. Replays start with the exact two integers below.
  const factor = Math.min(1, MAX_SPEED / (Math.hypot(vx, vy) || 1))
  aim = { vx: Math.trunc(vx * factor), vy: Math.trunc(vy * factor) }
}
canvas.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0 || !['ready', 'edit'].includes(mode)) return
  canvas.focus({ preventScroll: true })
  canvas.setPointerCapture(e.pointerId)
  pointer = { ...point(e), id: e.pointerId }
}
canvas.onpointermove = e => {
  if (pointer?.id === e.pointerId && mode === 'ready') {
    setAim(e)
    draw()
  }
}
canvas.onpointercancel = () => {
  pointer = null
}
canvas.onpointerup = e => {
  if (pointer?.id !== e.pointerId) return
  if (mode === 'edit') chooseSpring(point(e))
  else if (mode === 'ready') {
    setAim(e)
    startShot()
  }
  pointer = null
  draw()
}
canvas.onkeydown = e => {
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  if (!Object.hasOwn(arrows, e.key) && e.key !== ' ' && e.key !== 'Enter') return
  e.preventDefault()
  if (e.key === ' ' || e.key === 'Enter') {
    if (mode === 'edit') chooseSpring(spring)
    else startShot()
  } else {
    const [dx, dy] = arrows[e.key]
    if (mode === 'edit') {
      const next = { x: spring.x + dx * 4, y: spring.y + dy * 4 }
      if (legalSpring(next)) spring = next
    } else if (mode === 'ready') {
      const inc = e.shiftKey ? 1 : 8,
        next = { vx: aim.vx + dx * inc, vy: aim.vy + dy * inc }
      if (legalShot(next)) aim = next
    }
  }
  draw()
}
draw()
