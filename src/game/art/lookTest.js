import { PAL, COLOUR, GREY_BACK, GREY_NEAR, GREY_PLAY, mix, rng, makeCanvas, floor, pawn, pawnShadow, buildOverlay, buildStamp, stamp, createMatte } from './kit.js'
import { FAR_DIP, MID_DIP } from './scenery.js'
import { figure } from './figures.js'
import { sky, hills, HILL_FAR, HILL_NEAR, FAR_TREES, canopy, tree, shaft, bigTree, flower, mushroom, fern, blades, leafBranch, owl, FLOWER_TONES } from './forest.js'

const W = 640
const H = 486
const M = 48
const LW = W + M * 2
const GROUND = 384
const HOP = 1.5
const HOP_START = 316
const HOP_STEP = 17
const HOP_COUNT = 5
const HOP_HEIGHT = 34
const GLINT = mix(PAL.teal, PAL.mist, 0.5)

const FLOWERS = [
  [-14, 0, 0], [14, 1, 3], [40, 2, 2], [118, 1, 1], [146, 0, 4], [214, 2, 0], [242, 0, 5], [270, 1, 2],
  [330, 2, 0], [358, 0, 1], [436, 1, 2], [464, 2, 3], [492, 0, 5], [552, 1, 4], [580, 2, 0], [650, 0, 2],
]

function layer(draw, th) {
  const c = makeCanvas(LW, H)
  const ctx = c.getContext('2d')
  draw(ctx, th, rng(31))
  return c
}

function drawSky(ctx, th, r) {
  sky(ctx, th, LW, H, r)
  hills(ctx, th, HILL_FAR, LW, H, 250, 70, 120, 0.6)
}

function drawFar(ctx, th, r) {
  hills(ctx, th, HILL_NEAR, LW, H, 290, 62, 150, 2.4)
  tree(ctx, th, 'tall', M + 150, 300, 120, 30, FAR_TREES, FAR_TREES, null, 6)
  tree(ctx, th, 'broad', M + 470, 300, 110, 34, FAR_TREES, FAR_TREES, null, -8)
  canopy(ctx, th, FAR_TREES, LW, H, 286, 30, 54, r, FAR_DIP)
}

function drawMid(ctx, th, r) {
  canopy(ctx, th, PAL.teal, LW, H, 336, 28, 50, r, MID_DIP)
  tree(ctx, th, 'broad', M + 96, 392, 252, 62, PAL.teal, PAL.petrol, GLINT, -18)
  tree(ctx, th, 'tiered', M + 372, 392, 296, 66, PAL.teal, PAL.petrol, GLINT, 20)
  tree(ctx, th, 'tall', M + 236, 392, 210, 46, PAL.teal, PAL.petrol, GLINT, 8)
  if (th.shafts) {
    shaft(ctx, M + 300, 64, H, 150)
    shaft(ctx, M + 520, 44, H, 150)
  }
}

function drawNear(ctx, th, r) {
  canopy(ctx, th, PAL.petrol, LW, H, 374, 15, 28, r)
  bigTree(ctx, th, M + 590, 396, 330)
}

function drawGround(ctx, th) {
  floor(ctx, th, 0, GROUND, LW, H - GROUND)
  mushroom(ctx, th, M + 404, GROUND, 20)
  mushroom(ctx, th, M + 84, GROUND, 15, PAL.mustard)
  FLOWERS.forEach(([x, kind, tone], i) => flower(ctx, th, M + x, GROUND, kind, FLOWER_TONES[tone], 30 + ((i * 7) % 4) * 6, (kind - 2) * 1.2, th.light ? 0 : 1))
}

function drawFront(ctx) {
  fern(ctx, M + 34, H + 4, 108, -0.2)
  fern(ctx, M + 112, H + 8, 78, 0.3)
  blades(ctx, M + 520, H + 2, 64, 8)
  leafBranch(ctx, M - 16, -6, 220, 0.28)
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
  const set = (back, near, play) => [
    { canvas: layer(drawSky, back), drift: 0.05 },
    { canvas: layer(drawFar, back), drift: 0.15 },
    { canvas: layer(drawMid, back), drift: 0.35 },
    { canvas: layer(drawNear, near), drift: 0.65 },
    { canvas: layer(drawGround, play), drift: 1 },
  ]
  const frame = makeCanvas(W, H)
  return {
    grey: set(GREY_BACK, GREY_NEAR, GREY_PLAY),
    colour: set(COLOUR, COLOUR, COLOUR),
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
  owl(ctx, 452, 152, time, { mood: 'smug', vacuum: true, facing: -1 })
  pawnShadow(ctx, hop.x, GROUND, hop.lift)
  figure(ctx, null, hop.x, GROUND - hop.lift, hop.squash, hop.face, time, 'happy', hop.tilt, false)
  ctx.restore()

  ctx.drawImage(scene.front, -M - cam * 1.5, 0)
  ctx.drawImage(scene.overlay, 0, 0)
  ctx.restore()
}
