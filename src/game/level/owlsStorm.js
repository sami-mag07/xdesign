// Level 5: The Owl's Storm, the finale. The owl drains the colour one last time. Every tool from
// before is needed, and no single one is enough:
// 1. paint the flowers to get the energy back (as in level 1),
// 2. draw the crane (as in levels 3 and 4),
// 3. cross a river seven cells wide: one cloud (moved by hand, as in level 1) and one plank
//    (moved by the crane) together just reach; how to combine them is up to the player,
// 4. climb a wall six cells high with three heavy blocks as stairs.
// At the top the colour floods back and the owl gives up.
const G = 32
const FLOOR = 12 * G
const DEPTH = 4
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })
const ground = (from, to) => cell(from, 12, to - from, DEPTH)
const ledge = (from, to, steps = 1) => cell(from, 12 - 2 * steps, to - from, 2 * steps)

const WIDTH = 92
const RIVER = { from: 40, to: 47 }
const WALL = { from: 68, top: 6 }
const flower = (id, x) => ({ id, x, y: FLOOR - G })
const block = (id, cx) => ({ id, kind: 'crate', x: cx * G, y: FLOOR - 2 * G, w: 2 * G, h: 2 * G, pushable: false, returns: true })
const beam = (id, cx, cw) => ({ id, kind: 'plank', x: cx * G, y: FLOOR - G, w: cw * G, h: G, pushable: false, returns: true })
const cloud = (id, cx, cy) => ({ id, kind: 'cloud', x: cx * G, y: cy * G, w: 3 * G, h: 24, movable: true })
const owlAt = (x, y) => ({ x: x * G, y: y * G })
const PAINT_HINT = { who: 'hint', text: 'No colour, no energy. Paint the flowers.', for: 8 }

export const owlsStorm = {
  id: 'owls-storm',
  name: "The Owl's Storm",
  width: WIDTH * G,
  height: 486,
  color: 0,
  colourEnergy: true,
  spawn: { x: 4 * G, y: FLOOR - 30 },
  solids: [ground(0, RIVER.from), ground(RIVER.to, WALL.from), cell(WALL.from, WALL.top, WIDTH - WALL.from, 16 - WALL.top), ledge(18, 21)],
  bodies: [beam('plankA', 26, 4), cloud('cloudA', 33, 5), block('blockA', 52), block('blockB', 56), block('blockC', 60)],
  flowers: [flower('flowerA', 3 * G), flower('flowerB', 7 * G), flower('flowerC', 11 * G), flower('flowerD', 15 * G)],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  beats: [
    {
      id: 'storm',
      at: 0,
      until: 8,
      script: [
        { t: 0, lock: true, mood: 'sad' },
        { t: 0.3, owl: { path: [{ t: 0, ...owlAt(24, -3) }, { t: 1.3, ...owlAt(12, 3) }], mood: 'angry' } },
        { t: 1.6, bubble: { who: 'owl', text: 'No more colour, no more crane. Good luck!', for: 3.2 } },
        { t: 5, owl: { path: [{ t: 0, ...owlAt(12, 3) }, { t: 1.4, ...owlAt(30, -4) }] } },
        { t: 6.4, owl: null, lock: false, palette: true, sign: { x: 6 * G, y: FLOOR - 4 * G, key: 'V' } },
      ],
    },
    {
      id: 'energy',
      at: 8,
      until: 40,
      done: { energy: 1, after: 0.6 },
      script: [{ t: 0, creative: { zoom: 1.2 }, bubble: PAINT_HINT }],
    },
    {
      id: 'crane',
      at: 40,
      until: 70,
      done: { crane: true },
      script: [
        { t: 0, sign: null, mood: 'happy' },
        { t: 0, drawing: { x: 22 * G, y: 1 * G, w: 9 * G, h: 5 * G, crane: 'operate', guide: 'crane' } },
        { t: 0.2, bubble: { who: 'hint', text: 'Energy back! Now draw your crane.' } },
      ],
    },
    {
      id: 'river',
      at: 70,
      until: 130,
      done: { reach: (RIVER.to + 1) * G },
      script: [{ t: 0, bubble: { who: 'hint', text: 'One cloud, one plank.\nTogether they reach across.' } }],
    },
    {
      id: 'wall',
      at: 130,
      until: 190,
      done: { reach: cell(WALL.from, WALL.top - 2, 8, 2) },
      script: [
        { t: 0, pathArea: { x: 58 * G, y: 2 * G, w: 11 * G, h: 10 * G } },
        { t: 0, bubble: { who: 'hint', text: 'The last wall. Build stairs,\nor draw your own way up.', for: 6 } },
      ],
    },
    {
      id: 'finale',
      at: 190,
      until: 200,
      script: [
        { t: 0, lock: true, creative: false, mood: 'happy', pathArea: null },
        { t: 0.2, owl: { path: [{ t: 0, ...owlAt(94, -3) }, { t: 1.2, ...owlAt(80, 3) }], mood: 'scared' } },
        { t: 1.4, bubble: { who: 'owl', text: "Alright, alright! You're the most creative one in the forest.", for: 3.6 } },
        { t: 5.2, flood: { for: 2.5 }, shake: { for: 0.8, strength: 6 } },
        { t: 7.8, owl: { mood: 'smug' }, bubble: { who: 'player', text: 'Colour is for everyone!', for: 2.2 } },
        { t: 10, lock: false },
      ],
    },
  ],
}
