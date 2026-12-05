import {
  PAL, TONE, MOON, SKY_MORNING, COLOUR, GREY_BACK, GREY_NEAR, GREY_PLAY, DUSK, NIGHT, NIGHT_GREY, blend,
  css, mix, rng, makeCanvas, fill, box, disc, ground, pile, crate, pawnShadow, buildOverlay, createMatte,
} from './kit.js'
import {
  bigTree, branch, limb, budShape, stump, fern, flower, flowerHead, flowerPose, mushroom, log, cloudPlatform, towerCrane, hut, bucket, owl, animal, driftLeaf, FLOWER_TONES,
} from './forest.js'
import { drawSkyLayer, drawFarLayer, drawMidLayer, drawNearLayer, drawShaftLayer, drawFrontLayer } from './scenery.js'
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
const RAIN_TIME = 6
const RAIN_DROPS = 56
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

function treeHeight(level) {
  const tops = [...level.solids.filter(s => s.oneWay).map(s => s.y), ...(level.buds ?? []).map(b => b.branch?.y ?? b.y)]
  return Math.max(330, level.tree.y - (tops.length ? Math.min(...tops) : level.tree.y - 330) + 70)
}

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
  for (const s of perches) branch(ctx, th, s.x, s.y, s.w, s.h, level.tree ? level.tree.x : s.x + s.w / 2)
  if (level.perch) {
    const cx = level.perch.x + level.perch.w / 2
    const under = level.solids.filter(o => !o.oneWay && o.x <= cx && o.x + o.w >= cx && o.y >= level.perch.y).map(o => o.y)
    stump(ctx, th, level.perch.x, level.perch.y, level.perch.w, under.length ? Math.min(...under) : worldH)
  }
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

function drawBody(ctx, th, b) {
  if (b.kind === 'cloud') cloudPlatform(ctx, th, b.x, b.y, b.w, b.h, b.color ? toneOf(b.color, null) : null, b.strokes)
  else if (b.kind === 'plank') log(ctx, th, b.x, b.y, b.w, b.h, b.angle ?? 0, Math.round(b.w + b.h + (b.id?.length ?? 0) + (b.id?.charCodeAt(b.id.length - 1) ?? 0)))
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

function hand(ctx, x, y, closed) {
  const skin = PAL.cream
  const shade = mix(PAL.cream, PAL.ink, 0.3)
  ctx.save()
  ctx.translate(x, y)
  fill(ctx, box(-6, closed ? -3 : -2, 15, 13, 5), PAL.ink, 0.35)
  if (closed) {
    fill(ctx, box(-7, -6, 14, 12, 5), skin)
    for (let i = 0; i < 4; i++) fill(ctx, box(-7 + i * 3.5, -9, 3.4, 6, 1.7), skin)
    fill(ctx, box(-7, 2, 14, 4, 2), shade)
    fill(ctx, box(-10, -3, 6, 5, 2.5), skin)
  } else {
    fill(ctx, box(-7, -3, 14, 12, 5), skin)
    for (let i = 0; i < 4; i++) fill(ctx, box(-7 + i * 3.6, -13 + Math.abs(i - 1.5) * 1.6, 3.2, 12, 1.6), skin)
    fill(ctx, box(-7, 5, 14, 4, 2), shade)
    fill(ctx, box(-12, -1, 7, 4.5, 2.2), skin)
  }
  ctx.restore()
}

function pointer(ctx, x, y) {
  const shape = (ox, oy) => c => {
    c.moveTo(x + ox, y + oy)
    c.lineTo(x + 11 + ox, y + 5 + oy)
    c.lineTo(x + 5.5 + ox, y + 6.5 + oy)
    c.lineTo(x + 3.5 + ox, y + 12 + oy)
    c.closePath()
  }
  ctx.lineJoin = 'round'
  ctx.fillStyle = css(PAL.ink, 0.4)
  ctx.beginPath()
  shape(1.5, 1.5)(ctx)
  ctx.fill()
  ctx.fillStyle = css(PAL.cream)
  ctx.beginPath()
  shape(0, 0)(ctx)
  ctx.fill()
}

function layerCanvas(width, height, draw, th) {
  const c = makeCanvas(width, height)
  draw(c.getContext('2d'), th, c.width, c.height, rng(31))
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
    sky: layerCanvas(widthFor(DRIFT.sky), VIEW_H, drawSkyLayer, skyTheme),
    far: layerCanvas(widthFor(DRIFT.far), VIEW_H, drawFarLayer, back),
    mid: layerCanvas(widthFor(DRIFT.mid), VIEW_H, drawMidLayer, mid),
    near: layerCanvas(widthFor(DRIFT.near), VIEW_H, drawNearLayer, near),
    play: layerCanvas(worldW, worldH, (ctx, th) => drawPlay(ctx, th, level), play),
    theme: play,
    back,
  })
  const morning = level.color === 0 && !level.night
  const dawn = c => mix(c, GREY_BACK.ink(c), 0.3)
  const grey = build(GREY_BACK, GREY_NEAR, GREY_PLAY, morning ? { ...GREY_BACK, sky: SKY_MORNING, greySky: dawn } : GREY_BACK)
  const colour = build(COLOUR, COLOUR, COLOUR, morning ? { ...COLOUR, sky: SKY_MORNING } : COLOUR)
  const skyTone = morning ? SKY_MORNING.top : PAL.sky
  const tall = worldH > VIEW_H
  const boxes = [
    ...(level.beats ?? []).flatMap(b => (b.script ?? []).map(q => q.drawing).filter(Boolean)),
    level.perch ? { x: level.perch.x - 90, w: (level.perch.w ?? 96) + 180 } : null,
    ...(level.beats ?? []).flatMap(b => (b.script ?? []).flatMap(q => [...(q.owl?.path ?? []), q.sign].filter(p => p && typeof p.x === 'number'))).map(p => ({ x: p.x - 200, w: 460 })),
    level.door ? { x: level.door.x - 150, w: level.door.w + 220 } : null,
  ].filter(Boolean)
  const keepOut = boxes.map(b => [(b.x - 120) * DRIFT.front - 288, (b.x + b.w + 120) * DRIFT.front])
  const front = layerCanvas(widthFor(DRIFT.front), VIEW_H, (c, th, w, h, r) => drawFrontLayer(c, th, w, h, r, tall ? null : keepOut), COLOUR)
  const frontNight = makeCanvas(front.width, front.height)
  {
    const fx = frontNight.getContext('2d')
    fx.drawImage(front, 0, 0)
    fx.globalCompositeOperation = 'source-in'
    fx.fillStyle = css(NIGHT_FRONT)
    fx.fillRect(0, 0, front.width, front.height)
  }
  const shafts = layerCanvas(widthFor(DRIFT.mid), VIEW_H, drawShaftLayer, COLOUR)
  let nightSets = null
  const nightSet = () => {
    if (!nightSets) {
      nightSets = {
        grey: build(NIGHT_GREY.far, NIGHT_GREY.near, NIGHT_GREY.play, NIGHT_GREY.far, NIGHT_GREY.mid),
        colour: build(NIGHT.far, NIGHT.near, NIGHT.play, NIGHT.far, NIGHT.mid),
        dusk: layerCanvas(widthFor(DRIFT.sky), VIEW_H, drawSkyLayer, DUSK),
      }
    }
    return nightSets
  }
  if (level.night) nightSet()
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
  let scribble = null
  let flinchAt = -10
  let riseJob = null
  let enterAt = null
  let enterFrom = null
  let owlDoneAt = null
  let owlPop = null
  let danceAt = null
  let pullUntil = -1
  let doorOpen = 0
  let lastProgress = 0
  let burstJob = null
  const puffs = []
  const noise = rng(77)

  function dust(x, y, count) {
    for (let i = 0; i < count; i++) {
      const dir = count === 1 ? 0 : i % 2 ? 1 : -1
      puffs.push({ x: x + dir * (7 + noise() * 6), y: y - 3, vx: dir * (16 + noise() * 14), vy: -8 - noise() * 8, life: 0, max: 0.4 + noise() * 0.15, r: 3 + noise() * 2, tone: PAL.cream, soft: true })
    }
  }

  function handle(event, state, flowers) {
    const source = COLOUR_SOURCES[event.type]
    if (source && source(mask, event, flowers) && cover !== 'full') cover = 'mixed'
    if (event.type === 'paint') flinchAt = state.time
    if (event.type === 'drain') {
      drainJob = { t: 0, time: Math.max(0.1, event.r ?? 5) }
      cover = 'mixed'
    } else if (event.type === 'rise') {
      riseJob = { x: event.x, y: event.y, at: state.time, time: Math.max(0.2, event.r ?? 1.5) }
      if (owlDoneAt !== null) owlPop = state.time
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
    } else if (event.type === 'enter') {
      enterAt = state.time
      enterFrom = { x: state.player.x + state.player.w / 2, y: state.player.y + state.player.h }
    } else if (event.type === 'owlPainted') {
      owlDoneAt = state.time
    } else if (event.type === 'pop') {
      owlPop = state.time
      if (owlDoneAt === null) owlDoneAt = state.time
      dust(event.x, event.y, 3)
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2
        puffs.push({ x: event.x, y: event.y, vx: Math.cos(a) * (90 + noise() * 60), vy: Math.sin(a) * (90 + noise() * 60), life: 0, max: 0.5, r: 4 + noise() * 3, tone: FLOWER_TONES[i % 5] })
      }
    } else if (event.type === 'dance') {
      danceAt = { x: event.x, y: event.y }
    } else if (event.type === 'pull') {
      pullUntil = state.time + 1.2
    } else if (event.type === 'return' || event.type === 'crane' || event.type === 'cloud' || event.type === 'drawn') {
      if (event.id) pops.set(event.id, state.time)
      if (event.type === 'crane') for (const b of state.bodies ?? []) if (b.kind === 'crane') pops.set(b.id, state.time)
      dust(event.x, event.y, 3)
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

    if (bird && state.time < pullUntil) {
      const p = state.player
      const fx = p.x + p.w / 2
      const fy = p.y + p.h * 0.4
      puffs.push({ x: fx + (noise() - 0.5) * 30, y: fy + (noise() - 0.5) * 30, vx: 0, vy: 0, life: 0, max: 0.55, r: 2.5 + noise() * 2, tone: PAL.cream, pull: bird })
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
    ;(state.branches ?? []).forEach(o => {
      if ((o.growth ?? 0) >= 1) test(o)
    })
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
      ctx.drawImage(set[name], -camX * drift, oy)
      if (after) {
        ctx.globalAlpha = night
        ctx.drawImage(after[name], -camX * drift, oy)
        ctx.globalAlpha = 1
      }
      ctx.restore()
    }
    const skyTop = set === colour ? skyTone : morning ? dawn(skyTone) : set.back.ink(skyTone)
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
    for (let group = 0; group < (tall ? 2 : 1); group++) {
      const flock = (state.time + 8 + group * 21) % 46
      if (flock >= 30 || night >= 0.5) continue
      ctx.strokeStyle = css(theme.ink(PAL.petrol), 0.7)
      ctx.lineWidth = 1.8
      ctx.lineCap = 'round'
      for (let i = 0; i < 3; i++) {
        const bx = -30 + flock * 24 - i * 22 - (i % 2) * 6
        const by = 74 + group * 96 + i * 13 + 10 * Math.sin(flock * 0.5 + i)
        const flap = 2.5 + 2.5 * Math.sin(state.time * 6 + i * 1.4)
        ctx.beginPath()
        ctx.moveTo(bx - 6, by - flap)
        ctx.quadraticCurveTo(bx - 3, by - flap - 2, bx, by)
        ctx.quadraticCurveTo(bx + 3, by - flap - 2, bx + 6, by - flap)
        ctx.stroke()
      }
    }
    if (night > 0.35) {
      const up = ease(clamp((night - 0.35) / 0.4, 0, 1))
      const mx = 330 - camX * 0.012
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
    haze(206, 22, 0.16, 4, 5.2)
    back('far', DRIFT.far, SWAY.far, 0)
    haze(286, 30, 0.34, 5, 0.6)
    back('mid', DRIFT.mid, SWAY.mid, 1.9)
    if (set === colour && night < 1) {
      ctx.globalAlpha = 1 - night
      ctx.drawImage(shafts, -camX * DRIFT.mid, -camY)
      ctx.globalAlpha = 1
    }
    haze(336, 26, 0.26, -7, 2.1)
    back('near', DRIFT.near, SWAY.near, 3.4)
    haze(370, 16, 0.2, 9, 4)
    ctx.save()
    ctx.translate(-camX, -camY)
    const grown = state.branches ?? []
    if (level.tree) {
      const energy = level.buds?.length && grown.length ? grown.reduce((n, g) => n + clamp(g.growth ?? 0, 0, 1), 0) / grown.length : 1
      const height = treeHeight(level)
      const perch = [...level.solids.filter(q => q.oneWay), ...grown].sort((a, b) => a.y - b.y)[0]
      const open = [perch ? [perch.x, perch.x + perch.w] : null, level.bucket ? [level.bucket.x - 130, level.bucket.x + 60] : null].filter(Boolean)
      const roof = tall ? { from: -60, to: worldW + 60, y: 12, open } : null
      bigTree(ctx, theme, level.tree.x, level.tree.y + 12, height, 1 - ease(energy), roof)
    }
    if (hutBox) {
      const lamp = enterAt === null ? 1 : clamp(1 - (state.time - enterAt - 1.3) / 0.5, 0, 1)
      const stackX = hutBox.x + HUT_BOX.w * (doorAt < 0.5 ? 0.66 : 0.22) + 10
      const stackY = hutBox.base - HUT_BOX.h - 58
      for (let i = 0; i < 4; i++) {
        const k = (state.time * 0.16 + i / 4) % 1
        fill(ctx, disc(stackX + 12 * Math.sin(k * 5 + i) + k * 34, stackY - 6 - k * 120, 7 + k * 17), theme.ink(PAL.cream), 0.5 * (1 - k) * lamp)
      }
      hut(ctx, theme, hutBox.x, hutBox.base, HUT_BOX.w, HUT_BOX.h, (level.night ? clamp(night * 1.6 - 0.3, 0, 1) : 0.5) * lamp, doorAt, doorOpen)
    }
    if (level.tree && level.buds?.length) {
      grown.forEach(g => {
        const source = (state.buds ?? []).find(item => item.id === g.id)
        if (!source) return
        const leaf = source.strokes?.length ? toneOf(source.strokes[0].color, null) : null
        limb(ctx, theme, level.tree.x, source, g, g.growth ?? 0, leaf)
        if (!source.painted) {
          const w = source.w ?? 32
          const h = source.h ?? 32
          ctx.fillStyle = css(theme.ink(PAL.grass))
          ctx.beginPath()
          budShape(ctx, source.x + w / 2, source.y + h / 2, Math.min(w, h) * 0.5, level.tree.x < g.x + g.w / 2 ? 1 : -1)
          ctx.fill()
        }
      })
    }
    const distant = { ...theme, ink: c => mix(theme.ink(c), theme.ink(PAL.mist), 0.38), light: false, moon: false }
    for (const b of state.bodies ?? []) {
      if (!b.background || b.kind === 'crane') continue
      ctx.save()
      ctx.translate(b.x + b.w / 2, b.y + b.h)
      ctx.scale(0.82, 0.82)
      ctx.translate(-b.x - b.w / 2, -b.y - b.h)
      drawBody(ctx, distant, b)
      ctx.restore()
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
      const base = hutBox.base
      const walls = level.solids.filter(q => !q.oneWay && q.y < base - 4 && q.y + q.h > base - 4)
      const edge = lean < 0 ? Math.max(hutBox.x - 150, ...walls.filter(q => q.x + q.w <= wx).map(q => q.x + q.w)) : Math.min(hutBox.x + HUT_BOX.w + 150, ...walls.filter(q => q.x >= wx).map(q => q.x))
      ctx.save()
      ctx.beginPath()
      ctx.rect(Math.min(edge, wx), base - 1, Math.abs(edge - wx) + 20, 20)
      ctx.clip()
      ctx.fillStyle = css(WINDOW_LIGHT, 0.34 * glow)
      ctx.beginPath()
      ctx.moveTo(wx - 18, base - 1)
      ctx.lineTo(wx + 18, base - 1)
      ctx.lineTo(wx + 18 + lean * 74 + 18, base + 17)
      ctx.lineTo(wx - 18 + lean * 74 - 18, base + 17)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    drawFlowers(ctx, theme, state, flowers, camX)
    for (const b of state.bodies ?? []) {
      if (b.held || b.x + b.w < camX - 300 || b.x > camX + VIEW_W + 300) continue
      if (b.kind !== 'crane' && b.kind !== 'cloud' && !b.background) popped(ctx, b, state.time, () => drawBody(ctx, theme, b))
    }
    ctx.restore()
  }

  function drawCrane(ctx, th, b, state) {
    const cx = b.x + b.w / 2
    const boxed = b.jibX !== undefined
    if (craneSeen === null || craneSeen.id !== b.id) {
      const side = boxed ? (b.jibX < cx ? 1 : -1) : cx + 150 < worldW - 60 ? 1 : -1
      const mastX = boxed ? (side > 0 ? b.x + b.w - 22 : b.x + 22) : cx + side * 150
      craneSeen = { id: b.id, last: state.time, side, mastX, ground: boxed ? b.y + b.h : groundBelow(state, mastX, state.camera.y), jibY: boxed ? b.jibY - 16 : b.y + 4, hookY: b.hookY ?? b.y + b.h, dip: 0, dipSpeed: 0, rest: new Map(), lifted: new Set(), sketch: b.strokes ?? (state.drawing?.strokes?.length ? state.drawing.strokes.map(line => ({ color: line.color, points: (line.points ?? line).map(q => ({ x: q.x, y: q.y })) })) : scribble) }
      for (const body of state.bodies ?? []) if (body.kind === 'plank') craneSeen.rest.set(body.id, body.y)
    }
    const c = craneSeen
    const dt = clamp(state.time - c.last, 0, 0.05)
    c.last = state.time
    const build = clamp(b.build ?? 1, 0, 1)
    const wantY = boxed ? b.jibY - 16 : b.y + 4
    if (build >= 1) c.jibY += (wantY - c.jibY) * Math.min(1, dt * 6)
    else c.jibY = wantY
    const trolleyX = boxed ? b.jibX : cx
    const hookX = b.hookX ?? cx
    const hookY = b.hookY ?? b.y + b.h
    const pull = (c.hookY - hookY) / Math.max(dt, 0.001)
    c.hookY = hookY
    for (const body of state.bodies ?? []) {
      if (body.kind !== 'plank' || c.lifted.has(body.id) || !c.rest.has(body.id)) continue
      if (body.y < c.rest.get(body.id) - 1.5) {
        c.lifted.add(body.id)
        c.dipSpeed += 40
        dust(body.x + body.w / 2, c.rest.get(body.id) + body.h, 2)
      }
    }
    c.dipSpeed += (-c.dip * 90 - c.dipSpeed * 7 + clamp(pull, -200, 200) * 0.015) * dt
    c.dip += c.dipSpeed * dt
    const tone = toneOf(b.color, PAL.mustard)
    const ground = Math.min(c.ground, worldH)
    const reach = Math.abs(trolleyX - c.mastX) + 46
    const solidity = build >= 1 ? 1 : clamp((build - 0.55) / 0.45, 0, 1)

    if (build < 1 && c.sketch?.length) {
      const frame = [[c.mastX - 44, ground], [c.mastX + 44, ground], [c.mastX, ground - 20], [c.mastX, c.jibY], [c.mastX - c.side * reach, c.jibY], [c.mastX, c.jibY], [c.mastX + c.side * 78, c.jibY], [c.mastX, c.jibY - 50], [c.mastX - c.side * reach * 0.7, c.jibY - 6]]
      const lengths = frame.slice(1).map((p, i) => Math.hypot(p[0] - frame[i][0], p[1] - frame[i][1]))
      const total = lengths.reduce((n, v) => n + v, 0)
      const along = t => {
        let d = t * total
        for (let i = 0; i < lengths.length; i++) {
          if (d <= lengths[i] || i === lengths.length - 1) {
            const k = lengths[i] ? clamp(d / lengths[i], 0, 1) : 0
            return [frame[i][0] + (frame[i + 1][0] - frame[i][0]) * k, frame[i][1] + (frame[i + 1][1] - frame[i][1]) * k]
          }
          d -= lengths[i]
        }
        return frame[frame.length - 1]
      }
      const count = c.sketch.reduce((n, line) => n + (line.points ?? line).length, 0)
      const pull = ease(clamp(build / 0.7, 0, 1))
      let index = 0
      ctx.save()
      ctx.globalAlpha = 1 - solidity
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 5
      ctx.strokeStyle = css(tone)
      for (const line of c.sketch) {
        const points = line.points ?? line
        ctx.beginPath()
        points.forEach((p, k) => {
          const target = along(index / Math.max(1, count - 1))
          const wobble = 3 * (1 - pull) + 1.5
          const x = p.x + (target[0] - p.x) * pull + Math.sin(state.time * 11 + index * 1.3) * wobble * pull
          const y = p.y + (target[1] - p.y) * pull + Math.cos(state.time * 9 + index * 0.7) * wobble * pull
          if (k) ctx.lineTo(x, y)
          else ctx.moveTo(x, y)
          index++
        })
        ctx.stroke()
      }
      ctx.restore()
    }
    if (solidity <= 0) return
    ctx.save()
    ctx.globalAlpha = solidity
    towerCrane(ctx, th, { tone, mastX: c.mastX, groundY: ground, jibY: c.jibY, trolleyX, hookX, hookY, dip: clamp(c.dip, -5, 8) })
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
    if (level.tree) {
      for (const item of state.buds ?? []) {
        if (item.painted) continue
        const w = item.w ?? 32
        const h = item.h ?? 32
        const rect = (state.branches ?? []).find(g => g.id === item.id)
        const out = level.tree.x < (rect ? rect.x + rect.w / 2 : item.x + w / 2) ? 1 : -1
        ctx.save()
        ctx.beginPath()
        budShape(ctx, item.x + w / 2, item.y + h / 2, Math.min(w, h) * 0.5, out)
        ctx.fillStyle = css(PAL.cream, 0.94)
        ctx.fill()
        ctx.clip()
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.lineWidth = STROKE_WIDTH
        for (const line of item.strokes ?? []) {
          const points = line.points ?? line
          ctx.strokeStyle = css(toneOf(line.color, PAL.coral))
          ctx.beginPath()
          points.forEach((p, k) => (k ? ctx.lineTo(item.x + p.x, item.y + p.y) : ctx.moveTo(item.x + p.x, item.y + p.y)))
          if (points.length === 1) ctx.lineTo(item.x + points[0].x + 0.1, item.y + points[0].y)
          ctx.stroke()
        }
        ctx.restore()
      }
    }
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
      const progress = rawOwl.progress ?? 0
      if (progress > lastProgress + 0.04 && !rawOwl.painted) {
        flinchAt = state.time
        lastProgress = progress
        bird.flinch = 1
      }
      bird.strokes = rawOwl.strokes
      bird.painted = !!rawOwl.painted
      bird.tone = c => toneOf(c, PAL.coral)
      bird.inflate = owlDoneAt === null ? 0 : clamp((state.time - owlDoneAt) / 1.6, 0, 1)
      bird.popped = owlPop !== null
    } else {
      owlLast = null
    }

    const dt = lastTime === null ? 0 : clamp(state.time - lastTime, 0, 0.1)
    lastTime = state.time
    update(state, dt, flowers, bird)

    const zoom = clamp(state.camera.zoom ?? 1, 0.25, 4)
    const given = state.camera.shakeX !== undefined
    const shake = given ? 0 : Math.max(0, state.camera.shake ?? 0)
    const viewW = VIEW_W / zoom
    const viewH = VIEW_H / zoom
    const viewX = worldW >= viewW ? clamp(state.camera.x + (state.camera.shakeX ?? 0), 0, worldW - viewW) : (worldW - viewW) / 2
    const viewY = worldH >= viewH ? clamp(state.camera.y + (state.camera.shakeY ?? 0), 0, worldH - viewH) : worldH - viewH
    const snap = zoom === 1 && !given ? Math.round : v => v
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
    const door = level.door
    const atDoor = door && shown && player.onGround && player.x + player.w / 2 > door.x - 6 && player.x + player.w / 2 < door.x + door.w + 6 && Math.abs(player.y + player.h - (door.y + door.h)) < 6
    const entering = enterAt !== null && state.time - enterAt < 0.55
    doorOpen += ((atDoor || entering ? 1 : 0) - doorOpen) * Math.min(1, dt * 7)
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
    if (danceAt || (flooded && state.bucket?.visible)) {
      const at = danceAt ?? { x: state.bucket.x + 16, y: state.bucket.y + 32 }
      for (const [kind, dx] of ANIMALS) animal(ctx, kind, at.x + dx, at.y, state.time)
    }

    const floorY = player.onGround ? feet : groundBelow(state, px, feet)
    if (shown && floorY < worldH + 100) pawnShadow(ctx, px + night * 7, floorY, floorY - feet, 0.26 + night * 0.2, 1 + night * 0.7)
    const tilt = player.onGround ? 0 : clamp(player.vx / 200, -1, 1) * 0.08
    const facing = creative && cursor ? (cursor.x < px ? -1 : 1) : player.facing < 0 ? -1 : 1
    const reach = figureReach(player.character)
    const squash = clamp(player.squash ?? 1, 0.5, 1.5)
    const aim = cursor ? Math.atan2(cursor.y - (feet - 15 * squash), cursor.x - (px + facing * reach)) - Math.PI / 2 : facing * -1.1
    if (shown) figure(ctx, player.character ?? 'pawn', px, feet, squash, facing, state.time, player.mood ?? 'neutral', tilt, player.onGround && Math.abs(player.vx ?? 0) < 8, player.vx ?? 0)
    if (shown && creative) drawBrush(ctx, px + facing * reach, feet - 15 * squash, 0.5, aim, paint, false, state.time, 36)
    if (!shown && entering && door && enterFrom) {
      const k = ease(clamp((state.time - enterAt) / 0.5, 0, 1))
      const gx = enterFrom.x + (door.x + door.w / 2 - enterFrom.x) * k
      ctx.save()
      ctx.beginPath()
      ctx.rect(door.x - 6, door.y - 30, door.w + 12, door.h + 30)
      ctx.clip()
      ctx.globalAlpha = 1 - k * k
      ctx.translate(gx, enterFrom.y)
      ctx.scale(1 - 0.22 * k, 1 - 0.22 * k)
      figure(ctx, player.character, 0, 0, 1, 1, state.time, 'neutral', 0, false)
      ctx.restore()
    }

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
      ctx.arc(d.x, d.y, d.r * (d.soft ? 1 + k * 0.8 : 1 - k * 0.5), 0, Math.PI * 2)
      ctx.fill()
    }
    if (bird) owl(ctx, bird.x, bird.y, state.time, bird)
    const worldMatrix = ctx.getTransform()
    const bang = () => {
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
      if (t < 1.4) {
        ctx.lineCap = 'round'
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + 0.2
          const k = clamp(t / 0.7, 0, 1)
          const far = 60 + 760 * ease(k)
          const near = 40 + 760 * ease(clamp((t - 0.35) / 0.9, 0, 1))
          if (near >= far) continue
          ctx.strokeStyle = css(RISE_TONES[i % RISE_TONES.length])
          ctx.lineWidth = 16 - (i % 3) * 4
          ctx.beginPath()
          ctx.moveTo(burstJob.x + Math.cos(a) * near, burstJob.y + Math.sin(a) * near)
          ctx.lineTo(burstJob.x + Math.cos(a) * far, burstJob.y + Math.sin(a) * far)
          ctx.stroke()
        }
        for (let ring = 0; ring < 3; ring++) {
          const k = clamp((t - ring * 0.16) / 0.8, 0, 1)
          if (k <= 0 || k >= 1) continue
          const count = 12 + ring * 6
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + ring * 0.4
            const d = (40 + ring * 30) + (230 + ring * 120) * ease(k)
            fill(ctx, disc(burstJob.x + Math.cos(a) * d, burstJob.y + Math.sin(a) * d, (15 - ring * 3) * (1 - k) + 3), RISE_TONES[(i + ring) % RISE_TONES.length])
          }
        }
        if (t < 0.6) fill(ctx, disc(burstJob.x, burstJob.y, 30 + 120 * (t / 0.6)), PAL.cream, 1 - t / 0.6)
      }
    }
    }
    ctx.restore()
    const viewMatrix = ctx.getTransform()
    const rain = () => {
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
    }

    const frontY = tall ? (worldH - VIEW_H - camY) * DRIFT.front : -camY
    const lean = SWAY.front * Math.sin(state.time * 0.7)
    ctx.save()
    ctx.transform(1, 0, lean, 1, -lean * (VIEW_H + frontY), 0)
    ctx.drawImage(front, -camX * DRIFT.front, frontY)
    if (night > 0) {
      ctx.globalAlpha = night
      ctx.drawImage(frontNight, -camX * DRIFT.front, frontY)
      ctx.globalAlpha = 1
    }
    const frontTone = mix(PAL.ink, NIGHT_FRONT, night)
    const first = Math.floor((camX * DRIFT.close - 400) / CLOSE_GAP)
    for (let k = first; k <= first + 1; k++) {
      const x = k * CLOSE_GAP + 900 + ((k * 577) % 500) - camX * DRIFT.close
      if (k < 0 || x < -460 || x > VIEW_W + 260) continue
      fern(ctx, x, VIEW_H + 70 + frontY, 170, -0.3, frontTone)
      fern(ctx, x + 130, VIEW_H + 76 + frontY, 140, 0.34, frontTone)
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
      if (shown) figure(ctx, player.character ?? 'pawn', px, feet, squash, facing, state.time, player.mood ?? 'neutral', tilt, player.onGround && Math.abs(player.vx ?? 0) < 8, player.vx ?? 0)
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
    if (state.drawing?.active && state.drawing.strokes?.length) scribble = state.drawing.strokes.map(line => ({ color: line.color, points: (line.points ?? line).map(p => ({ x: p.x, y: p.y })) }))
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
    if (cursor) {
      const kind = cursor.kind ?? 'pointer'
      if (kind === 'brush') drawBrush(ctx, cursor.x, cursor.y, 0.6, -0.7, paint, true, state.time)
      else if (kind === 'hand' || kind === 'grip') hand(ctx, cursor.x, cursor.y, kind === 'grip')
      else pointer(ctx, cursor.x, cursor.y)
    }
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
    ctx.setTransform(worldMatrix)
    bang()
    ctx.setTransform(viewMatrix)
    rain()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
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
