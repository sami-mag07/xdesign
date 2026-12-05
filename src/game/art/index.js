import {
  PAL, TONE, COLOUR, GREY_BACK, GREY_PLAY, mix, css, rng, makeCanvas, fill, poly, box, disc, turn, solid,
  block, book, floor, blocks, books, shelf, crate, pot, pawn, pawnShadow, villain, cloud, windowFrame,
  lampHalo, nightstand, die, pencil, rings, bunting, buildOverlay, buildStamp, stamp, createMatte,
} from './kit.js'

const VIEW_W = 640
const VIEW_H = 486
const MASK_SCALE = 4
const DRIFT = { sky: 0.08, far: 0.25, books: 0.5, front: 1.45 }
const FLOOD_TIME = 2
const END_FLOOD_TIME = 3
const POP_TIME = 0.45
const DRAIN_REACH = 900
const SPLASH = [PAL.coral, PAL.amber, PAL.sage, PAL.cream]

const ease = t => t * t * (3 - 2 * t)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

function drawSky(ctx, th, width, height) {
  const r = rng(11)
  ctx.fillStyle = css(th.ink(PAL.sky))
  ctx.fillRect(0, 0, width, height)
  for (let x = -120; x < width; x += 150 + r() * 90) {
    cloud(ctx, th, x, 30 + r() * 310, 190 + r() * 120, r() < 0.5 ? TONE.cloudLight : TONE.cloudDark)
  }
  for (let x = 214; x < width; x += 470) windowFrame(ctx, th, x, 66, 150, 266)
}

function wardrobe(ctx, th, x, y, w, h) {
  fill(ctx, box(x, y, w, h, 6), th.ink(TONE.farDark))
  fill(ctx, box(x + 12, y + 14, w / 2 - 17, h * 0.5, 4), th.ink(TONE.farMid))
  fill(ctx, box(x + w / 2 + 5, y + 14, w / 2 - 17, h * 0.5, 4), th.ink(TONE.farMid))
  fill(ctx, disc(x + w / 2 - 12, y + h * 0.3, 4), th.ink(TONE.farDark))
  fill(ctx, disc(x + w / 2 + 12, y + h * 0.3, 4), th.ink(TONE.farDark))
  fill(ctx, box(x - 8, y - 8, w + 16, 14, 5), th.ink(mix(TONE.farDark, PAL.night, 0.25)))
}

function drawFar(ctx, th, width, height) {
  const hill = []
  for (let x = -8; x <= width + 8; x += 8) hill.push([x, 362 - 22 * Math.sin((x + 60) / 150)])
  hill.push([width + 8, height], [-8, height])
  fill(ctx, poly(hill, 0), th.ink(TONE.farMid))
  for (let x = 384; x < width + 200; x += 640) {
    if (th.light) lampHalo(ctx, x + 78, 188)
    nightstand(ctx, th, x, 258, 172, height, x + 78)
    wardrobe(ctx, th, x + 330, 150, 150, height)
  }
}

function drawBooks(ctx, th, width) {
  const r = rng(31)
  const tones = [mix(PAL.sky, PAL.indigo, 0.62), TONE.mauve, PAL.indigo, mix(PAL.sky, PAL.indigo, 0.45)]
  for (let x0 = -44; x0 < width; x0 += 500 + r() * 160) {
    const rows = 3 + ((r() * 2) | 0)
    let y = 424
    let w = 250 + r() * 40
    for (let i = 0; i < rows; i++) {
      const h = 32 + ((r() * 3) | 0) * 6
      y -= h
      book(ctx, th, x0 + r() * 30, y, w, h, tones[(r() * 4) | 0], ((r() * 3) | 0) - 1, [0, 3])
      w -= 20 + r() * 36
    }
    if (r() < 0.6) {
      const cx = x0 + 262
      const lean = turn([[cx - 84, 336], [cx + 84, 336], [cx + 84, 358], [cx - 84, 358]], cx, 347, -1.93)
      solid(ctx, th, poly(lean, 4), tones[1], null)
    }
  }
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
  for (let x = 396; x < width; x += 980 + r() * 200) bunting(ctx, x, -10, x + 310, 26, 46, 5)
}

function kindOf(s, level) {
  if (s.kind) return s.kind
  return s.y + s.h >= (level.height ?? VIEW_H) - 8 ? 'floor' : 'blocks'
}

const SOLID_ORDER = ['floor', 'books', 'blocks', 'shelf']
const SOLID_DRAW = { floor, books, blocks, shelf }

function drawSolids(ctx, th, level) {
  for (const kind of SOLID_ORDER) {
    for (const s of level.solids) {
      const own = kindOf(s, level)
      if ((SOLID_DRAW[own] ? own : 'blocks') === kind) SOLID_DRAW[kind](ctx, th, s.x, s.y, s.w, s.h)
    }
  }
}

function drawBody(ctx, th, b) {
  if (b.kind === 'block') block(ctx, th, 'box', b.x, b.y, b.w, b.h, PAL.ochre, [0, 3])
  else if (b.kind === 'book') book(ctx, th, b.x, b.y, b.w, b.h, PAL.coral, 1, [0, 3], PAL.cream)
  else crate(ctx, th, b.x, b.y, b.w, b.h)
}

function layerCanvas(width, height, draw, th, level) {
  const c = makeCanvas(width, height)
  draw(c.getContext('2d'), th, c.width, c.height, level)
  return c
}

export function createRenderer({ level }) {
  const worldW = level.width
  const worldH = level.height ?? VIEW_H
  const span = Math.max(0, worldW - VIEW_W)
  const widthFor = drift => Math.ceil(VIEW_W + span * drift) + 2

  const build = (back, play) => ({
    sky: layerCanvas(widthFor(DRIFT.sky), VIEW_H, drawSky, back),
    far: layerCanvas(widthFor(DRIFT.far), VIEW_H, drawFar, back),
    books: layerCanvas(widthFor(DRIFT.books), VIEW_H, drawBooks, back),
    play: layerCanvas(worldW, worldH, (ctx, th) => drawSolids(ctx, th, level), play),
    theme: play,
  })
  const grey = build(GREY_BACK, GREY_PLAY)
  const colour = build(COLOUR, COLOUR)
  const front = layerCanvas(widthFor(DRIFT.front), VIEW_H, drawFront, COLOUR)
  const overlay = buildOverlay(VIEW_W, VIEW_H)
  const sprite = buildStamp()
  const matte = createMatte(VIEW_W, VIEW_H)
  const frame = makeCanvas(VIEW_W, VIEW_H)
  const fctx = frame.getContext('2d')

  const mask = makeCanvas(Math.ceil(worldW / MASK_SCALE) + 2, Math.ceil(worldH / MASK_SCALE) + 2)
  const mctx = mask.getContext('2d', { willReadFrequently: true })
  mctx.setTransform(1 / MASK_SCALE, 0, 0, 1 / MASK_SCALE, 0, 0)
  mctx.fillStyle = '#000'

  let mode = null
  let lastTime = null
  let drainJob = null
  let load = 0
  let endStarted = false
  const floods = []
  const drops = []
  const noise = rng(77)

  matte.ctx.drawImage(mask, 0, 0)
  matte.resolve(0, 0)
  fctx.drawImage(matte.matte, 0, 0)
  fctx.drawImage(matte.seam, 0, 0)

  const pops = new Map()
  const clearMask = () => mctx.clearRect(-8, -8, worldW + 16, worldH + 16)
  const fillMask = () => mctx.fillRect(-8, -8, worldW + 16, worldH + 16)

  function softDisc(x, y, radius) {
    if (radius <= 0) return
    if (radius < 52) {
      stamp(mctx, sprite, x, y, radius)
      return
    }
    mctx.beginPath()
    mctx.arc(x, y, radius - 14, 0, Math.PI * 2)
    mctx.fill()
    const count = Math.ceil((Math.PI * 2 * radius) / 16)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      const wobble = 10 * Math.sin(i * 1.7) + 7 * Math.sin(i * 0.37 + radius * 0.02)
      stamp(mctx, sprite, x + Math.cos(a) * (radius - 10 + wobble), y + Math.sin(a) * (radius - 10 + wobble), 18)
    }
  }

  function softBand(x0, x1) {
    mctx.fillRect(x0, -8, x1 - x0, worldH + 16)
    for (let y = 0, i = 0; y <= worldH; y += 20, i++) {
      const reach = 14 + 16 * Math.sin(i * 2.3 + x0 * 0.01) + 12 * Math.sin(i * 0.9)
      stamp(mctx, sprite, x0 - reach, y, 20)
      stamp(mctx, sprite, x1 + reach, y + 10, 20)
    }
  }

  function burst(x, y, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * noise()
      const v = speed * (0.4 + noise() * 0.6)
      drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.45 + noise() * 0.35, r: 1.8 + noise() * 2.2, tone: SPLASH[(noise() * SPLASH.length) | 0], pull: null })
    }
  }

  function handle(event, state) {
    if (event.type === 'paint') {
      mode = mode === 'full' ? 'full' : 'mixed'
      const r = (event.r ?? 16) * 1.8
      stamp(mctx, sprite, event.x, event.y - 8, r)
      stamp(mctx, sprite, event.x + (noise() - 0.5) * r * 1.4, event.y - 4 - noise() * r * 0.6, r * 0.5)
      burst(event.x, event.y - 2, 2, 90)
    } else if (event.type === 'pot') {
      mode = mode === 'full' ? 'full' : 'mixed'
      const zone = (level.zones ?? []).find(z => z.pot === event.id) ?? null
      floods.push({ x: event.x, y: event.y, r: event.r ?? 220, zone, t: 0, time: FLOOD_TIME })
      burst(event.x, event.y - 10, 18, 240)
    } else if (event.type === 'drain') {
      drainJob = { t: 0, time: Math.max(0.1, event.r ?? 5) }
      mode = 'mixed'
    } else if (event.type === 'land') {
      const n = Math.round(2 + (event.r ?? 0.3) * 4)
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? 1 : -1
        drops.push({ x: event.x + dir * 8, y: event.y - 2, vx: dir * (30 + noise() * 50), vy: -20 - noise() * 30, life: 0, max: 0.3 + noise() * 0.2, r: 2.5 + noise() * 2.5, tone: PAL.cream, pull: null, dust: true })
      }
    } else if (event.type === 'return') {
      pops.set(event.id, state.time)
      for (let i = 0; i < 6; i++) {
        const dir = i % 2 ? 1 : -1
        drops.push({ x: event.x + dir * (6 + noise() * 12), y: event.y - 3, vx: dir * (20 + noise() * 40), vy: -12 - noise() * 22, life: 0, max: 0.45 + noise() * 0.25, r: 3 + noise() * 3, tone: PAL.cream, pull: null, dust: true })
      }
    } else if (event.type === 'respawn') {
      burst(event.x, event.y - 10, 8, 120)
    }
    if (state.phase === 'end' && !endStarted) {
      endStarted = true
      const p = state.player
      const cx = p.x + p.w / 2
      floods.push({ x: cx, y: p.y, r: Math.max(cx, worldW - cx) + worldH, zone: null, t: 0, time: END_FLOOD_TIME, all: true })
    }
  }

  function update(state, dt) {
    for (const event of state.events) handle(event, state)
    if (state.phase === 'end' && !endStarted) handle({ type: 'none' }, state)

    if (drainJob) {
      drainJob.t += dt
      const k = clamp(drainJob.t / drainJob.time, 0, 1)
      const vx = state.villain.x + 20
      const vy = state.villain.y + 20
      load = k
      clearMask()
      if (k >= 1) {
        drainJob = null
        mode = 'empty'
      } else {
        const radius = DRAIN_REACH * (1 - ease(k))
        softDisc(vx, vy, radius)
        for (let i = 0; i < 3; i++) {
          const a = noise() * Math.PI * 2
          const d = Math.min(radius, 150 + noise() * 260)
          drops.push({ x: vx + Math.cos(a) * d, y: vy + Math.sin(a) * d, vx: 0, vy: 0, life: 0, max: 0.7, r: 2 + noise() * 2.5, tone: SPLASH[(noise() * 3) | 0], pull: state.villain })
        }
      }
    }

    for (let i = floods.length - 1; i >= 0; i--) {
      const f = floods[i]
      f.t += dt
      const k = ease(clamp(f.t / f.time, 0, 1))
      if (f.zone) softBand(f.x - (f.x - f.zone.x0) * k, f.x + (f.zone.x1 - f.x) * k)
      else softDisc(f.x, f.y, f.r * k)
      if (f.t >= f.time) {
        floods.splice(i, 1)
        if (f.all) {
          fillMask()
          mode = 'full'
        }
      }
    }

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]
      d.life += dt
      if (d.life >= d.max) {
        drops.splice(i, 1)
        continue
      }
      if (d.pull) {
        const k = d.life / d.max
        d.x += (d.pull.x + 48 - d.x) * k * 0.22
        d.y += (d.pull.y + 46 - d.y) * k * 0.22
      } else {
        d.vy += (d.dust ? 40 : 520) * dt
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
    if (mode === null) mode = state.phase === 'intro' ? 'full' : 'empty'
    if (mode === 'full' && lastTime === null) fillMask()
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
        m.clearRect(0, 0, VIEW_W, VIEW_H)
        m.drawImage(mask, -camX / MASK_SCALE, -camY / MASK_SCALE, mask.width, mask.height, 0, 0, mask.width * MASK_SCALE, mask.height * MASK_SCALE)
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
    const ground = p.onGround ? feet : groundBelow(state, px, feet)
    if (ground < worldH + 100) pawnShadow(ctx, px, ground, ground - feet)
    const tilt = p.onGround ? 0 : clamp(p.vx / 200, -1, 1) * 0.08
    pawn(ctx, px, feet, clamp(p.squash, 0.5, 1.5), p.facing < 0 ? -1 : 1, state.time, -1, tilt)

    for (const d of drops) {
      const k = d.life / d.max
      ctx.fillStyle = css(d.tone, d.dust ? 0.6 * (1 - k) : 1)
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.r * (d.dust ? 1 + k : 1 - k * 0.5), 0, Math.PI * 2)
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
