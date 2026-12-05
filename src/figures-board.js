import { drawCharacter } from './game/art/index.js'

const INK = '#0e2834'
const C = {
  lovabelle: { main: '#f0826c', light: '#f9c2b0' },
  fig: { main: '#5ca8e8', light: '#a9d4f6' },
  schnatti: { main: '#8fd8f6', light: '#d3f0fb' },
  dock: { main: '#faf0d8', light: '#ffffff' },
}
const MUSTARD = '#f0ba30'
const CORAL = '#f06254'
const MINT = '#96ccbe'
const PETROL = '#186a70'
const PINK = '#f692b0'

function shape(g, color, path, shade = true) {
  g.fillStyle = color
  g.beginPath()
  path(g)
  g.fill()
  if (!shade) return
  g.save()
  g.beginPath()
  path(g)
  g.clip()
  g.fillStyle = 'rgba(14,40,52,0.13)'
  g.fillRect(9, -140, 80, 160)
  g.restore()
}

const oval = (x, y, rx, ry, rot = 0) => (g) => g.ellipse(x, y, rx, ry, rot, 0, 7)
const box = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r)
const poly = (...pts) => (g) => pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))

function face(g, x, y, s = 1) {
  g.fillStyle = INK
  g.beginPath()
  g.arc(x - 6 * s, y, 2.6 * s, 0, 7)
  g.arc(x + 6 * s, y, 2.6 * s, 0, 7)
  g.fill()
  g.strokeStyle = INK
  g.lineWidth = 2.2 * s
  g.lineCap = 'round'
  g.beginPath()
  g.arc(x, y + 5 * s, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI)
  g.stroke()
}

function feet(g, color, spread = 12) {
  shape(g, color, oval(-spread, -3, 8, 5), false)
  shape(g, color, oval(spread, -3, 8, 5), false)
}

function pawn(g, color) {
  shape(g, color, (c) => {
    c.moveTo(-26, 0)
    c.quadraticCurveTo(-20, -40, -9, -66)
    c.lineTo(9, -66)
    c.quadraticCurveTo(20, -40, 26, 0)
    c.closePath()
  })
  shape(g, color, oval(0, -80, 21, 21))
}

const SETS = [
  {
    name: 'Waldtiere',
    note: 'vier Tiere, die im Wald der Eule begegnen',
    draw: {
      lovabelle(g, c) {
        shape(g, c.main, oval(-10, -112, 7, 24, -0.12))
        shape(g, c.main, oval(11, -108, 7, 22, 0.35))
        shape(g, c.main, oval(0, -32, 27, 32))
        shape(g, c.light, oval(0, -24, 15, 19), false)
        shape(g, c.main, oval(0, -72, 24, 23))
        feet(g, c.main)
        face(g, 0, -72)
      },
      fig(g, c) {
        const tips = [CORAL, MUSTARD, MINT, PINK, MUSTARD]
        tips.forEach((t, i) => {
          const x = -30 + i * 13
          shape(g, t, poly([x - 9, -44], [x - 3, -78 + Math.abs(i - 2) * 6], [x + 7, -46]), false)
        })
        shape(g, c.main, oval(0, -30, 38, 30))
        shape(g, c.light, oval(22, -24, 18, 16), false)
        shape(g, INK, oval(39, -26, 4, 3.5), false)
        feet(g, c.main, 16)
        face(g, 18, -34)
      },
      schnatti(g, c) {
        shape(g, MUSTARD, poly([-6, -6], [-6, 4], [-2, 4], [-2, -6]), false)
        shape(g, MUSTARD, poly([8, -6], [8, 4], [12, 4], [12, -6]), false)
        shape(g, c.main, poly([-30, -40], [-52, -28], [-34, -22]))
        shape(g, c.main, oval(0, -42, 33, 34))
        shape(g, c.light, oval(-4, -32, 20, 20), false)
        shape(g, MUSTARD, poly([28, -56], [50, -48], [28, -40]), false)
        shape(g, c.main, poly([-6, -74], [0, -94], [8, -74]))
        g.fillStyle = INK
        g.beginPath()
        g.arc(12, -54, 2.8, 0, 7)
        g.arc(24, -54, 2.8, 0, 7)
        g.fill()
      },
      dock(g, c) {
        shape(g, c.main, oval(-17, -100, 9, 9))
        shape(g, c.main, oval(17, -100, 9, 9))
        shape(g, c.main, box(-27, -62, 54, 62, 22))
        shape(g, c.main, oval(0, -78, 27, 25))
        shape(g, '#efe0bb', oval(0, -70, 13, 10), false)
        shape(g, INK, oval(0, -75, 4, 3), false)
        feet(g, c.main, 14)
        face(g, 0, -80, 1)
      },
    },
  },
  {
    name: 'Malzeug',
    note: 'Werkzeuge aus dem Malkasten werden lebendig',
    draw: {
      lovabelle(g, c) {
        shape(g, c.main, oval(0, -104, 12, 9))
        shape(g, MUSTARD, box(-10, -96, 20, 14, 3))
        shape(g, c.main, poly([-18, -84], [18, -84], [24, -14], [-24, -14]))
        shape(g, c.light, box(-19, -52, 38, 20, 3), false)
        shape(g, '#d9d3c6', box(-27, -14, 54, 14, 3))
        face(g, 0, -66)
      },
      fig(g, c) {
        shape(g, CORAL, (k) => {
          k.moveTo(-16, -78)
          k.quadraticCurveTo(-18, -112, 0, -120)
          k.quadraticCurveTo(18, -112, 16, -78)
          k.closePath()
        })
        shape(g, '#c9c2b2', box(-17, -84, 34, 16, 3))
        shape(g, c.main, box(-14, -70, 28, 70, [4, 4, 12, 12]))
        face(g, 0, -42)
      },
      schnatti(g, c) {
        shape(g, '#f3e4c2', poly([-18, -82], [0, -112], [18, -82]))
        shape(g, INK, poly([-6, -102], [0, -112], [6, -102]), false)
        shape(g, c.main, box(-18, -84, 36, 66, 3))
        shape(g, '#c9c2b2', box(-18, -22, 36, 8, 0))
        shape(g, PINK, box(-18, -16, 36, 16, [0, 0, 8, 8]))
        face(g, 0, -56)
      },
      dock(g, c) {
        shape(g, PETROL, box(-12, -92, 24, 18, 4))
        shape(g, c.main, box(-10, -76, 20, 14, 2))
        shape(g, c.main, box(-30, -64, 60, 64, 12))
        shape(g, MINT, box(-30, -26, 60, 14, 0), false)
        face(g, 0, -44)
      },
    },
  },
  {
    name: 'Spielfiguren',
    note: 'vier Holzfiguren mit je einem Merkmal',
    draw: {
      lovabelle(g, c) {
        pawn(g, c.main)
        shape(g, '#ffffff', oval(-10, -104, 11, 9), false)
        shape(g, '#ffffff', oval(4, -108, 13, 11), false)
        shape(g, '#ffffff', oval(16, -103, 9, 8), false)
        face(g, 0, -80)
      },
      fig(g, c) {
        pawn(g, c.main)
        shape(g, CORAL, oval(-11, -22, 7, 6), false)
        shape(g, MUSTARD, oval(9, -40, 6, 5), false)
        shape(g, MINT, oval(-3, -52, 4, 4), false)
        shape(g, MUSTARD, poly([-5, -99], [0, -116], [6, -99]), false)
        face(g, 0, -80)
      },
      schnatti(g, c) {
        pawn(g, c.main)
        shape(g, MUSTARD, box(-14, -68, 28, 9, 4), false)
        shape(g, MUSTARD, poly([8, -62], [22, -40], [12, -38], [4, -60]), false)
        face(g, 0, -80)
      },
      dock(g, c) {
        pawn(g, c.main)
        shape(g, PETROL, (k) => {
          k.moveTo(-22, -90)
          k.quadraticCurveTo(-20, -112, 0, -112)
          k.quadraticCurveTo(20, -112, 22, -90)
          k.closePath()
        })
        shape(g, PETROL, oval(0, -113, 5, 5), false)
        face(g, 0, -78)
      },
    },
  },
  {
    name: 'Waldwesen',
    note: 'kleine Wesen aus Wolke, Samen, Blüte und Pilz',
    draw: {
      lovabelle(g, c) {
        feet(g, c.main, 14)
        shape(g, c.main, oval(-22, -34, 20, 20))
        shape(g, c.main, oval(22, -36, 20, 20))
        shape(g, c.main, oval(0, -52, 26, 26))
        shape(g, c.main, box(-34, -40, 68, 34, 16))
        face(g, 0, -42)
      },
      fig(g, c) {
        shape(g, MINT, oval(-13, -94, 14, 7, -0.7), false)
        shape(g, MUSTARD, oval(13, -96, 14, 7, 0.7), false)
        shape(g, c.main, (k) => {
          k.moveTo(0, -92)
          k.quadraticCurveTo(34, -52, 28, -24)
          k.quadraticCurveTo(20, 0, 0, 0)
          k.quadraticCurveTo(-20, 0, -28, -24)
          k.quadraticCurveTo(-34, -52, 0, -92)
        })
        shape(g, CORAL, oval(-12, -16, 6, 5), false)
        face(g, 0, -40)
      },
      schnatti(g, c) {
        shape(g, '#54b868', oval(-14, -6, 13, 6, 0.4), false)
        shape(g, '#54b868', oval(14, -6, 13, 6, -0.4), false)
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          shape(g, c.main, oval(Math.cos(a) * 26, -56 + Math.sin(a) * 26, 14, 14), false)
        }
        shape(g, '#fff6dc', oval(0, -56, 22, 22))
        face(g, 0, -58)
      },
      dock(g, c) {
        shape(g, c.main, box(-17, -52, 34, 52, 12))
        shape(g, PETROL, (k) => {
          k.moveTo(-40, -50)
          k.quadraticCurveTo(-36, -102, 0, -102)
          k.quadraticCurveTo(36, -102, 40, -50)
          k.closePath()
        })
        shape(g, c.main, oval(-16, -72, 6, 5), false)
        shape(g, c.main, oval(12, -84, 5, 4), false)
        shape(g, c.main, oval(22, -62, 4, 4), false)
        face(g, 0, -28)
      },
    },
  },
]

const IDS = ['lovabelle', 'fig', 'schnatti', 'dock']
const NAMES = { lovabelle: 'Lovabelle', fig: 'Fig', schnatti: 'Schnatti', dock: 'Dock' }
const W = 150
const H = 170

function cell(draw) {
  const wrap = document.createElement('div')
  wrap.className = 'cell'
  for (const [bg, scale] of [['#429e92', 1], ['#54b868', 0.45]]) {
    const c = document.createElement('canvas')
    c.width = W * scale * 2
    c.height = H * scale * 2
    c.style.width = `${W * scale}px`
    c.style.height = `${H * scale}px`
    c.style.background = bg
    const g = c.getContext('2d')
    g.scale(scale * 2, scale * 2)
    g.fillStyle = 'rgba(14,40,52,0.22)'
    g.beginPath()
    g.ellipse(W / 2, H - 22, 34, 6, 0, 0, 7)
    g.fill()
    g.translate(W / 2, H - 24)
    draw(g)
    wrap.append(c)
  }
  return wrap
}

const board = document.getElementById('board')
const head = document.createElement('div')
head.className = 'row head'
head.innerHTML = '<div class="label"></div>' + IDS.map((id) => `<div class="col">${NAMES[id]}</div>`).join('')
board.append(head)

SETS.forEach((set, i) => {
  const row = document.createElement('div')
  row.className = 'row'
  const label = document.createElement('div')
  label.className = 'label'
  label.innerHTML = `<b>${String.fromCharCode(65 + i)}  ${set.name}</b><span>${set.note}</span>`
  row.append(label)
  for (const id of IDS) row.append(cell((g) => set.draw[id](g, C[id])))
  board.append(row)
})

const now = document.createElement('div')
now.className = 'row'
now.innerHTML = '<div class="label"><b>Jetzt im Spiel</b><span>zum Vergleich</span></div>'
for (const id of IDS) now.append(cell((g) => drawCharacter(g, id, 0, 0, 2.1, 'happy')))
board.append(now)
