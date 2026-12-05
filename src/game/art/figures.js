import { characters } from '../characters.js'
import { PAL, mix, css, fill, face, box, pawn, faceMarks } from './kit.js'

const HEIGHT = 46
const MAX_WIDTH = 62
const PLACEHOLDER_WIDTH = 34
const QUIRKS = {
  lovabelle: { sway: 0.07, bob: 0.03, pace: 1.5, cheer: 7 },
  fig: { sway: 0.04, bob: 0.02, pace: 2.3, cheer: 11 },
  schnatti: { sway: 0.05, bob: 0.045, pace: 3.4, cheer: 6 },
  dock: { sway: 0.025, bob: 0.02, pace: 1.1, cheer: 4 },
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
  img.src = `${entry.source}.${types[0]}`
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
  else placeholder(ctx, entry.tone)
  const size = 1.15 * (entry.face.size ?? 1)
  ctx.translate(-width / 2 + entry.face.x * width + facing * 1.2, -height + entry.face.y * height)
  ctx.scale(size, size)
  ctx.strokeStyle = css(PAL.ink)
  faceMarks(ctx, mood, time % (3.1 + q.pace * 0.4) < 0.13, true)
  ctx.restore()
}
