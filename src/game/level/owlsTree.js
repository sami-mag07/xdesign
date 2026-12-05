const G = 32
const COLUMNS = 40
const ROWS = 34
const GROUND = 30 * G
const RISE = 2 * G
const TOP = GROUND - 9 * RISE
const BRANCH = 4
const TRUNK = 21.5
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })
const branch = (cx, k, cw = BRANCH) => ({ x: cx * G, y: GROUND - k * RISE, w: cw * G, h: 16, oneWay: true })

const bud = (id, cx, k) => {
  const grows = branch(cx, k)
  const middle = cx + BRANCH / 2
  const inner = middle < TRUNK - 1 ? grows.x + grows.w - G : middle > TRUNK + 1 ? grows.x : grows.x + grows.w / 2 - G / 2
  return { id, x: inner, y: grows.y + G, branch: { x: grows.x, y: grows.y, w: grows.w } }
}

const DOOR = cell(3, 28, 2, 2)
const OWL = { x: 32 * G, y: TOP - 72 }
const VACUUM = { x: OWL.x - 8, y: TOP - G }
const GATE = 30 * G
const SKY = { x: VACUUM.x + 20, y: TOP - 6 * G }

export const owlsTree = {
  id: 'owls-tree',
  name: "The Owl's Tree",
  width: COLUMNS * G,
  height: ROWS * G,
  color: 0,
  spawn: { x: DOOR.x + 20, y: GROUND - 30 },
  solids: [cell(0, 30, COLUMNS, 4), branch(24, 9, 14)],
  bodies: [],
  flowers: [],
  buds: [
    bud('budA', 14, 1),
    bud('budB', 19, 2),
    bud('budLow', 9, 2),
    bud('budC', 24, 3),
    bud('budD', 19, 4),
    bud('budFar', 29, 4),
    bud('budE', 14, 5),
    bud('budF', 19, 6),
    bud('budLeft', 9, 6),
    bud('budG', 24, 7),
    bud('budSide', 14, 7),
    bud('budH', 19, 8),
  ],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  door: DOOR,
  bucket: VACUUM,
  tree: { x: TRUNK * G, y: GROUND },
  lost: [],
  beats: [
    {
      id: 'morning',
      at: 0,
      until: 11,
      script: [
        { t: 0, lock: true, visible: false, mood: 'neutral', palette: true, dark: { to: 1, for: 0 } },
        { t: 0, owl: { path: [{ t: 0, ...OWL }], mood: 'smug' } },
        { t: 0, camera: { look: { x: OWL.x + 32, y: OWL.y + 36 }, zoom: 1, for: 6 } },
        { t: 3.2, dark: { to: 0, for: 1.4 } },
        { t: 10, visible: true },
        { t: 10.8, lock: false },
      ],
    },
    {
      id: 'climb',
      at: 8,
      until: 68,
      done: { reach: { x: 25 * G, y: TOP - 2 * G, w: 4 * G, h: 2 * G } },
      script: [
        { t: 0, creative: { zoom: 1 }, camera: { zoom: 1 }, sign: { x: 14 * G, y: GROUND - 4 * G, key: 'V' } },
        { t: 0, hint: { text: 'Paint a bud to wake a branch.', until: 'creative' } },
        { t: 0.2, bubble: { who: 'player', text: 'The tree looks so tired.', for: 2.1 } },
      ],
    },
    {
      id: 'owl',
      at: 68,
      until: 98,
      done: { paintOwl: true },
      script: [
        { t: 0, lock: true, creative: false, gate: GATE, sign: null, owl: { mood: 'smug' } },
        { t: 0.2, bubble: { who: 'owl', text: 'You climbed all this way for nothing.', for: 3.5 } },
        { t: 0.2, camera: { look: { x: OWL.x + 32, y: OWL.y + 20 }, zoom: 1.4, for: 3.5 } },
        { t: 3.8, owl: { mood: 'angry', vacuum: true }, mood: 'sad', emit: { type: 'pull', x: OWL.x, y: OWL.y + 36 } },
        { t: 3.8, camera: { zoom: 1.5, for: 2.4 }, shake: { for: 2.4, strength: 5 } },
        { t: 6.4, lock: false, creative: { zoom: 1.3 }, sign: { x: OWL.x, y: OWL.y - G, key: 'V' } },
        { t: 6.4, hint: 'Paint the owl.' },
      ],
    },
    {
      id: 'colour',
      at: 98,
      until: 110,
      script: [
        { t: 0, lock: true, creative: false, sign: null, gate: null, mood: 'neutral', owl: { mood: 'scared', vacuum: false } },
        { t: 0.1, bubble: { who: 'owl', text: "...Oh. That's what it feels like.", for: 5 } },
        { t: 0.1, camera: { look: { x: OWL.x + 32, y: OWL.y + 20 }, zoom: 1.4, for: 5 } },
        { t: 0.2, shake: { for: 2.5, strength: 2 } },
        { t: 2.7, shake: { for: 2.5, strength: 4 } },
        { t: 5.2, camera: { look: { x: SKY.x, y: TOP - 3 * G }, zoom: 1.2, for: 4 } },
        { t: 5.2, emit: { type: 'pop', x: VACUUM.x + 20, y: VACUUM.y }, rise: { for: 1.2 }, shake: { for: 1.2, strength: 6 } },
        { t: 6.4, burst: SKY, shake: { for: 0.9, strength: 10 }, dark: { to: 1, for: 0.15 } },
        { t: 6.6, flood: { for: 2.5 }, mood: 'happy', dark: { to: 0, for: 1.2 } },
        { t: 7.1, emit: { type: 'dance', x: OWL.x, y: TOP } },
        { t: 9.2, lock: false, camera: { zoom: 1.4 } },
        { t: 9.6, hint: { text: 'THE END', until: 'forever' } },
      ],
    },
  ],
}
