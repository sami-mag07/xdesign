const G = 32
const COLUMNS = 40
const ROWS = 44
const GROUND = 40 * G
const RISE = 2 * G
const TOP = GROUND - 14 * RISE
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })
const branch = (cx, k, cw = 4) => ({ x: cx * G, y: GROUND - k * RISE, w: cw * G, h: 16, oneWay: true })

const DOOR = cell(3, 38, 2, 2)
const OWL = { x: 32 * G, y: TOP - 72 }
const BUCKET = { x: 32.5 * G, y: TOP - G }
const GATE = 31 * G
const EASEL = { x: 24 * G, y: TOP - 6 * G, w: 6 * G, h: 4 * G, guide: 'flower' }

export const owlsTree = {
  id: 'owls-tree',
  name: "The Owl's Tree",
  width: COLUMNS * G,
  height: ROWS * G,
  color: 0,
  spawn: { x: DOOR.x + 20, y: GROUND - 30 },
  solids: [
    cell(0, 40, COLUMNS, 4),
    branch(9, 1),
    branch(14, 2),
    branch(19, 3),
    branch(24, 4),
    branch(19, 5),
    branch(14, 6),
    branch(19, 7),
    branch(24, 8),
    branch(19, 9),
    branch(14, 10),
    branch(9, 11),
    branch(14, 12),
    branch(19, 13),
    branch(24, 14, 14),
  ],
  bodies: [],
  colourEnergy: true,
  // morning sun on the tree: the lower branches and every other one higher up are lit (energy there
  // is full); the stretches between are grey and want a little paint
  light: [
    ...[1, 2, 3, 4, 5, 6, 8, 10, 12, 14].map((k) => ({ x: [9, 14, 19, 24, 19, 14, 19, 24, 19, 14, 9, 14, 19, 24][k - 1] * G + 2 * G, y: GROUND - k * RISE - 20, r: 170 })),
    { x: DOOR.x, y: GROUND - 40, r: 260 },
  ],
  flowers: [],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  door: DOOR,
  bucket: BUCKET,
  tree: { x: 21.5 * G, y: GROUND },
  lost: [],
  beats: [
    {
      id: 'morning',
      at: 0,
      until: 6,
      script: [
        { t: 0, lock: true, visible: false, mood: 'neutral', palette: true, dark: { to: 1, for: 0 } },
        { t: 0, owl: { path: [{ t: 0, ...OWL }], mood: 'smug' } },
        { t: 0.1, dark: { to: 0, for: 2 } },
        { t: 2.2, visible: true },
        { t: 3, bubble: { who: 'player', text: 'Still grey. The owl lives up there.', for: 2.8 } },
        { t: 5.6, lock: false },
      ],
    },
    {
      id: 'climb',
      at: 6,
      until: 36,
      done: { reach: { x: 25 * G, y: TOP - 2 * G, w: 5 * G, h: 2 * G } },
      // painting is open on the climb: the grey stretches between the sunlit branches want colour
      script: [{ t: 0, creative: true }, { t: 0.4, bubble: { who: 'hint', text: 'Jump up through the branches.\nToo grey? Paint around you.', for: 6 } }],
    },
    {
      id: 'owl',
      at: 36,
      until: 56,
      done: { gift: true, after: 0.8 },
      script: [
        { t: 0, gate: GATE, creative: { zoom: 1.2 }, drawing: EASEL },
        { t: 0, owl: { mood: 'scared' }, bubble: { who: 'owl', text: "Go on, laugh. I'm grey too.", for: 3.4 } },
        { t: 3.6, bubble: { who: 'hint', text: 'Paint the owl a flower.' } },
      ],
    },
    {
      id: 'colour',
      at: 56,
      until: 62,
      done: { bucket: true },
      script: [
        { t: 0, drawing: null, creative: false, owl: { mood: 'smug' } },
        { t: 0.2, bubble: { who: 'owl', text: 'For me? ...Fine. Have your colour.', for: 2.6 } },
        { t: 2.8, owl: { path: [{ t: 0, ...OWL }, { t: 1.6, x: 39 * G, y: TOP - 13 * G }] } },
        { t: 3, bucket: true, gate: null },
        { t: 4.6, owl: null },
      ],
    },
    {
      id: 'colour',
      at: 62,
      until: 70,
      script: [
        { t: 0, lock: true, creative: false, mood: 'happy', shake: { for: 1.4, strength: 6 }, rise: { for: 1.4 } },
        { t: 1.4, burst: { x: BUCKET.x + 20, y: TOP - 9 * G }, shake: { for: 0.8, strength: 10 }, dark: { to: 1, for: 0.2 } },
        { t: 1.7, flood: { for: 2.5 }, dark: { to: 0, for: 1.2 } },
        { t: 6, lock: false },
      ],
    },
  ],
}
