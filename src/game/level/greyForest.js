const G = 32
const FLOOR = 12 * G
const DEPTH = 4
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })
const ground = (from, to) => cell(from, 12, to - from, DEPTH)
const ledge = (from, to, steps = 1) => cell(from, 12 - 2 * steps, to - from, 2 * steps)

const WIDTH = 141
const SPAWN = 6.5 * G
const PLANKS = 22
const GAP = { from: 68, to: 75 }
const DOOR = cell(132, 10, 2, 2)
const HUT_ZONE = 126 * G
const CLOUD_HINT = 65 * G
const CLOUD_TEXT = 'The gap is too wide.\nPress V and move the clouds.'

const flower = (id, x) => ({ id, x, y: FLOOR - G })
const plank = (id, cx, tall) => ({ id, kind: 'plank', x: cx * G, y: FLOOR - tall * G, w: G, h: tall * G, pushable: false })
const cloud = (id, cx, cy) => ({ id, kind: 'cloud', x: cx * G, y: cy * G, w: 3 * G, h: 24, movable: true })

const owlAt = (x, y) => ({ x: x * G, y: y * G })
const HOVER = owlAt(11, 4.5)
const PERCH = owlAt(13, 5.5)
const NUDGE = { after: 12, every: 20, bubble: { who: 'owl', text: "You're still missing colour in your world. How does it feel?", for: 4 } }
const PAINT_HINT = { who: 'hint', text: 'Out of energy. Paint the flowers.', for: 8 }

export const greyForest = {
  id: 'grey-forest',
  name: 'The Grey Forest',
  width: WIDTH * G,
  height: 486,
  spawn: { x: SPAWN, y: FLOOR - 30 },
  solids: [
    ground(0, 52),
    ground(54, GAP.from),
    ground(GAP.to, 93),
    ground(95, 120),
    ground(122, WIDTH),
    ledge(33, 37),
    ledge(42, 48),
    ledge(45, 48, 2),
    ledge(59, 63),
    ledge(81, 84),
    ledge(84, 88, 2),
    ledge(101, 105),
    ledge(110, 115),
  ],
  bodies: [
    plank('plankA', PLANKS, 3),
    plank('plankB', PLANKS + 1, 4),
    plank('plankC', PLANKS + 2, 3),
    cloud('cloudA', GAP.from - 1, 5),
    cloud('cloudB', GAP.from + 4, 3),
  ],
  flowers: [
    flower('flowerA', 64),
    flower('flowerB', 112),
    flower('flowerC', 160),
    flower('flowerD', 272),
    flower('flowerE', 320),
    flower('flowerF', 368),
    flower('flowerG', 464),
    flower('flowerH', 512),
    flower('flowerI', 560),
  ],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  night: { from: 34 * G, to: 122 * G },
  door: DOOR,
  perch: { x: PERCH.x - 16, y: PERCH.y + 72, w: 96 },
  tree: { x: 137 * G, y: FLOOR },
  lost: [],
  beats: [
    {
      id: 'meadow',
      at: 0,
      until: 12,
      script: [
        { t: 0, lock: true, mood: 'happy' },
        { t: 1.5, owl: { path: [{ t: 0, ...owlAt(19, -3) }, { t: 2, ...HOVER }], mood: 'smug' } },
        { t: 4, bubble: { who: 'owl', text: 'Colour is wasted on you lot.', for: 3.5 } },
        { t: 5.5, owl: { vacuum: true }, drain: { for: 4 }, shake: { for: 4, strength: 3 } },
        { t: 9.5, owl: { vacuum: false } },
        { t: 10, owl: { path: [{ t: 0, ...HOVER }, { t: 1.2, ...PERCH }], mood: 'smug' } },
      ],
    },
    {
      id: 'sad',
      at: 12,
      until: 20,
      script: [
        { t: 0, mood: 'sad' },
        { t: 0.6, camera: { zoom: 1.3, for: 5.2 } },
        { t: 1.6, bubble: { who: 'player', text: "I don't know what to do...", for: 3.8 } },
        { t: 6.6, palette: true, sign: { x: SPAWN - 4, y: FLOOR - 4 * G, key: 'V' } },
      ],
    },
    {
      id: 'energy',
      at: 20,
      until: 30,
      done: { energy: 0.5 },
      script: [{ t: 0, creative: { zoom: 1.2 }, bubble: PAINT_HINT, idle: NUDGE }],
    },
    {
      id: 'energy',
      at: 30,
      until: 36,
      done: { energy: 0.85 },
      script: [{ t: 0, owl: { mood: 'angry' } }],
    },
    {
      id: 'energy',
      at: 36,
      until: 40,
      done: { energy: 1, after: 0.6 },
      script: [{ t: 0, owl: { mood: 'scared' } }],
    },
    {
      id: 'energy',
      at: 40,
      until: 43,
      script: [
        { t: 0, idle: null, bubble: { who: 'owl', text: "Ugh. Colour. I'm out.", for: 2.2 } },
        { t: 0.9, owl: { path: [{ t: 0, ...PERCH }, { t: 1.6, ...owlAt(22, -4) }] } },
      ],
    },
    {
      id: 'planks',
      at: 43,
      until: 63,
      done: { clear: cell(PLANKS, 4, 3, 8), after: 0.8 },
      script: [
        { t: 0, lock: true, creative: false, mood: 'neutral', sign: null, gate: (PLANKS - 1) * G },
        { t: 0, camera: { x: 6 * G, y: 0, for: 4.6 } },
        { t: 0.2, owl: { path: [{ t: 0, ...owlAt(29, -3) }, { t: 1.1, ...owlAt(23.5, 2) }], mood: 'angry' } },
        { t: 1.3, bubble: { who: 'owl', text: 'Painting again? Not on my watch.', for: 2.8 } },
        { t: 2.2, throw: { ids: ['plankA', 'plankB', 'plankC'] } },
        { t: 4.2, owl: { path: [{ t: 0, ...owlAt(23.5, 2) }, { t: 1.2, ...owlAt(33, -4) }] } },
        { t: 4.6, lock: false, creative: true, gate: (PLANKS + 4) * G, sign: { x: (PLANKS - 2) * G, y: FLOOR - 4 * G, key: 'V' } },
        { t: 4.6, drawing: { x: (PLANKS - 3) * G, y: 2 * G, w: 9 * G, h: 6 * G } },
        { t: 4.8, bubble: { who: 'hint', text: 'Too heavy? Draw a crane.' } },
        { t: 5.6, owl: null },
      ],
    },
    {
      id: 'run',
      at: 63,
      until: 81,
      done: { reach: CLOUD_HINT },
      script: [{ t: 0, gate: null, drawing: null, owl: null, sign: null, mood: 'happy' }],
    },
    {
      id: 'run',
      at: 81,
      until: 103,
      done: { reach: HUT_ZONE },
      script: [{ t: 0, sign: { x: (GAP.from - 2) * G, y: FLOOR - 4 * G, key: 'V' }, hint: { text: CLOUD_TEXT, until: 'creative' } }],
    },
    {
      id: 'hut',
      at: 103,
      until: 107,
      done: { enter: true },
      script: [{ t: 0, sign: { x: DOOR.x + DOOR.w / 2 - 12, y: DOOR.y - 2 * G, key: 'UP' } }],
    },
    {
      id: 'hut',
      at: 107,
      until: 113,
      script: [
        { t: 0, lock: true, creative: false, sign: null, palette: false, mood: 'neutral', dark: { to: 1, for: 1.6 } },
        { t: 1.8, bubble: { who: 'player', text: 'Zzz', for: 3.6 } },
      ],
    },
  ],
}
