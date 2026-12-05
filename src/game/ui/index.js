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

// On a touch screen (the iPad app) there are no keys to name: hints talk about the finger and
// the on-screen buttons instead, the sign shows a brush, and the canvas palette gives way to the
// tappable colour pots that the touch controls draw.
let touch = false
export function setTouch(on) {
  touch = Boolean(on)
}
const TOUCH_TEXT = [
  [/^PRESS V TO PAINT$/i, 'TAP THE BRUSH TO PAINT'],
  [/HOLD SPACE TO DRAW/i, 'DRAW WITH YOUR FINGER'],
  [/SPACE DROP/i, 'TAP AGAIN TO PUT IT DOWN'],
  [/SPACE GRAB/i, 'TAP IT TO PICK IT UP'],
  [/(ARROWS MOVE\s+SPACE PAINT|HOLD SPACE AND MOVE TO PAINT)/i, 'PAINT WITH YOUR FINGER'],
]
export function touchText(value) {
  for (const [pattern, words] of TOUCH_TEXT) if (pattern.test(value)) return words
  return value
    .replace(/\s*V( OR ESC)? BACK/gi, '')
    .replace(/PRESS V/gi, 'Tap the brush')
    .replace(/move the clouds/gi, 'drag the clouds')
    .replace(/PRESS ENTER/gi, 'Tap')
    .replace(/\bCLICK\b/gi, 'Tap')
    .replace(/\s*V = BACK/gi, '')
    .trim()
}

function hintFor(state) {
  if (state.mode === 'creative' && state.pen?.active) return touch ? 'DRAW A RAMP OR A BRIDGE' : 'DRAW A RAMP OR A BRIDGE   R BACK'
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
  const raw = hintFor(state)
  if (!raw) return
  const value = touch ? touchText(raw) : raw
  if (!value) return
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.5)
  const lines = value.toUpperCase().split('\n')
  lines.forEach((label, i) => {
    // on touch screens the buttons sit along the bottom, so the hint goes above them
    const y = (touch ? H - 96 : H - 30) - (lines.length - 1 - i) * 16
    ctx.globalAlpha = 0.6
    text(ctx, label, W / 2 + 2, y + 2, 10, INK)
    ctx.globalAlpha = 0.7 + 0.3 * pulse
    text(ctx, label, W / 2, y, 10, PAPER)
  })
  ctx.globalAlpha = 1
}

function drawSign(ctx, state) {
  if (state.mode === 'creative' || state.player?.visible === false) return
  const offered = state.sign?.visible || /PRESS V/.test(hintFor(state) ?? '')
  if (!offered) return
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
  // on a touch screen there is no V key: the keycap shows a brush (the brush button)
  if (touch && key === 'V') brushMark(ctx, x + 2, top + size / 2 + 1, 1.35)
  else text(ctx, key, x + 1, top + size / 2 + 2, key.length > 1 ? 10 : 16, INK)
  ctx.fillStyle = PAPER
  ctx.beginPath()
  ctx.moveTo(x - 6, y + depth + size - 1)
  ctx.lineTo(x + 6, y + depth + size - 1)
  ctx.lineTo(x, y + depth + size + 8)
  ctx.fill()
}

// a small paintbrush, tip down-left, for the sign on touch screens (where there is no V key)
function brushMark(ctx, x, y, zoom) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(zoom, zoom)
  ctx.rotate(-Math.PI / 4)
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.roundRect(-2.5, -11, 5, 12, 2)
  ctx.fill()
  ctx.fillStyle = '#c9ced8'
  ctx.fillRect(-3, 1, 6, 3)
  ctx.fillStyle = CORAL
  ctx.beginPath()
  ctx.moveTo(-3, 4)
  ctx.quadraticCurveTo(-3.5, 9, 0, 12)
  ctx.quadraticCurveTo(3.5, 9, 3, 4)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

// The superpower meter: fills with creative acts; when full the figure's power is ready to use.
const POWER_NAMES = { heart: 'HEART BOUNCE', sling: 'BUBBLE SLING', frame: 'FRAME DROP', dig: 'DIG DIVE', echo: 'ECHO STAIRS' }
function drawPower(ctx, state) {
  const p = state.power
  if (!p?.id || state.mode === 'creative') return
  const x = W - 150
  const y = 20
  const ready = p.ready
  const glow = ready ? 0.6 + 0.4 * Math.sin(state.time * 5) : 1
  text(ctx, touch ? 'POWER' : 'POWER  F', x, y + 2, 8, ready ? GOLD : PAPER, 'left')
  ctx.fillStyle = INK
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.roundRect(x + 60, y - 4, 72, 8, 4)
  ctx.fill()
  ctx.globalAlpha = glow
  ctx.fillStyle = GOLD
  ctx.beginPath()
  ctx.roundRect(x + 60, y - 4, Math.max(4, 72 * Math.min(1, p.charge)), 8, 4)
  ctx.fill()
  ctx.globalAlpha = 1
  if (ready) text(ctx, `${POWER_NAMES[p.id] ?? 'POWER'} READY`, x + 66, y + 20, 7, GOLD)
}

// Energy is the colour around the figure (state.vigor): full in colour, low in grey.
function drawEnergy(ctx, state) {
  const vigor = state.vigor ?? state.energy
  if (vigor == null || (!state.palette?.visible && vigor >= 0.99)) return
  text(ctx, 'ENERGY', 18, 22, 8, PAPER, 'left')
  if (vigor < 0.6 && state.mode !== 'creative') {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(state.time * 3)
    text(ctx, 'PAINT AROUND YOU', 186, 22, 7, GOLD, 'left')
    ctx.globalAlpha = 1
  }
  ctx.fillStyle = INK
  ctx.globalAlpha = 0.55
  ctx.beginPath()
  ctx.roundRect(82, 16, 96, 12, 6)
  ctx.fill()
  ctx.globalAlpha = 1
  const fill = Math.max(0, Math.min(1, vigor))
  if (fill > 0) {
    ctx.fillStyle = fill >= 1 ? MINT : GOLD
    ctx.beginPath()
    ctx.roundRect(84, 18, Math.max(8, 92 * fill), 8, 4)
    ctx.fill()
  }
}

function drawPalette(ctx, state) {
  const { palette } = state
  if (!palette?.visible || touch) return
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
  if (d.guide && d.samples?.length) {
    drawGuide(ctx, d, a, w, h, state.time)
    return
  }
  if (!d.strokes?.length) text(ctx, 'DRAW HERE', a.x + w / 2, a.y + h / 2, 8, PAPER)
}

// The drawing guide: the shape to draw as a dashed outline, each part turning gold once it has been
// drawn over, and a line saying what to draw and how far along it is.
const GUIDE_WORDS = { crane: 'TRACE THE CRANE', flower: 'DRAW A FLOWER' }
function drawGuide(ctx, d, a, w, h, time) {
  const pulse = 0.55 + 0.25 * Math.sin(time * 3)
  ctx.save()
  ctx.lineCap = 'round'
  d.samples.forEach(([u, v], i) => {
    const x = a.x + u * w
    const y = a.y + v * h
    const done = d.covered?.[i]
    ctx.fillStyle = done ? GOLD : PAPER
    ctx.globalAlpha = done ? 0.95 : pulse
    ctx.beginPath()
    ctx.arc(x, y, done ? 3 : 2.2, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.globalAlpha = 1
  const share = Math.round((d.coverage ?? 0) * 100)
  const words = GUIDE_WORDS[d.guide] ?? 'DRAW HERE'
  text(ctx, share > 0 ? `${words}  ${share}%` : words, a.x + w / 2, a.y - 10, 8, share > 0 ? GOLD : PAPER)
  ctx.restore()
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
  drawPower(ctx, state)
  drawPalette(ctx, state)
  drawHint(ctx, state)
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
  title(ctx, 'PAINT IT BACK', 82, 32, t)
  const lv = menu.level ?? { number: 1, name: 'The Grey Forest' }
  text(ctx, `LEVEL ${lv.number}  ${lv.name}`.toUpperCase(), W / 2, 126, 8, MINT)

  const hop = Math.abs(Math.sin(t * 2.4))
  const feet = 330
  ctx.fillStyle = '#070d2c'
  ctx.globalAlpha = 0.6
  ctx.beginPath()
  ctx.ellipse(W / 2, feet + 6, 56 - hop * 6, 9 - hop, 0, 0, 7)
  ctx.fill()
  ctx.globalAlpha = 1
  art.drawCharacter?.(ctx, who.id, W / 2, feet - hop * 7, 3.4, 'happy')

  const nudge = Math.sin(t * 2.5) * 3
  text(ctx, '<', 176 - nudge, 268, 26, GOLD)
  text(ctx, '>', W - 176 + nudge, 268, 26, GOLD)
  menu.characters.forEach((c, i) => {
    ctx.fillStyle = i === menu.index ? GOLD : '#2c3d8a'
    ctx.fillRect(W / 2 - (menu.characters.length * 16) / 2 + i * 16 + 3, 350, 10, 4)
  })
  text(ctx, who.name.toUpperCase(), W / 2, 376, 20, PAPER)
  text(ctx, who.ability.toUpperCase(), W / 2, 398, 8, MINT)
  if (who.power) text(ctx, `POWER: ${who.power.name} - ${who.power.text}`.toUpperCase(), W / 2, 414, 7, GOLD)
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 2.5)
  text(ctx, touch ? 'TAP TO START' : 'PRESS ENTER TO START', W / 2, 438, 12, GOLD)
  ctx.globalAlpha = 1
  ctx.restore()
}
