import { characters } from '../characters.js'
import { PAL, mix, css, fill, face, box, pawn, faceMarks } from './kit.js'
import { asset } from '../../asset.js'

const HEIGHT = 46
const MAX_WIDTH = 62
const PLACEHOLDER_WIDTH = 34
const QUIRKS = {
  lovabelle: { sway: 0.07, bob: 0.03, pace: 1.5, cheer: 7 },
  fig: { sway: 0.04, bob: 0.02, pace: 2.3, cheer: 11 },
  schnatti: { sway: 0.05, bob: 0.045, pace: 3.4, cheer: 6 },
  dock: { sway: 0.025, bob: 0.02, pace: 1.1, cheer: 4 },
  elle: { sway: 0.03, bob: 0.035, pace: 2.6, cheer: 8 },
}
const CALM = { sway: 0.04, bob: 0.025, pace: 1.8, cheer: 6 }

const entries = new Map()

function hexTone(value, fallback) {
  if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return [1, 3, 5].map(k => parseInt(value.slice(k, k + 2), 16))
  return fallback
}

function load(entry, types) {
  if (!types.length || typeof Image === 'undefined') return
  const img = new Image()
  img.onload = () => {
    entry.image = img
  }
  img.onerror = () => load(entry, types.slice(1))
  img.src = asset(`${entry.source}.${types[0]}`)
}

for (const c of characters) {
  if (!c.image) continue
  const entry = { source: c.image, image: null, tone: hexTone(c.color, PAL.cream), face: c.face ?? { x: 0.5, y: 0.4, size: 1 }, quirk: QUIRKS[c.id] ?? CALM }
  entries.set(c.id, entry)
  load(entry, ['svg', 'png'])
}

const EGG = (ctx, ox = 0, oy = 0) => {
  const w = PLACEHOLDER_WIDTH / 2
  ctx.moveTo(-w + ox, -15 + oy)
  ctx.bezierCurveTo(-w + ox, -36 + oy, -w * 0.72 + ox, -HEIGHT + oy, ox, -HEIGHT + oy)
  ctx.bezierCurveTo(w * 0.72 + ox, -HEIGHT + oy, w + ox, -36 + oy, w + ox, -15 + oy)
  ctx.bezierCurveTo(w + ox, -4 + oy, w * 0.66 + ox, oy, ox, oy)
  ctx.bezierCurveTo(-w * 0.66 + ox, oy, -w + ox, -4 + oy, -w + ox, -15 + oy)
  ctx.closePath()
}

function placeholder(ctx, tone) {
  const dark = mix(tone, PAL.ink, 0.28)
  fill(ctx, box(-12, -5, 9, 7, 3.5), dark)
  fill(ctx, box(3, -5, 9, 7, 3.5), dark)
  fill(ctx, EGG, tone)
  face(ctx, EGG, -1.6, -0.5, mix(tone, PAL.ink, 0.2))
  face(ctx, EGG, 4, 2.5, mix(tone, [255, 255, 255], 0.55))
}

// The sponsor figures, drawn in the game's own flat style (filled shapes, a shade crescent on the
// left, a light crescent on the right, dark stubby feet), each built from its partner's mark.
// They stand in until (and unless) an image is provided in public/characters/<id>.svg or .png.
// Each draws with its feet at 0 and its top near -HEIGHT; `face` (in characters.js) puts the eyes.
const lighter = (tone, k = 0.5) => mix(tone, [255, 255, 255], k)
const darker = (tone, k = 0.22) => mix(tone, PAL.ink, k)
function shaded(ctx, path, tone, lit = 0.5, shade = 0.2) {
  fill(ctx, path, tone)
  face(ctx, path, -1.6, -0.5, darker(tone, shade))
  face(ctx, path, 3.5, 2.2, lighter(tone, lit))
}
function feet(ctx, tone, spread = 1) {
  const dark = darker(tone, 0.45)
  fill(ctx, box(-12 * spread, -5, 9, 7, 3.5), dark)
  fill(ctx, box(3 * spread, -5, 9, 7, 3.5), dark)
}
const rounded = (x, y, w, h, r) => (ctx, ox = 0, oy = 0) => {
  ctx.roundRect(x + ox, y + oy, w, h, r)
}
const BODIES = {
  // Lovable: the sideways heart of its mark (a rounded column on the left, a round lobe at the
  // bottom right, the point at the bottom left), blue into pink into orange; it hovers over its feet
  lovabelle(ctx) {
    const dark = darker([214, 92, 120], 0.45)
    fill(ctx, box(-12, -6, 9, 7, 3.5), dark)
    fill(ctx, box(2, -6, 9, 7, 3.5), dark)
    // the mark's own outline (23 x 24 units), scaled and placed with its bottom 3 px above the feet
    const k = 1.62
    const ox = -18.6
    const oy = -9 - 24 * k
    const heart = (c, dx = 0, dy = 0) => {
      const P = (x, y) => [ox + x * k + dx, oy + y * k + dy]
      c.moveTo(...P(6.898, 0))
      c.bezierCurveTo(...P(10.707, 0), ...P(13.796, 3.179), ...P(13.796, 7.1))
      c.lineTo(...P(13.796, 9.799))
      c.lineTo(...P(16.091, 9.799))
      c.bezierCurveTo(...P(19.901, 9.799), ...P(22.989, 12.978), ...P(22.989, 16.9))
      c.bezierCurveTo(...P(22.989, 20.821), ...P(19.901, 24), ...P(16.091, 24))
      c.lineTo(...P(0, 24))
      c.lineTo(...P(0, 7.1))
      c.bezierCurveTo(...P(0, 3.179), ...P(3.088, 0), ...P(6.898, 0))
      c.closePath()
    }
    const g = ctx.createLinearGradient(ox, oy + 24 * k, ox + 23 * k, oy)
    g.addColorStop(0, css([75, 115, 255]))
    g.addColorStop(0.45, css([255, 102, 244]))
    g.addColorStop(1, css([255, 107, 44]))
    ctx.fillStyle = g
    ctx.beginPath()
    heart(ctx)
    ctx.fill()
    face(ctx, heart, -1.6, -0.5, [70, 50, 150])
    face(ctx, heart, 3.5, 2.2, [255, 222, 214])
  },
  // Figma: the five shapes stacked into a little body, the blue circle carries the face
  fig(ctx) {
    // centred feet, the five shapes hovering a little above them (not standing on the green one)
    feet(ctx, [70, 80, 110], 0.8)
    ctx.save()
    ctx.translate(0, -5)
    const cell = 13
    const left = -cell
    shaded(ctx, rounded(left, -44, cell, cell, [cell / 2, 0, 0, cell / 2]), [242, 78, 30], 0.45)
    shaded(ctx, rounded(0, -44, cell, cell, [0, cell / 2, cell / 2, 0]), [255, 114, 98], 0.45)
    shaded(ctx, rounded(left, -31, cell, cell, [cell / 2, 0, 0, cell / 2]), [162, 89, 255], 0.45)
    shaded(ctx, (c, ox = 0, oy = 0) => c.arc(cell / 2 + ox, -24.5 + oy, cell / 2 + 0.5, 0, Math.PI * 2), [26, 188, 254], 0.5)
    shaded(ctx, rounded(left, -18, cell, cell, [cell / 2, 0, cell / 2, cell / 2]), [10, 207, 131], 0.45)
    ctx.restore()
  },
  // Superchat: three flat diamond tiles stacked, light blue on top
  schnatti(ctx) {
    feet(ctx, [70, 150, 200], 0.8)
    const tile = (cy, half) => (c, ox = 0, oy = 0) => {
      c.moveTo(-17 + ox, cy + oy)
      c.quadraticCurveTo(-18 + ox, cy - 1 + oy, -15 + ox, cy - 2.4 + oy)
      c.lineTo(-1 + ox, cy - half + oy)
      c.quadraticCurveTo(0 + ox, cy - half - 0.6 + oy, 1 + ox, cy - half + oy)
      c.lineTo(15 + ox, cy - 2.4 + oy)
      c.quadraticCurveTo(18 + ox, cy - 1 + oy, 17 + ox, cy + oy)
      c.quadraticCurveTo(18 + ox, cy + 1 + oy, 15 + ox, cy + 2.4 + oy)
      c.lineTo(1 + ox, cy + half + oy)
      c.quadraticCurveTo(0 + ox, cy + half + 0.6 + oy, -1 + ox, cy + half + oy)
      c.lineTo(-15 + ox, cy + 2.4 + oy)
      c.quadraticCurveTo(-18 + ox, cy + 1 + oy, -17 + ox, cy + oy)
      c.closePath()
    }
    ctx.save()
    ctx.translate(0, -4)
    // the two little zaps of the mark: a tab rising off the top tile's right edge, a tab hanging
    // off the bottom tile's left edge (together they make the stack read as a bolt)
    const zap = (pts, tone) => fill(ctx, (c, dx = 0, dy = 0) => {
      c.moveTo(pts[0][0] + dx, pts[0][1] + dy)
      for (const [x, y] of pts.slice(1)) c.lineTo(x + dx, y + dy)
      c.closePath()
    }, tone)
    zap([[-10, -10.5], [-4, -7], [-4, -1.5], [-10, -5]], [52, 120, 190])
    shaded(ctx, tile(-14, 9), [52, 120, 190], 0.4, 0.25)
    shaded(ctx, tile(-23, 9), [86, 170, 230], 0.45)
    zap([[4, -41.5], [10, -38], [10, -43.5], [4, -47]], [180, 238, 255])
    shaded(ctx, tile(-34, 11), [133, 227, 255], 0.5)
    ctx.restore()
  },
  // Langdock: the thick chevron, leaning forward, in near-white with an ink edge
  dock(ctx) {
    feet(ctx, [70, 76, 96], 0.85)
    const chevron = (c, ox = 0, oy = 0) => {
      c.moveTo(-14 + ox, -46 + oy)
      c.lineTo(-1 + ox, -46 + oy)
      c.quadraticCurveTo(2 + ox, -46 + oy, 3.5 + ox, -43.5 + oy)
      c.lineTo(15 + ox, -25 + oy)
      c.quadraticCurveTo(16.5 + ox, -22.5 + oy, 15 + ox, -20 + oy)
      c.lineTo(8 + ox, -5 + oy)
      c.quadraticCurveTo(6.5 + ox, -3 + oy, 4 + ox, -3 + oy)
      c.lineTo(-12 + ox, -3 + oy)
      c.lineTo(-3 + ox, -22.5 + oy)
      c.closePath()
    }
    ctx.save()
    ctx.translate(0, -7)
    fill(ctx, chevron, [52, 58, 78])
    ctx.save()
    ctx.translate(1.4, 1.4)
    ctx.scale(0.9, 0.93)
    ctx.translate(0, -2)
    shaded(ctx, chevron, [244, 246, 251], 0.5, 0.18)
    ctx.restore()
    ctx.restore()
  },
  // ElevenLabs: the two bars of its mark, white with an ink edge, one eye on each bar
  elle(ctx) {
    feet(ctx, [60, 60, 68], 0.8)
    ctx.save()
    ctx.translate(0, -5)
    for (const x of [-12.5, 3.5]) {
      const bar = rounded(x, -42, 9, 38, 4.5)
      fill(ctx, rounded(x - 1.4, -43.4, 11.8, 40.8, 5.9), [34, 34, 40])
      shaded(ctx, bar, [248, 248, 250], 0.5, 0.16)
    }
    ctx.restore()
  },
}

// where the eyes sit on the drawn bodies (same units as `face` in characters.js: 0..1 of the box)
const BODY_FACE = {
  lovabelle: { x: 0.42, y: 0.38, size: 1 },
  fig: { x: 0.69, y: 0.36, size: 0.62 },
  schnatti: { x: 0.5, y: 0.19, size: 0.9 },
  dock: { x: 0.52, y: 0.4, size: 0.85 },
  elle: { x: 0.5, y: 0.42, size: 1.75 },
}

const fallbackId = () => entries.keys().next().value

export function figureReach(id) {
  const entry = entries.get(id) ?? entries.get(fallbackId())
  if (!entry) return 11
  const img = entry.image
  const ratio = img && img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : null
  return (img ? Math.min(MAX_WIDTH, HEIGHT * (ratio ?? 1)) : PLACEHOLDER_WIDTH) / 2 - 2
}

export function figure(ctx, id, x, feet, squash, facing, time, mood = 'neutral', tilt = 0, still = true) {
  const entry = entries.get(id) ?? entries.get(fallbackId())
  if (!entry) {
    pawn(ctx, x, feet, squash, facing, time, mood, id, tilt)
    return
  }
  const q = entry.quirk
  const idle = still ? 1 : 0.3
  const bob = 1 + q.bob * Math.sin(time * q.pace * 2) * idle
  const sway = q.sway * Math.sin(time * q.pace) * idle
  let hop = 0
  let spin = 0
  if (mood === 'happy' && still) {
    const k = (time * 0.7) % 1
    if (k < 0.32) {
      const u = k / 0.32
      hop = Math.sin(u * Math.PI) * 6
      spin = Math.sin(u * Math.PI * 2) * ((q.cheer * Math.PI) / 180)
    }
  }
  const droop = mood === 'sad' ? 0.1 * facing : 0
  const stretch = squash * bob
  const img = entry.image
  const ratio = img && img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : null
  const width = img ? Math.min(MAX_WIDTH, HEIGHT * (ratio ?? 1)) : PLACEHOLDER_WIDTH
  const height = img && ratio && HEIGHT * ratio > MAX_WIDTH ? MAX_WIDTH / ratio : HEIGHT

  ctx.save()
  ctx.translate(x, feet - hop)
  ctx.rotate(tilt + sway + spin + droop + facing * 0.04 * (still ? 0 : 1))
  ctx.scale(1 / stretch, stretch)
  if (img) ctx.drawImage(img, -width / 2, -height, width, height)
  else if (BODIES[id]) BODIES[id](ctx)
  else placeholder(ctx, entry.tone)
  const spot = !img && BODY_FACE[id] ? BODY_FACE[id] : entry.face
  const size = 1.15 * (spot.size ?? 1)
  ctx.translate(-width / 2 + spot.x * width + facing * 1.2, -height + spot.y * height)
  ctx.scale(size, size)
  ctx.strokeStyle = css(PAL.ink)
  faceMarks(ctx, mood, time % (3.1 + q.pace * 0.4) < 0.13, true)
  ctx.restore()
}
