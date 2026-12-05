import {
  PAL, TONE, COLOUR, GREY_BACK, GREY_PLAY, mix, css, makeCanvas, fill, poly, turn, solid, lightFrom,
  block, book, floor, crate, pot, pawn, pawnShadow, cloud, windowFrame, lampHalo, nightstand,
  die, pencil, rings, bunting, buildOverlay, buildStamp, stamp, createMatte,
} from './kit.js'

const W = 640
const H = 486
const M = 48
const LW = W + M * 2
const GROUND = 398
const LAMP = [462, 170]
const HOP = 1.5
const HOP_START = 316
const HOP_STEP = 17
const HOP_COUNT = 5
const HOP_HEIGHT = 34

function layer(draw, th) {
  const c = makeCanvas(LW, H)
  const ctx = c.getContext('2d')
  ctx.translate(M, 0)
  draw(ctx, th)
  return c
}

function drawSky(ctx, th) {
  ctx.fillStyle = css(th.ink(PAL.sky))
  ctx.fillRect(-M, 0, LW, H)
  cloud(ctx, th, -30, 96, 250, TONE.cloudDark)
  cloud(ctx, th, 300, 40, 300, TONE.cloudLight)
  cloud(ctx, th, 520, 300, 220, TONE.cloudDark)
  cloud(ctx, th, 40, 250, 200, TONE.cloudLight)
  cloud(ctx, th, 250, 330, 260, TONE.cloudLight)
  windowFrame(ctx, th, 214, 52, 150, 262)
}

function drawFar(ctx, th) {
  const hill = []
  for (let x = -M; x <= W + M; x += 8) hill.push([x, 344 - 22 * Math.sin((x + 60) / 150)])
  hill.push([W + M, H], [-M, H])
  fill(ctx, poly(hill, 0), th.ink(TONE.farMid))
  if (th.light) lampHalo(ctx, LAMP[0], LAMP[1])
  nightstand(ctx, th, 384, 240, 172, 150, LAMP[0])
}

function drawBooks(ctx, th) {
  const tones = [mix(PAL.sky, PAL.indigo, 0.62), TONE.mauve, PAL.indigo, mix(PAL.sky, PAL.indigo, 0.45)]
  const rows = [[-44, 270, 44, 0, 0], [-22, 224, 34, 1, 1], [-46, 238, 40, 2, 0], [-12, 172, 32, 3, -1]]
  let y = GROUND + 2
  for (const [x, w, h, tone, pages] of rows) {
    y -= h
    book(ctx, th, x, y, w, h, tones[tone], pages, [0, 3])
  }
  const lean = turn([[136, 318], [296, 318], [296, 340], [136, 340]], 216, 329, -1.93)
  solid(ctx, th, poly(lean, 4), tones[1], null)
}

function drawBlocks(ctx, th) {
  const left = lightFrom(1)
  const right = lightFrom(-1)
  block(ctx, th, 'box', 140, 350, 50, 50, PAL.sage, left)
  block(ctx, th, 'box', 144, 304, 44, 46, TONE.plum, left)
  block(ctx, th, 'dome', 144, 280, 44, 24, PAL.coral, left)
  block(ctx, th, 'roof', 200, 360, 54, 40, PAL.ochre, left)

  block(ctx, th, 'box', 514, 332, 36, 68, TONE.plum, right)
  block(ctx, th, 'box', 602, 332, 36, 68, TONE.plum, right)
  block(ctx, th, 'arch', 506, 284, 140, 50, PAL.ochre, right)
  block(ctx, th, 'box', 550, 236, 50, 48, PAL.sage, right)
  block(ctx, th, 'roof', 540, 198, 70, 40, PAL.coral, right)
}

function drawGround(ctx, th) {
  floor(ctx, th, -M, GROUND, LW, H - GROUND)
  crate(ctx, th, 456, GROUND - 36, 36, 36, lightFrom(1))
}

function drawFront(ctx) {
  die(ctx, 44, 438, 100, 0.13)
  pencil(ctx, 84, 473, 190, 17, -0.04)
  rings(ctx, 612, H + 4, 1)
  bunting(ctx, 396, -10, 706, 26, 46, 5)
}

const TONGUES = [
  { y: 118, angle: Math.PI + 0.42, len: 116, width: 8, bend: 14, phase: 0, drops: [[20, 7], [38, 5]] },
  { y: 232, angle: Math.PI - 0.04, len: 170, width: 9.5, bend: -20, phase: 1.7, drops: [[24, 8.5]] },
  { y: 336, angle: Math.PI - 0.8, len: 84, width: 7.5, bend: 10, phase: 3.1, drops: [[18, 6], [33, 4.5]] },
  { y: 450, angle: Math.PI + 0.1, len: 130, width: 10, bend: 10, phase: 4.6, drops: [[22, 7]] },
]

const edgeX = (y, t) => 300 + 8 * Math.sin(t * 0.25) + 13 * Math.sin(y / 74 + 1 + t * 0.1) + 6 * Math.sin(y / 29 + 2 - t * 0.15)

function drawMask(ctx, sprite, t, shift) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)
  ctx.translate(shift, 0)
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.moveTo(W + M, -10)
  for (let y = -10; y <= H + 10; y += 10) ctx.lineTo(edgeX(y, t) + 16, y)
  ctx.lineTo(W + M, H + 10)
  ctx.closePath()
  ctx.fill()
  for (let y = -10; y <= H + 10; y += 9) stamp(ctx, sprite, edgeX(y, t) + 16, y, 12)

  for (const tongue of TONGUES) {
    const len = tongue.len * (0.82 + 0.18 * Math.sin(t * 0.3 + tongue.phase))
    const dx = Math.cos(tongue.angle)
    const dy = Math.sin(tongue.angle)
    const bx = edgeX(tongue.y, t) + 20
    const at = s => {
      const bend = tongue.bend * Math.sin(Math.PI * Math.min(1, s))
      return [bx + dx * len * s - dy * bend, tongue.y + dy * len * s + dx * bend]
    }
    const steps = Math.ceil(len / 4)
    for (let i = 0; i <= steps; i++) {
      const s = i / steps
      const [x, y] = at(s)
      stamp(ctx, sprite, x, y, tongue.width * (1.25 - 0.45 * s))
    }
    const [tx, ty] = at(1)
    stamp(ctx, sprite, tx, ty, tongue.width * 1.15)
    for (const [gap, r] of tongue.drops) {
      const [px, py] = at(1 + (gap + 3 * Math.sin(t * 0.4 + gap)) / len)
      stamp(ctx, sprite, px, py, r)
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

function build() {
  const set = (back, play) => [
    { canvas: layer(drawSky, back), drift: 0.08 },
    { canvas: layer(drawFar, back), drift: 0.25 },
    { canvas: layer(drawBooks, back), drift: 0.5 },
    { canvas: layer(drawBlocks, play), drift: 0.85 },
    { canvas: layer(drawGround, play), drift: 1 },
  ]
  const frame = makeCanvas(W, H)
  return {
    grey: set(GREY_BACK, GREY_PLAY),
    colour: set(COLOUR, COLOUR),
    front: layer(drawFront, COLOUR),
    frame,
    frameCtx: frame.getContext('2d'),
    matte: createMatte(W, H),
    sprite: buildStamp(),
    overlay: buildOverlay(W, H),
  }
}

function ping(n) {
  const span = HOP_COUNT * 2
  const m = ((n % span) + span) % span
  return m <= HOP_COUNT ? m : span - m
}

function hopState(time) {
  const n = Math.floor(time / HOP)
  const p = time / HOP - n
  const from = HOP_START + ping(n) * HOP_STEP
  const to = HOP_START + ping(n + 1) * HOP_STEP
  let u = 0
  let lift = 0
  let squash = 1
  if (p < 0.24) {
    squash = 1 - 0.27 * Math.sin((p / 0.24) * Math.PI * 0.5)
  } else if (p < 0.72) {
    u = (p - 0.24) / 0.48
    lift = 4 * HOP_HEIGHT * u * (1 - u)
    const target = 1.05 + 0.19 * Math.abs(1 - 2 * u)
    squash = 0.73 + (target - 0.73) * Math.min(1, u / 0.14)
  } else {
    u = 1
    const s = (p - 0.72) / 0.28
    squash = 1 - 0.3 * Math.exp(-4.5 * s) * Math.cos(s * Math.PI * 3)
  }
  const face = to > from ? 1 : -1
  const airborne = p >= 0.24 && p < 0.72
  return { x: from + (to - from) * u, lift, squash, face, tilt: airborne ? face * 0.09 * (1 - 2 * u) : 0 }
}

function stack(ctx, layers, cam) {
  for (const l of layers) ctx.drawImage(l.canvas, -M - cam * l.drift, 0)
}

let scene = null

export function drawLookTest(ctx, timeSeconds) {
  if (!scene) scene = build()
  const time = Number.isFinite(timeSeconds) ? timeSeconds : 0
  const cam = Math.sin(time * 0.22) * 16
  const f = scene.frameCtx
  const hop = hopState(time)

  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'

  stack(ctx, scene.grey, cam)

  stack(f, scene.colour, cam)
  drawMask(scene.matte.ctx, scene.sprite, time, -cam)
  scene.matte.resolve(cam, 0)
  f.globalCompositeOperation = 'destination-in'
  f.drawImage(scene.matte.matte, 0, 0)
  f.globalCompositeOperation = 'source-over'
  ctx.drawImage(scene.frame, 0, 0)
  ctx.drawImage(scene.matte.seam, 0, 0)

  ctx.save()
  ctx.translate(-cam, 0)
  pot(ctx, COLOUR, 416, GROUND - 32, true, time)
  pawnShadow(ctx, hop.x, GROUND, hop.lift)
  pawn(ctx, hop.x, GROUND - hop.lift, hop.squash, hop.face, time, 1, hop.tilt)
  ctx.restore()

  ctx.drawImage(scene.front, -M - cam * 1.5, 0)
  ctx.drawImage(scene.overlay, 0, 0)
  ctx.restore()
}
