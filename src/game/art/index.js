import {
  PAL, COLOUR, GREY_BACK, GREY_PLAY, css, rng, makeCanvas, block, book, ground, pile, blocks, books, shelf,
  crate, pot, pawn, pawnShadow, villain, die, pencil, rings, bunting, buildOverlay, createMatte,
} from './kit.js'
import { drawSkyLayer, drawFarLayer, drawBooksLayer } from './scenery.js'
import { createPaintMask } from './mask.js'

const VIEW_W = 640
const VIEW_H = 486
const DRIFT = { sky: 0.08, far: 0.25, books: 0.5, front: 1.45 }
const FLOOD_TIME = 2
const END_FLOOD_TIME = 3
const DRAIN_REACH = 900
const POP_TIME = 0.45
const TRAIL_WIDTH = 1.8
const HIGH_LANDING = 0.5
const SPLASH = [PAL.coral, PAL.amber, PAL.sage]

const ease = t => t * t * (3 - 2 * t)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

const COLOUR_SOURCES = {
  paint(mask, event) {
    mask.dab(event.x, event.y - 8, (event.r ?? 16) * TRAIL_WIDTH)
  },
  pot(mask, event, level) {
    const zone = (level.zones ?? []).find(z => z.pot === event.id)
    if (zone) mask.spread({ x: event.x, x0: zone.x0, x1: zone.x1, time: FLOOD_TIME })
    else mask.grow({ x: event.x, y: event.y, r: event.r ?? 220, time: FLOOD_TIME })
  },
}

function drawFront(ctx, th, width) {
  const r = rng(51)
  let i = 0
  for (let x = 40; x < width; x += 640 + r() * 260, i++) {
    if (i % 2 === 0) {
      die(ctx, x, 474, 70, 0.13 + (r() - 0.5) * 0.3)
      pencil(ctx, x + 30, 480, 150, 13, -0.03)
    } else {
      rings(ctx, x, VIEW_H + 4, 0.5)
    }
  }
  let x = -60 + r() * 80
  let gapBefore = true
  while (x < width) {
    const reach = 230 + r() * 90
    const skip = !gapBefore && r() < 0.3
    if (!skip) bunting(ctx, x, -8, x + reach, -8, 34 + r() * 16, 4 + ((reach / 80) | 0))
    gapBefore = skip
    x += reach
  }
}

const SOLID_ORDER = ['floor', 'books', 'blocks', 'shelf']
const SOLID_DRAW = { floor: ground, books, blocks, shelf }

function kindOf(s, level) {
  if (SOLID_DRAW[s.kind]) return s.kind
  if (s.kind) return 'blocks'
  return s.y + s.h >= (level.height ?? VIEW_H) - 8 ? 'floor' : 'blocks'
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

function drawSolids(ctx, th, level) {
  for (const kind of SOLID_ORDER) {
    for (const s of level.solids) {
      if (kindOf(s, level) === kind) SOLID_DRAW[kind](ctx, th, s.x, s.y, s.w, s.h)
    }
  }
  for (const s of level.solids) {
    const thick = kindOf(s, level) === 'floor' ? 13 : 7
    for (const top of openTops(s, level.solids)) pile(ctx, th, top.x, s.y, top.w, thick, top.openLeft, top.openRight)
  }
}

function drawBody(ctx, th, b) {
  if (b.kind === 'block') block(ctx, th, 'box', b.x, b.y, b.w, b.h, PAL.ochre, [0, 3])
  else if (b.kind === 'book') book(ctx, th, b.x, b.y, b.w, b.h, PAL.coral, 1, [0, 3], PAL.cream)
  else crate(ctx, th, b.x, b.y, b.w, b.h)
}

function layerCanvas(width, height, draw, th) {
  const c = makeCanvas(width, height)
  draw(c.getContext('2d'), th, c.width, c.height, rng(31))
  return c
}

export function createRenderer({ level }) {
  const worldW = level.width
  const worldH = level.height ?? VIEW_H
  const span = Math.max(0, worldW - VIEW_W)
  const widthFor = drift => Math.ceil(VIEW_W + span * drift) + 2

  const build = (back, play) => ({
    sky: layerCanvas(widthFor(DRIFT.sky), VIEW_H, drawSkyLayer, back),
    far: layerCanvas(widthFor(DRIFT.far), VIEW_H, drawFarLayer, back),
    books: layerCanvas(widthFor(DRIFT.books), VIEW_H, drawBooksLayer, back),
    play: layerCanvas(worldW, worldH, (ctx, th) => drawSolids(ctx, th, level), play),
    theme: play,
  })
  const grey = build(GREY_BACK, GREY_PLAY)
  const colour = build(COLOUR, COLOUR)
  const front = layerCanvas(widthFor(DRIFT.front), VIEW_H, drawFront, COLOUR)
  const overlay = buildOverlay(VIEW_W, VIEW_H)
  const matte = createMatte(VIEW_W, VIEW_H)
  const frame = makeCanvas(VIEW_W, VIEW_H)
  const fctx = frame.getContext('2d')
  const mask = createPaintMask(worldW, worldH)

  matte.ctx.drawImage(mask.canvas, 0, 0)
  matte.resolve(0, 0)
  fctx.drawImage(matte.matte, 0, 0)
  fctx.drawImage(matte.seam, 0, 0)

  let mode = null
  let lastTime = null
  let drainJob = null
  let load = 0
  let endStarted = false
  const pops = new Map()
  const puffs = []
  const noise = rng(77)

  function dust(x, y, count) {
    for (let i = 0; i < count; i++) {
      const dir = count === 1 ? 0 : i % 2 ? 1 : -1
      puffs.push({ x: x + dir * (7 + noise() * 6), y: y - 3, vx: dir * (16 + noise() * 14), vy: -8 - noise() * 8, life: 0, max: 0.4 + noise() * 0.15, r: 3 + noise() * 2, tone: PAL.cream, soft: true })
    }
  }

  function handle(event, state) {
    const source = COLOUR_SOURCES[event.type]
    if (source) {
      source(mask, event, level)
      if (mode !== 'full') mode = 'mixed'
    }
    if (event.type === 'drain') {
      drainJob = { t: 0, time: Math.max(0.1, event.r ?? 5) }
      mode = 'mixed'
    } else if (event.type === 'land' && !event.id) {
      if ((event.r ?? 0) >= HIGH_LANDING) dust(event.x, event.y, event.r > 0.8 ? 3 : 2)
    } else if (event.type === 'return') {
      pops.set(event.id, state.time)
      dust(event.x, event.y, 3)
    } else if (event.type === 'respawn') {
      dust(event.x, event.y, 2)
    }
  }

  function update(state, dt) {
    for (const event of state.events) handle(event, state)

    if (state.phase === 'end' && !endStarted) {
      endStarted = true
      const p = state.player
      const cx = p.x + p.w / 2
      if (mode !== 'full') mode = 'mixed'
      mask.grow({
        x: cx,
        y: p.y,
        r: Math.max(cx, worldW - cx) + worldH,
        time: END_FLOOD_TIME,
        then: () => {
          mask.fill()
          mode = 'full'
        },
      })
    }

    if (drainJob) {
      drainJob.t += dt
      const k = clamp(drainJob.t / drainJob.time, 0, 1)
      const vx = state.villain.x + 20
      const vy = state.villain.y + 20
      load = k
      mask.cancel()
      mask.clear()
      if (k >= 1) {
        drainJob = null
        mode = 'empty'
      } else {
        const radius = DRAIN_REACH * (1 - ease(k))
        mask.disc(vx, vy, radius)
        if (noise() < 0.5) {
          const a = noise() * Math.PI * 2
          const d = Math.min(radius, 120 + noise() * 200)
          puffs.push({ x: vx + Math.cos(a) * d, y: vy + Math.sin(a) * d, vx: 0, vy: 0, life: 0, max: 0.8, r: 2.5 + noise() * 2, tone: SPLASH[(noise() * 3) | 0], pull: state.villain })
        }
      }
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
        d.x += (d.pull.x + 48 - d.x) * k * 0.22
        d.y += (d.pull.y + 46 - d.y) * k * 0.22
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
    state.bodies.forEach(test)
    return best
  }

  function drawWorld(ctx, set, state, camX, camY) {
    const back = (canvas, drift) => {
      const sx = clamp(camX * drift, 0, canvas.width - VIEW_W)
      ctx.drawImage(canvas, sx, 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H)
    }
    back(set.sky, DRIFT.sky)
    back(set.far, DRIFT.far)
    back(set.books, DRIFT.books)
    ctx.drawImage(set.play, -camX, -camY)
    ctx.save()
    ctx.translate(-camX, -camY)
    for (const b of state.bodies) {
      if (b.x + b.w < camX - 8 || b.x > camX + VIEW_W + 8) continue
      const since = pops.has(b.id) ? state.time - pops.get(b.id) : 1
      if (since >= POP_TIME) {
        drawBody(ctx, set.theme, b)
        continue
      }
      const k = since / POP_TIME
      const scale = 1 - 0.45 * Math.exp(-5 * k) * Math.cos(k * Math.PI * 2.5)
      ctx.save()
      ctx.translate(b.x + b.w / 2, b.y + b.h)
      ctx.scale(scale, scale)
      ctx.translate(-b.x - b.w / 2, -b.y - b.h)
      drawBody(ctx, set.theme, b)
      ctx.restore()
    }
    ctx.restore()
  }

  function draw(ctx, state) {
    if (mode === null) {
      mode = state.phase === 'intro' ? 'full' : 'empty'
      if (mode === 'full') mask.fill()
    }
    const dt = lastTime === null ? 0 : clamp(state.time - lastTime, 0, 0.1)
    lastTime = state.time
    update(state, dt)

    const camX = Math.round(state.camera.x)
    const camY = Math.round(state.camera.y)

    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'

    if (mode === 'full') {
      drawWorld(ctx, colour, state, camX, camY)
    } else {
      drawWorld(ctx, grey, state, camX, camY)
      if (mode === 'mixed') {
        const m = matte.ctx
        const k = mask.scale
        m.clearRect(0, 0, VIEW_W, VIEW_H)
        m.drawImage(mask.canvas, -camX / k, -camY / k, mask.canvas.width, mask.canvas.height, 0, 0, mask.canvas.width * k, mask.canvas.height * k)
        if (matte.resolve(camX, camY)) {
          drawWorld(fctx, colour, state, camX, camY)
          fctx.globalCompositeOperation = 'destination-in'
          fctx.drawImage(matte.matte, 0, 0)
          fctx.globalCompositeOperation = 'source-over'
          ctx.drawImage(frame, 0, 0)
          ctx.drawImage(matte.seam, 0, 0)
        }
      }
    }

    ctx.save()
    ctx.translate(-camX, -camY)
    for (const p of state.pots) {
      if (p.x + 48 > camX && p.x - 16 < camX + VIEW_W) pot(ctx, COLOUR, p.x, p.y, !p.done, state.time)
    }

    const p = state.player
    const px = p.x + p.w / 2
    const feet = p.y + p.h
    const floorY = p.onGround ? feet : groundBelow(state, px, feet)
    if (floorY < worldH + 100) pawnShadow(ctx, px, floorY, floorY - feet)
    const tilt = p.onGround ? 0 : clamp(p.vx / 200, -1, 1) * 0.08
    pawn(ctx, px, feet, clamp(p.squash, 0.5, 1.5), p.facing < 0 ? -1 : 1, state.time, -1, tilt)

    for (const d of puffs) {
      const k = d.life / d.max
      ctx.fillStyle = css(d.tone, d.soft ? 0.5 * (1 - k) : 1)
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.r * (d.soft ? 1 + k * 0.8 : 1 - k * 0.5), 0, Math.PI * 2)
      ctx.fill()
    }

    if (state.villain?.visible) {
      const leaving = state.phase === 'end' ? clamp(1 - state.phaseTime / 3, 0, 1) : 1
      villain(ctx, state.villain.x + 20, state.villain.y + 20, state.time, load * leaving)
    }
    ctx.restore()

    const fx = clamp(camX * DRIFT.front, 0, front.width - VIEW_W)
    ctx.drawImage(front, fx, 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H)
    ctx.drawImage(overlay, 0, 0)
    ctx.restore()
  }

  return { draw }
}
