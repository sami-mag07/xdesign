const W = 640
const H = 486
const GROUND = 372

const THEMES = [
  {
    id: 'lamp',
    name: 'A  Nachtlampe',
    note: 'Nacht im Zimmer, die Lampe ist der Mond. Kühle Welt, warmes Licht.',
    sky: '#2b2970', skyA: '#3d3c96', skyB: '#1d1b52',
    far: '#4f4da6', farLight: '#8a8ae0',
    mid: ['#8a3a86', '#e2574c', '#3aa391'],
    ground: '#7a2c6c', groundDeep: '#481a4c', cap: '#3fae8f',
    fg: '#141136', accent1: '#f0604d', accent2: '#f2b441',
    figure: '#fbeed3', figureShade: '#d9c39b', glow: '#ffd36b', lightSide: -1,
  },
  {
    id: 'morning',
    name: 'B  Morgen',
    note: 'Früh am Tag, Sonne im Fenster. Warmer Himmel, kühle Spielebene.',
    sky: '#f4c49a', skyA: '#fbdcb9', skyB: '#eaa77e',
    far: '#e8977a', farLight: '#fff1c9',
    mid: ['#2f7f86', '#ee6a4f', '#f6b93b'],
    ground: '#1f6f78', groundDeep: '#134b59', cap: '#f6b93b',
    fg: '#102c3b', accent1: '#ee5a45', accent2: '#f08a4b',
    figure: '#fff6e0', figureShade: '#e3d2ad', glow: '#fff1c9', lightSide: -1,
  },
  {
    id: 'blocks',
    name: 'C  Klotzgebirge',
    note: 'Bauklötze als Berge. Kräftige Spielzeugfarben, hart und klar.',
    sky: '#e9a521', skyA: '#f4bf4c', skyB: '#d98f14',
    far: '#f3d184', farLight: '#f9e6b4',
    mid: ['#2a5fa8', '#f6efe0', '#2f9c7a'],
    ground: '#c33d2a', groundDeep: '#8c2820', cap: '#f6efe0',
    fg: '#1b2a59', accent1: '#2a5fa8', accent2: '#2f9c7a',
    figure: '#fffaf0', figureShade: '#e6d9bd', glow: '#fff3c4', lightSide: 1,
  },
  {
    id: 'cave',
    name: 'D  Deckenhöhle',
    note: 'Unter der Bettdecke, eine Taschenlampe leuchtet. Dunkel, mit einem Lichtkegel.',
    sky: '#0f3b46', skyA: '#16535e', skyB: '#092a33',
    far: '#1c666b', farLight: '#2f8f8c',
    mid: ['#e86a8a', '#f3c14b', '#7fd0b0'],
    ground: '#2a8a7a', groundDeep: '#15564d', cap: '#a6e3b5',
    fg: '#05171c', accent1: '#ff6f61', accent2: '#f3c14b',
    figure: '#fdf3dc', figureShade: '#d8c8a0', glow: '#ff9fb0', lightSide: -1,
  },
]

function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function makeSky(theme, seed) {
  const c = document.createElement('canvas')
  c.width = W + 80
  c.height = H
  const g = c.getContext('2d')
  g.fillStyle = theme.sky
  g.fillRect(0, 0, c.width, H)
  const r = rng(seed)
  for (let i = 0; i < 70; i++) {
    g.globalAlpha = 0.05 + r() * 0.07
    g.fillStyle = r() > 0.45 ? theme.skyA : theme.skyB
    g.beginPath()
    g.ellipse(r() * c.width, r() * H * 0.9, 40 + r() * 120, 30 + r() * 80, r() * 3, 0, 7)
    g.fill()
  }
  g.globalAlpha = 1
  return c
}

function rr(g, x, y, w, h, r) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}

function stack(g, x, baseY, pieces, light, side) {
  let y = baseY
  for (const p of pieces) {
    const left = x - p.w / 2
    g.fillStyle = p.c
    if (p.t === 'tri') {
      g.beginPath()
      g.moveTo(left, y)
      g.lineTo(x, y - p.h)
      g.lineTo(left + p.w, y)
      g.fill()
    } else if (p.t === 'arch') {
      g.beginPath()
      g.moveTo(left, y)
      g.lineTo(left, y - p.h)
      g.lineTo(left + p.w, y - p.h)
      g.lineTo(left + p.w, y)
      g.lineTo(x + p.w * 0.22, y)
      g.arc(x, y, p.w * 0.22, 0, Math.PI, true)
      g.fill()
    } else if (p.t === 'round') {
      rr(g, left, y - p.h, p.w, p.h, [p.w / 2, p.w / 2, 3, 3])
    } else {
      rr(g, left, y - p.h, p.w, p.h, 3)
    }
    if (light && p.t !== 'tri') {
      g.fillStyle = light
      g.globalAlpha = 0.55
      g.fillRect(side < 0 ? left : left + p.w - 3, y - p.h + 3, 3, p.h - 6)
      g.globalAlpha = 1
    }
    y -= p.h
  }
  return y
}

function books(g, x, baseY, list) {
  let y = baseY
  for (const b of list) {
    g.fillStyle = b.c
    rr(g, x + (b.dx || 0), y - b.h, b.w, b.h, 2)
    y -= b.h
  }
}

function pillows(g, baseY, amp, len, phase, color) {
  g.fillStyle = color
  g.beginPath()
  g.moveTo(-60, H)
  for (let x = -60; x <= W + 60; x += 8) {
    const k = Math.abs(Math.sin((x + phase) / len))
    g.lineTo(x, baseY - amp * Math.pow(k, 0.7))
  }
  g.lineTo(W + 60, H)
  g.fill()
}

function bunting(g, x0, y0, x1, y1, sag, color) {
  g.fillStyle = color
  for (let i = 1; i < 7; i++) {
    const k = i / 7
    const x = x0 + (x1 - x0) * k
    const y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag
    g.beginPath()
    g.moveTo(x - 11, y - 2)
    g.lineTo(x + 11, y + 2)
    g.lineTo(x - 1, y + 28)
    g.fill()
  }
  g.strokeStyle = color
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(x0, y0)
  g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1)
  g.stroke()
}

function ground(g, theme, t) {
  const top = (x) => GROUND + Math.sin(x / 90) * 4 + Math.sin(x / 37) * 2
  g.fillStyle = theme.ground
  g.beginPath()
  g.moveTo(-40, H)
  for (let x = -40; x <= W + 40; x += 6) g.lineTo(x, top(x))
  g.lineTo(W + 40, H)
  g.fill()
  g.fillStyle = theme.groundDeep
  g.beginPath()
  g.moveTo(-40, H)
  for (let x = -40; x <= W + 40; x += 6) g.lineTo(x, GROUND + 58 + Math.sin(x / 70 + 2) * 9)
  g.lineTo(W + 40, H)
  g.fill()
  g.fillStyle = theme.cap
  g.beginPath()
  for (let x = -40; x <= W + 40; x += 6) g.lineTo(x, top(x) - 1)
  for (let x = W + 40; x >= -40; x -= 6) g.lineTo(x, top(x) + 9 + (Math.floor((x + 400) / 18) % 2 ? 5 : 0))
  g.fill()
  return top
}

function step(g, theme, x, w, h) {
  g.fillStyle = theme.ground
  rr(g, x, GROUND - h + 4, w, h + 10, [6, 6, 0, 0])
  g.fillStyle = theme.cap
  rr(g, x - 3, GROUND - h + 2, w + 6, 10, 5)
}

function pot(g, theme, x, footY) {
  g.strokeStyle = theme.fg
  g.lineWidth = 2
  g.beginPath()
  g.arc(x, footY - 22, 11, Math.PI, 0)
  g.stroke()
  g.fillStyle = theme.accent1
  g.beginPath()
  g.moveTo(x - 14, footY - 24)
  g.lineTo(x + 14, footY - 24)
  g.lineTo(x + 10, footY)
  g.lineTo(x - 10, footY)
  g.fill()
  g.fillStyle = theme.figure
  g.globalAlpha = 0.85
  g.beginPath()
  g.ellipse(x, footY - 24, 14, 3.5, 0, 0, 7)
  g.fill()
  g.globalAlpha = 1
}

function crate(g, theme, x, footY, s) {
  g.fillStyle = theme.accent2
  rr(g, x, footY - s, s, s, 4)
  g.fillStyle = theme.figure
  g.globalAlpha = 0.35
  rr(g, x, footY - s, s, 6, [4, 4, 0, 0])
  g.globalAlpha = 0.18
  g.fillStyle = '#000'
  g.fillRect(theme.lightSide < 0 ? x + s - 7 : x, footY - s + 6, 7, s - 6)
  g.globalAlpha = 1
}

function figure(g, theme, x, footY, squash) {
  const h = 34 * squash
  const w = 1 / squash
  g.fillStyle = '#000'
  g.globalAlpha = 0.22
  g.beginPath()
  g.ellipse(x, GROUND + 3, 15 * w, 3.5, 0, 0, 7)
  g.fill()
  g.globalAlpha = 1
  const shape = () => {
    g.beginPath()
    g.moveTo(x - 12 * w, footY)
    g.quadraticCurveTo(x - 9 * w, footY - h * 0.5, x - 4 * w, footY - h)
    g.lineTo(x + 4 * w, footY - h)
    g.quadraticCurveTo(x + 9 * w, footY - h * 0.5, x + 12 * w, footY)
    g.closePath()
    g.moveTo(x + 9.5 * w, footY - h - 6)
    g.arc(x, footY - h - 6, 9.5 * w, 0, 7)
  }
  g.save()
  shape()
  g.clip()
  g.fillStyle = theme.figure
  g.fillRect(x - 20, footY - h - 20, 40, h + 24)
  g.fillStyle = theme.figureShade
  g.fillRect(theme.lightSide < 0 ? x + 3 * w : x - 20, footY - h - 20, 17, h + 24)
  g.restore()
  g.fillStyle = theme.fg
  g.beginPath()
  g.arc(x - 3.2, footY - h - 6, 1.5, 0, 7)
  g.arc(x + 3.6, footY - h - 6, 1.5, 0, 7)
  g.fill()
}

function foreground(g, theme) {
  g.fillStyle = theme.fg
  g.save()
  g.translate(-10, 462)
  g.rotate(-0.07)
  rr(g, 0, 0, 190, 15, 3)
  g.beginPath()
  g.moveTo(190, 0)
  g.lineTo(214, 7.5)
  g.lineTo(190, 15)
  g.fill()
  g.restore()
  rr(g, 8, 398, 62, 62, 9)
  g.fillStyle = theme.groundDeep
  for (const [dx, dy] of [[18, 18], [44, 18], [31, 31], [18, 44], [44, 44]]) {
    g.beginPath()
    g.arc(8 + dx, 398 + dy, 4, 0, 7)
    g.fill()
  }
  g.fillStyle = theme.fg
  for (let i = 0; i < 5; i++) {
    g.beginPath()
    g.ellipse(590, 474 - i * 19, 58 - i * 9, 13, 0, 0, 7)
    g.fill()
  }
  g.beginPath()
  g.arc(590, 384, 9, 0, 7)
  g.fill()
}

function glow(g, x, y, r, color, strength) {
  const halo = g.createRadialGradient(x, y, r * 0.8, x, y, r * 3.2)
  halo.addColorStop(0, color)
  halo.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalAlpha = strength * 4
  g.fillStyle = halo
  g.beginPath()
  g.arc(x, y, r * 3.2, 0, 7)
  g.fill()
  g.globalAlpha = 1
}

const BACK = {
  lamp(g, th, drift) {
    g.save()
    g.translate(drift * 4, 0)
    g.fillStyle = th.far
    rr(g, 150, 70, 150, 230, 6)
    g.fillStyle = th.farLight
    g.globalAlpha = 0.5
    for (const [x, y] of [[162, 82], [230, 82], [162, 190], [230, 190]]) rr(g, x, y, 58, 98, 10)
    g.globalAlpha = 1
    g.restore()
    g.save()
    g.translate(drift * 9, 0)
    glow(g, 470, 168, 44, th.glow, 0.1)
    g.fillStyle = th.far
    rr(g, 380, 232, 190, 12, 6)
    rr(g, 464, 196, 12, 40, 3)
    g.fillStyle = th.glow
    g.beginPath()
    g.arc(470, 168, 36, 0, 7)
    g.fill()
    g.restore()
    g.save()
    g.translate(drift * 16, 0)
    stack(g, 566, GROUND + 2, [
      { w: 120, h: 62, c: th.mid[0], t: 'arch' },
      { w: 56, h: 52, c: th.mid[2] },
      { w: 74, h: 40, c: th.mid[1], t: 'tri' },
    ], th.glow, th.lightSide)
    books(g, 84, GROUND + 2, [
      { w: 120, h: 20, c: th.mid[0] },
      { w: 104, h: 16, c: th.mid[2], dx: 10 },
      { w: 112, h: 22, c: th.mid[1], dx: 2 },
    ])
    g.restore()
    bunting(g, 380, -10, 700, 110, 34, th.fg)
  },
  morning(g, th, drift) {
    g.save()
    g.translate(drift * 4, 0)
    glow(g, 190, 250, 96, th.farLight, 0.12)
    g.fillStyle = th.farLight
    g.beginPath()
    g.arc(190, 250, 88, 0, 7)
    g.fill()
    pillows(g, 330, 54, 150, 40, th.far)
    g.restore()
    g.save()
    g.translate(drift * 16, 0)
    stack(g, 96, GROUND + 2, [
      { w: 150, h: 70, c: th.mid[0], t: 'arch' },
      { w: 64, h: 34, c: th.mid[2] },
    ], th.farLight, th.lightSide)
    const top = stack(g, 540, GROUND + 2, [
      { w: 70, h: 78, c: th.mid[1] },
      { w: 54, h: 60, c: th.mid[0], t: 'round' },
      { w: 34, h: 40, c: th.mid[2] },
    ], th.farLight, th.lightSide)
    g.fillStyle = th.fg
    g.fillRect(539, top - 44, 2, 44)
    g.fillStyle = th.mid[1]
    g.beginPath()
    g.moveTo(541, top - 44)
    g.lineTo(572, top - 34)
    g.lineTo(541, top - 24)
    g.fill()
    g.restore()
    bunting(g, -40, 70, 300, -10, 30, th.fg)
  },
  blocks(g, th, drift) {
    g.save()
    g.translate(drift * 4, 0)
    g.fillStyle = th.far
    for (const [x, w, h] of [[60, 240, 210], [250, 300, 270], [470, 260, 190]]) {
      g.beginPath()
      g.moveTo(x - w / 2, GROUND)
      g.lineTo(x, GROUND - h)
      g.lineTo(x + w / 2, GROUND)
      g.fill()
    }
    g.fillStyle = th.farLight
    g.beginPath()
    g.moveTo(250, GROUND - 270)
    g.lineTo(250 + 42, GROUND - 194)
    g.lineTo(250 - 42, GROUND - 194)
    g.fill()
    g.restore()
    g.save()
    g.translate(drift * 16, 0)
    stack(g, 100, GROUND + 2, [
      { w: 96, h: 96, c: th.mid[0] },
      { w: 96, h: 46, c: th.mid[1], t: 'arch' },
      { w: 60, h: 44, c: th.mid[2], t: 'tri' },
    ], th.glow, th.lightSide)
    stack(g, 548, GROUND + 2, [
      { w: 84, h: 60, c: th.mid[2] },
      { w: 60, h: 84, c: th.mid[0], t: 'round' },
    ], th.glow, th.lightSide)
    g.restore()
  },
  cave(g, th, drift) {
    g.save()
    g.translate(drift * 4, 0)
    g.fillStyle = th.glow
    g.globalAlpha = 0.16
    g.beginPath()
    g.moveTo(96, 352)
    g.lineTo(520, 40)
    g.lineTo(700, 250)
    g.fill()
    g.globalAlpha = 0.14
    g.beginPath()
    g.moveTo(96, 352)
    g.lineTo(600, 90)
    g.lineTo(700, 200)
    g.fill()
    g.globalAlpha = 1
    pillows(g, 338, 46, 170, 90, th.far)
    g.restore()
    g.save()
    g.translate(drift * 9, 0)
    g.fillStyle = th.far
    g.beginPath()
    g.moveTo(-60, -10)
    for (let x = -60; x <= W + 60; x += 8) g.lineTo(x, 46 + 34 * Math.abs(Math.sin(x / 105)))
    g.lineTo(W + 60, -10)
    g.fill()
    g.restore()
    g.save()
    g.translate(drift * 16, 0)
    g.fillStyle = th.mid[1]
    g.save()
    g.translate(60, GROUND - 6)
    g.rotate(-0.62)
    rr(g, 0, -11, 64, 22, 5)
    rr(g, 58, -16, 20, 32, 4)
    g.restore()
    books(g, 470, GROUND + 2, [
      { w: 130, h: 22, c: th.mid[0] },
      { w: 110, h: 18, c: th.mid[2], dx: 12 },
      { w: 122, h: 20, c: th.mid[1], dx: 4 },
      { w: 96, h: 16, c: th.mid[0], dx: 18 },
    ])
    g.restore()
    g.fillStyle = th.fg
    g.beginPath()
    g.moveTo(-60, -10)
    for (let x = -60; x <= W + 60; x += 8) g.lineTo(x, 8 + 26 * Math.abs(Math.sin(x / 150 + 1)))
    g.lineTo(W + 60, -10)
    g.fill()
  },
}

function vignette(g) {
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.86)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,0.42)')
  g.fillStyle = v
  g.fillRect(0, 0, W, H)
}

function scene(g, theme, sky, t) {
  const drift = Math.sin(t * 0.25)
  g.drawImage(sky, -40 + drift * 2, 0)
  BACK[theme.id](g, theme, drift)
  g.save()
  g.translate(drift * 22, 0)
  ground(g, theme, t)
  step(g, theme, 400, 96, 64)
  crate(g, theme, 322, GROUND + 3, 44)
  pot(g, theme, 448, GROUND - 60)
  const phase = (t * 1.7) % 1
  const air = Math.sin(Math.min(phase / 0.7, 1) * Math.PI)
  const squash = phase > 0.7 ? 1 - 0.28 * Math.sin(((phase - 0.7) / 0.3) * Math.PI) : 1 + 0.16 * air
  figure(g, theme, 240, GROUND + 3 - air * 26, squash)
  g.restore()
  g.save()
  g.translate(drift * 34, 0)
  foreground(g, theme)
  g.restore()
  vignette(g)
}

function edgePath(g, t, split) {
  const r = rng(7)
  const tongues = Array.from({ length: 4 }, () => ({ y: 40 + r() * (H - 80), len: 40 + r() * 70, w: 26 + r() * 22, dir: r() > 0.3 ? -1 : 1 }))
  const xAt = (y) => {
    let x = split + Math.sin(y / 41 + t * 0.5) * 9 + Math.sin(y / 17 + t * 0.8) * 4
    for (const k of tongues) {
      const d = (y - k.y) / k.w
      x += k.dir * k.len * Math.exp(-d * d) * (0.85 + 0.15 * Math.sin(t * 0.7 + k.y))
    }
    return x
  }
  g.beginPath()
  g.moveTo(xAt(-10), -10)
  for (let y = -10; y <= H + 10; y += 4) g.lineTo(xAt(y), y)
  g.lineTo(W + 10, H + 10)
  g.lineTo(W + 10, -10)
  g.closePath()
  for (const [dx, y, rad] of [[-52, 96, 9], [-78, 250, 6], [-38, 330, 11], [-96, 180, 4], [-60, 420, 7]]) {
    g.moveTo(split + dx + rad, y)
    g.arc(split + dx, y + Math.sin(t + y) * 2, rad, 0, 7)
  }
}

function card(theme, index) {
  const wrap = document.createElement('section')
  const head = document.createElement('h2')
  head.textContent = theme.name
  const note = document.createElement('p')
  note.textContent = theme.note
  const screen = document.createElement('div')
  screen.className = 'screen'
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const lines = document.createElement('div')
  lines.className = 'lines'
  screen.append(canvas, lines)
  const swatches = document.createElement('div')
  swatches.className = 'swatches'
  for (const c of [theme.sky, theme.far, theme.ground, theme.cap, ...theme.mid, theme.accent1, theme.accent2, theme.figure, theme.fg]) {
    const s = document.createElement('i')
    s.style.background = c
    swatches.append(s)
  }
  wrap.append(head, note, screen, swatches)

  const g = canvas.getContext('2d')
  const colour = document.createElement('canvas')
  colour.width = W
  colour.height = H
  const cg = colour.getContext('2d')
  const sky = makeSky(theme, 11 + index * 7)
  return {
    el: wrap,
    draw(t, mode) {
      cg.setTransform(1, 0, 0, 1, 0, 0)
      scene(cg, theme, sky, t)
      if (mode === 'colour') {
        g.drawImage(colour, 0, 0)
        return
      }
      g.filter = 'grayscale(1) contrast(0.82) brightness(0.96)'
      g.drawImage(colour, 0, 0)
      g.filter = 'none'
      g.fillStyle = 'rgba(110,128,160,0.2)'
      g.fillRect(0, 0, W, H)
      if (mode === 'grey') return
      g.save()
      edgePath(g, t, W * 0.27)
      g.clip()
      g.drawImage(colour, 0, 0)
      g.restore()
    },
  }
}

const grid = document.getElementById('grid')
const cards = THEMES.map(card)
for (const c of cards) grid.append(c.el)

let mode = new URLSearchParams(window.location.search).get('mode') || 'split'
for (const b of document.querySelectorAll('[data-mode]')) {
  b.classList.toggle('on', b.dataset.mode === mode)
  b.addEventListener('click', () => {
    mode = b.dataset.mode
    for (const o of document.querySelectorAll('[data-mode]')) o.classList.toggle('on', o === b)
  })
}
document.getElementById('crt').addEventListener('change', (e) => document.body.classList.toggle('crt', e.target.checked))

const still = new URLSearchParams(window.location.search).has('still')
const loop = (now) => {
  const t = still ? 0.35 : now / 1000
  for (const c of cards) c.draw(t, mode)
  if (!still) requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
