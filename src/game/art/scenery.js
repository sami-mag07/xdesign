import { PAL, TONE, mix, css, fill, poly, box, disc, turn, solid, book, cloud, windowFrame, lampHalo, nightstand } from './kit.js'

const mute = tone => mix(tone, PAL.sky, 0.42)
const DAB = { coral: mute(PAL.coral), ochre: mute(PAL.ochre), sage: mute(PAL.sage), wine: mute(PAL.wine) }
const CAP = mix(TONE.farDark, PAL.night, 0.25)

function line(ctx, pts, tone, width) {
  ctx.save()
  ctx.strokeStyle = css(tone)
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
  ctx.restore()
}

export function wardrobe(ctx, th, x, y, w, h) {
  fill(ctx, box(x, y, w, h, 6), th.ink(TONE.farDark))
  fill(ctx, box(x + 12, y + 16, w / 2 - 17, 170, 4), th.ink(TONE.farMid))
  fill(ctx, box(x + w / 2 + 5, y + 16, w / 2 - 17, 170, 4), th.ink(TONE.farMid))
  fill(ctx, disc(x + w / 2 - 12, y + 104, 4), th.ink(TONE.farDark))
  fill(ctx, disc(x + w / 2 + 12, y + 104, 4), th.ink(TONE.farDark))
  fill(ctx, box(x - 8, y - 8, w + 16, 14, 5), th.ink(CAP))
}

export function rockingHorse(ctx, th, cx, base) {
  const ink = th.ink(TONE.farDark)
  ctx.save()
  ctx.translate(cx, base)
  ctx.strokeStyle = css(th.ink(CAP))
  ctx.lineWidth = 13
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, -214, 210, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5)
  ctx.stroke()
  fill(ctx, poly([[-48, -84], [-30, -84], [-44, -8], [-60, -8]], 4), ink)
  fill(ctx, poly([[30, -84], [48, -84], [62, -8], [46, -8]], 4), ink)
  fill(ctx, box(-66, -128, 132, 56, 26), ink)
  fill(ctx, poly(turn([[-90, -126], [-70, -126], [-70, -70], [-90, -70]], -74, -120, 0.35), 9), ink)
  fill(ctx, poly([[34, -112], [66, -120], [84, -184], [52, -186]], 8), ink)
  fill(ctx, poly(turn([[46, -204], [112, -204], [112, -170], [46, -170]], 60, -186, 0.3), 13), ink)
  fill(ctx, poly([[56, -200], [70, -202], [62, -222]], 3), ink)
  fill(ctx, box(-26, -136, 52, 20, 8), th.ink(DAB.coral))
  fill(ctx, disc(86, -182, 3), th.ink(TONE.farLight))
  ctx.restore()
}

export function toyShelf(ctx, th, x, y, w, h) {
  const rows = 3
  const cell = (h - 14) / rows
  fill(ctx, box(x, y, w, h, 5), th.ink(TONE.farDark))
  for (let i = 0; i < rows; i++) fill(ctx, box(x + 10, y + 10 + i * cell, w - 20, cell - 10, 3), th.ink(TONE.farMid))
  const floorOf = i => y + 10 + i * cell + cell - 10
  fill(ctx, disc(x + 36, floorOf(0) - 15, 15), th.ink(DAB.coral))
  book(ctx, th, x + 70, floorOf(0) - 44, 13, 44, TONE.farDark, 0, null)
  book(ctx, th, x + 86, floorOf(0) - 38, 12, 38, TONE.farLight, 0, null)
  book(ctx, th, x + 101, floorOf(0) - 46, 15, 46, DAB.wine, 0, null)
  fill(ctx, box(x + 24, floorOf(1) - 26, 28, 26, 4), th.ink(DAB.ochre))
  fill(ctx, box(x + 54, floorOf(1) - 22, 24, 22, 4), th.ink(DAB.sage))
  fill(ctx, poly([[x + 26, floorOf(1) - 25], [x + 50, floorOf(1) - 25], [x + 38, floorOf(1) - 44]], 3), th.ink(TONE.farLight))
  fill(ctx, disc(x + w - 42, floorOf(1) - 12, 12), th.ink(TONE.farDark))
  fill(ctx, box(x + 30, floorOf(2) - 34, 22, 34, 8), th.ink(TONE.farLight))
  fill(ctx, poly([[x + 28, floorOf(2) - 30], [x + 54, floorOf(2) - 30], [x + 41, floorOf(2) - 54]], 4), th.ink(DAB.coral))
  book(ctx, th, x + 78, floorOf(2) - 14, 62, 14, TONE.farDark, 0, null)
  book(ctx, th, x + 84, floorOf(2) - 26, 50, 12, DAB.ochre, 0, null)
  fill(ctx, box(x - 8, y - 8, w + 16, 14, 5), th.ink(CAP))
}

export function globeChest(ctx, th, x, base) {
  const top = base - 110
  const cx = x + 70
  const cy = top - 58
  fill(ctx, box(x, top + 8, 140, 240, 5), th.ink(TONE.farDark))
  fill(ctx, box(x + 14, top + 28, 112, 30, 4), th.ink(TONE.farMid))
  fill(ctx, box(x + 14, top + 66, 112, 30, 4), th.ink(TONE.farMid))
  fill(ctx, box(x - 10, top, 160, 14, 5), th.ink(CAP))
  fill(ctx, poly([[cx - 22, top + 1], [cx + 22, top + 1], [cx + 10, top - 10], [cx - 10, top - 10]], 3), th.ink(CAP))
  ctx.save()
  ctx.strokeStyle = css(th.ink(CAP))
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, 50, -1.9, 1.25)
  ctx.stroke()
  ctx.restore()
  fill(ctx, disc(cx, cy, 40), th.ink(TONE.farLight))
  ctx.save()
  ctx.beginPath()
  disc(cx, cy, 40)(ctx)
  ctx.clip()
  ctx.fillStyle = css(th.ink(DAB.sage))
  ctx.beginPath()
  ctx.ellipse(cx - 14, cy - 12, 20, 15, 0.5, 0, Math.PI * 2)
  ctx.ellipse(cx + 20, cy + 16, 16, 20, -0.4, 0, Math.PI * 2)
  ctx.ellipse(cx - 26, cy + 26, 10, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function tent(ctx, th, cx, base, w = 200, h = 210) {
  const top = base - h
  line(ctx, [[cx - 16, top - 22], [cx + 8, top + 22]], th.ink(CAP), 5)
  line(ctx, [[cx + 16, top - 22], [cx - 8, top + 22]], th.ink(CAP), 5)
  fill(ctx, poly([[cx - w / 2, base + 60], [cx + w / 2, base + 60], [cx, top]], 6), th.ink(DAB.ochre))
  ctx.save()
  ctx.beginPath()
  poly([[cx - w / 2, base + 60], [cx + w / 2, base + 60], [cx, top]], 6)(ctx)
  ctx.clip()
  ctx.fillStyle = css(th.ink(DAB.coral))
  ctx.fillRect(cx - w, top + h * 0.34, w * 2, 18)
  ctx.fillRect(cx - w, top + h * 0.6, w * 2, 18)
  ctx.restore()
  fill(ctx, poly([[cx - 30, base + 60], [cx + 30, base + 60], [cx, top + h * 0.42]], 4), th.ink(TONE.farDark))
  fill(ctx, poly([[cx + 16, top - 22], [cx + 44, top - 14], [cx + 18, top - 4]], 2), th.ink(DAB.coral))
}

export function floorLamp(ctx, th, cx, base, h = 250) {
  const top = base - h
  if (th.light) fill(ctx, disc(cx, top + 26, 78), mix(PAL.sky, PAL.amber, 0.18))
  fill(ctx, box(cx - 3.5, top + 30, 7, h + 60, 3), th.ink(CAP))
  fill(ctx, poly([[cx - 18, top + 4], [cx + 18, top + 4], [cx + 36, top + 52], [cx - 36, top + 52]], 5), th.ink(PAL.amber))
  fill(ctx, box(cx - 30, top + 44, 60, 8, 4), th.ink(mix(PAL.amber, PAL.cream, 0.6)))
}

export function kite(ctx, th, cx, cy, size = 46) {
  const tail = []
  for (let i = 0; i <= 12; i++) tail.push([cx + Math.sin(i * 0.9) * 12 + i * 2, cy + size * 1.25 + i * 9])
  line(ctx, tail, th.ink(TONE.farDark), 2.5)
  for (const i of [3, 7, 11]) {
    const [x, y] = tail[i]
    fill(ctx, poly([[x - 9, y - 5], [x + 9, y + 5], [x + 9, y - 5], [x - 9, y + 5]], 1), th.ink(TONE.farLight))
  }
  fill(ctx, poly([[cx, cy - size], [cx + size * 0.7, cy], [cx, cy + size * 1.25], [cx - size * 0.7, cy]], 3), th.ink(DAB.coral))
  fill(ctx, poly([[cx, cy - size], [cx + size * 0.7, cy], [cx, cy]], 2), th.ink(DAB.ochre))
  fill(ctx, poly([[cx, cy], [cx, cy + size * 1.25], [cx - size * 0.7, cy]], 2), th.ink(DAB.ochre))
}

export function picture(ctx, th, x, y, w, h, tone) {
  fill(ctx, box(x, y, w, h, 4), th.ink(TONE.farDark))
  fill(ctx, box(x + 8, y + 8, w - 16, h - 16, 2), th.ink(TONE.farLight))
  ctx.save()
  ctx.beginPath()
  ctx.rect(x + 8, y + 8, w - 16, h - 16)
  ctx.clip()
  fill(ctx, disc(x + w * 0.4, y + h + 6, w * 0.42), th.ink(tone))
  fill(ctx, disc(x + w * 0.68, y + h * 0.36, 7), th.ink(DAB.ochre))
  ctx.restore()
}

export function toyBall(ctx, th, cx, base, r) {
  fill(ctx, disc(cx, base - r, r), th.ink(TONE.mauve))
  ctx.save()
  ctx.beginPath()
  disc(cx, base - r, r)(ctx)
  ctx.clip()
  ctx.fillStyle = css(th.ink(DAB.coral))
  ctx.beginPath()
  ctx.ellipse(cx, base - r, r * 1.1, r * 0.34, -0.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function ringTower(ctx, th, cx, base) {
  const tones = [TONE.mauve, DAB.ochre, mix(PAL.sky, PAL.indigo, 0.62), DAB.sage]
  let y = base
  ;[120, 96, 74, 54].forEach((w, i) => {
    fill(ctx, box(cx - w / 2, y - 24, w, 26, 13), th.ink(tones[i]))
    y -= 22
  })
  fill(ctx, disc(cx, y - 8, 11), th.ink(PAL.indigo))
}

const BOOK_TONES = [mix(PAL.sky, PAL.indigo, 0.62), TONE.mauve, PAL.indigo, mix(PAL.sky, PAL.indigo, 0.45), DAB.ochre]

export function bookCliff(ctx, th, r, x0, base) {
  const rows = 3 + ((r() * 2) | 0)
  let y = base
  let w = 250 + r() * 40
  for (let i = 0; i < rows; i++) {
    const h = 32 + ((r() * 3) | 0) * 6
    y -= h
    book(ctx, th, x0 + r() * 30, y, w, h, BOOK_TONES[(r() * BOOK_TONES.length) | 0], ((r() * 3) | 0) - 1, [0, 3])
    w -= 20 + r() * 36
  }
  if (r() < 0.6) {
    const cx = x0 + 262
    const lean = turn([[cx - 84, base - 88], [cx + 84, base - 88], [cx + 84, base - 66], [cx - 84, base - 66]], cx, base - 77, -1.93)
    solid(ctx, th, poly(lean, 4), TONE.mauve, null)
  }
}

export function drawSkyLayer(ctx, th, width, height, r) {
  ctx.fillStyle = css(th.ink(PAL.sky))
  ctx.fillRect(0, 0, width, height)
  for (let x = -120; x < width; x += 150 + r() * 90) {
    cloud(ctx, th, x, 30 + r() * 310, 190 + r() * 120, r() < 0.5 ? TONE.cloudLight : TONE.cloudDark)
  }
  const wall = [
    x => windowFrame(ctx, th, x, 66, 150, 266),
    x => kite(ctx, th, x + 60, 120, 44),
    x => {
      picture(ctx, th, x, 96, 92, 72, DAB.sage)
      picture(ctx, th, x + 104, 132, 64, 84, DAB.coral)
    },
  ]
  let i = 0
  for (let x = 214; x < width; x += 236, i++) wall[i % wall.length](x)
}

export function drawFarLayer(ctx, th, width, height) {
  const hill = []
  for (let x = -8; x <= width + 8; x += 8) hill.push([x, 362 - 22 * Math.sin((x + 60) / 150)])
  hill.push([width + 8, height], [-8, height])
  fill(ctx, poly(hill, 0), th.ink(TONE.farMid))
  const base = 430
  const motifs = [
    x => {
      if (th.light) lampHalo(ctx, x + 78, 188)
      nightstand(ctx, th, x, 258, 172, height, x + 78)
    },
    x => rockingHorse(ctx, th, x + 110, base),
    x => toyShelf(ctx, th, x + 20, 150, 170, 320),
    x => tent(ctx, th, x + 110, base),
    x => globeChest(ctx, th, x + 30, base),
    x => {
      floorLamp(ctx, th, x + 20, base)
      wardrobe(ctx, th, x + 70, 150, 150, height)
    },
  ]
  let i = 0
  for (let x = 384; x < width + 100; x += 292, i++) motifs[i % motifs.length](x)
}

export function drawBooksLayer(ctx, th, width, height, r) {
  let i = 0
  for (let x = -44; x < width; x += 470 + r() * 120, i++) {
    if (i % 3 === 1) {
      toyBall(ctx, th, x + 70, 426, 46)
      ringTower(ctx, th, x + 210, 428)
    } else {
      bookCliff(ctx, th, r, x, 424)
    }
  }
}
