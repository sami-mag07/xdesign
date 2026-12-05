import {
  PAL, TONE, MOON, SKY_MORNING, COLOUR, GREY_BACK, GREY_NEAR, GREY_PLAY, DUSK, NIGHT, NIGHT_GREY, blend,
  css, mix, rng, makeCanvas, fill, box, disc, ground, pile, crate, pawnShadow, buildOverlay, createMatte,
} from './kit.js'
import {
  bigTree, branch, stump, fern, leafBranch, flower, flowerHead, flowerPose, mushroom, log, cloudPlatform, towerCrane, hut, bucket, owl, animal, driftLeaf, FLOWER_TONES,
} from './forest.js'
import { drawSkyLayer, drawFarLayer, drawMidLayer, drawNearLayer, drawShaftLayer, drawFrontGround, drawFrontTop } from './scenery.js'
import { createPaintMask } from './mask.js'
import { figure, figureReach } from './figures.js'

const VIEW_W = 640
const VIEW_H = 486
const DRIFT = { sky: 0.05, far: 0.15, mid: 0.35, near: 0.65, front: 1.45, close: 2 }
const SWAY = { far: 0.003, mid: 0.006, near: 0.008, front: 0.014 }
const HORIZON = 392
const STROKE_WIDTH = 9
const HUT_BOX = { w: 168, h: 112 }
const STARS = 24
const FIREFLIES = 7
const MIST = [150, 176, 226]
const NIGHT_FRONT = [5, 7, 20]
const WINDOW_LIGHT = [255, 214, 120]
const LEAVES = 3
const CLOSE_GAP = 2100
const RISE_TONES = [PAL.coral, PAL.mustard, PAL.blue, PAL.pink, PAL.violet]
const RAIN_TIME = 4
const RAIN_DROPS = 36
const DRAIN_REACH = 900
const POP_TIME = 0.45
const HIGH_LANDING = 0.5
const FLOWER_BOX = 32
const FLOWER_PATCH = 52
const OWL_BOX = { w: 64, h: 72 }
const FLOOD_DARK = 0.5
const FLOOD_CLEAR = 1.3
const CREATIVE_DIM = 0.3
const ANIMALS = [['rabbit', -150], ['fox', -84], ['bird', 78], ['rabbit', 132]]

const ease = t => t * t * (3 - 2 * t)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

const flowerTone = i => FLOWER_TONES[(i * 7 + 3) % FLOWER_TONES.length]
const flowerHeight = i => 30 + ((i * 7) % 4) * 6
const toneOf = (value, fallback) => {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return [1, 3, 5].map(k => parseInt(value.slice(k, k + 2), 16))
  return fallback
}
const flowerSpot = f => ({ x: f.x + (f.w ?? FLOWER_BOX) / 2, base: f.y + (f.h ?? FLOWER_BOX) })

const COLOUR_SOURCES = {
  paint(mask, event, flowers) {
    const f = flowers.find(item => item.id === event.id)
    if (!f) return false
    const spot = flowerSpot(f)
    mask.grow({ x: spot.x, y: spot.base - 22, r: FLOWER_PATCH, time: 0.5 })
    return true
  },
}

const SOLID_FLOOR_GAP = 8

function openTops(s, solids) {
  let spans = [[s.x, s.x + s.w]]
  for (const o of solids) {
    if (o === s || o.y > s.y - 1 || o.y + o.h <= s.y - 1) continue
    spans = spans.flatMap(([a, b]) => {
      const out = []
      if (o.x > a) out.push([a, Math.min(b, o.x)])
      if (o.x + o.w < b) out.push([Math.max(a, o.x + o.w), b])
      return out.filter(([c, d]) => d - c > 1)
    })
  }
  const walled = x => solids.some(o => o !== s && o.y <= s.y + 12 && o.y + o.h > s.y && o.x <= x && o.x + o.w >= x)
  return spans.map(([a, b]) => ({ x: a, w: b - a, openLeft: !walled(a - 1), openRight: !walled(b + 1) }))
}

function drawPlay(ctx, th, level) {
  const worldH = level.height ?? VIEW_H
  const perches = level.solids.filter(s => s.oneWay)
  if (level.tree) {
    const top = perches.length ? Math.min(...perches.map(s => s.y)) : level.tree.y - 330
    bigTree(ctx, th, level.tree.x, level.tree.y + 12, Math.max(330, level.tree.y - top + 70))
  }
  for (const s of perches) branch(ctx, th, s.x, s.y, s.w, s.h, level.tree ? level.tree.x : s.x + s.w / 2)
  if (level.perch) {
    const cx = level.perch.x + level.perch.w / 2
    const under = level.solids.filter(o => !o.oneWay && o.x <= cx && o.x + o.w >= cx && o.y >= level.perch.y).map(o => o.y)
    stump(ctx, th, level.perch.x, level.perch.y, level.perch.w, under.length ? Math.min(...under) : worldH)
  }
  drawPits(ctx, th, level, worldH)
  for (const s of level.solids) {
    if (s.oneWay) continue
    const grounded = s.y + s.h >= worldH - SOLID_FLOOR_GAP
    ctx.save()
    if (!grounded) {
      ctx.beginPath()
      box(s.x, s.y, s.w, s.h, Math.min(12, s.h / 2))(ctx)
      ctx.clip()
    }
    ground(ctx, th, s.x, s.y, s.w, s.h)
    ctx.restore()
  }
  const masses = level.solids.filter(s => !s.oneWay)
  for (const s of masses) {
    const thick = s.h >= 48 ? 13 : 8
    for (const top of openTops(s, masses)) {
      pile(ctx, th, top.x, s.y, top.w, thick, top.openLeft, top.openRight)
      if (s.h < 48) continue
      for (let cell = Math.ceil(top.x / 290); cell * 290 + 40 < top.x + top.w; cell++) {
        const x = cell * 290 + 24 + ((cell * 53) % 90)
        if (x > top.x + 14 && x < top.x + top.w - 14) mushroom(ctx, th, x, s.y, 13 + ((cell * 7) % 6), cell % 2 ? PAL.coral : PAL.mustard)
      }
    }
  }
}

// The gaps in the ground: a pit that darkens into depth, with roots hanging off both edges, instead
// of the background showing through as a flat block.
const GRID_PX = 32
function drawPits(ctx, th, level, worldH) {
  const floor = level.solids
    .filter(s => !s.oneWay && s.y + s.h >= worldH - SOLID_FLOOR_GAP)
    .sort((a, b) => a.x - b.x)
  const deep = th.ink(TONE.earthLow)
  const root = th.ink(mix(TONE.earthLow, PAL.ink, 0.5))
  for (let i = 0; i + 1 < floor.length; i++) {
    const left = floor[i]
    const right = floor[i + 1]
    const x0 = left.x + left.w
    const x1 = right.x
    if (x1 - x0 < 8) continue
    const top = Math.min(left.y, right.y)
    // a pit at floor level opens onto the forest behind; a pit cut into a cliff shows its own
    // earth walls, solid from the rim down
    const inCliff = top < worldH - 6 * GRID_PX
    const g = ctx.createLinearGradient(0, top, 0, Math.min(worldH, top + 200))
    g.addColorStop(0, css(inCliff ? mix(deep, th.ink(TONE.earthMid), 0.5) : deep, inCliff ? 1 : 0))
    g.addColorStop(0.3, css(deep, inCliff ? 1 : 0.75))
    g.addColorStop(1, css(mix(deep, PAL.ink, 0.4), 1))
    ctx.fillStyle = g
    ctx.fillRect(x0 - 2, inCliff ? top + 6 : top - 30, x1 - x0 + 4, worldH - top + 30)
    // soft shade along both walls
    for (const [x, dir] of [[x0, 1], [x1, -1]]) {
      const w = ctx.createLinearGradient(x, 0, x + dir * 26, 0)
      w.addColorStop(0, css(PAL.ink, 0.35))
      w.addColorStop(1, css(PAL.ink, 0))
      ctx.fillStyle = w
      ctx.fillRect(dir > 0 ? x : x - 26, Math.min(left.y, right.y), 26, worldH)
    }
    // roots hanging off the edges
    ctx.strokeStyle = css(root)
    ctx.lineCap = 'round'
    for (const [x, edgeTop, dir] of [[x0, left.y, 1], [x1, right.y, -1]]) {
      for (let k = 0; k < 3; k++) {
        const rx = x + dir * (3 + k * 6)
        const len = 22 + ((x * 7 + k * 13) % 26)
        ctx.lineWidth = 2.6 - k * 0.6
        ctx.beginPath()
        ctx.moveTo(rx, edgeTop + 14 + k * 4)
        ctx.bezierCurveTo(rx + dir * 6, edgeTop + 14 + len * 0.4, rx - dir * 4, edgeTop + 14 + len * 0.7, rx + dir * 3, edgeTop + 14 + len)
        ctx.stroke()
      }
    }
  }
}

// Fig's Frame Drop: a frame as a design tool draws it when selected, a blue outline with square
// handles, standing in the air as a platform
const FRAME_BLUE = [13, 153, 255]
function drawFrame(ctx, b) {
  ctx.save()
  ctx.fillStyle = css(FRAME_BLUE, 0.22)
  ctx.fillRect(b.x, b.y, b.w, b.h)
  ctx.strokeStyle = css(FRAME_BLUE)
  ctx.lineWidth = 2.5
  ctx.strokeRect(b.x, b.y, b.w, b.h)
  for (const [hx, hy] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(hx - 4, hy - 4, 8, 8)
    ctx.strokeStyle = css(FRAME_BLUE)
    ctx.lineWidth = 1.6
    ctx.strokeRect(hx - 4, hy - 4, 8, 8)
  }
  ctx.fillStyle = css(FRAME_BLUE)
  ctx.font = "8px 'Press Start 2P', monospace"
  ctx.fillText('Frame', b.x + 2, b.y - 7)
  ctx.restore()
}

// Elle's Echo Stairs: a sung note hanging in the air, a white pill with a sound wave across it
function drawNote(ctx, b) {
  ctx.save()
  const r = b.h / 2
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.strokeStyle = css(PAL.ink)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(b.x, b.y, b.w, b.h, r)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = css(PAL.ink)
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  const bars = [3, 6, 9, 5, 8, 4, 7, 3]
  bars.forEach((hgt, i) => {
    const x = b.x + 8 + (i * (b.w - 16)) / (bars.length - 1)
    ctx.beginPath()
    ctx.moveTo(x, b.y + b.h / 2 - hgt / 2)
    ctx.lineTo(x, b.y + b.h / 2 + hgt / 2)
    ctx.stroke()
  })
  ctx.restore()
}

// Ramp fields and the paths drawn in them. The field is a dashed frame with a label; each path is
// a thick line of paint in the colour it was drawn with, with a dark edge underneath so it reads as
// something to stand on.
function drawPathField(ctx, state) {
  const a = state.pathArea
  if (a) {
    const creative = state.mode === 'creative'
    const pulse = 0.35 + 0.15 * Math.sin(state.time * 2.6)
    ctx.save()
    ctx.setLineDash([9, 7])
    ctx.lineDashOffset = -state.time * 14
    ctx.strokeStyle = css(PAL.cream, creative ? 0.8 : pulse)
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.roundRect(a.x, a.y, a.w, a.h, 14)
    ctx.stroke()
    ctx.setLineDash([])
    if (creative) {
      ctx.fillStyle = css(PAL.cream, 0.08)
      ctx.fill()
    }
    ctx.fillStyle = css(PAL.cream, creative ? 0.95 : 0.7)
    ctx.font = "9px 'Press Start 2P', monospace"
    ctx.textAlign = 'center'
    ctx.fillText(state.paths?.length ? 'DRAW YOUR WAY' : 'DRAW YOUR WAY: A RAMP, A BRIDGE', a.x + a.w / 2, a.y + 16)
    ctx.restore()
  }
  for (const p of state.paths ?? []) {
    const pts = p.points
    if (pts.length < 2) continue
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const trace = (dy) => {
      ctx.beginPath()
      pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y + dy) : ctx.moveTo(pt.x, pt.y + dy)))
      ctx.stroke()
    }
    ctx.strokeStyle = css(PAL.ink, 0.55)
    ctx.lineWidth = 9
    trace(3)
    ctx.strokeStyle = p.color ?? css(PAL.coral)
    ctx.lineWidth = 7
    trace(0)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
    ctx.lineWidth = 2
    trace(-2)
    ctx.restore()
  }
}

function drawBody(ctx, th, b) {
  if (b.kind === 'frame') return drawFrame(ctx, b)
  if (b.kind === 'note') return drawNote(ctx, b)
  if (b.kind === 'plank') log(ctx, th, b.x, b.y, b.w, b.h, b.angle ?? 0, Math.round(b.w + b.h + (b.id?.length ?? 0) + (b.id?.charCodeAt(b.id.length - 1) ?? 0)))
  else if (b.kind === 'cloud') cloudPlatform(ctx, th, b.x, b.y, b.w, b.h)
  else if (b.kind !== 'crane') crate(ctx, th, b.x, b.y, b.w, b.h)
}

function drawBrush(ctx, x, y, size, angle, paint, glow, time, grip = 0) {
  ctx.save()
  ctx.translate(x, y)
  if (glow) {
    ctx.fillStyle = css(PAL.cream, 0.4 + 0.1 * Math.sin(time * 2.4))
    ctx.beginPath()
    ctx.arc(0, 0, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.rotate(angle)
  ctx.scale(size, size)
  ctx.translate(0, grip)
  fill(ctx, box(-3.5, -44, 7, 24, 3.5), TONE.wood)
  fill(ctx, box(-4.5, -22, 9, 8, 2), TONE.metal)
  ctx.fillStyle = paint
  ctx.beginPath()
  ctx.moveTo(-5, -15)
  ctx.lineTo(5, -15)
  ctx.quadraticCurveTo(5, -6, 0, 0)
  ctx.quadraticCurveTo(-5, -6, -5, -15)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

// Background layers are drawn with headroom above the screen: trees reach past the top of their
// layer, and in a tall level (the owl's tree) the layers slide down as the camera climbs, which
// would show a crown cut flat where the canvas ended. `pad` is that headroom; the layer keeps its
// own coordinates and is drawn `pad` higher. `blur` softens distant layers for depth.
const LAYER_PAD = 220
function layerCanvas(width, height, draw, th, { pad = 0, blur = 0 } = {}) {
  const c = makeCanvas(width, height + pad)
  const ctx = c.getContext('2d')
  ctx.translate(0, pad)
  draw(ctx, th, width, height, rng(31))
  c.pad = pad
  if (!blur || !('filter' in ctx)) return c
  const soft = makeCanvas(c.width, c.height)
  const sctx = soft.getContext('2d')
  sctx.filter = `blur(${blur}px)`
  sctx.drawImage(c, 0, 0)
  soft.pad = pad
  return soft
}

// the same picture in one flat colour, for the front layers at night
function nightCopy(canvas) {
  const c = makeCanvas(canvas.width, canvas.height)
  const ctx = c.getContext('2d')
  ctx.drawImage(canvas, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = css(NIGHT_FRONT)
  ctx.fillRect(0, 0, c.width, c.height)
  c.pad = canvas.pad ?? 0
  return c
}

export function drawCharacter(ctx, id, x, y, scale = 1, mood = 'neutral') {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  figure(ctx, id, 0, 0, 1, 1, performance.now() / 1000, mood, 0, true)
  ctx.restore()
}

function createScene(level) {
  const worldW = level.width
  const worldH = level.height ?? VIEW_H
  const span = Math.max(0, worldW - VIEW_W)
  const widthFor = drift => Math.ceil(VIEW_W + span * drift) + 2

  const build = (back, near, play, skyTheme = back, mid = back) => ({
    sky: layerCanvas(widthFor(DRIFT.sky), VIEW_H, drawSkyLayer, skyTheme, { pad: LAYER_PAD }),
    far: layerCanvas(widthFor(DRIFT.far), VIEW_H, drawFarLayer, back, { pad: LAYER_PAD, blur: 1.4 }),
    mid: layerCanvas(widthFor(DRIFT.mid), VIEW_H, drawMidLayer, mid, { pad: LAYER_PAD, blur: 0.6 }),
    near: layerCanvas(widthFor(DRIFT.near), VIEW_H, drawNearLayer, near, { pad: LAYER_PAD }),
    play: layerCanvas(worldW, worldH, (ctx, th) => drawPlay(ctx, th, level), play),
    theme: play,
    back,
  })
  const morning = level.color === 0 && !level.night
  const grey = build(GREY_BACK, GREY_NEAR, GREY_PLAY, morning ? { ...GREY_BACK, sky: SKY_MORNING, greySky: GREY_BACK.ink } : GREY_BACK)
  const colour = build(COLOUR, COLOUR, COLOUR, morning ? { ...COLOUR, sky: SKY_MORNING } : COLOUR)
  const skyTone = morning ? SKY_MORNING.top : PAL.sky
  // the front is two layers: ferns stand on the world's ground, branches hang from the frame's top
  const front = layerCanvas(widthFor(DRIFT.front), VIEW_H, drawFrontGround, COLOUR)
  const frontNight = nightCopy(front)
  const frontTop = layerCanvas(widthFor(DRIFT.front), VIEW_H, drawFrontTop, COLOUR, { pad: LAYER_PAD })
  const frontTopNight = nightCopy(frontTop)
  const shafts = layerCanvas(widthFor(DRIFT.mid), VIEW_H, drawShaftLayer, COLOUR, { pad: LAYER_PAD })
  let nightSets = null
  const nightSet = () => {
    if (!nightSets) {
      nightSets = {
        grey: build(NIGHT_GREY.far, NIGHT_GREY.near, NIGHT_GREY.play, NIGHT_GREY.far, NIGHT_GREY.mid),
        colour: build(NIGHT.far, NIGHT.near, NIGHT.play, NIGHT.far, NIGHT.mid),
        dusk: layerCanvas(widthFor(DRIFT.sky), VIEW_H, drawSkyLayer, DUSK, { pad: LAYER_PAD }),
      }
    }
    return nightSets
  }
  if (level.night) nightSet()
  const tall = worldH > VIEW_H
  const doorAt = level.door && level.door.x > HUT_BOX.w ? 0.76 : 0.24
  const hutBox = level.door ? { x: level.door.x + level.door.w / 2 - HUT_BOX.w * doorAt, base: level.door.y + level.door.h } : null
  const stars = Array.from({ length: STARS }, (_, i) => ({ x: (i * 197.3) % (VIEW_W + 40), y: 8 + ((i * 83.7) % 190), r: i % 7 === 0 ? 2.4 : i % 3 === 0 ? 1.5 : 0.9, phase: i * 1.7 }))
  const overlay = buildOverlay(VIEW_W, VIEW_H)
  const matte = createMatte(VIEW_W, VIEW_H)
  const frame = makeCanvas(VIEW_W, VIEW_H)
  const fctx = frame.getContext('2d')
  const mask = createPaintMask(worldW, worldH)

  matte.ctx.drawImage(mask.canvas, 0, 0)
  matte.resolve(0, 0)
  fctx.drawImage(matte.matte, 0, 0)
  fctx.drawImage(matte.seam, 0, 0)
  if (level.color !== 0) mask.fill()

  let cover = level.color === 0 ? 'empty' : 'full'
  let lastTime = null
  let drainJob = null
  let floodAt = null
  let flooded = false
  let owlLast = null
  const pops = new Map()
  const blooms = new Map()
  let craneSeen = null
  let flinchAt = -10
  let riseJob = null
  let burstJob = null
  const puffs = []
  const noise = rng(77)

  // The figure's face reacts to what just happened, and a fall into a gap ends in a little show:
  // scared on the way down, then on respawn it pops back in with a ring of paint drops and dizzy
  // stars. Visual only, the engine's timing is untouched. [seconds, rank]: a stronger reaction
  // is not cut short by a weaker one.
  const REACT = { excited: [0.45, 1], strain: [0.3, 1], oof: [0.42, 2], delight: [1.1, 3], dizzy: [1.7, 4] }
  const reaction = { mood: null, until: 0, rank: 0 }
  let respawnAt = -10
  function react(state, mood) {
    const [seconds, rank] = REACT[mood]
    if (state.time < reaction.until && rank < reaction.rank) return
    Object.assign(reaction, { mood, until: state.time + seconds, rank })
  }
  function moodOf(state, player, overGap) {
    // a new level restarts the clock
    if (reaction.until - state.time > 5) reaction.until = 0
    if (respawnAt - state.time > 5) respawnAt = -10
    if (state.time < reaction.until) return reaction.mood
    if (!player.onGround && (player.vy ?? 0) > 0 && (overGap || (player.vy ?? 0) > 900)) return 'scared'
    return player.mood ?? 'neutral'
  }
  const backOut = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2
  function star(ctx, x, y, r, tone, alpha) {
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const d = i % 2 ? r * 0.45 : r
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
    }
    ctx.closePath()
    ctx.fillStyle = css(tone, alpha)
    ctx.fill()
  }
  function drawPlayer(ctx, state, player, px, feet, squash, facing, tilt, overGap) {
    const still = player.onGround && Math.abs(player.vx ?? 0) < 8
    const mood = moodOf(state, player, overGap)
    const id = player.character ?? 'pawn'
    const since = state.time - respawnAt
    if (since >= 0 && since < 0.6) {
      const k = since / 0.6
      const grow = Math.max(0.02, backOut(k))
      ctx.save()
      ctx.translate(px, feet)
      ctx.scale(grow, grow)
      ctx.translate(-px, -feet)
      figure(ctx, id, px, feet, squash, facing, state.time, mood, tilt, still)
      ctx.restore()
      // a ring of paint drops bursting out as it lands back
      const out = 1 - (1 - k) ** 3
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3
        const r = 10 + 48 * out
        const x = px + Math.cos(a) * r
        const y = feet - 22 + Math.sin(a) * r * 0.7 + 26 * k * k
        fill(ctx, disc(x, y, 3.4 * (1 - k) + 0.8), FLOWER_TONES[i % FLOWER_TONES.length], 1 - k)
      }
    } else {
      figure(ctx, id, px, feet, squash, facing, state.time, mood, tilt, still)
    }
    if (since >= 0 && since < REACT.dizzy[0]) {
      const fade = clamp((REACT.dizzy[0] - since) / 0.4, 0, 1) * clamp(since / 0.25, 0, 1)
      const top = feet - 56 * squash
      for (let i = 0; i < 3; i++) {
        const a = since * 7 + (i * Math.PI * 2) / 3
        const front = Math.sin(a) > 0
        star(ctx, px + Math.cos(a) * 15, top + Math.sin(a) * 4, front ? 4.2 : 3.2, [246, 185, 59], fade * (front ? 1 : 0.6))
      }
    }
  }

  function dust(x, y, count) {
    for (let i = 0; i < count; i++) {
      const dir = count === 1 ? 0 : i % 2 ? 1 : -1
      puffs.push({ x: x + dir * (7 + noise() * 6), y: y - 3, vx: dir * (16 + noise() * 14), vy: -8 - noise() * 8, life: 0, max: 0.4 + noise() * 0.15, r: 3 + noise() * 2, tone: PAL.cream, soft: true })
    }
  }

  // Painting outside the flowers brings colour back around the brush. Painting the hut (level 1's
  // last stop) fills it: after enough strokes the whole hut floods with colour, its windows light
  // up, sparks fly and the chimney starts to smoke.
  const HUT_STROKES = 36
  let hutPaint = 0
  let hutDoneAt = -10
  const onHut = (x, y) =>
    hutBox && x > hutBox.x - 12 && x < hutBox.x + HUT_BOX.w + 12 && y > hutBox.base - HUT_BOX.h - 70 && y < hutBox.base + 6
  // Painting the surroundings leaves a soft wash of the brush's colour on them (a tint layer the size
  // of the world, drawn over the scenery with soft-light), so a painted place shows what it was
  // painted with.
  let tint = null
  function tintAt(x, y, colour) {
    if (!tint) {
      tint = makeCanvas(worldW, worldH)
      tint.ctx = tint.getContext('2d')
    }
    const t = tint.ctx
    const g = t.createRadialGradient(x, y, 0, x, y, 54)
    g.addColorStop(0, css(colour, 0.42))
    g.addColorStop(1, css(colour, 0))
    t.fillStyle = g
    t.fillRect(x - 54, y - 54, 108, 108)
  }

  function daub(event, state) {
    const colour = toneOf(state.palette?.colors?.[event.r ?? 0], PAL.coral)
    tintAt(event.x, event.y, colour)
    mask.grow({ x: event.x, y: event.y, r: 30, time: 0.25 })
    if (cover !== 'full') cover = 'mixed'
    if (!onHut(event.x, event.y) || hutDoneAt >= 0) return
    if (++hutPaint < HUT_STROKES) return
    hutDoneAt = state.time
    const cx = hutBox.x + HUT_BOX.w / 2
    const cy = hutBox.base - HUT_BOX.h / 2
    mask.grow({ x: cx, y: cy, r: 190, time: 0.9 })
    react(state, 'delight')
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2
      const v = 90 + noise() * 120
      puffs.push({ x: cx + Math.cos(a) * 40, y: cy + Math.sin(a) * 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 0.9 + noise() * 0.4, r: 2.5 + noise() * 2.5, tone: FLOWER_TONES[i % FLOWER_TONES.length] })
    }
  }

  function handle(event, state, flowers) {
    if (event.type === 'daub') daub(event, state)
    const source = COLOUR_SOURCES[event.type]
    if (source && source(mask, event, flowers) && cover !== 'full') cover = 'mixed'
    if (event.type === 'paint') flinchAt = state.time
    if (event.type === 'hop' && event.r === 2 && !event.id) react(state, 'excited')
    else if (event.type === 'land' && !event.id && (event.r ?? 0) >= 0.75) react(state, 'oof')
    else if (event.type === 'push') react(state, 'strain')
    else if (event.type === 'paint') react(state, 'delight')
    else if (event.type === 'respawn') {
      react(state, 'dizzy')
      respawnAt = state.time
    }
    if (event.type === 'drain') {
      drainJob = { t: 0, time: Math.max(0.1, event.r ?? 5) }
      cover = 'mixed'
    } else if (event.type === 'rise') {
      riseJob = { x: event.x, y: event.y, at: state.time, time: Math.max(0.2, event.r ?? 1.5) }
    } else if (event.type === 'burst') {
      burstJob = { x: event.x, y: event.y, at: state.time }
      riseJob = null
      if (cover !== 'full') cover = 'mixed'
      mask.grow({ x: event.x, y: event.y, r: 150, time: 0.5 })
    } else if (event.type === 'flood') {
      if (burstJob && state.time - burstJob.at < 6 && cover !== 'full') {
        cover = 'mixed'
        flooded = true
        mask.grow({
          x: burstJob.x,
          y: burstJob.y,
          r: Math.hypot(worldW, worldH),
          time: Math.max(0.5, event.r ?? 2),
          then: () => {
            mask.fill()
            cover = 'full'
          },
        })
        return
      }
      floodAt = state.time
    } else if ((event.type === 'land' || event.type === 'hop') && !event.id) {
      if (event.type === 'land' && (event.r ?? 0) >= HIGH_LANDING) dust(event.x, event.y, event.r > 0.8 ? 3 : 2)
      flowers.forEach((f, i) => {
        const dx = flowerSpot(f).x - event.x
        const b = blooms.get(f.id ?? i)
        if (b && Math.abs(dx) < 44) b.kickSpeed += (dx < 0 ? -1 : 1) * (event.type === 'land' ? 70 : 36)
      })
    } else if (event.type === 'return' || event.type === 'crane') {
      if (event.id) pops.set(event.id, state.time)
      if (event.type === 'crane') for (const b of state.bodies ?? []) if (b.kind === 'crane') pops.set(b.id, state.time)
      dust(event.x, event.y, 3)
    } else if (event.type === 'power' && event.id === 'heart') {
      // Heart Bounce: a fountain of little hearts from the take-off
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (noise() - 0.5) * 1.8
        const v = 120 + noise() * 160
        puffs.push({ x: event.x, y: event.y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.8 + noise() * 0.4, r: 3 + noise() * 2, tone: [250, 92, 140], heart: true })
      }
      react(state, 'excited')
    } else if (event.type === 'dig') {
      // Dig Dive: earth flying up where the figure goes in and where it comes out
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + (noise() - 0.5) * 2.2
        const v = 90 + noise() * 140
        puffs.push({ x: event.x, y: event.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.6 + noise() * 0.3, r: 2.5 + noise() * 3, tone: [120, 84, 60] })
      }
      dust(event.x, event.y, 3)
      if (event.id === 'out') react(state, 'delight')
    } else if (event.type === 'power' && event.id === 'echo') {
      // Echo Stairs: little notes float up from the singer
      for (let i = 0; i < 10; i++) {
        puffs.push({ x: event.x + (noise() - 0.5) * 20, y: event.y - 30, vx: 40 + noise() * 80, vy: -60 - noise() * 90, life: 0, max: 0.9 + noise() * 0.4, r: 2.6, tone: PAL.ink })
      }
      react(state, 'delight')
    } else if (event.type === 'power') {
      dust(event.x, event.y, 2)
      react(state, 'excited')
    } else if (event.type === 'powerReady') {
      // the meter is full: a ring of sparks around the figure
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2
        puffs.push({ x: event.x + Math.cos(a) * 10, y: event.y + 10 + Math.sin(a) * 10, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0, max: 0.6, r: 2.2, tone: [246, 185, 59] })
      }
      react(state, 'delight')
    } else if (event.type === 'powerFizzle') {
      dust(event.x, event.y, 2)
      react(state, 'oof')
    } else if (event.type === 'respawn') {
      dust(event.x, event.y, 2)
    }
  }

  function update(state, dt, flowers, bird) {
    for (const event of state.events ?? []) handle(event, state, flowers)

    if (floodAt !== null && !flooded && (state.dark !== undefined || state.time - floodAt >= FLOOD_DARK)) {
      flooded = true
      mask.cancel()
      mask.fill()
      cover = 'full'
    }

    if (drainJob) {
      drainJob.t += dt
      const k = clamp(drainJob.t / drainJob.time, 0, 1)
      mask.cancel()
      mask.clear()
      if (k >= 1 || !bird) {
        drainJob = null
        cover = 'empty'
      } else {
        mask.disc(bird.x, bird.y, DRAIN_REACH * (1 - ease(k)))
      }
    }

    if (bird?.vacuum && noise() < 0.5) {
      const a = noise() * Math.PI * 2
      const d = 70 + noise() * 190
      puffs.push({ x: bird.x + Math.cos(a) * d, y: bird.y + Math.sin(a) * d, vx: 0, vy: 0, life: 0, max: 0.7, r: 2.5 + noise() * 2, tone: FLOWER_TONES[(noise() * 5) | 0], pull: bird })
    }

    mask.update(dt)

    for (let i = puffs.length - 1; i >= 0; i--) {
      const d = puffs[i]
      d.life += dt
      if (d.life >= d.max) {
        puffs.splice(i, 1)
        continue
      }
      if (d.pull) {
        const k = d.life / d.max
        d.x += (d.pull.x + d.pull.facing * 58 - d.x) * k * 0.22
        d.y += (d.pull.y + 36 - d.y) * k * 0.22
      } else {
        d.x += d.vx * dt
        d.y += d.vy * dt
      }
    }
  }

  function groundBelow(state, x, feet) {
    let best = worldH + 200
    const test = o => {
      if (x >= o.x && x <= o.x + o.w && o.y >= feet - 2 && o.y < best) best = o.y
    }
    level.solids.forEach(test)
    ;(state.bodies ?? []).forEach(test)
    return best
  }

  function popped(ctx, b, time, draw) {
    const since = pops.has(b.id) ? time - pops.get(b.id) : 1
    if (since >= POP_TIME) {
      draw()
      return
    }
    const k = since / POP_TIME
    const scale = 1 - 0.45 * Math.exp(-5 * k) * Math.cos(k * Math.PI * 2.5)
    ctx.save()
    ctx.translate(b.x + b.w / 2, b.y + b.h)
    ctx.scale(scale, scale)
    ctx.translate(-b.x - b.w / 2, -b.y - b.h)
    draw()
    ctx.restore()
  }

  function bloom(f, i, time) {
    let b = blooms.get(f.id ?? i)
    if (!b) {
      b = { droop: 0, speed: 0, at: time, kick: 0, kickSpeed: 0 }
      blooms.set(f.id ?? i, b)
    }
    const dt = clamp(time - b.at, 0, 0.05)
    b.at = time
    const target = cover === 'full' || f.painted ? 0 : 1
    b.speed += ((target - b.droop) * 90 - b.speed * 9) * dt
    b.droop += b.speed * dt
    b.kickSpeed += (-b.kick * 120 - b.kickSpeed * 7) * dt
    b.kick += b.kickSpeed * dt
    return b
  }

  function drawStrokes(ctx, f, i, pose) {
    const h = flowerHeight(i)
    const spot = flowerSpot(f)
    const rest = flowerPose(spot.x, spot.base, i, h, 0, 1)
    ctx.save()
    ctx.translate(pose.x, pose.y)
    ctx.rotate(pose.rot)
    ctx.beginPath()
    flowerHead(ctx, i)
    ctx.clip()
    ctx.rotate(-rest.rot)
    ctx.translate(-rest.x, -rest.y)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = STROKE_WIDTH
    for (const line of f.strokes) {
      const points = line.points ?? line
      if (!points?.length) continue
      ctx.strokeStyle = css(toneOf(line.color, flowerTone(i)))
      ctx.beginPath()
      points.forEach((p, k) => {
        const px = f.x + (p.x ?? p[0])
        const py = f.y + (p.y ?? p[1])
        if (k) ctx.lineTo(px, py)
        else ctx.moveTo(px, py)
      })
      if (points.length === 1) ctx.lineTo(f.x + (points[0].x ?? points[0][0]) + 0.1, f.y + (points[0].y ?? points[0][1]))
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawFlowers(ctx, th, state, flowers, camX, openOnly = false) {
    flowers.forEach((f, i) => {
      const spot = flowerSpot(f)
      if ((openOnly && f.painted) || spot.x < camX - 40 || spot.x > camX + VIEW_W + 80) return
      const b = bloom(f, i, state.time)
      const sway = Math.sin(state.time * 1.3 + i * 1.9) * 1.8 + b.kick
      const own = f.strokes?.length ? toneOf(f.strokes[0].color, flowerTone(i)) : toneOf(f.color, flowerTone(i))
      const droop = th.grey && cover !== 'full' ? clamp(b.droop, -0.15, 1) : clamp(b.droop, -0.15, 1) * (f.painted || cover === 'full' ? 1 : 0)
      const pose = flower(ctx, th, spot.x, spot.base, i, f.painted ? own : flowerTone(i), flowerHeight(i), sway, droop)
      if (openOnly) {
        ctx.save()
        ctx.translate(pose.x, pose.y)
        ctx.rotate(pose.rot)
        ctx.fillStyle = css(PAL.cream, 0.94)
        ctx.beginPath()
        flowerHead(ctx, i)
        ctx.fill()
        ctx.restore()
      }
      if (f.strokes?.length && (openOnly || (f.painted ? !th.grey : th.grey))) drawStrokes(ctx, f, i, pose)
    })
  }

  function drawWorld(ctx, set, state, flowers, camX, camY) {
    const night = clamp(state.night ?? 0, 0, 1)
    const after = night > 0 ? nightSet()[set === grey ? 'grey' : 'colour'] : null
    const theme = after ? blend(set.theme, after.theme, night) : set.theme
    const rise = drift => (tall ? (worldH - VIEW_H - camY) * drift : -camY)
    const back = (name, drift, sway = 0, phase = 0) => {
      const lean = sway * Math.sin(state.time * 0.6 + phase)
      const oy = name === 'play' ? -camY : rise(drift)
      ctx.save()
      if (lean) ctx.transform(1, 0, lean, 1, -lean * (HORIZON + oy), 0)
      ctx.drawImage(set[name], -camX * drift, oy - (set[name].pad ?? 0))
      if (after) {
        ctx.globalAlpha = night
        ctx.drawImage(after[name], -camX * drift, oy - (after[name].pad ?? 0))
        ctx.globalAlpha = 1
      }
      ctx.restore()
    }
    const skyTop = set === colour ? skyTone : set.back.ink(skyTone)
    ctx.fillStyle = css(after ? mix(skyTop, after.back.greySky ? after.back.greySky(after.back.sky.top) : after.back.sky.top, night) : skyTop)
    ctx.fillRect(-VIEW_W, -VIEW_H, VIEW_W * 3, VIEW_H * 3)
    if (after && set === colour) {
      const dusk = clamp(night * 2, 0, 1)
      const deep = clamp(night * 2 - 1, 0, 1)
      const oy = rise(DRIFT.sky)
      ctx.drawImage(set.sky, -camX * DRIFT.sky, oy)
      ctx.globalAlpha = dusk
      ctx.drawImage(nightSet().dusk, -camX * DRIFT.sky, oy)
      ctx.globalAlpha = deep
      ctx.drawImage(after.sky, -camX * DRIFT.sky, oy)
      ctx.globalAlpha = 1
    } else {
      back('sky', DRIFT.sky)
    }
    if (night > 0.6) {
      const show = (night - 0.6) / 0.4
      for (const star of stars) {
        ctx.fillStyle = css(MOON, show * (0.7 + 0.25 * Math.sin(state.time * 1.1 + star.phase)))
        ctx.beginPath()
        ctx.arc(star.x - ((camX * 0.02) % 40), star.y, star.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    if (night > 0.35) {
      const up = ease(clamp((night - 0.35) / 0.4, 0, 1))
      const mx = 452 - camX * 0.012
      const my = 356 - 196 * up
      fill(ctx, disc(mx, my, 76), MOON, 0.16)
      fill(ctx, disc(mx, my, 54), MOON)
      fill(ctx, disc(mx + 16, my - 12, 13), mix(MOON, MIST, 0.5))
      fill(ctx, disc(mx - 20, my + 16, 8), mix(MOON, MIST, 0.5))
    }
    const mist = clamp((night - 0.55) / 0.25, 0, 1)
    const haze = (top, thick, alpha, speed, phase) => {
      if (mist <= 0) return
      const base = top + (tall ? rise(0.3) : -camY)
      ctx.fillStyle = css(MIST, alpha * mist)
      ctx.beginPath()
      for (let x = -20; x <= VIEW_W + 20; x += 20) {
        const y = base + 9 * Math.sin((x + camX * 0.3 + state.time * speed) / 110 + phase) + 4 * Math.sin((x + camX * 0.3) / 41 + phase)
        if (x === -20) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      for (let x = VIEW_W + 20; x >= -20; x -= 20) ctx.lineTo(x, base + thick + 7 * Math.sin((x + camX * 0.3 - state.time * speed) / 140 + phase * 2))
      ctx.closePath()
      ctx.fill()
    }
    back('far', DRIFT.far, SWAY.far, 0)
    haze(286, 30, 0.34, 5, 0.6)
    back('mid', DRIFT.mid, SWAY.mid, 1.9)
    if (set === colour && night < 1) {
      ctx.globalAlpha = 1 - night
      ctx.drawImage(shafts, -camX * DRIFT.mid, rise(DRIFT.mid) - shafts.pad)
      ctx.globalAlpha = 1
    }
    haze(336, 26, 0.26, -7, 2.1)
    back('near', DRIFT.near, SWAY.near, 3.4)
    haze(370, 16, 0.2, 9, 4)
    ctx.save()
    ctx.translate(-camX, -camY)
    const hutJoy = hutDoneAt >= 0 && state.time >= hutDoneAt ? clamp((state.time - hutDoneAt) / 0.8, 0, 1) : 0
    if (hutBox) hut(ctx, theme, hutBox.x, hutBox.base, HUT_BOX.w, HUT_BOX.h, Math.max(level.night ? clamp(night * 1.6 - 0.3, 0, 1) : 0.5, hutJoy), doorAt)
    if (hutBox && hutJoy > 0) {
      // smoke from the chimney once the hut is painted
      const sx = hutBox.x + HUT_BOX.w * (doorAt < 0.5 ? 0.66 : 0.22) + 10
      const sy = hutBox.base - HUT_BOX.h - 60
      for (let i = 0; i < 4; i++) {
        const k = (state.time * 0.35 + i / 4) % 1
        const puff = disc(sx + Math.sin(k * 5 + i) * 6 + k * 18, sy - k * 90, 7 + k * 12)
        fill(ctx, puff, mix(PAL.cream, PAL.ink, 0.25), hutJoy * 0.8 * (1 - k))
      }
    }
    ctx.restore()
    back('play', 1)
    ctx.fillStyle = css(theme.ink(TONE.earthLow))
    ctx.fillRect(-VIEW_W, worldH - camY - 1, VIEW_W * 3, VIEW_H * 2)
    ctx.save()
    ctx.translate(-camX, -camY)
    if (hutBox && level.night && night > 0.3) {
      const glow = clamp(night * 1.6 - 0.3, 0, 1)
      const wx = hutBox.x + HUT_BOX.w * (1 - doorAt - 0.1 * Math.sign(0.5 - doorAt))
      const lean = doorAt > 0.5 ? -1 : 1
      ctx.fillStyle = css(WINDOW_LIGHT, 0.3 * glow)
      ctx.beginPath()
      ctx.moveTo(wx - 15, hutBox.base - 41)
      ctx.lineTo(wx + 15, hutBox.base - 41)
      ctx.lineTo(wx + 15 + lean * 96 + 26, hutBox.base + 16)
      ctx.lineTo(wx - 15 + lean * 96 - 26, hutBox.base + 16)
      ctx.closePath()
      ctx.fill()
    }
    drawFlowers(ctx, theme, state, flowers, camX)
    for (const b of state.bodies ?? []) {
      if (b.held || b.x + b.w < camX - 300 || b.x > camX + VIEW_W + 300) continue
      if (b.kind !== 'crane' && b.kind !== 'cloud') popped(ctx, b, state.time, () => drawBody(ctx, theme, b))
    }
    ctx.restore()
  }

  function drawCrane(ctx, th, b, state) {
    const cx = b.x + b.w / 2
    if (craneSeen === null || state.time - craneSeen.last > 1) {
      craneSeen = { at: state.time, last: state.time, ground: groundBelow(state, b.mastX ?? cx + 150, state.camera.y), trolley: b.hookX ?? cx, hookY: b.hookY ?? b.y + b.h, speed: 0, dip: 0, dipSpeed: 0, rest: new Map(), lifted: new Set() }
      for (const body of state.bodies ?? []) if (body.kind === 'plank') craneSeen.rest.set(body.id, body.y)
    }
    const c = craneSeen
    const dt = clamp(state.time - c.last, 0, 0.05)
    c.last = state.time
    const hookX = b.hookX ?? cx
    const hookY = b.hookY ?? b.y + b.h
    const pull = (c.hookY - hookY) / Math.max(dt, 0.001)
    c.hookY = hookY
    for (const body of state.bodies ?? []) {
      if (body.kind !== 'plank' || c.lifted.has(body.id) || !c.rest.has(body.id)) continue
      if (body.y < c.rest.get(body.id) - 1.5) {
        c.lifted.add(body.id)
        c.dipSpeed += 60
        dust(body.x + body.w / 2, c.rest.get(body.id) + body.h, 3)
      }
    }
    c.dipSpeed += (-c.dip * 140 - c.dipSpeed * 6 + clamp(pull, -200, 200) * 0.02) * dt
    c.dip += c.dipSpeed * dt
    const side = cx + 150 < worldW - 60 ? 1 : -1
    const mastX = b.mastX ?? cx + side * 150
    towerCrane(ctx, th, { tone: toneOf(b.color, PAL.mustard), mastX, groundY: Math.min(c.ground, worldH), jibY: b.y + 4, trolleyX: b.x + b.w / 2, hookX, hookY: b.hookY ?? b.y + b.h, dip: clamp(c.dip, -6, 10) })
    if (b.sketch?.length) drawSketchPanel(ctx, b, mastX, b.y + 4, b.x + b.w / 2 < mastX ? 1 : -1)
  }

  // The operated crane carries the player's own drawing on a board hung from its counter-jib:
  // the strokes in their colours, so the crane is visibly the one the player made.
  function drawSketchPanel(ctx, b, mastX, jibY, away) {
    const w = 74
    const h = 54
    const x = mastX + away * 64 - w / 2
    const y = jibY + 22
    ctx.save()
    ctx.strokeStyle = css(PAL.ink)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x + 12, jibY + 6)
    ctx.lineTo(x + 12, y)
    ctx.moveTo(x + w - 12, jibY + 6)
    ctx.lineTo(x + w - 12, y)
    ctx.stroke()
    fill(ctx, box(x - 3, y - 3, w + 6, h + 6, 8), PAL.ink)
    fill(ctx, box(x, y, w, h, 6), PAL.cream)
    ctx.beginPath()
    ctx.rect(x + 4, y + 4, w - 8, h - 8)
    ctx.clip()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2.4
    for (const line of b.sketch) {
      if (line.points.length < 2) continue
      ctx.strokeStyle = line.color ?? css(PAL.coral)
      ctx.beginPath()
      line.points.forEach((pt, i) => {
        const px = x + 5 + pt.x * (w - 10)
        const py = y + 5 + pt.y * (h - 10)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawCreative(ctx, state, flowers, theme) {
    const pulse = 0.3 + 0.08 * Math.sin(state.time * 2.4)
    for (const b of state.bodies ?? []) {
      if (!b.movable || b.held) continue
      fill(ctx, box(b.x - 5, b.y - 5, b.w + 10, b.h + 10, 9), PAL.cream, pulse)
      drawBody(ctx, b.kind === 'cloud' ? blend(COLOUR, NIGHT.near, clamp(state.night ?? 0, 0, 1) * 0.8) : theme, b)
    }
    drawFlowers(ctx, theme, state, flowers, state.camera.x - 40, true)
  }

  function draw(ctx, state) {
    const flowers = state.flowers ?? level.flowers ?? []
    const rawOwl = state.owl ?? state.villain
    const player = state.player
    let bird = null
    if (rawOwl && rawOwl.visible !== false) {
      const x = rawOwl.x + (rawOwl.w ?? OWL_BOX.w) / 2
      const y = rawOwl.y + (rawOwl.h ?? OWL_BOX.h) / 2
      const step = lastTime === null ? 0 : clamp(state.time - lastTime, 0, 0.1)
      if (owlLast && step > 0) {
        owlLast.vx += ((x - owlLast.x) / step - owlLast.vx) * 0.2
        owlLast.vy += ((y - owlLast.y) / step - owlLast.vy) * 0.2
        owlLast.x = x
        owlLast.y = y
      } else if (!owlLast) {
        owlLast = { x, y, vx: 0, vy: 0 }
      }
      const speed = Math.hypot(owlLast.vx, owlLast.vy)
      const toPlayer = player.x + player.w / 2 < x ? -1 : 1
      bird = { x, y, vx: owlLast.vx, vy: owlLast.vy, vacuum: !!rawOwl.vacuum, mood: rawOwl.mood ?? 'smug', facing: !rawOwl.vacuum && speed > 40 ? Math.sign(owlLast.vx) || 1 : toPlayer, perched: speed < 8 && !rawOwl.vacuum }
      if (bird.perched) owlLast.sat = state.time
      bird.hurry = !bird.perched && owlLast.sat !== undefined && state.time - owlLast.sat < 1.5
      bird.flinch = clamp(1 - (state.time - flinchAt) / 0.45, 0, 1)
      if (bird.perched) bird.facing = toPlayer
    } else {
      owlLast = null
    }

    const dt = lastTime === null ? 0 : clamp(state.time - lastTime, 0, 0.1)
    lastTime = state.time
    update(state, dt, flowers, bird)

    const zoom = clamp(state.camera.zoom ?? 1, 0.25, 4)
    const shake = Math.max(0, state.camera.shake ?? 0)
    const viewW = VIEW_W / zoom
    const viewH = VIEW_H / zoom
    const viewX = worldW >= viewW ? clamp(state.camera.x, 0, worldW - viewW) : (worldW - viewW) / 2
    const viewY = worldH >= viewH ? clamp(state.camera.y, 0, worldH - viewH) : worldH - viewH
    const snap = zoom === 1 ? Math.round : v => v
    const camX = snap(viewX + viewW / 2 - VIEW_W / 2)
    const camY = snap(viewY + viewH / 2 - VIEW_H / 2)
    const scale = zoom * (1 + (shake * 2) / 480)
    const creative = state.mode === 'creative'

    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = css(PAL.ink)
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
    ctx.setTransform(scale, 0, 0, scale, (VIEW_W / 2) * (1 - scale) + Math.sin(state.time * 83) * shake, (VIEW_H / 2) * (1 - scale) + Math.cos(state.time * 97) * shake)

    if (cover === 'full') {
      drawWorld(ctx, colour, state, flowers, camX, camY)
    } else {
      drawWorld(ctx, grey, state, flowers, camX, camY)
      if (cover === 'mixed') {
        const m = matte.ctx
        const k = mask.scale
        m.clearRect(0, 0, VIEW_W, VIEW_H)
        m.drawImage(mask.canvas, 0, 0, mask.canvas.width, mask.canvas.height, -camX, -camY, mask.canvas.width * k, mask.canvas.height * k)
        if (matte.resolve(camX, camY)) {
          drawWorld(fctx, colour, state, flowers, camX, camY)
          fctx.globalCompositeOperation = 'destination-in'
          fctx.drawImage(matte.matte, 0, 0)
          fctx.globalCompositeOperation = 'source-over'
          ctx.drawImage(frame, 0, 0)
          ctx.drawImage(matte.seam, 0, 0)
        }
      }
    }

    const night = clamp(state.night ?? 0, 0, 1)
    const theme = cover === 'full' ? blend(COLOUR, NIGHT.play, night) : blend(GREY_PLAY, NIGHT_GREY.play, night)
    const shown = player.visible !== false
    const px = player.x + player.w / 2
    const feet = player.y + player.h
    const cursor = state.cursor?.visible ? state.cursor : null
    const paint = css(toneOf(cursor?.color ?? state.palette?.color ?? state.palette?.colors?.[state.palette.index ?? 0], PAL.coral))

    ctx.save()
    ctx.translate(-camX, -camY)
    const bright = blend(COLOUR, NIGHT.near, night * 0.8)
    for (const b of state.bodies ?? []) {
      if (b.kind === 'crane') drawCrane(ctx, bright, b, state)
      else if (b.kind === 'cloud' && !b.held) drawBody(ctx, bright, b)
    }
    if (state.bucket?.visible) bucket(ctx, COLOUR, state.bucket.x, state.bucket.y, state.time)
    if (flooded && state.bucket) {
      const base = state.bucket.y + 32
      for (const [kind, dx] of ANIMALS) animal(ctx, kind, state.bucket.x + 16 + dx, base, state.time)
    }

    const floorY = player.onGround ? feet : groundBelow(state, px, feet)
    if (shown && floorY < worldH + 100) pawnShadow(ctx, px + night * 7, floorY, floorY - feet, 0.26 + night * 0.2, 1 + night * 0.7)
    const tilt = player.onGround ? 0 : clamp(player.vx / 200, -1, 1) * 0.08
    const facing = creative && cursor ? (cursor.x < px ? -1 : 1) : player.facing < 0 ? -1 : 1
    const reach = figureReach(player.character)
    const squash = clamp(player.squash ?? 1, 0.5, 1.5)
    const aim = cursor ? Math.atan2(cursor.y - (feet - 15 * squash), cursor.x - (px + facing * reach)) - Math.PI / 2 : facing * -1.1
    if (tint) {
      ctx.save()
      ctx.globalCompositeOperation = 'overlay'
      // the source rectangle stays inside the tint layer (Safari draws nothing otherwise)
      const sx = clamp(Math.floor(camX), 0, worldW - 1)
      const sy = clamp(Math.floor(camY), 0, worldH - 1)
      const sw = Math.min(VIEW_W + 2, worldW - sx)
      const sh = Math.min(VIEW_H + 2, worldH - sy)
      if (sw > 0 && sh > 0) ctx.drawImage(tint, sx, sy, sw, sh, sx, sy, sw, sh)
      ctx.restore()
    }
    drawPathField(ctx, state)
    if (shown && state.power?.active === 'sling') {
      // Bubble Sling: a trail of little speech bubbles behind the figure
      for (let i = 1; i <= 5; i++) {
        const bx = px - facing * i * 18
        const by = feet - 22 + Math.sin(state.time * 14 + i) * 3
        const r = 7 - i
        fill(ctx, box(bx - r * 1.3, by - r, r * 2.6, r * 2, r), [133, 227, 255], 0.85 - i * 0.12)
        fill(ctx, disc(bx - facing * r, by + r, r * 0.45), [133, 227, 255], 0.85 - i * 0.12)
      }
    }
    if (shown) drawPlayer(ctx, state, player, px, feet, squash, facing, tilt, floorY >= worldH + 100)
    if (shown && creative) drawBrush(ctx, px + facing * reach, feet - 15 * squash, 0.5, aim, paint, false, state.time, 36)

    if (night > 0.6) {
      const show = (night - 0.6) / 0.4
      for (let i = 0; i < FIREFLIES; i++) {
        const fx = camX + ((i * 173.1 + state.time * (6 + (i % 3) * 3)) % (VIEW_W + 60)) - 30
        const fy = camY + 250 + ((i * 61.3) % 120) + Math.sin(state.time * 0.9 + i * 2.1) * 14
        const lit = show * (0.55 + 0.45 * Math.sin(state.time * 1.4 + i * 1.3))
        fill(ctx, disc(fx, fy, 5), MOON, 0.2 * lit)
        fill(ctx, disc(fx, fy, 1.8), [226, 244, 236], lit)
      }
    }

    for (const d of puffs) {
      const k = d.life / d.max
      ctx.fillStyle = css(d.tone, d.soft ? 0.5 * (1 - k) : 1)
      ctx.beginPath()
      if (d.heart) {
        // a small heart: two lobes and a point
        const r = d.r * (1 - k * 0.4)
        ctx.arc(d.x - r * 0.5, d.y, r * 0.55, Math.PI, 0)
        ctx.arc(d.x + r * 0.5, d.y, r * 0.55, Math.PI, 0)
        ctx.lineTo(d.x, d.y + r * 1.1)
        ctx.closePath()
      } else {
        ctx.arc(d.x, d.y, d.r * (d.soft ? 1 + k * 0.8 : 1 - k * 0.5), 0, Math.PI * 2)
      }
      ctx.fill()
    }
    if (bird) owl(ctx, bird.x, bird.y, state.time, bird)
    if (riseJob) {
      const k = clamp((state.time - riseJob.at) / riseJob.time, 0, 1)
      const head = riseJob.y - (riseJob.y - camY + 60) * ease(k)
      ctx.lineCap = 'round'
      RISE_TONES.forEach((tone, i) => {
        ctx.strokeStyle = css(tone)
        ctx.lineWidth = 11 - i * 1.5
        ctx.beginPath()
        for (let y = riseJob.y; y >= head; y -= 8) {
          const x = riseJob.x + Math.sin(y * 0.03 + i * 1.6 + state.time * 7) * (7 + i * 3) * Math.min(1, (riseJob.y - y) / 60)
          if (y === riseJob.y) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      })
    }
    if (burstJob) {
      const t = state.time - burstJob.at
      if (t < 0.7) {
        const k = t / 0.7
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + 0.2
          const d = 30 + 190 * ease(k)
          fill(ctx, disc(burstJob.x + Math.cos(a) * d, burstJob.y + Math.sin(a) * d, 13 * (1 - k) + 3), RISE_TONES[i % RISE_TONES.length])
        }
        fill(ctx, disc(burstJob.x, burstJob.y, 26 + 60 * k), PAL.cream, 1 - k)
      }
    }
    ctx.restore()
    if (burstJob) {
      const t = state.time - burstJob.at
      const fade = clamp((RAIN_TIME - t) / 1.2, 0, 1) * clamp(t / 0.5, 0, 1)
      if (fade > 0) {
        ctx.lineCap = 'round'
        ctx.lineWidth = 3.5
        for (let i = 0; i < RAIN_DROPS; i++) {
          const speed = 250 + ((i * 37) % 130)
          const x = (i * 97.3) % VIEW_W
          const y = ((i * 61.7 + t * speed) % (VIEW_H + 40)) - 20
          ctx.strokeStyle = css(RISE_TONES[i % RISE_TONES.length], fade)
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x - 1.5, y + 11)
          ctx.stroke()
        }
      } else if (t > RAIN_TIME) {
        burstJob = null
      }
    }

    // ferns move with the ground (in the owl's tree they stay down at its foot); the branches
    // hang from the top of the frame wherever the camera is
    const frontY = tall ? worldH - VIEW_H - camY : -camY
    const topY = tall ? 0 : -camY
    const lean = SWAY.front * Math.sin(state.time * 0.7)
    ctx.save()
    ctx.transform(1, 0, lean, 1, -lean * (VIEW_H + frontY), 0)
    ctx.drawImage(front, -camX * DRIFT.front, frontY)
    if (night > 0) {
      ctx.globalAlpha = night
      ctx.drawImage(frontNight, -camX * DRIFT.front, frontY)
      ctx.globalAlpha = 1
    }
    ctx.restore()
    ctx.save()
    ctx.transform(1, 0, -lean, 1, 0, 0)
    ctx.drawImage(frontTop, -camX * DRIFT.front, topY - frontTop.pad)
    if (night > 0) {
      ctx.globalAlpha = night
      ctx.drawImage(frontTopNight, -camX * DRIFT.front, topY - frontTop.pad)
      ctx.globalAlpha = 1
    }
    ctx.restore()
    ctx.save()
    const frontTone = mix(PAL.ink, NIGHT_FRONT, night)
    const first = Math.floor((camX * DRIFT.close - 400) / CLOSE_GAP)
    for (let k = first; k <= first + 1; k++) {
      const x = k * CLOSE_GAP + 900 + ((k * 577) % 500) - camX * DRIFT.close
      if (k < 0 || x < -460 || x > VIEW_W + 260) continue
      if (k % 2 === 0) {
        fern(ctx, x, VIEW_H + 70 + frontY, 170, -0.3, frontTone)
        fern(ctx, x + 130, VIEW_H + 76 + frontY, 140, 0.34, frontTone)
      } else {
        leafBranch(ctx, x, -34 + (tall ? 0 : -camY), 330, 1.02, frontTone)
      }
    }
    ctx.restore()
    for (let i = 0; i < LEAVES; i++) {
      const lx = VIEW_W + 40 - ((state.time * (15 + i * 5) + i * 263) % (VIEW_W + 80))
      const ly = 90 + i * 95 + Math.sin(state.time * 0.7 + i * 2.2) * 34 + ((state.time * 5 + i * 40) % 60)
      const tone = cover === 'full' ? [PAL.mustard, PAL.coral, PAL.grass][i] : GREY_PLAY.ink(PAL.grass)
      driftLeaf(ctx, lx, ly - camY * 0.2, Math.sin(state.time * 1.1 + i) * 0.9, night > 0 ? blend(COLOUR, NIGHT.near, night).ink(tone) : tone)
    }

    if (creative) {
      ctx.fillStyle = css(PAL.ink, CREATIVE_DIM)
      ctx.fillRect(-VIEW_W, -VIEW_H, VIEW_W * 3, VIEW_H * 3)
    }
    ctx.save()
    ctx.translate(-camX, -camY)
    if (creative) {
      drawCreative(ctx, state, flowers, theme)
      if (shown) drawPlayer(ctx, state, player, px, feet, squash, facing, tilt, false)
      if (shown) drawBrush(ctx, px + facing * reach, feet - 15 * squash, 0.5, aim, paint, false, state.time, 36)
    }
    for (const b of state.bodies ?? []) {
      if (!b.held) continue
      const blocked = !!state.cursor?.blocked
      const nudge = blocked ? Math.sin(state.time * 40) * 1.5 : 0
      fill(ctx, box(b.x - 5 + nudge, b.y - 5, b.w + 10, b.h + 10, 9), blocked ? PAL.coral : PAL.cream, blocked ? 0.55 : 0.4)
      ctx.save()
      ctx.translate(nudge, 0)
      drawBody(ctx, b.kind === 'cloud' ? bright : theme, b)
      ctx.restore()
    }
    if (state.drawing?.active) {
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 5
      for (const line of state.drawing.strokes ?? []) {
        const points = line.points ?? line
        if (!points?.length) continue
        ctx.strokeStyle = css(toneOf(line.color, PAL.coral))
        ctx.beginPath()
        points.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
        if (points.length === 1) ctx.lineTo(points[0].x + 0.1, points[0].y)
        ctx.stroke()
      }
    }
    if (cursor) drawBrush(ctx, cursor.x, cursor.y, 0.6, -0.7, paint, true, state.time)
    ctx.restore()

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    if (state.dark !== undefined) {
      if (state.dark > 0) {
        ctx.fillStyle = css(PAL.ink, 0.94 * clamp(state.dark, 0, 1))
        ctx.fillRect(0, 0, VIEW_W, VIEW_H)
      }
    } else if (floodAt !== null) {
      const t = state.time - floodAt
      const dark = t < FLOOD_DARK ? t / FLOOD_DARK : 1 - clamp((t - FLOOD_DARK) / (FLOOD_CLEAR - FLOOD_DARK), 0, 1)
      if (dark > 0) {
        ctx.fillStyle = css(PAL.ink, 0.92 * dark)
        ctx.fillRect(0, 0, VIEW_W, VIEW_H)
      }
    }
    ctx.drawImage(overlay, 0, 0)
    ctx.restore()
  }

  return { draw }
}

export function createRenderer({ level, levels }) {
  const list = levels ?? [level]
  const scenes = new Map()
  const sceneFor = lv => {
    if (!scenes.has(lv)) scenes.set(lv, createScene(lv))
    return scenes.get(lv)
  }
  sceneFor(level)
  return {
    draw(ctx, state) {
      sceneFor(list[state.level ?? 0] ?? level).draw(ctx, state)
    },
  }
}
