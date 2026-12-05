const G = 32
const FLOOR = 12 * G
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })

export const testLevel = {
  width: 60 * G,
  height: 486,
  spawn: { x: 3 * G, y: FLOOR - 30 },
  solids: [cell(0, 12, 28, 4), cell(34, 12, 26, 4), cell(13, 10, 3, 2)],
  bodies: [
    { id: 'crateA', kind: 'crate', x: 10 * G, y: FLOOR - G, w: G, h: G },
    { id: 'plankA', kind: 'plank', x: 20 * G, y: FLOOR - 3 * G, w: G, h: 3 * G, movable: true },
    { id: 'plankB', kind: 'plank', x: 21 * G, y: FLOOR - 3 * G, w: G, h: 3 * G, movable: true },
    { id: 'cloudA', kind: 'cloud', x: 29 * G, y: 4 * G, w: 3 * G, h: 24, movable: true },
    { id: 'cloudB', kind: 'cloud', x: 33 * G, y: 3 * G, w: 3 * G, h: 24, movable: true },
  ],
  flowers: [
    { id: 'flowerA', x: 5 * G, y: FLOOR - G },
    { id: 'flowerB', x: 7 * G, y: FLOOR - G },
    { id: 'flowerC', x: 1 * G, y: FLOOR - G },
  ],
  bucket: { x: 50 * G, y: FLOOR - G },
  tree: { x: 49 * G, y: FLOOR },
  lost: [],
  beats: [
    {
      id: 'meadow',
      at: 0,
      until: 4,
      script: [
        { t: 0, lock: true, mood: 'happy' },
        { t: 0.2, owl: { path: [{ t: 0, x: 16 * G, y: -2 * G }, { t: 1, x: 8 * G, y: 5 * G }], mood: 'smug' } },
        { t: 1, bubble: { who: 'owl', text: 'All this colour is mine now!', for: 1.5 } },
        { t: 1.5, drain: { for: 1.5 } },
        { t: 3, owl: { path: [{ t: 0, x: 8 * G, y: 5 * G }, { t: 1, x: 18 * G, y: -3 * G }] } },
      ],
    },
    {
      id: 'sad',
      at: 4,
      until: 7,
      script: [
        { t: 0, owl: null, mood: 'sad' },
        { t: 0.2, camera: { zoom: 1.6, for: 1.6 } },
        { t: 0.4, bubble: { who: 'player', text: "I don't know what to do...", for: 1.6 } },
        { t: 2.2, palette: true, sign: { x: 4 * G, y: FLOOR - 4 * G, key: 'V' } },
      ],
    },
    {
      id: 'energy',
      at: 7,
      until: 15,
      done: { energy: 1, after: 0.5 },
      script: [
        { t: 0, creative: true },
        { t: 0, bubble: { who: 'player', text: 'Out of energy. Paint the flowers.' } },
      ],
    },
    {
      id: 'planks',
      at: 15,
      until: 25,
      done: { clear: cell(19, 8, 4, 4), after: 0.5 },
      script: [
        { t: 0, lock: false, mood: 'neutral', sign: null, gate: 19 * G },
        { t: 0, owl: { path: [{ t: 0, x: 24 * G, y: -2 * G }, { t: 0.8, x: 22 * G, y: 4 * G }], mood: 'angry' } },
        { t: 1, throw: { ids: ['plankA', 'plankB'] } },
        { t: 2, owl: { path: [{ t: 0, x: 22 * G, y: 4 * G }, { t: 1, x: 30 * G, y: -3 * G }] } },
        { t: 2, gate: null, drawing: { x: 17 * G, y: 2 * G, w: 8 * G, h: 6 * G } },
        { t: 2, bubble: { who: 'hint', text: 'Move the planks, or draw a crane.' } },
      ],
    },
    {
      id: 'clouds',
      at: 25,
      until: 40,
      done: { reach: 44 * G },
      script: [
        { t: 0, owl: { path: [{ t: 0, x: 48 * G, y: FLOOR - 4 * G }], mood: 'smug' }, drawing: null },
        { t: 0, bubble: { who: 'hint', text: 'Clouds can be moved.', for: 3 } },
      ],
    },
    {
      id: 'colour',
      at: 40,
      until: 43,
      done: { bucket: true },
      script: [
        { t: 0, owl: { path: [{ t: 0, x: 48 * G, y: FLOOR - 4 * G }, { t: 1, x: 58 * G, y: -3 * G }], mood: 'scared' } },
        { t: 0.6, bucket: true },
        { t: 1.2, owl: null },
      ],
    },
    {
      id: 'colour',
      at: 43,
      until: 47,
      script: [
        { t: 0, lock: true, creative: false, shake: { for: 1, strength: 8 }, dark: { to: 1, for: 0.8 } },
        { t: 1.2, flood: { for: 1.5 }, mood: 'happy' },
        { t: 1.4, dark: { to: 0, for: 1 } },
        { t: 3, lock: false },
      ],
    },
  ],
}
