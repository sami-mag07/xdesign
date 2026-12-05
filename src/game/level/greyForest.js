const G = 32
const FLOOR = 12 * G
const DEPTH = 4
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })
const ground = (from, to) => cell(from, 12, to - from, DEPTH)
const ledge = (from, to, steps = 1) => cell(from, 12 - 2 * steps, to - from, 2 * steps)

const WIDTH = 114
const SPAWN = 6.5 * G
const PLANKS = 25
const GAP = { from: 60, to: 73 }
const WALL = { from: 79, to: 83 }
const LOGS = 86
const DOOR = cell(108, 10, 2, 2)
const HUT_ZONE = 104 * G
const CLOUD_HINT = 57 * G
const CRANE_BOX = (cx) => ({ x: cx * G - 200, y: FLOOR - 220, w: 200, h: 220, rest: { x: (cx + 4) * G, y: FLOOR } })
const CLOUD_BOX = { x: (GAP.from - 1) * G, y: 5 * G, w: (GAP.to - GAP.from + 2) * G, h: 8 * G, becomes: 'cloud', max: 3 }
const STEP_BOX = { x: (WALL.from - 6) * G, y: 5 * G, w: 6 * G, h: 7 * G, becomes: 'cloud', max: 3 }

const flower = (id, x) => ({ id, x, y: FLOOR - G })
const plank = (id, cx, tall) => ({ id, kind: 'plank', x: cx * G, y: FLOOR - tall * G, w: G, h: tall * G, pushable: false })

const owlAt = (x, y) => ({ x: x * G, y: y * G })
const HOVER = owlAt(11, 4.5)
const PERCH = owlAt(13, 5.5)
const NUDGE = { after: 12, every: 20, bubble: { who: 'owl', text: "You're still missing colour in your world. How does it feel?", for: 4.2 } }
const PAINT_HINT = { text: 'Out of energy.\nPaint the flowers.', until: 'creative' }

export const greyForest = {
  id: 'grey-forest',
  name: 'The Grey Forest',
  width: WIDTH * G,
  height: 486,
  spawn: { x: SPAWN, y: FLOOR - 30 },
  solids: [
    ground(0, 52),
    ground(54, GAP.from),
    ground(GAP.to, 95),
    ground(97, WIDTH),
    ledge(33, 37),
    ledge(42, 48),
    ledge(45, 48, 2),
    ledge(56, 59),
    ledge(WALL.from, WALL.to, 2),
    ledge(100, 104),
  ],
  bodies: [
    plank('plankA', PLANKS, 3),
    plank('plankB', PLANKS + 1, 4),
    plank('plankC', PLANKS + 2, 3),
    plank('logA', LOGS, 3),
    plank('logB', LOGS + 1, 4),
    plank('logC', LOGS + 2, 3),
  ],
  flowers: [
    flower('flowerA', 64),
    flower('flowerB', 160),
    flower('flowerC', 320),
    flower('flowerD', 464),
    flower('flowerE', 560),
  ],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  night: { from: 34 * G, to: 100 * G },
  door: DOOR,
  perch: { x: PERCH.x - 16, y: PERCH.y + 72, w: 96 },
  tree: { x: 111 * G, y: FLOOR },
  lost: [],
  beats: [
    {
      id: 'meadow',
      at: 0,
      until: 12,
      script: [
        { t: 0, lock: true, mood: 'happy' },
        { t: 1.5, owl: { path: [{ t: 0, ...owlAt(19, -3) }, { t: 2, ...HOVER }], mood: 'smug' } },
        { t: 4, bubble: { who: 'owl', text: 'Colour is wasted on you lot.', for: 2.7 } },
        { t: 5.5, owl: { vacuum: true }, drain: { for: 4 }, shake: { for: 4, strength: 3 } },
        { t: 9.5, owl: { vacuum: false } },
        { t: 10, owl: { path: [{ t: 0, ...HOVER }, { t: 1.2, ...PERCH }], mood: 'smug' } },
      ],
    },
    {
      id: 'sad',
      at: 12,
      until: 17,
      script: [
        { t: 0, mood: 'sad' },
        { t: 0.6, camera: { zoom: 1.5, for: 3.4 } },
        { t: 1.6, bubble: { who: 'player', text: "I don't know what to do...", for: 1.8 } },
        { t: 4.2, palette: true },
      ],
    },
    {
      id: 'energy',
      at: 20,
      until: 30,
      done: { energy: 0.5 },
      script: [{ t: 0, creative: { zoom: 1 }, hint: PAINT_HINT, idle: NUDGE, sign: { x: SPAWN - 4, y: FLOOR - 4 * G, key: 'V' } }],
    },
    {
      id: 'energy',
      at: 30,
      until: 36,
      done: { energy: 0.75 },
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
        { t: 0, idle: null, bubble: { who: 'owl', text: "Ugh. Colour. I'm out.", for: 2.6 } },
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
        { t: 0, camera: { look: { x: (PLANKS + 1.5) * G, y: 6 * G }, zoom: 1, for: 5.2 } },
        { t: 0.2, owl: { path: [{ t: 0, ...owlAt(PLANKS + 7, -3) }, { t: 1.1, ...owlAt(PLANKS + 1.5, 2) }], mood: 'angry' } },
        { t: 1.3, bubble: { who: 'owl', text: 'Painting again? Not on my watch.', for: 3.8 } },
        { t: 1.4, lock: false },
        { t: 3, throw: { ids: ['plankA', 'plankB', 'plankC'] } },
        { t: 5, owl: { path: [{ t: 0, ...owlAt(PLANKS + 1.5, 2) }, { t: 1.2, ...owlAt(PLANKS + 11, -4) }] } },
        { t: 5.2, creative: true, gate: (PLANKS + 4) * G, sign: { x: (PLANKS - 3) * G, y: FLOOR - 4 * G, key: 'V' } },
        { t: 5.2, drawing: CRANE_BOX(PLANKS) },
        { t: 5.2, hint: { text: 'Too heavy? Draw a crane.', until: 'creative' } },
        { t: 6.4, owl: null },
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
      until: 101,
      done: { reach: GAP.to * G + 8 },
      script: [
        { t: 0, lock: true, drawing: CLOUD_BOX, sign: { x: (GAP.from - 2) * G, y: FLOOR - 4 * G, key: 'V' } },
        { t: 0, camera: { look: { x: (GAP.to - 2) * G, y: FLOOR - 3 * G }, zoom: 1, for: 3 } },
        { t: 1.4, lock: false },
        { t: 3.1, camera: { zoom: 1 } },
        { t: 0, bubble: { who: 'player', text: 'Imagine a cloud could carry me...', for: 2.4 } },
        { t: 0, hint: { text: 'Press V and draw a cloud.', until: 'creative' } },
      ],
    },
    {
      id: 'run',
      at: 101,
      until: 104,
      done: { reach: (WALL.from - 5) * G },
      script: [{ t: 0, sign: null, camera: null }],
    },
    {
      id: 'run',
      at: 104,
      until: 124,
      done: { reach: WALL.from * G + 24 },
      script: [
        { t: 0, drawing: STEP_BOX, sign: { x: (WALL.from - 3) * G, y: FLOOR - 4 * G, key: 'V' } },
        { t: 0, camera: { look: { x: (WALL.from + 1) * G, y: FLOOR - 5 * G }, zoom: 1, for: 1.8 } },
        { t: 1.9, camera: { zoom: 1 } },
        { t: 0, hint: { text: 'Too high to jump.\nPress V and draw a step.', until: 'creative' } },
      ],
    },
    {
      id: 'run',
      at: 124,
      until: 127.4,
      script: [
        { t: 0, sign: null, drawing: null, gate: (LOGS - 1) * G },
        { t: 0, camera: { look: { x: (LOGS + 1.5) * G, y: FLOOR - 4 * G }, for: 3.2 } },
        { t: 0, owl: { path: [{ t: 0, ...owlAt(LOGS + 10, -3) }, { t: 0.9, ...owlAt(LOGS + 1.5, 2) }], mood: 'angry' } },
        { t: 1, throw: { ids: ['logA', 'logB', 'logC'] } },
        { t: 2.2, owl: { path: [{ t: 0, ...owlAt(LOGS + 1.5, 2) }, { t: 1, ...owlAt(LOGS + 11, -4) }] } },
        { t: 3.3, owl: null },
      ],
    },
    {
      id: 'run',
      at: 127,
      until: 147,
      done: { clear: cell(LOGS, 4, 3, 8), after: 0.5 },
      script: [
        { t: 0, drawing: CRANE_BOX(LOGS), gate: (LOGS + 4) * G, sign: { x: (LOGS - 3) * G, y: FLOOR - 4 * G, key: 'V' } },
        { t: 0, hint: { text: 'More logs.\nPress V and draw a crane.', until: 'creative' } },
      ],
    },
    {
      id: 'run',
      at: 147,
      until: 157,
      done: { reach: HUT_ZONE },
      script: [{ t: 0, drawing: null, gate: null, sign: null }],
    },
    {
      id: 'hut',
      at: 157,
      until: 161,
      done: { enter: true },
      script: [
        { t: 0, emit: { type: 'door', id: 'open', x: DOOR.x + DOOR.w / 2, y: DOOR.y + DOOR.h / 2 } },
        { t: 0, camera: { zoom: 1.4 } },
        { t: 0, hint: 'Press Up to go inside.', sign: { x: DOOR.x + DOOR.w / 2 - 12, y: DOOR.y - 2 * G, key: 'UP' } },
      ],
    },
    {
      id: 'hut',
      at: 161,
      until: 168,
      script: [
        { t: 0, lock: true, creative: false, sign: null, palette: false, mood: 'neutral' },
        { t: 0.5, emit: { type: 'door', id: 'closed', x: DOOR.x + DOOR.w / 2, y: DOOR.y + DOOR.h / 2 } },
        { t: 1.3, emit: { type: 'lights', id: 'out', x: DOOR.x + DOOR.w / 2, y: DOOR.y } },
        { t: 2.2, dark: { to: 1, for: 1.6 } },
        { t: 3.2, bubble: { who: 'player', text: 'Zzz', for: 2.8 } },
        { t: 6.5, next: true },
      ],
    },
  ],
}
