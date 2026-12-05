// Level 4: The Tall Wall. A wall five cells high blocks the way, too high for any jump, and up on
// top a pit cuts the path. The crane comes back (draw it again), and the heavy blocks lying around
// are the only way up: stacked into stairs, each step at most two cells. Then the long plank has to
// go across the pit on top of the wall. Order matters: build the stairs first, or carry the plank
// up first and the blocks after; anything dropped into the pit comes back to where it started.
// Boing's double jump can cross the pit without the plank: a second way through for that figure.
const G = 32
const FLOOR = 12 * G
const DEPTH = 4
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })
const ground = (from, to) => cell(from, 12, to - from, DEPTH)
const ledge = (from, to, steps = 1) => cell(from, 12 - 2 * steps, to - from, 2 * steps)

const WIDTH = 66
const WALL = { from: 32, to: 44, top: 7 }
const PIT = { from: 44, to: 48 }
const block = (id, cx) => ({ id, kind: 'crate', x: cx * G, y: FLOOR - 2 * G, w: 2 * G, h: 2 * G, pushable: false, returns: true })
const beam = (id, cx, cw) => ({ id, kind: 'plank', x: cx * G, y: FLOOR - G, w: cw * G, h: G, pushable: false, returns: true })
const owlAt = (x, y) => ({ x: x * G, y: y * G })

export const tallWall = {
  id: 'tall-wall',
  name: 'The Tall Wall',
  width: WIDTH * G,
  height: 486,
  spawn: { x: 4 * G, y: FLOOR - 30 },
  solids: [
    ground(0, WALL.from),
    cell(WALL.from, WALL.top, WALL.to - WALL.from, 16 - WALL.top),
    cell(PIT.to, WALL.top, WIDTH - PIT.to, 16 - WALL.top),
    ledge(8, 11),
  ],
  bodies: [block('blockA', 12), block('blockB', 16), block('blockC', 20), beam('longPlank', 24, 6)],
  flowers: [],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  beats: [
    {
      id: 'wall',
      at: 0,
      until: 7,
      script: [
        { t: 0, lock: true, palette: true, mood: 'neutral', camera: { x: 18 * G, y: 0, for: 3.4 } },
        { t: 0.3, owl: { path: [{ t: 0, ...owlAt(46, -3) }, { t: 1.3, ...owlAt(38, 3) }], mood: 'smug' } },
        { t: 1.6, bubble: { who: 'owl', text: 'Too high for you! Go on, jump.', for: 3 } },
        { t: 4.8, owl: { path: [{ t: 0, ...owlAt(38, 3) }, { t: 1.4, ...owlAt(52, -4) }] } },
        { t: 6.2, owl: null, lock: false },
      ],
    },
    {
      // two ways up: the crane stacks the blocks into stairs, or a ramp drawn in the field in
      // front of the wall becomes a path to walk up
      id: 'climb',
      at: 7,
      until: 100,
      done: { reach: cell(WALL.from, WALL.top - 2, WALL.to - WALL.from, 2) },
      script: [
        { t: 0, creative: true, sign: { x: 14 * G, y: FLOOR - 5 * G, key: 'V' } },
        { t: 0, drawing: { x: 10 * G, y: 1 * G, w: 9 * G, h: 5 * G, crane: 'operate', guide: 'crane' } },
        { t: 0, pathArea: { x: 22 * G, y: 4 * G, w: 11 * G, h: 8 * G } },
        { t: 0.4, bubble: { who: 'hint', text: 'Draw a crane and stack the blocks,\nor draw a ramp up the wall.' } },
      ],
    },
    {
      id: 'pit',
      at: 100,
      until: 150,
      done: { reach: (PIT.to + 2) * G },
      script: [
        { t: 0, sign: null, pathArea: { x: (PIT.from - 2) * G, y: 3 * G, w: (PIT.to - PIT.from + 4) * G, h: 5 * G } },
        { t: 0, bubble: { who: 'hint', text: 'A pit! Lay the long plank across,\nor draw a bridge.', for: 6 } },
      ],
    },
    {
      id: 'over',
      at: 150,
      until: 156,
      done: { reach: (WIDTH - 4) * G },
      script: [{ t: 0, mood: 'happy', creative: false, pathArea: null, bubble: { who: 'player', text: 'Up and over, my own way!', for: 2.6 } }],
    },
    {
      id: 'over',
      at: 156,
      until: 160,
      script: [
        { t: 0, lock: true, creative: false },
        { t: 0.2, owl: { path: [{ t: 0, ...owlAt(68, -3) }, { t: 1.2, ...owlAt(60, 3) }], mood: 'angry' } },
        { t: 1.4, bubble: { who: 'owl', text: 'Grr. One last test. A real storm!', for: 2.6 } },
      ],
    },
  ],
}
