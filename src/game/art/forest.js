import { PAL, TONE, SKY_DAY, MOON, mix, css, fill, face, poly, box, disc, turn, solid, SUN, cloud } from './kit.js'

export const FLOWER_TONES = [PAL.coral, PAL.mustard, PAL.pink, PAL.violet, PAL.blue, PAL.cream]
export const HILL_FAR = mix(PAL.mist, PAL.skyLight, 0.6)
export const HILL_NEAR = mix(PAL.mist, PAL.skyLight, 0.3)
export const FAR_TREES = mix(PAL.mist, PAL.skyLight, 0.12)

function stroke(ctx, tone, width, draw) {
  ctx.save()
  ctx.strokeStyle = css(tone)
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  draw(ctx)
  ctx.stroke()
  ctx.restore()
}

export function sky(ctx, th, width, height, r) {
  const tones = th.sky
  const tint = c => (th.sky === SKY_DAY ? th.ink(c) : th.greySky ? th.greySky(c) : c)
  ctx.fillStyle = css(tint(tones.top))
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = css(tint(tones.low))
  ctx.beginPath()
  ctx.moveTo(0, height)
  for (let x = 0; x <= width + 16; x += 16) ctx.lineTo(x, 170 + 16 * Math.sin(x / 130) + 7 * Math.sin(x / 47))
  ctx.lineTo(width, height)
  ctx.closePath()
  ctx.fill()
  if (tones.orb) for (let x = 110; x < width; x += 760) fill(ctx, disc(x, 84, 44), tint(tones.orb))
  for (let x = 250 + r() * 60; x < width; x += 230 + r() * 150) cloud(ctx, { ink: tint }, x, 40 + r() * 90, 130 + r() * 90, tones.cloud)
}

export function canopy(ctx, th, tone, width, height, base, small, big, r, dip = null) {
  ctx.fillStyle = css(th.ink(tone))
  ctx.beginPath()
  ctx.rect(-10, base + (dip ? dip.depth : 0), width + 20, height - base)
  let x = -20
  while (x < width + 40) {
    const open = dip ? Math.max(0, Math.sin(x / dip.period + dip.phase)) ** 2 : 0
    const rad = (small + r() * (big - small)) * (1 - open * 0.45)
    const y = base + open * (dip ? dip.depth : 0) - rad * 0.2 - r() * rad * 0.5
    ctx.moveTo(x + rad, y)
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    x += rad * (1 + r() * 0.5)
  }
  ctx.fill()
}

export function tree(ctx, th, kind, x, base, h, size, tone, trunkTone, glint = null, lean = 0) {
  const top = base - h
  const tx = x + lean
  const bark = th.ink(trunkTone)
  stroke(ctx, bark, size * 0.2, c => {
    c.moveTo(x, base + 6)
    c.quadraticCurveTo(x - lean * 0.7, base - h * 0.5, tx, top + size * 0.2)
  })
  const side = lean >= 0 ? 1 : -1
  stroke(ctx, bark, size * 0.1, c => {
    c.moveTo(x - lean * 0.25, base - h * 0.46)
    c.quadraticCurveTo(x + side * size * 0.34, base - h * 0.52, x + side * size * 0.56, base - h * 0.68)
  })
  const blobs = kind === 'broad'
    ? [[tx, top, 1, 0.6], [tx - size * 0.82, top + size * 0.3, 0.62, 0.44], [tx + size * 0.86, top + size * 0.24, 0.66, 0.46], [x + side * size * 0.6, base - h * 0.72, 0.36, 0.27]]
    : kind === 'tall'
      ? [[tx, top + size * 0.2, 0.5, 0.78], [tx + size * 0.08, top + size * 1.02, 0.62, 0.7], [tx - size * 0.04, top - size * 0.44, 0.33, 0.5], [x + side * size * 0.58, base - h * 0.7, 0.3, 0.3]]
      : [[tx, top, 0.6, 0.3], [tx - size * 0.08, top + size * 0.52, 0.86, 0.34], [tx + size * 0.06, top + size * 1.06, 1.08, 0.38], [x + side * size * 0.6, base - h * 0.7, 0.36, 0.22]]
  ctx.fillStyle = css(th.ink(tone))
  ctx.beginPath()
  for (const [cx, cy, rx, ry] of blobs) {
    ctx.moveTo(cx + size * rx, cy)
    ctx.ellipse(cx, cy, size * rx, size * ry, 0, 0, Math.PI * 2)
  }
  ctx.fill()
  if (glint) {
    const [cx, cy, rx, ry] = blobs[0]
    ctx.fillStyle = css(th.ink(glint))
    ctx.beginPath()
    ctx.ellipse(cx - size * rx * 0.3, cy - size * ry * 0.26, size * rx * 0.42, size * ry * 0.42, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function shaft(ctx, x, width, height, slant) {
  ctx.fillStyle = css(PAL.cream, 0.14)
  ctx.beginPath()
  ctx.moveTo(x, -10)
  ctx.lineTo(x + width, -10)
  ctx.lineTo(x + width * 1.5 - slant, height)
  ctx.lineTo(x - slant, height)
  ctx.closePath()
  ctx.fill()
}

export function hut(ctx, th, x, base, w = 168, h = 112, glow = 0, doorAt = 0.24) {
  const wall = th.ink(TONE.wood)
  const dark = th.ink(TONE.woodDark)
  fill(ctx, box(x + w * (doorAt < 0.5 ? 0.66 : 0.22), base - h - 58, 20, 50, 3), dark)
  fill(ctx, box(x + 6, base - h, w - 12, h + 4, 5), wall)
  ctx.fillStyle = css(dark)
  for (let i = 1; i < 4; i++) ctx.fillRect(x + 6, base - h + (h * i) / 4, w - 12, 2.5)
  const roof = poly([[x - 16, base - h + 6], [x + w + 16, base - h + 6], [x + w * 0.5, base - h - 70]], 8)
  fill(ctx, roof, th.ink(mix(TONE.woodDark, PAL.ink, 0.35)))
  if (th.moon) face(ctx, roof, 2.5, 3, MOON)
  const doorX = x + w * doorAt
  fill(ctx, archWindowPath(doorX - 17, base - 62, 34, 64), th.ink(mix(TONE.woodDark, PAL.ink, 0.45)))
  fill(ctx, disc(doorX + 9, base - 28, 2.4), th.ink(PAL.mustard))
  const winX = x + w * (1 - doorAt - 0.1 * Math.sign(0.5 - doorAt))
  const light = mix(th.ink([120, 150, 160]), [255, 214, 120], glow)
  fill(ctx, box(winX - 20, base - 76, 40, 40, 5), dark)
  fill(ctx, box(winX - 15, base - 71, 30, 30, 3), light)
  ctx.fillStyle = css(dark)
  ctx.fillRect(winX - 1.5, base - 71, 3, 30)
  ctx.fillRect(winX - 15, base - 57.5, 30, 3)
}

function archWindowPath(x, y, w, h) {
  return (ctx, ox = 0, oy = 0) => {
    ctx.moveTo(x + ox, y + h + oy)
    ctx.lineTo(x + ox, y + w / 2 + oy)
    ctx.arc(x + w / 2 + ox, y + w / 2 + oy, w / 2, Math.PI, Math.PI * 2)
    ctx.lineTo(x + w + ox, y + h + oy)
    ctx.closePath()
  }
}

function truss(ctx, tone, x0, y0, x1, y1, thick) {
  const len = Math.hypot(x1 - x0, y1 - y0)
  const ux = (x1 - x0) / len
  const uy = (y1 - y0) / len
  const nx = -uy * thick * 0.5
  const ny = ux * thick * 0.5
  stroke(ctx, tone, 3.5, c => {
    c.moveTo(x0 + nx, y0 + ny)
    c.lineTo(x1 + nx, y1 + ny)
    c.moveTo(x0 - nx, y0 - ny)
    c.lineTo(x1 - nx, y1 - ny)
  })
  const cells = Math.max(1, Math.round(len / thick))
  stroke(ctx, tone, 2.5, c => {
    for (let i = 0; i <= cells; i++) {
      const t = i / cells
      const px = x0 + (x1 - x0) * t
      const py = y0 + (y1 - y0) * t
      const flip = i % 2 ? 1 : -1
      if (i === 0) c.moveTo(px + nx * flip, py + ny * flip)
      else c.lineTo(px + nx * flip, py + ny * flip)
    }
  })
}

export function towerCrane(ctx, th, o) {
  const yellow = th.ink(o.tone ?? PAL.mustard)
  const grey = th.ink(TONE.metal)
  const ink = th.ink(PAL.ink)
  const { mastX, groundY, jibY, trolleyX, hookY } = o
  const dir = trolleyX < mastX ? -1 : 1
  const reach = Math.abs(trolleyX - mastX) + 46
  fill(ctx, poly([[mastX - 44, groundY + 2], [mastX + 44, groundY + 2], [mastX + 16, groundY - 22], [mastX - 16, groundY - 22]], 4), grey)
  fill(ctx, box(mastX - 52, groundY - 6, 26, 9, 3), grey)
  fill(ctx, box(mastX + 26, groundY - 6, 26, 9, 3), grey)
  truss(ctx, yellow, mastX, groundY - 20, mastX, jibY, 20)
  truss(ctx, yellow, mastX - dir * 8, jibY, mastX + dir * reach, jibY + (o.dip ?? 0), 16)
  truss(ctx, yellow, mastX + dir * 8, jibY, mastX - dir * 78, jibY, 16)
  fill(ctx, box(mastX - dir * 78 - (dir > 0 ? 0 : 30), jibY + 4, 30, 24, 4), grey)
  const apexY = jibY - 52
  fill(ctx, poly([[mastX - 10, jibY - 6], [mastX + 10, jibY - 6], [mastX + 3, apexY], [mastX - 3, apexY]], 2), yellow)
  stroke(ctx, ink, 2, c => {
    c.moveTo(mastX, apexY + 2)
    c.lineTo(mastX + dir * reach * 0.72, jibY - 8 + (o.dip ?? 0) * 0.72)
    c.moveTo(mastX, apexY + 2)
    c.lineTo(mastX - dir * 70, jibY - 8)
  })
  fill(ctx, box(mastX + dir * 12 - (dir > 0 ? 0 : 30), jibY + 12, 30, 30, 5), yellow)
  fill(ctx, box(mastX + dir * 17 - (dir > 0 ? 0 : 20), jibY + 17, 20, 13, 3), th.ink(PAL.cream))
  const hookX = o.hookX ?? trolleyX
  const railY = jibY + (o.dip ?? 0) * (Math.abs(trolleyX - mastX) / reach)
  fill(ctx, box(trolleyX - 14, railY + 5, 28, 12, 4), grey)
  stroke(ctx, ink, 2, c => {
    c.moveTo(trolleyX - 5, railY + 16)
    c.lineTo(hookX - 1, hookY - 14)
    c.moveTo(trolleyX + 5, railY + 16)
    c.lineTo(hookX + 1, hookY - 14)
  })
  fill(ctx, box(hookX - 7, hookY - 16, 14, 10, 3), grey)
  stroke(ctx, ink, 3, c => c.arc(hookX - 3, hookY - 2, 5, -0.6, Math.PI * 0.95))
}

export function driftLeaf(ctx, x, y, angle, tone) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = css(tone)
  ctx.beginPath()
  ctx.ellipse(0, 0, 7, 3.4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function bigTree(ctx, th, x, base, height) {
  const bark = th.ink(mix(PAL.deep, PAL.ink, 0.25))
  const leaf = th.ink(PAL.petrol)
  fill(ctx, poly([[x - 46, base + 10], [x + 50, base + 10], [x + 30, base - height * 0.5], [x + 34, base - height], [x - 30, base - height], [x - 26, base - height * 0.5]], 10), bark)
  const top = base - height
  fill(ctx, poly([[x - 26, top + 150], [x - 150, top + 126], [x - 154, top + 112], [x - 26, top + 104]], 5), bark)
  fill(ctx, poly([[x + 28, top + 96], [x + 120, top + 48], [x + 118, top + 34], [x + 28, top + 54]], 5), bark)
  ctx.fillStyle = css(leaf)
  ctx.beginPath()
  disc(x, base - height - 20, 96)(ctx)
  disc(x - 110, base - height + 10, 70)(ctx)
  disc(x + 110, base - height + 4, 76)(ctx)
  disc(x - 170, top + 110, 30)(ctx)
  ctx.fill()
  fill(ctx, disc(x - 36, base - height - 50, 34), th.ink(PAL.teal))
  fill(ctx, disc(x + 6, base - 120, 9), th.ink(PAL.ink))
}

export function branch(ctx, th, x, y, w, h, trunkX) {
  const bark = th.ink(mix(PAL.deep, PAL.ink, 0.25))
  const out = trunkX < x + w / 2 ? 1 : -1
  const inner = out > 0 ? x : x + w
  const tip = out > 0 ? x + w : x
  if ((out > 0 && trunkX < inner) || (out < 0 && trunkX > inner)) {
    stroke(ctx, bark, 12, c => {
      c.moveTo(trunkX, y + h + 46)
      c.quadraticCurveTo(inner - out * 20, y + h + 30, inner + out * 8, y + h * 0.6)
    })
  }
  solid(ctx, th, box(x, y, w, h, h / 2), TONE.wood, SUN)
  ctx.fillStyle = css(th.ink(PAL.grass))
  ctx.beginPath()
  ctx.ellipse(tip - out * 4, y - 5, 17, 10, out * 0.3, 0, Math.PI * 2)
  ctx.ellipse(tip + out * 12, y + 5, 15, 8, out * 0.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = css(th.ink(TONE.deckDark))
  ctx.beginPath()
  ctx.ellipse(tip - out * 22, y + 1, 11, 6, -out * 0.2, 0, Math.PI * 2)
  ctx.fill()
}

export function stump(ctx, th, x, y, w, base) {
  const bark = th.ink(mix(PAL.deep, PAL.ink, 0.25))
  const cx = x + w / 2
  const half = w * 0.36
  fill(ctx, poly([[cx - half - 16, base + 8], [cx + half + 16, base + 8], [cx + half, y + 30], [cx + half, y + 6], [cx - half, y + 6], [cx - half, y + 30]], 8), bark)
  fill(ctx, poly([[cx + half - 4, y + 64], [cx + half + 40, y + 34], [cx + half + 44, y + 44], [cx + half - 4, y + 84]], 4), bark)
  ctx.fillStyle = css(th.ink(PAL.petrol))
  ctx.beginPath()
  ctx.ellipse(cx + half + 48, y + 30, 22, 13, -0.4, 0, Math.PI * 2)
  ctx.ellipse(cx + half + 62, y + 46, 15, 9, 0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = css(th.ink([196, 170, 130]))
  ctx.beginPath()
  ctx.ellipse(cx, y + 7, half + 3, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = css(th.ink([160, 130, 104]))
  ctx.beginPath()
  ctx.ellipse(cx - 3, y + 7, half * 0.5, 4, 0, 0, Math.PI * 2)
  ctx.fill()
}

export function bush(ctx, th, x, base, r, tone) {
  ctx.fillStyle = css(th.ink(tone))
  ctx.beginPath()
  disc(x, base - r * 0.7, r)(ctx)
  disc(x - r * 0.9, base - r * 0.3, r * 0.7)(ctx)
  disc(x + r * 0.95, base - r * 0.36, r * 0.74)(ctx)
  ctx.rect(x - r * 1.6, base - r * 0.3, r * 3.3, r * 0.5)
  ctx.fill()
}

export function hills(ctx, th, tone, width, height, base, swell, period, phase) {
  ctx.fillStyle = css(th.ink(tone))
  ctx.beginPath()
  ctx.moveTo(-10, height)
  for (let x = -10; x <= width + 16; x += 8) {
    ctx.lineTo(x, base - swell * (0.5 + 0.5 * Math.sin(x / period + phase)) - swell * 0.3 * Math.sin(x / (period * 0.43) + phase * 2))
  }
  ctx.lineTo(width + 10, height)
  ctx.closePath()
  ctx.fill()
}

export function flowerPose(x, base, kind, height, sway, droop) {
  const dir = kind % 2 ? 1 : -1
  return { x: x + sway + dir * droop * height * 0.34, y: base - height + droop * height * 0.34, rot: dir * droop * 2.3, dir }
}

export function flowerHead(ctx, kind) {
  if (kind % 3 === 0) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      disc(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 5.6)(ctx)
    }
    disc(0, 0, 6)(ctx)
  } else if (kind % 3 === 1) {
    poly([[-11, -15], [-4, -7], [0, -17], [4, -7], [11, -15], [9, 7], [-9, 7]], 4)(ctx)
  } else {
    for (const [px, py] of [[-6.5, -5], [6.5, -5], [-6.5, 6], [6.5, 6]]) disc(px, py, 8.4)(ctx)
  }
}

export function flower(ctx, th, x, base, kind, tone, height = 40, sway = 0, droop = 0) {
  const stem = th.ink(TONE.stem)
  const pose = flowerPose(x, base, kind, height, sway, droop)
  stroke(ctx, stem, 4, c => {
    c.moveTo(x, base + 1)
    c.bezierCurveTo(x, base - height * 0.5, x + sway * 0.5, base - height * (0.9 + droop * 0.16), pose.x, pose.y)
  })
  ctx.save()
  ctx.translate(x + 1, base - height * 0.36)
  ctx.rotate(-pose.dir * (0.6 - droop * 0.9))
  ctx.fillStyle = css(stem)
  ctx.beginPath()
  ctx.ellipse(-pose.dir * 9, 0, 10, 4.6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(pose.x, pose.y)
  ctx.rotate(pose.rot)
  ctx.fillStyle = css(th.ink(tone))
  ctx.beginPath()
  flowerHead(ctx, kind)
  ctx.fill()
  if (kind % 3 === 0) fill(ctx, disc(0, 0, 5.4), th.ink(tone === PAL.mustard ? PAL.coral : PAL.mustard))
  if (kind % 3 === 2) fill(ctx, disc(0, 0.5, 4.4), th.ink(PAL.ink))
  ctx.restore()
  return pose
}

export function mushroom(ctx, th, x, base, size, cap = PAL.coral) {
  fill(ctx, box(x - size * 0.22, base - size * 0.7, size * 0.44, size * 0.74, size * 0.16), th.ink(PAL.cream))
  ctx.fillStyle = css(th.ink(cap))
  ctx.beginPath()
  ctx.ellipse(x, base - size * 0.62, size * 0.62, size * 0.5, 0, Math.PI, Math.PI * 2)
  ctx.closePath()
  ctx.fill()
  fill(ctx, disc(x - size * 0.24, base - size * 0.86, size * 0.09), th.ink(PAL.cream))
  fill(ctx, disc(x + size * 0.18, base - size * 0.78, size * 0.07), th.ink(PAL.cream))
}

export function fern(ctx, x, base, size, lean, tone = PAL.ink) {
  for (const dir of [-1, 0, 1]) {
    const a = lean + dir * 0.52
    const len = size * (dir === 0 ? 1 : 0.78)
    const tx = x + Math.sin(a) * len
    const ty = base - Math.cos(a) * len
    stroke(ctx, tone, 3, c => {
      c.moveTo(x, base)
      c.quadraticCurveTo(x + Math.sin(a) * len * 0.3, base - len * 0.7, tx, ty)
    })
    ctx.fillStyle = css(tone)
    ctx.beginPath()
    for (let i = 1; i <= 6; i++) {
      const t = i / 7
      const px = x + (tx - x) * t + Math.sin(a) * len * 0.12 * Math.sin(t * Math.PI)
      const py = base + (ty - base) * t - len * 0.16 * Math.sin(t * Math.PI)
      const leaf = size * 0.2 * (1 - t * 0.7)
      for (const side of [-1, 1]) {
        ctx.moveTo(px, py)
        ctx.ellipse(px + Math.cos(a) * side * leaf * 0.9, py + Math.sin(a) * side * leaf * 0.9 - leaf * 0.2, leaf, leaf * 0.34, a + side * 0.5, 0, Math.PI * 2)
      }
    }
    ctx.fill()
  }
}

export function blades(ctx, x, base, size, count) {
  ctx.fillStyle = css(PAL.ink)
  ctx.beginPath()
  for (let i = 0; i < count; i++) {
    const bx = x + i * size * 0.22
    const lean = Math.sin(i * 2.1) * size * 0.3
    const h = size * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.3)))
    ctx.moveTo(bx - 3, base)
    ctx.quadraticCurveTo(bx - 2 + lean * 0.3, base - h * 0.6, bx + lean, base - h)
    ctx.quadraticCurveTo(bx + 3 + lean * 0.4, base - h * 0.5, bx + 4, base)
    ctx.closePath()
  }
  ctx.fill()
}

// A leafy branch hanging down into the frame. It grows out of a clump of foliage at its root, so
// wherever the frame crops it, it still reads as hanging from the canopy above.
export function leafBranch(ctx, x, y, len, angle, tone = PAL.ink) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = css(tone)
  ctx.beginPath()
  for (const [dx, dy, rx, ry] of [[-26, -8, 34, 22], [6, -14, 40, 24], [34, -6, 28, 18], [-4, 4, 24, 14]]) {
    ctx.moveTo(dx + rx, dy)
    ctx.ellipse(dx, dy, rx, ry, 0, 0, Math.PI * 2)
  }
  ctx.fill()
  ctx.rotate(angle)
  stroke(ctx, tone, 5, c => {
    c.moveTo(0, 0)
    c.quadraticCurveTo(len * 0.5, len * 0.12, len, 0)
  })
  ctx.fillStyle = css(tone)
  ctx.beginPath()
  for (let i = 1; i <= 6; i++) {
    const px = (len * i) / 6.4
    const py = len * 0.12 * Math.sin((i / 6.4) * Math.PI) * 0.9
    const size = 26 - i * 1.6
    for (const side of [-1, 1]) {
      ctx.moveTo(px, py)
      ctx.ellipse(px + 8, py + side * size * 0.62, size, size * 0.4, side * 1.05, 0, Math.PI * 2)
    }
  }
  ctx.fill()
  ctx.restore()
}

const CUT = [240, 208, 158]
const CUT_CORE = [214, 168, 116]

export function log(ctx, th, x, y, w, h, angle = 0, seed = 0) {
  const upright = h > w
  const long = Math.max(w, h)
  const thick = Math.min(w, h) - 2
  const body = box(-long / 2, -thick / 2, long, thick, thick / 2)
  const flip = seed % 2 ? 1 : -1
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2)
  ctx.rotate(angle + (upright ? -Math.PI / 2 : 0))
  fill(ctx, box(flip * long * 0.2 - 5, -thick / 2 - 6, 10, 12, 4), th.ink(TONE.wood))
  fill(ctx, box(-flip * long * 0.14 - 4, thick / 2 - 5, 9, 10, 4), th.ink(TONE.woodDark))
  fill(ctx, body, th.ink(TONE.wood))
  ctx.save()
  ctx.beginPath()
  body(ctx)
  ctx.clip()
  ctx.fillStyle = css(th.ink(TONE.woodDark))
  ctx.beginPath()
  ctx.moveTo(-long, thick)
  for (let px = -long / 2; px <= long / 2 + 6; px += 6) ctx.lineTo(px, thick * 0.12 + 2.2 * Math.sin(px / 9 + seed))
  ctx.lineTo(long, thick)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = css(th.ink(CUT))
  ctx.beginPath()
  ctx.ellipse(long / 2 - thick * 0.3, 0, thick * 0.3, thick * 0.46, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = css(th.ink(CUT_CORE))
  ctx.beginPath()
  ctx.ellipse(long / 2 - thick * 0.3, 0, thick * 0.13, thick * 0.22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function cloudPlatform(ctx, th, x, y, w, h) {
  const tone = th.ink([216, 206, 246])
  const under = th.ink([170, 158, 226])
  ctx.fillStyle = css(under)
  ctx.beginPath()
  box(x, y + h * 0.3, w, h * 0.7, h * 0.35)(ctx)
  ctx.fill()
  ctx.fillStyle = css(tone)
  ctx.beginPath()
  box(x, y + 2, w, h * 0.66, h * 0.33)(ctx)
  disc(x + w * 0.3, y + h * 0.3, h * 0.42)(ctx)
  disc(x + w * 0.56, y + h * 0.2, h * 0.5)(ctx)
  disc(x + w * 0.78, y + h * 0.36, h * 0.36)(ctx)
  ctx.fill()
  fill(ctx, box(x + 5, y + 1, w - 10, 4, 2), th.moon ? MOON : th.ink([246, 242, 255]))
}

export function bucket(ctx, th, x, y, time = 0) {
  const cx = x + 16
  const base = y + 32
  stroke(ctx, th.ink(PAL.cream), 2.5, c => c.ellipse(cx, base - 22, 13, 13, 0, Math.PI, Math.PI * 2))
  fill(ctx, poly([[cx - 14, base - 22], [cx + 14, base - 22], [cx + 11, base], [cx - 11, base]], 3), th.ink(PAL.mustard))
  const bob = Math.sin(time * 2.2) * 1.2
  ctx.fillStyle = css(th.ink(PAL.coral))
  ctx.beginPath()
  ctx.ellipse(cx, base - 23, 13, 8 - bob, 0, Math.PI, Math.PI * 2)
  ctx.fill()
  fill(ctx, disc(cx - 5, base - 27 + bob, 3.4), th.ink(PAL.pink))
  fill(ctx, disc(cx + 5, base - 26 + bob, 3), th.ink(PAL.blue))
  fill(ctx, box(cx + 5, base - 23, 6, 13, 3), th.ink(PAL.coral))
  fill(ctx, box(cx - 16, base - 25, 32, 5, 2.5), th.ink(PAL.cream))
}

const OWL = { body: [34, 44, 74], lit: [56, 70, 106], wing: [22, 28, 52], belly: [122, 144, 170], veil: [172, 194, 202], bone: [214, 206, 186], eye: [226, 214, 84] }
const OWL_BODY = (ctx, ox = 0, oy = 0) => {
  ctx.moveTo(28 + ox, 10 + oy)
  ctx.ellipse(ox, 10 + oy, 28, 27, 0, 0, Math.PI * 2)
  ctx.closePath()
}
const OWL_HEAD = (ctx, ox = 0, oy = 0) => {
  ctx.moveTo(31 + ox, -13 + oy)
  ctx.ellipse(ox, -13 + oy, 31, 24, 0, 0, Math.PI * 2)
  ctx.closePath()
}

function owlFace(ctx, mood, look) {
  ctx.fillStyle = css(OWL.veil)
  ctx.beginPath()
  disc(-11.5, -13, 14.5)(ctx)
  disc(11.5, -13, 14.5)(ctx)
  poly([[-13, -4], [13, -4], [0, 9]], 3)(ctx)
  ctx.fill()
  if (mood === 'scared') {
    ctx.fillStyle = css(PAL.cream)
    ctx.beginPath()
    disc(-11.5, -14, 10.5)(ctx)
    disc(11.5, -14, 10.5)(ctx)
    ctx.fill()
    fill(ctx, disc(-11.5, -13.5, 3), PAL.ink)
    fill(ctx, disc(11.5, -13.5, 3), PAL.ink)
    fill(ctx, poly([[-4, -4], [4, -4], [0, 1]], 1.5), OWL.bone)
    fill(ctx, poly([[-3.5, 3.5], [3.5, 3.5], [0, 8]], 1.5), OWL.bone)
    return
  }
  const angry = mood === 'angry'
  for (const side of [-1, 1]) {
    const shut = !angry && side > 0 ? 2.5 : 0
    fill(ctx, poly([[side * 22, -20], [side * 4, -17], [side * 4, -9], [side * 11, -5], [side * 22, -9]], 2.5), OWL.eye)
    fill(ctx, disc(side * 11 + look, -10.5 + shut * 0.4, 2.4), PAL.ink)
  }
  ctx.save()
  ctx.beginPath()
  OWL_HEAD(ctx)
  ctx.clip()
  for (const side of [-1, 1]) {
    const shut = !angry && side > 0 ? 2.5 : 0
    fill(ctx, poly([[side * 34, -40], [0, -36], [0, (angry ? -9 : -12) + shut], [side * 34, (angry ? -21 : -19) + shut]], 1), OWL.body)
  }
  ctx.restore()
  if (angry) {
    fill(ctx, poly([[-5, -5], [5, -5], [4, 9], [-4, 9]], 2), [30, 26, 46])
    fill(ctx, poly([[-6, -7], [6, -7], [3.5, 0], [0, 3], [-3.5, 0]], 1.5), OWL.bone)
    fill(ctx, poly([[-4.5, 6.5], [4.5, 6.5], [0, 11.5]], 1.5), OWL.bone)
  } else {
    fill(ctx, poly([[-5, -7], [5, -7], [3.5, 0], [0.5, 6], [-2.5, 0]], 1.5), OWL.bone)
    stroke(ctx, OWL.body, 2, c => {
      c.moveTo(3, 6.5)
      c.quadraticCurveTo(8, 7, 12, 2.5)
    })
  }
}

// The owl's vacuum cleaner, drawn like a real canister vacuum: a rounded shell on wheels with a
// chrome bumper and a carry handle, a see-through dust bin where the stolen colours swirl while it
// sucks, a ribbed hose that bends along its curve into a metal wand, and a floor head with bristles.
const VAC = {
  shell: [196, 64, 82],
  shellLit: [232, 112, 124],
  shellDark: [130, 36, 56],
  chrome: [214, 222, 230],
  chromeDark: [132, 146, 160],
  hose: [52, 56, 72],
  hoseLit: [96, 102, 122],
  bin: [210, 236, 244],
}
const SWIRL = [[228, 87, 46], [242, 193, 78], [79, 157, 105], [61, 126, 166], [160, 92, 197]]

function vacuumCleaner(ctx, canX, canY, nozzleX, nozzleY, perched, active, time) {
  const w = 44
  const h = 28
  const left = canX - w / 2
  // hose first, so the canister and the floor head sit on top of its ends
  const from = [canX + (perched ? -18 : 18), canY + 9]
  const c1 = perched ? [canX - 34, canY - 8] : [canX + 44, canY + 16]
  const c2 = perched ? [nozzleX + 14, nozzleY - 16] : [nozzleX - 26, nozzleY + 20]
  const to = perched ? [nozzleX + 6, nozzleY - 4] : [nozzleX - 10, nozzleY - 2]
  const at = (t) => {
    const u = 1 - t
    return [
      u * u * u * from[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * to[0],
      u * u * u * from[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * to[1],
    ]
  }
  stroke(ctx, VAC.hose, 7, (c) => {
    c.moveTo(...from)
    c.bezierCurveTo(...c1, ...c2, ...to)
  })
  // the hose's ribs
  ctx.strokeStyle = css(VAC.hoseLit)
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  for (let i = 1; i < 18; i++) {
    const t = i / 18
    const [px, py] = at(t)
    const [qx, qy] = at(Math.min(1, t + 0.01))
    const a = Math.atan2(qy - py, qx - px) + Math.PI / 2
    ctx.beginPath()
    ctx.moveTo(px - Math.cos(a) * 3, py - Math.sin(a) * 3)
    ctx.lineTo(px + Math.cos(a) * 3, py + Math.sin(a) * 3)
    ctx.stroke()
  }
  // metal wand and floor head
  const wandEnd = [nozzleX, nozzleY + 4]
  stroke(ctx, VAC.chromeDark, 5, (c) => {
    c.moveTo(...to)
    c.lineTo(...wandEnd)
  })
  stroke(ctx, VAC.chrome, 2, (c) => {
    c.moveTo(to[0], to[1] - 1)
    c.lineTo(wandEnd[0], wandEnd[1] - 1)
  })
  const head = poly([[nozzleX - 12, nozzleY + 2], [nozzleX + 16, nozzleY - 2], [nozzleX + 18, nozzleY + 10], [nozzleX - 12, nozzleY + 13]], 3)
  fill(ctx, head, VAC.shellDark)
  fill(ctx, poly([[nozzleX - 10, nozzleY + 3], [nozzleX + 14, nozzleY - 0.5], [nozzleX + 15, nozzleY + 4], [nozzleX - 10, nozzleY + 7]], 2), VAC.shell)
  ctx.strokeStyle = css(PAL.ink, 0.8)
  ctx.lineWidth = 1
  for (let i = 0; i < 9; i++) {
    const bx = nozzleX - 10 + i * 3.4
    ctx.beginPath()
    ctx.moveTo(bx, nozzleY + 12.5 - i * 0.35)
    ctx.lineTo(bx + 0.5, nozzleY + 15.5 - i * 0.35)
    ctx.stroke()
  }
  // canister: wheels, shell, chrome bumper, dust bin, handle, button
  for (const wx of [canX - 13, canX + 13]) {
    fill(ctx, disc(wx, canY + h - 1, 6.5), PAL.ink)
    fill(ctx, disc(wx, canY + h - 1, 3), VAC.chrome)
  }
  fill(ctx, box(left, canY, w, h, 13), VAC.shell)
  fill(ctx, box(left + 3, canY + 2, w - 10, 7, 4), VAC.shellLit)
  fill(ctx, box(left - 1.5, canY + h - 9, w + 3, 5, 2.5), VAC.chromeDark)
  fill(ctx, box(left - 1.5, canY + h - 9, w + 3, 2.2, 1.1), VAC.chrome)
  // the dust bin: a window into the canister, the colours it took swirl in it while it runs
  const binX = canX + (perched ? 4 : -4)
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(binX, canY + 11, 9, 7, 0, 0, Math.PI * 2)
  ctx.fillStyle = css(VAC.bin, 0.9)
  ctx.fill()
  ctx.clip()
  for (let i = 0; i < 10; i++) {
    const a = time * (active ? 7 : 1.2) + i * 0.63
    const r = 2 + (i % 4) * 1.6
    fill(ctx, disc(binX + Math.cos(a) * r, canY + 11 + Math.sin(a) * r * 0.75, 1.7), SWIRL[i % SWIRL.length], active ? 0.95 : 0.55)
  }
  ctx.restore()
  ctx.strokeStyle = css(VAC.chromeDark)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.ellipse(binX, canY + 11, 9, 7, 0, 0, Math.PI * 2)
  ctx.stroke()
  fill(ctx, box(binX - 5, canY + 6, 3.5, 2, 1), [255, 255, 255], 0.8)
  // carry handle and power button
  stroke(ctx, VAC.shellDark, 3.5, (c) => {
    c.moveTo(canX - 9, canY + 1)
    c.quadraticCurveTo(canX, canY - 9, canX + 9, canY + 1)
  })
  fill(ctx, disc(canX + (perched ? -14 : 14), canY + 8, 2.6), active ? [120, 230, 140] : VAC.chrome)
  // suction: rings drawn into the floor head while it runs
  if (active) {
    for (let i = 0; i < 3; i++) {
      const k = (time * 2.2 + i / 3) % 1
      const d = 46 * (1 - k)
      stroke(ctx, PAL.cream, 2.5, (c) => c.arc(nozzleX + 10 + d * 0.86, nozzleY + 8 + d * 0.5, 5 + d * 0.3, 2.2, 4.1))
    }
  }
}

export function owl(ctx, x, y, time, o = {}) {
  const jolt = o.flinch ?? 0
  const mood = jolt > 0.35 ? 'scared' : o.mood ?? 'smug'
  const facing = o.facing ?? -1
  const speed = Math.hypot(o.vx ?? 0, o.vy ?? 0)
  const swoop = Math.min(1, speed / 220)
  const perched = !!o.perched
  const rate = o.hurry ? 16 : 9
  const beat = Math.sin(time * rate)
  const seated = mood === 'smug' ? 0.1 : mood === 'angry' ? 0.26 : -0.08 + 0.03 * Math.sin(time * 14)
  const lean = perched ? seated : o.vacuum ? 0.34 : (mood === 'scared' ? 0 : 0.14) + swoop * (o.hurry ? 0.75 : 0.5) * Math.sign((o.vx ?? 0) * facing || 1)
  const settle = mood === 'scared' ? 0.94 : mood === 'smug' ? 0.97 : 1
  const stretch = (perched ? settle + 0.02 * Math.sin(time * 2.2) : 1 + swoop * (o.hurry ? 0.2 : 0.12) - (1 - swoop) * 0.05 * beat) + jolt * 0.14
  const bob = (perched ? 0 : (1 - swoop) * 3.5 * Math.sin(time * rate - 1)) - jolt * 6
  const headTilt = (mood === 'smug' ? 0.12 : mood === 'angry' ? 0.06 : -0.06) + 0.04 * Math.sin(time * 1.7) + (o.vacuum ? -0.2 : 0)

  ctx.save()
  ctx.translate(x, y + bob)
  ctx.scale(facing, 1)
  ctx.rotate(lean)

  ctx.rotate(-lean)
  const canX = perched ? -30 : o.vacuum ? -6 : 0
  const canY = perched ? 11 : 44
  const nozzleX = perched ? -58 : o.vacuum ? 56 : 44
  const nozzleY = perched ? 2 : o.vacuum ? 22 + Math.sin(time * 31) * 0.8 : 36
  vacuumCleaner(ctx, canX, canY, nozzleX, nozzleY, perched, !!o.vacuum, time)
  ctx.rotate(lean)

  ctx.save()
  ctx.scale(1 / stretch, stretch)
  const spread = perched ? (mood === 'angry' ? 0.42 : 0.18) + jolt * 0.9 : o.vacuum ? 0.5 + 0.1 * beat : 1.25 + swoop * 0.45 + (1 - swoop) * 0.5 * beat
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(side * 20, 0)
    ctx.rotate(-side * spread)
    ctx.fillStyle = css(OWL.wing)
    ctx.beginPath()
    ctx.ellipse(side * 4, 22, 12, 31, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  fill(ctx, box(-13, 32, 10, 7, 3), OWL.bone)
  fill(ctx, box(3, 32, 10, 7, 3), OWL.bone)
  fill(ctx, OWL_BODY, OWL.body)
  face(ctx, OWL_BODY, 4, 2.5, OWL.lit)
  ctx.fillStyle = css(OWL.belly)
  ctx.beginPath()
  ctx.ellipse(0, 19, 17, 15, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.rotate(headTilt)
  fill(ctx, poly([[-30, -14], [-29, -42], [-8, -30]], 4), OWL.body)
  fill(ctx, poly([[30, -14], [29, -42], [8, -30]], 4), OWL.body)
  fill(ctx, OWL_HEAD, OWL.body)
  face(ctx, OWL_HEAD, 3, 2.5, OWL.lit)
  owlFace(ctx, mood, mood === 'scared' ? 0 : 2)
  ctx.restore()
  ctx.restore()
}

export function animal(ctx, kind, x, base, time) {
  const hop = Math.abs(Math.sin(time * 5 + x)) * 10
  const lean = Math.sin(time * 5 + x) * 0.14
  ctx.save()
  ctx.translate(x, base - hop)
  ctx.rotate(lean)
  if (kind === 'rabbit') {
    fill(ctx, box(-9, -44, 7, 24, 3.5), PAL.cream)
    fill(ctx, box(2, -46, 7, 26, 3.5), PAL.cream)
    fill(ctx, box(-13, -24, 26, 25, 12), PAL.cream)
    fill(ctx, disc(13, -5, 5), PAL.pink)
    fill(ctx, disc(-4.5, -15, 1.8), PAL.ink)
    fill(ctx, disc(4.5, -15, 1.8), PAL.ink)
    fill(ctx, disc(0, -10.5, 1.6), PAL.coral)
  } else if (kind === 'fox') {
    fill(ctx, poly([[-13, -22], [-9, -38], [-2, -24]], 2), PAL.coral)
    fill(ctx, poly([[13, -22], [9, -38], [2, -24]], 2), PAL.coral)
    fill(ctx, box(-14, -26, 28, 27, 11), PAL.coral)
    fill(ctx, poly([[-9, -11], [9, -11], [0, -1]], 3), PAL.cream)
    fill(ctx, poly(turn([[12, -12], [28, -12], [28, -2], [12, -2]], 12, -7, -0.7), 5), PAL.coral)
    fill(ctx, disc(-5, -16, 1.8), PAL.ink)
    fill(ctx, disc(5, -16, 1.8), PAL.ink)
    fill(ctx, disc(0, -5, 1.8), PAL.ink)
  } else {
    fill(ctx, box(-12, -20, 24, 21, 10), PAL.blue)
    fill(ctx, poly([[-12, -12], [-24, -18], [-14, -4]], 3), mix(PAL.blue, PAL.ink, 0.25))
    fill(ctx, poly([[12, -12], [24, -18], [14, -4]], 3), mix(PAL.blue, PAL.ink, 0.25))
    fill(ctx, poly([[-3, -10], [3, -10], [0, -5]], 1), PAL.mustard)
    fill(ctx, disc(-4.5, -13.5, 1.8), PAL.ink)
    fill(ctx, disc(4.5, -13.5, 1.8), PAL.ink)
  }
  ctx.restore()
}
