import { characters } from '../characters.js'
import { PAL, mix, css, fill, face, box, pawn, faceMarks } from './kit.js'

const HEIGHT = 46
const IMAGE_HEIGHT = 52
const MAX_WIDTH = 70
const DEFAULT_FACE = { x: 0.5, y: 0.4, size: 1 }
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
  const entry = { source: c.image, image: null, tone: hexTone(c.color, PAL.cream), face: c.face === null ? null : c.face ?? DEFAULT_FACE, quirk: QUIRKS[c.id] ?? CALM, id: c.id }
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

const DROP = (ctx, ox = 0, oy = 0) => {
  ctx.moveTo(-17 + ox, -14 + oy)
  ctx.bezierCurveTo(-17 + ox, -29 + oy, -9 + ox, -38 + oy, -3 + ox, -47 + oy)
  ctx.bezierCurveTo(5 + ox, -40 + oy, 17 + ox, -29 + oy, 17 + ox, -14 + oy)
  ctx.bezierCurveTo(17 + ox, -4 + oy, 10 + ox, oy, ox, oy)
  ctx.bezierCurveTo(-10 + ox, oy, -17 + ox, -4 + oy, -17 + ox, -14 + oy)
  ctx.closePath()
}
const BLOB = (ctx, ox = 0, oy = 0) => {
  ctx.moveTo(19 + ox, -20 + oy)
  ctx.ellipse(ox, -20 + oy, 19, 19, 0, 0, Math.PI * 2)
  ctx.closePath()
}
const BUBBLE = (ctx, ox = 0, oy = 0) => {
  box(-17 + ox, -46 + oy, 34, 37, 11)(ctx)
}
const PILL = (ctx, ox = 0, oy = 0) => {
  box(-12.5 + ox, -49 + oy, 25, 49, 12.5)(ctx)
}

function shaded(ctx, path, tone) {
  fill(ctx, path, tone)
  face(ctx, path, -1.6, -0.5, mix(tone, PAL.ink, 0.2))
  face(ctx, path, 4, 2.5, mix(tone, [255, 255, 255], 0.55))
}

const BODIES = {
  lovabelle: {
    half: 17,
    eyes: [0, -24],
    draw(ctx, tone) {
      ctx.save()
      ctx.translate(-3, -46)
      ctx.rotate(-0.5)
      fill(ctx, box(-1.2, -6, 2.4, 8, 1.2), [72, 160, 120])
      ctx.fillStyle = css([110, 200, 150])
      ctx.beginPath()
      ctx.ellipse(6, -7, 7, 3.6, -0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      shaded(ctx, DROP, tone)
      ctx.fillStyle = css(mix(tone, [255, 240, 224], 0.6))
      ctx.beginPath()
      ctx.ellipse(1, -11, 10, 8.5, 0, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  fig: {
    half: 19,
    eyes: [-2, -23],
    draw(ctx, tone) {
      const dark = mix(tone, PAL.ink, 0.45)
      for (const [x, lean] of [[-4, -0.25], [0, 0], [4, 0.25]]) {
        ctx.save()
        ctx.translate(x, -37)
        ctx.rotate(lean)
        fill(ctx, box(-1.6, -9, 3.2, 10, 1.6), dark)
        ctx.restore()
      }
      fill(ctx, box(-11, -6, 8, 7, 3.5), mix(tone, PAL.ink, 0.2))
      fill(ctx, box(4, -6, 8, 7, 3.5), mix(tone, PAL.ink, 0.2))
      shaded(ctx, BLOB, tone)
      ctx.save()
      ctx.beginPath()
      BLOB(ctx)
      ctx.clip()
      ctx.fillStyle = css(PAL.coral)
      ctx.beginPath()
      ctx.arc(-13, -9, 6, 0, Math.PI * 2)
      ctx.arc(-8, -5, 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = css(PAL.mustard)
      ctx.beginPath()
      ctx.arc(12, -31, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = css([150, 226, 190])
      ctx.beginPath()
      ctx.arc(11, -8, 3.6, 0, Math.PI * 2)
      ctx.arc(15, -13, 2, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    },
  },
  schnatti: {
    half: 17,
    eyes: [0, -29],
    draw(ctx, tone) {
      fill(ctx, (c, ox = 0, oy = 0) => {
        c.moveTo(-12 + ox, -12 + oy)
        c.lineTo(0 + ox, -12 + oy)
        c.lineTo(-13 + ox, 1 + oy)
        c.closePath()
      }, mix(tone, PAL.ink, 0.12))
      shaded(ctx, BUBBLE, tone)
    },
  },
  dock: {
    half: 12.5,
    eyes: [0, -27],
    draw(ctx, tone) {
      shaded(ctx, PILL, tone)
      ctx.save()
      ctx.beginPath()
      ctx.rect(-16, -56, 32, 15)
      ctx.clip()
      fill(ctx, box(-13.5, -51.5, 27, 30, 13.5), PAL.petrol)
      ctx.restore()
      fill(ctx, box(-15, -44, 30, 5.5, 2.75), mix(PAL.petrol, PAL.ink, 0.3))
      fill(ctx, box(-2.5, -55, 5, 5, 2.5), mix(PAL.petrol, PAL.ink, 0.3))
    },
  },
}

function placeholder(ctx, tone) {
  const dark = mix(tone, PAL.ink, 0.28)
  fill(ctx, box(-12, -5, 9, 7, 3.5), dark)
  fill(ctx, box(3, -5, 9, 7, 3.5), dark)
  shaded(ctx, EGG, tone)
}

const fallbackId = () => entries.keys().next().value

export function figureReach(id) {
  const entry = entries.get(id) ?? entries.get(fallbackId())
  if (!entry) return 11
  const img = entry.image
  const ratio = img && img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : null
  if (!img) return (BODIES[entry.id]?.half ?? PLACEHOLDER_WIDTH / 2) - 2
  return Math.min(MAX_WIDTH, IMAGE_HEIGHT * (ratio ?? 1)) / 2 - 2
}

export function figure(ctx, id, x, feet, squash, facing, time, mood = 'neutral', tilt = 0, still = true, vx = 0) {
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
  if (entry.facing !== undefined && entry.facing !== facing) entry.turned = time
  entry.facing = facing
  const since = entry.turned === undefined ? 9 : time - entry.turned
  const swing = since < 0.7 ? -facing * 0.24 * Math.exp(-6 * since) * Math.cos(since * 17) : 0
  const pace = Math.max(-1, Math.min(1, vx / 150))
  const run = still ? 0 : pace * 0.1 + Math.abs(pace) * 0.05 * Math.sin(time * 20)
  const droop = mood === 'sad' ? 0.11 * facing : 0
  const slump = mood === 'sad' ? 0.94 : 1
  const stretch = squash * bob * slump
  const img = entry.image
  const ratio = img && img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : null
  const tall = img ? IMAGE_HEIGHT : HEIGHT
  const width = img ? Math.min(MAX_WIDTH, tall * (ratio ?? 1)) : PLACEHOLDER_WIDTH
  const height = img && ratio && tall * ratio > MAX_WIDTH ? MAX_WIDTH / ratio : tall

  ctx.save()
  ctx.translate(x, feet - hop)
  ctx.rotate(tilt + sway + spin + droop + swing + run)
  ctx.scale(1 / stretch, stretch)
  if (img) ctx.drawImage(img, -width / 2, -height, width, height)
  else if (BODIES[entry.id]) BODIES[entry.id].draw(ctx, entry.tone)
  else placeholder(ctx, entry.tone)
  if (img && !entry.face) {
    ctx.restore()
    return
  }
  const spot = entry.face ?? DEFAULT_FACE
  const size = img ? 1.15 * (spot.size ?? 1) : 1.15
  if (img || !BODIES[entry.id]) ctx.translate(-width / 2 + spot.x * width + facing * 1.2, -height + spot.y * height)
  else ctx.translate(BODIES[entry.id].eyes[0] + facing * 1.6, BODIES[entry.id].eyes[1])
  ctx.scale(size, size)
  ctx.strokeStyle = css(PAL.ink)
  faceMarks(ctx, mood, time % (3.1 + q.pace * 0.4) < 0.13, true)
  ctx.restore()
}
