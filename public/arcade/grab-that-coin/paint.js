import { TABLE, SCALE, SPRING_RADIUS } from './physics.js'

let backdropKey
let backdrop

export function paint(canvas, spring, ball, aim, editing, trail, table = null) {
  const g = canvas.getContext('2d')
  g.setTransform(canvas.width / TABLE.width, 0, 0, canvas.height / TABLE.height, 0, 0)
  const disk = (x, y, r, color) => {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = color
    g.fill()
  }
  const ring = (x, y, r, color, width) => {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }
  const line = (x, y, xx, yy, color, width) => {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(xx, yy)
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }
  const key = table ? [table.coin.x, table.coin.y, table.color].join('/') : 'classic'
  if (key !== backdropKey || backdrop?.width !== canvas.width || backdrop.height !== canvas.height) {
    backdropKey = key
    g.fillStyle = table?.color || '#21675c'
    g.fillRect(0, 0, 400, 300)
    for (let x = 4; x < 400; x += 8)
      for (let y = 4; y < 300; y += 8) {
        g.fillStyle = table ? '#ffffff22' : '#39786a'
        g.fillRect(x + ((y - 4) % 16 ? 2 : 0), y, 1, 1)
      }
    g.save()
    g.globalAlpha = 0.48
    for (const offset of [0, 7, 14]) {
      g.beginPath()
      g.moveTo(0, 99 + offset)
      g.bezierCurveTo(109, 99 + offset, 70, 16 + offset, 197, -8 + offset)
      g.strokeStyle = '#88b497'
      g.lineWidth = 2
      g.stroke()
      g.beginPath()
      g.moveTo(204, 308 - offset)
      g.bezierCurveTo(330, 286 - offset, 282, 213 - offset, 400, 210 - offset)
      g.stroke()
    }
    g.restore()
    g.strokeStyle = '#96b69b'
    g.lineWidth = 1.3
    g.beginPath()
    g.roundRect(6, 6, 388, 288, 12)
    g.stroke()
    for (const x of [68, 134, 200, 266, 332])
      for (const y of [6, 294]) {
        g.save()
        g.translate(x, y)
        g.rotate(Math.PI / 4)
        g.fillStyle = '#e4d5a7'
        g.fillRect(-2, -2, 4, 4)
        g.restore()
      }
    ring(TABLE.ball.x, TABLE.ball.y, 13, '#8cb89e', 1)
    // An embossed brass token with a star struck into its face.
    const { x: cx, y: cy } = table?.coin || TABLE.coin
    const r = table ? 11 : TABLE.coin.r
    ring(cx, cy, 22, '#baca92', 1)
    disk(cx, cy + 2, r + 2, '#674125')
    disk(cx, cy, r + 1, '#d18c36')
    disk(cx, cy - 1, r - 1, '#ffd46a')
    ring(cx, cy - 1, r - 3, '#ba7834', 1)
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2,
        rad = i % 2 ? 3.2 : 7
      const x = cx + Math.cos(a) * rad,
        y = cy - 1 + Math.sin(a) * rad
      if (i) g.lineTo(x, y)
      else g.moveTo(x, y)
    }
    g.closePath()
    g.fillStyle = '#946027'
    g.fill()
    backdrop = document.createElement('canvas')
    backdrop.width = canvas.width
    backdrop.height = canvas.height
    backdrop.getContext('2d').drawImage(canvas, 0, 0)
  } else {
    g.drawImage(backdrop, 0, 0, TABLE.width, TABLE.height)
  }
  if (table) {
    if (editing) {
      g.setLineDash([3, 4])
      line(TABLE.ball.x, TABLE.ball.y, table.coin.x, table.coin.y, '#fff3bf', 1.5)
      g.setLineDash([])
    }
    for (const [a, b] of table.segments) {
      g.lineCap = 'round'
      line(a.x, a.y + 2, b.x, b.y + 2, '#242d30', 10)
      line(a.x, a.y, b.x, b.y, '#543c39', 8)
      line(a.x, a.y, b.x, b.y, '#e49b61', 5)
      line(a.x, a.y - 1, b.x, b.y - 1, '#ffe2a4', 1.6)
      for (const p of [a, b]) {
        disk(p.x, p.y, 3, '#795342')
        disk(p.x, p.y - 1, 1.3, '#ffe3ac')
      }
      g.lineCap = 'butt'
    }
  }
  if (editing && !table) {
    g.setLineDash([4, 4])
    g.strokeStyle = '#ffdf80'
    g.strokeRect(52, 52, 296, 196)
    g.setLineDash([])
    ring(spring.x, spring.y, 31, 'white', 1.5)
  }
  const { x, y } = spring
  g.save()
  if (table) {
    g.translate(x, y)
    g.scale(16 / 23, 16 / 23)
    g.translate(-x, -y)
  }
  disk(x + 1, y + 4, SPRING_RADIUS + 1, '#194e44')
  disk(x, y, SPRING_RADIUS, '#453631')
  ring(x, y, 20, '#f48666', 4)
  disk(x, y, 17, '#bb4d3e')
  ring(x, y, 15, '#f6aa83', 1.3)
  g.save()
  g.translate(x, y)
  g.rotate(-0.52)
  for (let i = -7; i <= 7; i += 4) {
    g.beginPath()
    g.ellipse(i, 0, 3.5, 8, 0, 0, Math.PI * 2)
    g.strokeStyle = '#ffdfad'
    g.lineWidth = 1.8
    g.stroke()
  }
  g.restore()
  g.restore()
  const bx = ball.x / SCALE,
    by = ball.y / SCALE
  trail.forEach((p, i) => disk(p.x, p.y, 1 + i / 6, '#b1d6b4'))
  if (aim && (aim.vx || aim.vy)) {
    const ex = bx + aim.vx * 0.3,
      ey = by + aim.vy * 0.3
    g.setLineDash([3, 4])
    line(bx, by, ex, ey, '#fff5d4', 2)
    g.setLineDash([])
    disk(ex, ey, 2.6, '#ffdf80')
  }
  disk(bx + 1, by + 2, 8.8, '#255448')
  disk(bx, by, 8, '#c7d5ba')
  disk(bx - 1, by - 1, 6.6, '#fff1ce')
  disk(bx - 3, by - 3, 2, '#fffef4')
}
