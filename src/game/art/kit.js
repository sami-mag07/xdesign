export const PAL = {
  ink: [14, 40, 52],
  sky: [255, 212, 168],
  skyLight: [255, 232, 200],
  mist: [150, 204, 190],
  teal: [66, 158, 146],
  petrol: [24, 106, 112],
  deep: [16, 74, 88],
  grass: [84, 184, 104],
  mustard: [240, 186, 48],
  coral: [240, 98, 84],
  pink: [246, 146, 176],
  violet: [142, 112, 222],
  blue: [92, 168, 232],
  cream: [250, 240, 216],
  owl: [98, 74, 134],
}

export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

const WARM = [255, 240, 176]
const warm = c => mix(c, WARM, 0.45)

function drain(c, lift, gain) {
  const lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
  const flat = (92 + (lum - 92) * 0.55) * gain + lift
  return [flat * 0.9, flat * 0.96, flat * 1.1]
}

const dusk = c => [c[0] * 0.42 + 8, c[1] * 0.5 + 16, c[2] * 0.62 + 48]

export const SKY_DAY = { top: PAL.sky, low: PAL.skyLight, orb: mix(PAL.skyLight, PAL.cream, 0.7), cloud: PAL.cream }
export const SKY_DUSK = { top: [240, 128, 110], low: [255, 186, 128], orb: [255, 226, 170], cloud: [255, 206, 170] }
export const SKY_MORNING = { top: [232, 212, 236], low: [255, 238, 196], orb: [255, 250, 226], cloud: [255, 244, 232] }
export const SKY_NIGHT = { top: [34, 48, 112], low: [128, 150, 204], orb: null, cloud: [94, 118, 178] }
export const MOON = [222, 234, 255]

const plain = c => c
const greyBack = c => drain(c, 30, 1)
const greyNear = c => drain(c, 8, 0.95)
const greyPlay = c => drain(c, 0, 0.85)

export const COLOUR = { ink: plain, light: true, shafts: true, sky: SKY_DAY }
export const GREY_BACK = { ink: greyBack, light: false, grey: true, sky: SKY_DAY }
export const GREY_NEAR = { ink: greyNear, light: false, grey: true, sky: SKY_DAY }
export const GREY_PLAY = { ink: greyPlay, light: false, grey: true, sky: SKY_DAY }
export const DUSK = { ink: plain, light: true, sky: SKY_DUSK }
const tier = (lo, hi) => c => mix(lo, hi, Math.max(0, Math.min(1, (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 - 20) / 215)))
const TIERS = {
  far: tier([94, 118, 174], [130, 152, 202]),
  mid: tier([52, 72, 130], [82, 104, 160]),
  near: tier([26, 38, 84], [46, 62, 114]),
  play: tier([10, 14, 36], [32, 42, 80]),
}
const hued = name => c => mix(TIERS[name](c), dusk(c), 0.4)
const nightTheme = (ink, grey) => ({ ink, light: false, moon: true, grey, sky: SKY_NIGHT })

export const NIGHT = { far: nightTheme(hued('far'), false), mid: nightTheme(hued('mid'), false), near: nightTheme(hued('near'), false), play: nightTheme(hued('play'), false) }
export const NIGHT_GREY = { far: nightTheme(TIERS.far, true), mid: nightTheme(TIERS.mid, true), near: nightTheme(TIERS.near, true), play: nightTheme(TIERS.play, true) }

export function blend(a, b, t) {
  if (t <= 0) return a
  if (t >= 1) return b
  return { ink: c => mix(a.ink(c), b.ink(c), t), light: a.light && t < 0.5, moon: !!b.moon && t >= 0.5, grey: a.grey, sky: a.sky }
}

export const TONE = {
  earth: [30, 98, 106],
  earthMid: [22, 78, 92],
  earthLow: [16, 60, 76],
  stone: [86, 142, 140],
  deck: PAL.grass,
  deckDark: [38, 132, 98],
  deckLight: [168, 222, 118],
  stem: [30, 122, 92],
  wood: [176, 112, 70],
  woodDark: [128, 78, 62],
  metal: [78, 104, 126],
  pawn: [244, 236, 220],
  pawnLit: [255, 255, 246],
  pawnShade: [184, 176, 186],
  owlDark: [72, 54, 106],
  owlBelly: [178, 160, 210],
}

export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

export function turn(pts, cx, cy, a) {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c])
}

export const poly = (pts, r = 4) => (ctx, ox = 0, oy = 0) => {
  const n = pts.length
  ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2 + ox, (pts[n - 1][1] + pts[0][1]) / 2 + oy)
  for (let i = 0; i < n; i++) {
    const q = pts[(i + 1) % n]
    ctx.arcTo(pts[i][0] + ox, pts[i][1] + oy, (pts[i][0] + q[0]) / 2 + ox, (pts[i][1] + q[1]) / 2 + oy, r)
  }
  ctx.closePath()
}

export const box = (x, y, w, h, r = 4) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], Math.min(r, w / 2, h / 2))

export const disc = (cx, cy, r) => (ctx, ox = 0, oy = 0) => {
  ctx.moveTo(cx + r + ox, cy + oy)
  ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2)
  ctx.closePath()
}

export const dome = (x, y, w, h) => (ctx, ox = 0, oy = 0) => {
  ctx.moveTo(x + ox, y + h + oy)
  ctx.ellipse(x + w / 2 + ox, y + h + oy, w / 2, h, 0, Math.PI, Math.PI * 2)
  ctx.closePath()
}

export const arch = (x, y, w, h, hole) => (ctx, ox = 0, oy = 0) => {
  const cx = x + w / 2 + ox
  const r = 5
  ctx.moveTo(x + ox + r, y + oy)
  ctx.arcTo(x + w + ox, y + oy, x + w + ox, y + h + oy, r)
  ctx.lineTo(x + w + ox, y + h + oy)
  ctx.lineTo(cx + hole, y + h + oy)
  ctx.arc(cx, y + h + oy, hole, 0, Math.PI, true)
  ctx.lineTo(x + ox, y + h + oy)
  ctx.arcTo(x + ox, y + oy, x + ox + r, y + oy, r)
  ctx.closePath()
}

export const archWindow = (x, y, w, h) => (ctx, ox = 0, oy = 0) => {
  ctx.moveTo(x + ox, y + h + oy)
  ctx.lineTo(x + ox, y + w / 2 + oy)
  ctx.arc(x + w / 2 + ox, y + w / 2 + oy, w / 2, Math.PI, Math.PI * 2)
  ctx.lineTo(x + w + ox, y + h + oy)
  ctx.closePath()
}

export function fill(ctx, path, color, alpha = 1) {
  ctx.fillStyle = css(color, alpha)
  ctx.beginPath()
  path(ctx)
  ctx.fill()
}

export function face(ctx, path, dx, dy, color) {
  ctx.save()
  ctx.beginPath()
  path(ctx)
  ctx.clip()
  ctx.fillStyle = css(color)
  ctx.beginPath()
  path(ctx)
  path(ctx, dx, dy)
  ctx.fill('evenodd')
  ctx.restore()
}

export function solid(ctx, th, path, color, light = null) {
  fill(ctx, path, th.ink(color))
  if (th.light && light) face(ctx, path, light[0], light[1], warm(color))
  else if (th.moon && light) face(ctx, path, light[0] * 0.8, light[1] * 0.8, MOON)
}

export const SUN = [2.5, 3]

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

const strataA = (x, y) => y + 34 + 8 * Math.sin(x / 61) + 4 * Math.sin(x / 23 + 1)
const strataB = (x, y) => y + 57 + 7 * Math.sin(x / 83 + 2) + 4 * Math.sin(x / 31)

export function ground(ctx, th, x, y, w, h) {
  const top = th.ink(TONE.earth)
  const mid = th.ink(TONE.earthMid)
  const low = th.ink(TONE.earthLow)
  const stone = th.ink(TONE.stone)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = css(top)
  ctx.fillRect(x, y, w, h)
  for (const [edge, tone] of [[strataA, mid], [strataB, low]]) {
    ctx.fillStyle = css(tone)
    ctx.beginPath()
    ctx.moveTo(x - 6, y + h + 2)
    for (let px = x - 6; px <= x + w + 6; px += 6) ctx.lineTo(px, edge(px, y))
    ctx.lineTo(x + w + 6, y + h + 2)
    ctx.closePath()
    ctx.fill()
  }
  for (let i = Math.floor(x / 96) - 1; i * 96 < x + w + 20; i++) {
    const key = hash(i, 17)
    const kind = key % 4
    if (kind === 0) continue
    const cx = i * 96 + 18 + ((key >> 4) % 60)
    const size = 8 + ((key >> 10) % 8)
    const cy = y + 30 + size + ((key >> 14) % Math.max(1, h - 46 - size * 2))
    if (kind === 3) {
      ctx.strokeStyle = css(mid)
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cx, y + 8)
      ctx.quadraticCurveTo(cx + 14, y + 30, cx - 6, y + 46)
      ctx.quadraticCurveTo(cx - 16, y + 56, cx - 4, y + 66)
      ctx.moveTo(cx + 4, y + 30)
      ctx.quadraticCurveTo(cx + 20, y + 38, cx + 24, y + 52)
      ctx.stroke()
      continue
    }
    if (cy + size > y + h - 3) continue
    const squat = kind === 1 ? 0.72 : 0.9
    const turnBy = ((key >> 20) % 10) * 0.1 - 0.5
    fill(ctx, poly(turn([[cx - size, cy - size * squat], [cx + size * 0.7, cy - size * squat], [cx + size, cy + size * squat], [cx - size * 0.8, cy + size * squat]], cx, cy, turnBy), size * 0.5), cy < strataB(cx, y) ? stone : mid)
  }
  ctx.restore()
}

export function pile(ctx, th, x, y, w, thick = 13, openLeft = false, openRight = false) {
  const x0 = x - (openLeft ? 4 : 0)
  const x1 = x + w + (openRight ? 4 : 0)
  const droop = px => (openLeft ? 6 * Math.exp(-(((px - x0) / 7) ** 2)) : 0) + (openRight ? 6 * Math.exp(-(((px - x1) / 7) ** 2)) : 0)
  const lower = px => y + thick + 3.2 * Math.sin(px / 9.5) + 2.6 * Math.sin(px / 23 + 1.3) + 1.6 * Math.sin(px / 4.7 + 2) + droop(px)
  const upper = px => y - Math.max(0, 2.2 * Math.sin(px / 6.1) + 1.8 * Math.sin(px / 2.9 + 1) + 1.4 * Math.sin(px / 14.3))
  const band = (topEdge, bottomEdge, tone) => {
    ctx.fillStyle = css(tone)
    ctx.beginPath()
    ctx.moveTo(x0, topEdge(x0))
    for (let px = x0; px <= x1; px += 2) ctx.lineTo(px, topEdge(px))
    ctx.lineTo(x1, topEdge(x1))
    ctx.lineTo(x1, bottomEdge(x1))
    for (let px = x1; px >= x0; px -= 2) ctx.lineTo(px, bottomEdge(px))
    ctx.lineTo(x0, bottomEdge(x0))
    ctx.closePath()
    ctx.fill()
  }
  band(upper, lower, th.ink(TONE.deckDark))
  band(upper, px => lower(px) - 3.5, th.ink(TONE.deck))
  if (th.light) band(upper, px => y + 3, TONE.deckLight)
  else if (th.moon) band(upper, px => y + 2.5, MOON)
}

export function floor(ctx, th, x, y, w, h) {
  ground(ctx, th, x, y, w, h)
  pile(ctx, th, x, y, w)
}

export function crate(ctx, th, x, y, w, h, light = SUN) {
  const inset = Math.max(5, w * 0.16)
  const bar = Math.max(4, w * 0.13)
  solid(ctx, th, box(x, y, w, h, 5), PAL.mustard, light)
  fill(ctx, box(x + inset, y + inset, w - inset * 2, h - inset * 2, 3), th.ink(TONE.wood))
  const cx = x + w / 2
  const cy = y + h / 2
  const len = (w - inset * 2) * 1.2
  fill(ctx, poly(turn([[cx - len / 2, cy - bar / 2], [cx + len / 2, cy - bar / 2], [cx + len / 2, cy + bar / 2], [cx - len / 2, cy + bar / 2]], cx, cy, -Math.PI / 4), 1.5), th.ink(PAL.cream))
}

const CHARACTERS = {
  pawn: { base: 13, neck: 5.5, tone: TONE.pawn, lit: TONE.pawnLit, shade: TONE.pawnShade, feature: null },
  spring: { base: 12, neck: 5, tone: [226, 244, 236], lit: [248, 255, 250], shade: [160, 190, 190], feature: 'curl' },
  strong: { base: 15, neck: 9, tone: [250, 228, 206], lit: [255, 248, 236], shade: [198, 166, 160], feature: 'band' },
}

const HEAD = disc(0, -36.5, 10)

export function pawnShadow(ctx, x, y, lift = 0, alpha = 0.26, long = 1) {
  const k = 1 - Math.min(1, lift / 80) * 0.55
  ctx.fillStyle = css(PAL.ink, alpha * k)
  ctx.beginPath()
  ctx.ellipse(x, y + 1.5, 15 * k * long, 3.5 * k, 0, 0, Math.PI * 2)
  ctx.fill()
}

export function faceMarks(ctx, mood, blink, mouth = false) {
  ctx.fillStyle = css(PAL.ink)
  ctx.strokeStyle = css(PAL.ink)
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  if (mood === 'happy') {
    ctx.beginPath()
    ctx.arc(-3.6, 0.6, 2.2, Math.PI, Math.PI * 2)
    ctx.moveTo(5.8, 0.6)
    ctx.arc(3.6, 0.6, 2.2, 0, Math.PI, true)
    ctx.moveTo(-2.4, 4.4)
    ctx.quadraticCurveTo(0, 6.6, 2.4, 4.4)
    ctx.stroke()
    return
  }
  const low = mood === 'sad' ? 1 : 0
  if (blink) {
    ctx.fillRect(-5.4, -0.2, 3.8, 1.4)
    ctx.fillRect(1.6, -0.2, 3.8, 1.4)
  } else {
    ctx.beginPath()
    ctx.ellipse(-3.5, low, 1.8, 2.3, 0, 0, Math.PI * 2)
    ctx.ellipse(3.5, low, 1.8, 2.3, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  if (mood === 'sad') {
    ctx.beginPath()
    ctx.moveTo(-6.4, -2.2)
    ctx.lineTo(-2, -4)
    ctx.moveTo(6.4, -2.2)
    ctx.lineTo(2, -4)
    ctx.moveTo(-2.2, 6)
    ctx.quadraticCurveTo(0, 4.2, 2.2, 6)
    ctx.stroke()
  } else if (mouth) {
    ctx.beginPath()
    ctx.moveTo(-1.8, 4.8)
    ctx.quadraticCurveTo(0, 5.8, 1.8, 4.8)
    ctx.stroke()
  }
}

function drawFace(ctx, mood, facing, time) {
  ctx.save()
  ctx.translate(facing * 3, -37)
  faceMarks(ctx, mood, time % 3.7 < 0.13)
  ctx.restore()
}

export function pawn(ctx, x, feet, squash, facing, time, mood = 'neutral', id = 'pawn', tilt = 0) {
  const c = CHARACTERS[id] ?? CHARACTERS.pawn
  const body = poly([[-c.base, 0], [c.base, 0], [c.neck, -29], [-c.neck, -29]], 5)
  const droop = mood === 'sad' ? 1.5 : 0
  ctx.save()
  ctx.translate(x, feet)
  ctx.rotate(tilt)
  ctx.scale(1 / squash, squash)
  fill(ctx, body, c.tone)
  face(ctx, body, -1.4, -0.4, c.shade)
  face(ctx, body, 4, 2, c.lit)
  ctx.save()
  ctx.beginPath()
  body(ctx)
  ctx.clip()
  ctx.fillStyle = css(c.shade)
  ctx.beginPath()
  ctx.ellipse(1.5, -27.5 + droop, 7.5, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  if (c.feature === 'band') ctx.fillRect(-20, -15, 40, 5)
  ctx.restore()
  ctx.translate(0, droop)
  if (c.feature === 'curl') {
    ctx.strokeStyle = css(PAL.coral)
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, -46)
    ctx.bezierCurveTo(-6, -52, 8, -54, 2, -58)
    ctx.stroke()
  }
  fill(ctx, HEAD, c.tone)
  face(ctx, HEAD, -1.4, -0.4, c.shade)
  face(ctx, HEAD, 4, 2, c.lit)
  drawFace(ctx, mood, facing, time)
  ctx.restore()
}

export function cloud(ctx, th, x, y, w, tone) {
  const h = w * 0.2
  ctx.fillStyle = css(th.ink(tone))
  ctx.beginPath()
  box(x, y, w, h, h / 2)(ctx)
  disc(x + w * 0.32, y + h * 0.2, h * 0.72)(ctx)
  disc(x + w * 0.58, y, h * 0.95)(ctx)
  disc(x + w * 0.8, y + h * 0.35, h * 0.55)(ctx)
  ctx.fill()
}

export function buildOverlay(w, h) {
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')
  const r = rng(701)
  const n = makeCanvas(w / 2, h / 2)
  const nctx = n.getContext('2d')
  const img = nctx.createImageData(n.width, n.height)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r()
    const tint = v < 0.5 ? 0 : 255
    img.data[i] = tint
    img.data[i + 1] = tint
    img.data[i + 2] = tint
    img.data[i + 3] = Math.abs(v - 0.5) * 2 * 9
  }
  nctx.putImageData(img, 0, 0)
  ctx.drawImage(n, 0, 0, w, h)
  const v = ctx.createRadialGradient(w / 2, h * 0.48, h * 0.45, w / 2, h * 0.48, h * 0.95)
  v.addColorStop(0, css(PAL.ink, 0))
  v.addColorStop(0.65, css(PAL.ink, 0.08))
  v.addColorStop(1, css(PAL.ink, 0.34))
  ctx.fillStyle = v
  ctx.fillRect(0, 0, w, h)
  return c
}

export function buildStamp(size = 64) {
  const c = makeCanvas(size, size)
  const ctx = c.getContext('2d', { willReadFrequently: true })
  const h = size / 2
  const g = ctx.createRadialGradient(h, h, 0, h, h, h)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(0.3, 'rgba(0,0,0,1)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return c
}

export const STAMP_REACH = 1 / 0.65

export function stamp(ctx, sprite, x, y, r) {
  const d = r * STAMP_REACH * 2
  ctx.drawImage(sprite, x - d / 2, y - d / 2, d, d)
}

function buildNoise(size) {
  const r = rng(977)
  const field = new Float32Array(size * size)
  const octave = (cell, gain) => {
    const n = size / cell
    const grid = new Float32Array(n * n)
    for (let i = 0; i < grid.length; i++) grid[i] = r() * 2 - 1
    for (let y = 0; y < size; y++) {
      const gy = Math.floor(y / cell)
      let ty = y / cell - gy
      ty = ty * ty * (3 - 2 * ty)
      for (let x = 0; x < size; x++) {
        const gx = Math.floor(x / cell)
        let tx = x / cell - gx
        tx = tx * tx * (3 - 2 * tx)
        const a = grid[gy * n + gx]
        const b = grid[gy * n + ((gx + 1) % n)]
        const c = grid[((gy + 1) % n) * n + gx]
        const d = grid[((gy + 1) % n) * n + ((gx + 1) % n)]
        field[y * size + x] += (a + (b - a) * tx + (c + (d - c) * tx - a - (b - a) * tx) * ty) * gain
      }
    }
  }
  octave(32, 0.62)
  octave(8, 0.38)
  return field
}

export function createMatte(w, h) {
  const SIZE = 256
  const noise = buildNoise(SIZE)
  const work = makeCanvas(w, h)
  const wctx = work.getContext('2d', { willReadFrequently: true })
  const matte = makeCanvas(w, h)
  const mctx = matte.getContext('2d', { willReadFrequently: true })
  const seam = makeCanvas(w, h)
  const sctx = seam.getContext('2d', { willReadFrequently: true })
  const mImg = mctx.createImageData(w, h)
  const sImg = sctx.createImageData(w, h)
  const m32 = new Uint32Array(mImg.data.buffer)
  const s32 = new Uint32Array(sImg.data.buffer)
  const ink = (PAL.ink[2] << 16) | (PAL.ink[1] << 8) | PAL.ink[0]
  const WOBBLE = 72
  const SHARP = 9
  const BAND = 30

  const api = {
    work,
    ctx: wctx,
    matte,
    seam,
    resolve(ox, oy) {
      const src = wctx.getImageData(0, 0, w, h).data
      const nx = ((Math.round(ox) % SIZE) + SIZE) % SIZE
      const ny = ((Math.round(oy) % SIZE) + SIZE) % SIZE
      let any = false
      let p = 0
      for (let y = 0; y < h; y++) {
        const row = ((y + ny) & (SIZE - 1)) * SIZE
        for (let x = 0; x < w; x++, p++) {
          const a = src[p * 4 + 3]
          if (a === 0) {
            m32[p] = 0
            s32[p] = 0
            continue
          }
          const v = a + noise[row + ((x + nx) & (SIZE - 1))] * WOBBLE - 128
          if (v <= -14) {
            m32[p] = 0
            s32[p] = 0
            continue
          }
          any = true
          const alpha = v >= 14 ? 255 : ((v + 14) * SHARP) | 0
          m32[p] = alpha << 24
          const edge = v >= BAND ? 0 : alpha * 0.42 * (1 - Math.max(0, v) / BAND)
          s32[p] = ((edge | 0) << 24) | ink
        }
      }
      mctx.putImageData(mImg, 0, 0)
      sctx.putImageData(sImg, 0, 0)
      return any
    },
  }

  const ramp = wctx.createLinearGradient(0, 0, w, 0)
  ramp.addColorStop(0, 'rgba(0,0,0,0)')
  ramp.addColorStop(0.3, 'rgba(0,0,0,0)')
  ramp.addColorStop(0.7, 'rgba(0,0,0,1)')
  ramp.addColorStop(1, 'rgba(0,0,0,1)')
  wctx.fillStyle = ramp
  wctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 6; i++) api.resolve(i * 37, i * 53)
  wctx.clearRect(0, 0, w, h)
  api.resolve(0, 0)
  return api
}
