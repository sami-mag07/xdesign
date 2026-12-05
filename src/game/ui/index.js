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
  const zoom = state.camera.zoom || 1
  const tall = bubble.who === 'owl' ? 0 : 22
  const anchor = toScreen(state, speaker.x + speaker.w / 2, speaker.y - tall)
  const foot = toScreen(state, speaker.x + speaker.w / 2, speaker.y + speaker.h)
  const size = 8
  const lines = wrap(ctx, bubble.text.toUpperCase(), size, 230)
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24
  const height = lines.length * 14 + 16
  const x = Math.max(8, Math.min(W - width - 8, anchor.x - width / 2))
  const gap = 16 * zoom
  const below = anchor.y - height - gap < 6
  const y = below ? Math.min(H - height - 44, foot.y + gap) : anchor.y - height - gap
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

const NEAR = 170

function nearTarget(state) {
  const p = state.player
  if (!p) return false
  const px = p.x + p.w / 2
  const close = (x, w = 0) => px > x - NEAR && px < x + w + NEAR
  for (const f of state.flowers ?? []) if (!f.painted && close(f.x, f.w ?? 32)) return true
  for (const b of state.buds ?? []) if (!b.painted && close(b.x, b.w ?? 32)) return true
  for (const b of state.bodies ?? []) if (b.movable && !b.background && close(b.x, b.w)) return true
  const d = state.drawing
  if (d?.active && close(d.x, d.w)) return true
  return false
}

function offersV(state) {
  if (state.mode === 'creative' || state.locked) return false
  if (state.sign?.visible && state.sign.key && state.sign.key !== 'V') return true
  return nearTarget(state)
}

function hintFor(state) {
  if (state.hint) return /^PRESS V/.test(state.hint) && !nearTarget(state) ? null : state.hint
  if (state.bubble?.who === 'hint') return state.bubble.text
  if (state.mode === 'creative') {
    if (state.drawing?.active) return 'HOLD SPACE TO DRAW   V OR ESC BACK'
    return state.cursor?.holding ? 'SPACE DROP   V OR ESC BACK' : 'HOLD SPACE AND MOVE TO PAINT   V OR ESC BACK'
  }
  // No text here: the bouncing keycap sign next to the flowers already says it without words.
  return null
}

let touch = false

export function setTouch(on) {
  touch = Boolean(on)
}

const TOUCH_WORDS = [
  [/HOLD SPACE AND MOVE TO PAINT/i, 'PAINT WITH YOUR FINGER'],
  [/HOLD SPACE TO DRAW/i, 'DRAW WITH YOUR FINGER'],
  [/SPACE DROP/i, 'TAP AGAIN TO PUT IT DOWN'],
  [/SPACE GRAB/i, 'TAP IT TO PICK IT UP'],
  [/PRESS UP/i, 'TAP UP'],
  [/PRESS V/i, 'TAP THE BRUSH'],
  [/\bCLICK\b/i, 'TAP'],
  [/\s*V( OR ESC)? = BACK/i, ''],
  [/\s*V( OR ESC)? BACK/i, ''],
]

function forTouch(value) {
  let out = value
  for (const [pattern, words] of TOUCH_WORDS) out = out.replace(pattern, words)
  return out.trim()
}

function drawHint(ctx, state) {
  const raw = hintFor(state)
  const value = raw && touch ? forTouch(raw) : raw
  if (!value) return
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.5)
  const lines = value.toUpperCase().split('\n')
  lines.forEach((label, i) => {
    const y = H - 30 - (lines.length - 1 - i) * 16
    ctx.globalAlpha = 0.6
    text(ctx, label, W / 2 + 2, y + 2, 10, INK)
    ctx.globalAlpha = 0.7 + 0.3 * pulse
    text(ctx, label, W / 2, y, 10, PAPER)
  })
  ctx.globalAlpha = 1
}

function drawSign(ctx, state) {
  if (touch) return
  if (state.mode === 'creative' || state.player?.visible === false) return
  if (state.bubble?.who === 'player') return
  if (!offersV(state)) return
  const key = state.sign?.visible && state.sign.key ? state.sign.key : 'V'
  const zoom = state.camera.zoom || 1
  const head = toScreen(state, state.player.x + state.player.w / 2, state.player.y)
  const beat = (state.time * 1.1) % 1
  const press = beat < 0.18 ? Math.sin((beat / 0.18) * Math.PI) : 0
  const float = Math.sin(state.time * 2) * 2
  const size = 34
  const x = Math.max(size / 2 + 6, Math.min(W - size / 2 - 6, head.x))
  const y = Math.max(40, head.y - 46 * zoom - size + float)
  const depth = 7
  ctx.fillStyle = INK
  ctx.globalAlpha = 0.35
  ctx.beginPath()
  ctx.roundRect(x - size / 2 + 2, y + depth + 3, size, size, 8)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = '#c9a25a'
  ctx.beginPath()
  ctx.roundRect(x - size / 2, y + depth, size, size, 8)
  ctx.fill()
  const top = y + press * (depth - 2)
  ctx.fillStyle = PAPER
  ctx.beginPath()
  ctx.roundRect(x - size / 2, top, size, size, 8)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.7
  ctx.beginPath()
  ctx.roundRect(x - size / 2 + 4, top + 3, size - 8, 5, 3)
  ctx.fill()
  ctx.globalAlpha = 1
  text(ctx, key, x + 1, top + size / 2 + 2, key.length > 1 ? 10 : 16, INK)
  ctx.fillStyle = PAPER
  ctx.beginPath()
  ctx.moveTo(x - 6, y + depth + size - 1)
  ctx.lineTo(x + 6, y + depth + size - 1)
  ctx.lineTo(x, y + depth + size + 8)
  ctx.fill()
}

function drawEnergy(ctx, state) {
  if (!state.palette?.visible || state.energy == null || !(state.flowers ?? []).length) return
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
  const buds = state.buds ?? []
  const flowers = (state.flowers ?? []).length ? state.flowers : buds
  if (!flowers.length || !state.palette?.visible) return
  const done = flowers.filter((f) => f.painted).length
  const label = flowers === buds ? `BRANCHES ${done}` : `FLOWERS ${done}/${flowers.length}`
  text(ctx, label, 18, flowers === buds ? 22 : 42, 8, done === flowers.length ? MINT : PAPER, 'left')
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

let cardLevel = null
let cardUntil = 0
const TITLES = ['LEVEL 1', 'LEVEL 2']
const LEVEL_NAMES = ['THE GREY FOREST', "THE OWL'S TREE"]

function drawLevelCard(ctx, state) {
  if (cardLevel === null) cardLevel = state.level ?? 0
  if ((state.level ?? 0) !== cardLevel) {
    cardLevel = state.level ?? 0
    cardUntil = state.time + 3
  }
  const left = cardUntil - state.time
  if (left <= 0) return
  const fade = Math.min(1, left / 0.5, (3 - left) / 0.3)
  ctx.globalAlpha = Math.max(0, fade)
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)
  text(ctx, TITLES[cardLevel] ?? `LEVEL ${cardLevel + 1}`, W / 2 + 3, 208 + 3, 30, '#070d2c')
  text(ctx, TITLES[cardLevel] ?? `LEVEL ${cardLevel + 1}`, W / 2, 208, 30, GOLD)
  const name = state.levelName ?? LEVEL_NAMES[cardLevel]
  if (name) text(ctx, name.toUpperCase(), W / 2, 262, 12, MINT)
  ctx.globalAlpha = 1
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
  drawLevelCard(ctx, state)
  ctx.restore()
}

const MARQUEE = [GOLD, CORAL, MINT, '#6fa8ff', '#c98bff']

function marquee(ctx, y, time, dir) {
  const step = 20
  for (let i = 0; i * step < W - 20; i++) {
    ctx.globalAlpha = 0.7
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
    const lift = Math.sin(time * 1.6 - i * 0.55) * 2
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
  marquee(ctx, 16, t, 1)
  marquee(ctx, H - 24, t, -1)
  title(ctx, 'PAINT IT BACK', 76, 32, t)
  text(ctx, 'LEVEL 1  THE GREY FOREST', W / 2, 116, 8, MINT)

  const hop = Math.abs(Math.sin(t * 2.4))
  const feet = 330
  ctx.fillStyle = '#070d2c'
  ctx.globalAlpha = 0.6
  ctx.beginPath()
  ctx.ellipse(W / 2, feet + 6, 56 - hop * 6, 9 - hop, 0, 0, 7)
  ctx.fill()
  ctx.globalAlpha = 1
  art.drawCharacter?.(ctx, who.id, W / 2, feet - hop * 7, 3, 'happy')

  const nudge = Math.sin(t * 2.5) * 3
  text(ctx, '<', 176 - nudge, 268, 26, GOLD)
  text(ctx, '>', W - 176 + nudge, 268, 26, GOLD)
  menu.characters.forEach((c, i) => {
    ctx.fillStyle = i === menu.index ? GOLD : '#2c3d8a'
    ctx.fillRect(W / 2 - (menu.characters.length * 16) / 2 + i * 16 + 3, 350, 10, 4)
  })
  text(ctx, who.name.toUpperCase(), W / 2, 376, 20, PAPER)
  text(ctx, who.ability.toUpperCase(), W / 2, 402, 9, MINT)
  // A pulsing play symbol instead of words: the game promises "no written language".
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 2.5)
  ctx.fillStyle = GOLD
  ctx.beginPath()
  ctx.moveTo(W / 2 - 8, 426)
  ctx.lineTo(W / 2 + 12, 438)
  ctx.lineTo(W / 2 - 8, 450)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.restore()
}
