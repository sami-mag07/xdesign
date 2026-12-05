// Level 3: The Broken Bridge. The owl has its colour back but not its pride: it smashed the bridge
// over the river and dares the figure to cross. The river is too wide to jump and there are no
// clouds. The player draws a crane (it stays, and carries the drawing) and builds a bridge from the
// broken planks. No plank is long enough for the river, and nothing floats: each plank has to rest
// on the bank or on the plank before it, so the bridge becomes a staircase out over the water and
// the figure hops down onto the far bank. All three planks are needed.
const G = 32
const FLOOR = 12 * G
const DEPTH = 4
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })
const ground = (from, to) => cell(from, 12, to - from, DEPTH)
const ledge = (from, to, steps = 1) => cell(from, 12 - 2 * steps, to - from, 2 * steps)

const WIDTH = 72
const RIVER = { from: 34, to: 41 }
const beam = (id, cx, cw = 4) => ({ id, kind: 'plank', x: cx * G, y: FLOOR - G, w: cw * G, h: G, pushable: false, returns: true })
const owlAt = (x, y) => ({ x: x * G, y: y * G })

export const brokenBridge = {
  id: 'broken-bridge',
  name: 'The Broken Bridge',
  width: WIDTH * G,
  height: 486,
  spawn: { x: 4 * G, y: FLOOR - 30 },
  solids: [ground(0, RIVER.from), ground(RIVER.to, WIDTH), ledge(12, 16), ledge(48, 53), ledge(58, 62)],
  bodies: [beam('beamA', 20), beam('beamB', 25), beam('beamC', 29, 3)],
  flowers: [],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  beats: [
    {
      id: 'dare',
      at: 0,
      until: 8,
      script: [
        { t: 0, lock: true, palette: true, mood: 'happy' },
        { t: 0.4, owl: { path: [{ t: 0, ...owlAt(44, -3) }, { t: 1.4, ...owlAt(36, 4) }], mood: 'smug' } },
        { t: 1.8, bubble: { who: 'owl', text: 'You got your colour back. Now get across my river!', for: 3.4 } },
        { t: 5.4, owl: { path: [{ t: 0, ...owlAt(36, 4) }, { t: 1.4, ...owlAt(52, -4) }] } },
        { t: 6.8, owl: null, lock: false },
      ],
    },
    {
      id: 'river',
      at: 8,
      until: 40,
      done: { crane: true },
      script: [
        { t: 0, creative: true, sign: { x: 22 * G, y: FLOOR - 4 * G, key: 'V' } },
        { t: 0, drawing: { x: 17 * G, y: 2 * G, w: 9 * G, h: 5 * G, crane: 'operate', guide: 'crane' } },
        { t: 0.4, bubble: { who: 'hint', text: 'The bridge is broken.\nDraw a crane in the box.' } },
      ],
    },
    {
      id: 'build',
      at: 40,
      until: 90,
      done: { reach: (RIVER.to + 1) * G },
      script: [
        { t: 0, sign: null, bubble: { who: 'hint', text: 'Tap a plank and lay a bridge.\nToo short? Let them rest on each other.' } },
      ],
    },
    {
      id: 'across',
      at: 90,
      until: 96,
      done: { reach: (WIDTH - 4) * G },
      script: [{ t: 0, mood: 'happy', creative: false, bubble: { who: 'player', text: 'I built my own bridge!', for: 2.6 } }],
    },
    {
      id: 'across',
      at: 96,
      until: 100,
      script: [
        { t: 0, lock: true, creative: false },
        { t: 0.2, owl: { path: [{ t: 0, ...owlAt(74, -3) }, { t: 1.2, ...owlAt(66, 5) }], mood: 'angry' } },
        { t: 1.4, bubble: { who: 'owl', text: 'Hmph. Lucky. The wall will stop you.', for: 2.6 } },
      ],
    },
  ],
}
