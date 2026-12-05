export const PAL = {
  night: [18, 16, 40],
  sky: [92, 98, 196],
  indigo: [58, 62, 150],
  wine: [150, 52, 96],
  ochre: [218, 138, 60],
  coral: [234, 98, 80],
  sage: [118, 176, 132],
  amber: [250, 198, 100],
  cream: [246, 234, 204],
}

export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

const WARM = [255, 228, 160]
const warm = c => mix(c, WARM, 0.45)

function drain(c, lift, gain) {
  const lum = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
  const flat = (92 + (lum - 92) * 0.55) * gain + lift
  return [flat * 0.9, flat * 0.96, flat * 1.1]
}

export const COLOUR = { ink: c => c, light: true }
export const GREY_BACK = { ink: c => drain(c, 44, 1), light: false }
export const GREY_PLAY = { ink: c => drain(c, 0, 0.8), light: false }

export const TONE = {
  plum: mix(PAL.wine, PAL.indigo, 0.5),
  floor: PAL.wine,
  floorMid: mix(PAL.wine, PAL.night, 0.2),
  floorLow: mix(PAL.wine, PAL.night, 0.42),
  deck: PAL.sage,
  deckDark: mix(PAL.sage, PAL.indigo, 0.42),
  deckLight: mix(PAL.sage, WARM, 0.55),
  plank: mix(PAL.ochre, PAL.wine, 0.5),
  farDark: mix(PAL.sky, PAL.indigo, 0.8),
  farMid: mix(PAL.sky, PAL.indigo, 0.42),
  farLight: mix(PAL.sky, [196, 204, 255], 0.55),
  cloudLight: mix(PAL.sky, [196, 204, 255], 0.14),
  cloudDark: mix(PAL.sky, PAL.indigo, 0.22),
  mauve: mix(PAL.sky, PAL.wine, 0.4),
  pawn: [238, 220, 184],
  pawnLit: [255, 248, 222],
  pawnShade: [188, 160, 150],
  dust: [70, 74, 96],
  dustLight: [126, 132, 158],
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
}

export const lightFrom = side => [-side * 2.5, 3]

export function block(ctx, th, kind, x, y, w, h, color, light) {
  if (kind === 'roof') solid(ctx, th, poly([[x, y + h], [x + w, y + h], [x + w / 2, y]], 5), color, light)
  else if (kind === 'dome') solid(ctx, th, dome(x, y, w, h), color, light)
  else if (kind === 'arch') solid(ctx, th, arch(x, y, w, h, Math.min(w * 0.24, h - 14)), color, light)
  else solid(ctx, th, box(x, y, w, h, 5), color, light)
}

export function book(ctx, th, x, y, w, h, color, pages, light, pageTone = TONE.farLight) {
  solid(ctx, th, box(x, y, w, h, 4), color, light)
  if (!pages) return
  const inset = Math.min(8, h * 0.24)
  fill(ctx, box(pages > 0 ? x + 9 : x, y + inset, w - 9, h - inset * 2, 2), th.ink(pageTone))
}

const BLOCK_TONES = [PAL.ochre, PAL.coral, TONE.plum, PAL.sage]
const BOOK_TONES = [PAL.indigo, PAL.coral, PAL.ochre, TONE.plum]

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}

const strataA = (x, y) => y + 34 + 8 * Math.sin(x / 61) + 4 * Math.sin(x / 23 + 1)
const strataB = (x, y) => y + 57 + 7 * Math.sin(x / 83 + 2) + 4 * Math.sin(x / 31)

export function ground(ctx, th, x, y, w, h) {
  const top = th.ink(TONE.floor)
  const mid = th.ink(TONE.floorMid)
  const low = th.ink(TONE.floorLow)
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
  for (let i = Math.floor(x / 104) - 1; i * 104 < x + w + 20; i++) {
    const key = hash(i, 17)
    const kind = key % 4
    if (kind === 0) continue
    const cx = i * 104 + 18 + ((key >> 4) % 68)
    const size = 8 + ((key >> 10) % 7)
    const cy = y + 26 + size + ((key >> 14) % Math.max(1, h - 44 - size * 2))
    if (cy + size > y + h - 3) continue
    const here = cy < strataA(cx, y) ? 0 : cy < strataB(cx, y) ? 1 : 2
    const tone = here === 0 ? low : top
    if (kind === 1) {
      fill(ctx, poly(turn([[cx - size, cy - size], [cx + size, cy - size], [cx + size, cy + size], [cx - size, cy + size]], cx, cy, ((key >> 20) % 10) * 0.12 - 0.6), 3), tone)
    } else if (kind === 2) {
      fill(ctx, disc(cx, cy, size * 0.8), tone)
    } else {
      fill(ctx, disc(cx, cy, size), tone)
      fill(ctx, disc(cx - size * 0.3, cy, size * 0.17), mid)
      fill(ctx, disc(cx + size * 0.3, cy, size * 0.17), mid)
    }
  }
  ctx.restore()
}

export function pile(ctx, th, x, y, w, thick = 13, openLeft = false, openRight = false) {
  const x0 = x - (openLeft ? 4 : 0)
  const x1 = x + w + (openRight ? 4 : 0)
  const droop = px => (openLeft ? 6 * Math.exp(-(((px - x0) / 7) ** 2)) : 0) + (openRight ? 6 * Math.exp(-(((px - x1) / 7) ** 2)) : 0)
  const lower = px => y + thick + 3.2 * Math.sin(px / 9.5) + 2.6 * Math.sin(px / 23 + 1.3) + 1.6 * Math.sin(px / 4.7 + 2) + droop(px)
  const upper = px => y - Math.max(0, 1.5 * Math.sin(px / 6.1) + 1.2 * Math.sin(px / 2.9 + 1))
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
}

export function floor(ctx, th, x, y, w, h) {
  ground(ctx, th, x, y, w, h)
  pile(ctx, th, x, y, w)
}

export function blocks(ctx, th, x, y, w, h) {
  const rowH = h % 64 === 0 ? 64 : 32
  const rows = Math.max(1, Math.round(h / rowH))
  for (let r = 0; r < rows; r++) {
    const by = y + r * rowH
    const bh = r === rows - 1 ? y + h - by : rowH
    const shift = r % 2 ? 32 : 0
    let bx = x
    let col = 0
    while (bx < x + w - 0.5) {
      const bw = Math.min(col === 0 && shift ? 32 : 64, x + w - bx)
      const tone = BLOCK_TONES[hash(Math.round(bx / 32), Math.round(by / 32)) % BLOCK_TONES.length]
      block(ctx, th, 'box', bx, by, bw, bh, tone, r === 0 ? [0, 3] : null)
      bx += bw
      col++
    }
  }
}

export function books(ctx, th, x, y, w, h) {
  const rows = Math.max(1, Math.round(h / 32))
  const rowH = h / rows
  for (let r = 0; r < rows; r++) {
    const by = y + r * rowH
    const key = hash(Math.round(x / 32) + r * 7, Math.round(by / 32))
    const inset = r === 0 ? 0 : key % 5
    const tone = BOOK_TONES[key % BOOK_TONES.length]
    const side = (key >> 3) % 3 === 0 ? 0 : (key >> 5) % 2 ? 1 : -1
    book(ctx, th, x + inset, by, w - inset * 2, rowH, tone, side, r === 0 ? [0, 3] : null, PAL.cream)
  }
}

export function shelf(ctx, th, x, y, w, h) {
  const plank = Math.min(h, 16)
  if (h > plank + 6) {
    const drop = Math.min(h - plank, 22)
    fill(ctx, poly([[x + 10, y + plank - 2], [x + 10 + drop, y + plank - 2], [x + 10, y + plank + drop]], 2), th.ink(mix(TONE.plank, PAL.night, 0.35)))
    fill(ctx, poly([[x + w - 10, y + plank - 2], [x + w - 10 - drop, y + plank - 2], [x + w - 10, y + plank + drop]], 2), th.ink(mix(TONE.plank, PAL.night, 0.35)))
  }
  solid(ctx, th, box(x, y, w, plank, 4), TONE.plank, [0, 3])
}

export function crate(ctx, th, x, y, w, h, light = [0, 3]) {
  const inset = Math.max(5, w * 0.16)
  const bar = Math.max(4, w * 0.13)
  solid(ctx, th, box(x, y, w, h, 5), PAL.sage, light)
  fill(ctx, box(x + inset, y + inset, w - inset * 2, h - inset * 2, 3), th.ink(mix(PAL.sage, PAL.indigo, 0.45)))
  const cx = x + w / 2
  const cy = y + h / 2
  const len = (w - inset * 2) * 1.2
  fill(ctx, poly(turn([[cx - len / 2, cy - bar / 2], [cx + len / 2, cy - bar / 2], [cx + len / 2, cy + bar / 2], [cx - len / 2, cy + bar / 2]], cx, cy, -Math.PI / 4), 1.5), th.ink(PAL.cream))
}

export function pot(ctx, th, x, y, full, time = 0) {
  const cx = x + 16
  const base = y + 32
  const bob = full ? Math.sin(time * 2.2) * 1.2 : 0
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = css(th.ink(PAL.cream))
  ctx.lineWidth = 2.5
  ctx.beginPath()
  if (full) ctx.ellipse(cx, base - 21, 12, 11, 0, Math.PI, Math.PI * 2)
  else ctx.ellipse(cx, base - 17, 13, 9, 0, 0.1, Math.PI - 0.1)
  ctx.stroke()
  ctx.restore()
  solid(ctx, th, poly([[cx - 13, base - 21], [cx + 13, base - 21], [cx + 10, base], [cx - 10, base]], 3), PAL.coral, [0, 0])
  if (full) {
    fill(ctx, dome(cx - 12, base - 31 + bob, 24, 9 - bob), th.ink(PAL.amber))
    fill(ctx, box(cx + 4, base - 22, 6, 13, 3), th.ink(PAL.amber))
  } else {
    fill(ctx, box(cx - 11, base - 22, 22, 6, 3), th.ink(mix(PAL.coral, PAL.night, 0.55)))
  }
  fill(ctx, box(cx - 15, base - 24, 30, 5, 2.5), th.ink(PAL.cream))
}

const PAWN_BODY = poly([[-13, 0], [13, 0], [5.5, -29], [-5.5, -29]], 5)
const PAWN_HEAD = disc(0, -36.5, 10)

export function pawnShadow(ctx, x, y, lift = 0, alpha = 0.28) {
  const k = 1 - Math.min(1, lift / 80) * 0.55
  ctx.fillStyle = css(PAL.night, alpha * k)
  ctx.beginPath()
  ctx.ellipse(x, y + 1.5, 15 * k, 3.5 * k, 0, 0, Math.PI * 2)
  ctx.fill()
}

export function pawn(ctx, x, feet, squash, facing, time, side = -1, tilt = 0) {
  const lx = -side * 4
  ctx.save()
  ctx.translate(x, feet)
  ctx.rotate(tilt)
  ctx.scale(1 / squash, squash)
  fill(ctx, PAWN_BODY, TONE.pawn)
  face(ctx, PAWN_BODY, -lx * 0.3, -0.4, TONE.pawnShade)
  face(ctx, PAWN_BODY, lx, 2, TONE.pawnLit)
  ctx.save()
  ctx.beginPath()
  PAWN_BODY(ctx)
  ctx.clip()
  ctx.fillStyle = css(TONE.pawnShade)
  ctx.beginPath()
  ctx.ellipse(-side * 1.5, -27.5, 7, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  fill(ctx, PAWN_HEAD, TONE.pawn)
  face(ctx, PAWN_HEAD, -lx * 0.3, -0.4, TONE.pawnShade)
  face(ctx, PAWN_HEAD, lx, 2, TONE.pawnLit)
  const ex = facing * 3
  ctx.fillStyle = css(PAL.night)
  if (time % 3.7 < 0.13) {
    ctx.fillRect(ex - 5.4, -37.2, 3.8, 1.4)
    ctx.fillRect(ex + 1.6, -37.2, 3.8, 1.4)
  } else {
    ctx.beginPath()
    ctx.ellipse(ex - 3.5, -37, 1.8, 2.3, 0, 0, Math.PI * 2)
    ctx.ellipse(ex + 3.5, -37, 1.8, 2.3, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export function villain(ctx, cx, cy, time, load = 0) {
  const spin = time * 1.3
  const sway = Math.sin(time * 1.7) * 4
  ctx.save()
  ctx.translate(cx, cy + Math.sin(time * 2.1) * 3)

  const sackR = 12 + 9 * Math.min(1, load)
  const sx = 30
  const sy = 20 + sackR * 0.4
  const sack = mix(PAL.wine, PAL.night, 0.55)
  fill(ctx, poly([[14, 2], [22, -2], [sx + 4, sy - sackR + 2], [sx - 6, sy - sackR + 4]], 2), sack)
  fill(ctx, disc(sx, sy, sackR), sack)
  ctx.save()
  ctx.beginPath()
  disc(sx, sy, sackR)(ctx)
  ctx.clip()
  const stripes = [PAL.coral, PAL.amber, PAL.sage]
  stripes.forEach((tone, i) => {
    if (load * 3 <= i) return
    ctx.fillStyle = css(tone)
    ctx.fillRect(sx - sackR, sy + sackR - (i + 1) * sackR * 0.5, sackR * 2, sackR * 0.32)
  })
  ctx.restore()

  ctx.fillStyle = css(TONE.dust)
  ctx.beginPath()
  for (let i = 0; i < 5; i++) {
    const s = (i + 1) / 5
    const tx = Math.sin(time * 2.4 + s * 3) * 9 * s + sway * s
    const r = 15 * (1 - s * 0.78)
    ctx.moveTo(tx + r, 18 + s * 44)
    ctx.arc(tx, 18 + s * 44, r, 0, Math.PI * 2)
  }
  for (let i = 0; i < 6; i++) {
    const a = spin + (i / 6) * Math.PI * 2
    const r = 14 + 4 * Math.sin(i * 2.1)
    ctx.moveTo(Math.cos(a) * 17 + r, Math.sin(a) * 12)
    ctx.arc(Math.cos(a) * 17, Math.sin(a) * 12, r, 0, Math.PI * 2)
  }
  ctx.moveTo(24, 0)
  ctx.arc(0, 0, 24, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = css(TONE.dustLight)
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i <= 26; i++) {
    const a = -spin * 1.4 + i * 0.34
    const r = 3 + i * 0.72
    const px = Math.cos(a) * r
    const py = Math.sin(a) * r * 0.8 + 4
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()

  ctx.fillStyle = css(PAL.amber)
  ctx.beginPath()
  ctx.ellipse(-9, -7, 6, 3.4, 0.35, 0, Math.PI * 2)
  ctx.ellipse(9, -7, 6, 3.4, -0.35, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = css(PAL.night)
  ctx.beginPath()
  ctx.arc(-8, -6.5, 1.8, 0, Math.PI * 2)
  ctx.arc(8, -6.5, 1.8, 0, Math.PI * 2)
  ctx.fill()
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

export function windowFrame(ctx, th, x, y, w, h) {
  const frame = th.ink(TONE.farDark)
  fill(ctx, archWindow(x, y, w, h), frame)
  fill(ctx, archWindow(x + 11, y + 11, w - 22, h - 11), th.ink(TONE.farLight))
  ctx.fillStyle = css(frame)
  ctx.fillRect(x + w / 2 - 5, y + 4, 10, h - 4)
  ctx.fillRect(x + 4, y + w / 2 + 14, w - 8, 10)
  fill(ctx, box(x - 12, y + h - 5, w + 24, 13, 4), frame)
}

export function lampHalo(ctx, cx, cy) {
  fill(ctx, disc(cx, cy, 104), mix(PAL.sky, PAL.amber, 0.16))
  fill(ctx, disc(cx, cy, 66), mix(PAL.sky, PAL.amber, 0.36))
}

export function nightstand(ctx, th, x, y, w, h, lampX) {
  const body = TONE.farDark
  fill(ctx, box(x, y + 8, w, h, 5), th.ink(body))
  fill(ctx, box(x + 16, y + 28, w - 32, 40, 4), th.ink(TONE.farMid))
  fill(ctx, disc(x + w / 2, y + 48, 6), th.ink(body))
  fill(ctx, box(x - 12, y, w + 24, 14, 5), th.ink(mix(body, PAL.night, 0.25)))
  if (th.light) fill(ctx, box(lampX - 62, y, 124, 4, 2), mix(PAL.amber, PAL.sky, 0.2))
  const stem = th.ink(mix(body, PAL.night, 0.25))
  fill(ctx, poly([[lampX - 19, y + 1], [lampX + 19, y + 1], [lampX + 12, y - 11], [lampX - 12, y - 11]], 3), stem)
  fill(ctx, box(lampX - 3.5, y - 40, 7, 32, 2), stem)
  fill(ctx, disc(lampX, y - 70, 36), th.ink(PAL.amber))
  fill(ctx, disc(lampX - 8, y - 78, 20), th.ink(mix(PAL.amber, PAL.cream, 0.6)))
}

export function die(ctx, cx, cy, size, angle) {
  const h = size / 2
  fill(ctx, poly(turn([[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h]], cx, cy, angle), size * 0.16), PAL.night)
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  for (const [px, py] of turn([[cx - h * 0.48, cy - h * 0.48], [cx, cy], [cx + h * 0.48, cy + h * 0.48]], cx, cy, angle)) {
    fill(ctx, disc(px, py, size * 0.085), PAL.night)
  }
  ctx.restore()
}

export function pencil(ctx, x, y, len, thick, angle) {
  const body = turn([[x, y - thick / 2], [x + len, y - thick / 2], [x + len, y + thick / 2], [x, y + thick / 2]], x, y, angle)
  const tip = turn([[x + len + 4, y - thick / 2], [x + len + 4 + thick * 1.7, y], [x + len + 4, y + thick / 2]], x, y, angle)
  fill(ctx, poly(body, 3), PAL.night)
  fill(ctx, poly(tip, 2), PAL.night)
}

export function rings(ctx, cx, base, scale = 1) {
  const sizes = [176, 138, 104, 74]
  let y = base
  for (const w of sizes) {
    const h = 28 * scale
    fill(ctx, box(cx - (w * scale) / 2, y - h, w * scale, h + 2, h / 2), PAL.night)
    y -= h - 2 * scale
  }
  fill(ctx, disc(cx, y - 8 * scale, 12 * scale), PAL.night)
}

export function bunting(ctx, x0, y0, x1, y1, sag, count) {
  const at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)]
  ctx.save()
  ctx.strokeStyle = css(PAL.night)
  ctx.lineWidth = 2.5
  ctx.beginPath()
  for (let i = 0; i <= 16; i++) {
    const [x, y] = at(i / 16)
    if (i) ctx.lineTo(x, y)
    else ctx.moveTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
  const span = 1 / (count + 0.6)
  for (let i = 0; i < count; i++) {
    const a = at(span * (i + 0.5))
    const b = at(span * (i + 0.5) + span * 0.62)
    const mx = (a[0] + b[0]) / 2
    const my = (a[1] + b[1]) / 2
    fill(ctx, poly([a, b, [mx - (b[1] - a[1]) * 0.9, my + (b[0] - a[0]) * 1.2]], 2), PAL.night)
  }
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
  v.addColorStop(0, css(PAL.night, 0))
  v.addColorStop(0.65, css(PAL.night, 0.1))
  v.addColorStop(1, css(PAL.night, 0.4))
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
  const ink = (PAL.night[2] << 16) | (PAL.night[1] << 8) | PAL.night[0]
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
