import * as art from '../art/index.js'

const W = 640
const H = 486
const FONT = "'Press Start 2P', monospace"
const INK = '#14213d'
const PAPER = '#fff4dc'
const GOLD = '#f6b93b'
const CORAL = '#ee5a45'
const MINT = '#9fe0c4'
const NAVY = '#0f1a4a'

if (typeof document !== 'undefined') document.fonts?.load(`16px ${FONT}`)

function text(ctx, value, x, y, size, color, align = 'center') {
  ctx.font = `${size}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(value, Math.round(x), Math.round(y))
}

function wrap(ctx, value, size, width) {
  ctx.font = `${size}px ${FONT}`
  const lines = []
  let line = ''
  for (const word of value.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function toScreen(state, x, y) {
  const { camera } = state
  const zoom = camera.zoom || 1
  return { x: (x - camera.x) * zoom, y: (y - camera.y) * zoom }
}

function drawBubble(ctx, state) {
  const { bubble } = state
  if (!bubble || bubble.who === 'hint') return
  const speaker = bubble.who === 'owl' ? state.owl : state.player
  const anchor = toScreen(state, speaker.x + speaker.w / 2, speaker.y)
  const size = 8
  const lines = wrap(ctx, bubble.text.toUpperCase(), size, 230)
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24
  const height = lines.length * 14 + 16
  const x = Math.max(8, Math.min(W - width - 8, anchor.x - width / 2))
  const below = anchor.y - height - 34 < 6
  const y = below ? Math.min(H - height - 40, anchor.y + 110) : anchor.y - height - 34
  ctx.fillStyle = PAPER
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, 9)
  ctx.fill()
  const tailX = Math.max(x + 16, Math.min(x + width - 16, anchor.x))
  ctx.beginPath()
  if (below) {
    ctx.moveTo(tailX - 7, y + 1)
    ctx.lineTo(tailX + 7, y + 1)
    ctx.lineTo(tailX, y - 10)
  } else {
    ctx.moveTo(tailX - 7, y + height - 1)
    ctx.lineTo(tailX + 7, y + height - 1)
    ctx.lineTo(tailX, y + height + 10)
  }
  ctx.fill()
  lines.forEach((l, i) => text(ctx, l, x + width / 2, y + 15 + i * 14, size, INK))
}

function hintFor(state) {
  if (state.hint) return state.hint
  if (state.bubble?.who === 'hint') return state.bubble.text
  if (state.mode === 'creative') {
    if (state.drawing?.active) return 'HOLD SPACE TO DRAW   V OR ESC BACK'
    return state.cursor?.holding ? 'SPACE DROP   V OR ESC BACK' : 'HOLD SPACE AND MOVE TO PAINT   V OR ESC BACK'
  }
  if (state.palette?.visible && !state.locked) return 'PRESS V TO PAINT'
  return null
}

function drawHint(ctx, state) {
  const value = hintFor(state)
  if (!value) return
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4)
  const label = value.toUpperCase()
  ctx.globalAlpha = 0.55
  text(ctx, label, W / 2 + 2, H - 30 + 2, 10, INK)
  ctx.globalAlpha = 0.55 + 0.45 * pulse
  text(ctx, label, W / 2, H - 30, 10, PAPER)
  ctx.globalAlpha = 1
}

function drawSign(ctx, state) {
  const { sign } = state
  if (!sign?.visible) return
  const p = toScreen(state, sign.x, sign.y)
  const zoom = state.camera.zoom || 1
  const bob = Math.sin(state.time * 3) * 2
  ctx.fillStyle = '#7a4b2a'
  ctx.fillRect(p.x - 2 * zoom, p.y - 6 * zoom, 4 * zoom, 30 * zoom)
  ctx.fillStyle = GOLD
  ctx.beginPath()
  ctx.roundRect(p.x - 15 * zoom, p.y - 30 * zoom + bob, 30 * zoom, 26 * zoom, 5 * zoom)
  ctx.fill()
  text(ctx, sign.key, p.x + 1, p.y - 16 * zoom + bob, 12 * zoom, INK)
}

function drawEnergy(ctx, state) {
  if (!state.palette?.visible || state.energy == null) return
  text(ctx, 'ENERGY', 18, 22, 8, PAPER, 'left')
  ctx.fillStyle = INK
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.roundRect(82, 16, 96, 12, 6)
  ctx.fill()
  ctx.globalAlpha = 1
  const fill = Math.max(0, Math.min(1, state.energy))
  if (fill > 0) {
    ctx.fillStyle = fill >= 1 ? MINT : GOLD
    ctx.beginPath()
    ctx.roundRect(84, 18, Math.max(8, 92 * fill), 8, 4)
    ctx.fill()
  }
}

function drawPalette(ctx, state) {
  const { palette } = state
  if (!palette?.visible) return
  const colors = palette.colors ?? [CORAL, GOLD, MINT, '#6fa8ff', '#c98bff']
  const index = palette.index ?? 0
  const active = state.mode === 'creative'
  const step = 24
  const right = W - 22
  const y = H - 30
  colors.forEach((c, i) => {
    const x = right - (colors.length - 1 - i) * step
    const chosen = active && i === index
    if (chosen) {
      ctx.fillStyle = PAPER
      ctx.beginPath()
      ctx.arc(x, y, 11, 0, 7)
      ctx.fill()
    }
    ctx.globalAlpha = active ? 1 : 0.6
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, chosen ? 8 : 6, 0, 7)
    ctx.fill()
    ctx.globalAlpha = 1
    if (active) text(ctx, String(i + 1), x, y - 19, 6, PAPER)
  })
}

function drawDrawingArea(ctx, state) {
  const d = state.drawing
  if (!d?.active || state.mode !== 'creative') return
  const a = toScreen(state, d.x, d.y)
  const zoom = state.camera.zoom || 1
  const w = d.w * zoom
  const h = d.h * zoom
  ctx.fillStyle = PAPER
  ctx.globalAlpha = 0.12
  ctx.fillRect(a.x, a.y, w, h)
  ctx.globalAlpha = 0.9
  const arm = 14
  for (const [cx, cy, sx, sy] of [[a.x, a.y, 1, 1], [a.x + w, a.y, -1, 1], [a.x, a.y + h, 1, -1], [a.x + w, a.y + h, -1, -1]]) {
    ctx.fillRect(cx, cy, arm * sx, 2 * sy)
    ctx.fillRect(cx, cy, 2 * sx, arm * sy)
  }
  ctx.globalAlpha = 1
  if (!d.strokes?.length) text(ctx, 'DRAW HERE', a.x + w / 2, a.y + h / 2, 8, PAPER)
}

function drawFlowerProgress(ctx, state) {
  const flowers = state.flowers ?? []
  if (!flowers.length || !state.palette?.visible) return
  const done = flowers.filter((f) => f.painted).length
  text(ctx, `FLOWERS ${done}/${flowers.length}`, 18, 42, 8, done === flowers.length ? MINT : PAPER, 'left')
  if (state.mode !== 'creative') return
  const zoom = state.camera.zoom || 1
  for (const f of flowers) {
    if (f.painted) continue
    const p = toScreen(state, f.x + (f.w ?? 32) / 2, f.y)
    const y = p.y - 12 * zoom
    if (p.x < -20 || p.x > W + 20) continue
    const k = Math.max(0, Math.min(1, f.progress ?? 0))
    ctx.lineCap = 'round'
    ctx.lineWidth = 4
    ctx.strokeStyle = INK
    ctx.globalAlpha = 0.45
    ctx.beginPath()
    ctx.arc(p.x, y, 9, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    if (k > 0) {
      ctx.strokeStyle = GOLD
      ctx.beginPath()
      ctx.arc(p.x, y, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k)
      ctx.stroke()
    }
  }
}

export function drawHud(ctx, state) {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  drawDrawingArea(ctx, state)
  drawSign(ctx, state)
  drawBubble(ctx, state)
  drawEnergy(ctx, state)
  drawFlowerProgress(ctx, state)
  drawPalette(ctx, state)
  drawHint(ctx, state)
  ctx.restore()
}

const MARQUEE = [GOLD, CORAL, MINT, '#6fa8ff', '#c98bff']

function marquee(ctx, y, time, dir) {
  const step = 20
  const shift = Math.floor(time * 6)
  for (let i = 0; i * step < W - 20; i++) {
    const lit = (i + shift * dir + 1000) % 4 === 0
    ctx.globalAlpha = lit ? 1 : 0.28
    ctx.fillStyle = MARQUEE[(i + 1000) % MARQUEE.length]
    ctx.fillRect(14 + i * step, y, 8, 8)
  }
  ctx.globalAlpha = 1
}

function title(ctx, value, y, size, time) {
  ctx.font = `${size}px ${FONT}`
  const widths = [...value].map((c) => ctx.measureText(c).width)
  let x = W / 2 - widths.reduce((a, b) => a + b, 0) / 2
  let n = 0
  ;[...value].forEach((c, i) => {
    const lift = Math.sin(time * 3 - i * 0.55) * 4
    const cx = x + widths[i] / 2
    if (c !== ' ') {
      text(ctx, c, cx + 3, y + lift + 4, size, '#070d2c')
      text(ctx, c, cx, y + lift, size, MARQUEE[n % MARQUEE.length])
      n++
    }
    x += widths[i]
  })
}

export function drawMenu(ctx, menu) {
  const who = menu.characters[menu.index]
  const t = menu.time
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#16245e'
  for (let y = 0; y < H; y += 54) ctx.fillRect(0, y + ((t * 12) % 54), W, 2)
  marquee(ctx, 16, t, 1)
  marquee(ctx, H - 24, t, -1)
  title(ctx, 'PAINT IT BACK', 82, 32, t)
  text(ctx, 'LEVEL 1  THE GREY FOREST', W / 2, 126, 8, MINT)

  const hop = Math.abs(Math.sin(t * 3.2))
  const feet = 318
  ctx.fillStyle = '#070d2c'
  ctx.globalAlpha = 0.6
  ctx.beginPath()
  ctx.ellipse(W / 2, feet + 6, 58 - hop * 14, 9 - hop * 2, 0, 0, 7)
  ctx.fill()
  ctx.globalAlpha = 1
  art.drawCharacter?.(ctx, who.id, W / 2, feet - hop * 16, 3.6, 'happy')

  const nudge = Math.sin(t * 5) * 5
  text(ctx, '<', 176 - nudge, 252, 26, GOLD)
  text(ctx, '>', W - 176 + nudge, 252, 26, GOLD)
  menu.characters.forEach((c, i) => {
    ctx.fillStyle = i === menu.index ? GOLD : '#2c3d8a'
    ctx.fillRect(W / 2 - (menu.characters.length * 16) / 2 + i * 16 + 3, 338, 10, 4)
  })
  text(ctx, who.name.toUpperCase(), W / 2, 366, 20, PAPER)
  text(ctx, who.ability.toUpperCase(), W / 2, 394, 9, MINT)
  if (Math.floor(t * 1.8) % 2 === 0) text(ctx, 'PRESS ENTER TO START', W / 2, 432, 12, GOLD)
  ctx.restore()
}
