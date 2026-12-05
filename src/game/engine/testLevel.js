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
  night: { from: 30 * G, to: 46 * G },
  door: { x: 50 * G, y: FLOOR - 2 * G, w: 48, h: 64 },
  lost: [],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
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
        { t: 0, lock: false, mood: 'neutral', sign: null, gate: 19 * G, creative: { zoom: 1.2 } },
        { t: 0, owl: { path: [{ t: 0, x: 24 * G, y: -2 * G }, { t: 0.8, x: 22 * G, y: 4 * G }], mood: 'angry' } },
        { t: 1, throw: { ids: ['plankA', 'plankB'] } },
        { t: 2, owl: { path: [{ t: 0, x: 22 * G, y: 4 * G }, { t: 1, x: 30 * G, y: -3 * G }] } },
        { t: 2, gate: null, drawing: { x: 17 * G, y: 2 * G, w: 8 * G, h: 6 * G } },
        { t: 2, bubble: { who: 'hint', text: 'Move the planks, or draw a crane.' } },
      ],
    },
    {
      id: 'run',
      at: 25,
      until: 40,
      done: { reach: 44 * G },
      script: [
        { t: 0, owl: null, drawing: null },
        { t: 0, bubble: { who: 'hint', text: 'Clouds can be moved.', for: 3 } },
      ],
    },
    {
      id: 'hut',
      at: 40,
      until: 45,
      done: { enter: true },
      script: [{ t: 0, bubble: { who: 'hint', text: 'Up at the door.', for: 3 } }],
    },
    {
      id: 'hut',
      at: 45,
      until: 48,
      script: [
        { t: 0, lock: true, creative: false, dark: { to: 1, for: 1 } },
        { t: 1, bubble: { who: 'player', text: 'Zzz' } },
        { t: 2.5, next: true },
      ],
    },
  ],
}

const TOP = 16 * G
const GROUND = 28 * G
const branch = (cx, k, cw = 3) => ({ x: cx * G, y: GROUND - k * 2 * G, w: cw * G, h: 16, oneWay: true })

export const testLevelTwo = {
  width: 30 * G,
  height: 30 * G,
  color: 0,
  spawn: { x: 3 * G, y: GROUND - 30 },
  solids: [cell(0, 28, 30, 2), branch(6, 1), branch(10, 2), branch(6, 3), branch(10, 4), branch(6, 5), branch(10, 6, 16)],
  bodies: [],
  flowers: [],
  bucket: { x: 22 * G, y: TOP - G },
  tree: { x: 9 * G, y: GROUND },
  door: { x: 2 * G, y: GROUND - 2 * G, w: 48, h: 64 },
  lost: [],
  palette: ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5'],
  beats: [
    {
      id: 'morning',
      at: 0,
      until: 2,
      script: [
        { t: 0, lock: true, mood: 'neutral', palette: true, dark: { to: 1, for: 0 } },
        { t: 0.1, dark: { to: 0, for: 1.2 } },
        { t: 1.5, lock: false },
      ],
    },
    {
      id: 'climb',
      at: 2,
      until: 20,
      done: { reach: { x: 12 * G, y: TOP - 2 * G, w: 6 * G, h: 2 * G } },
      script: [{ t: 0, owl: { path: [{ t: 0, x: 19 * G, y: TOP - 72 }], mood: 'smug' } }],
    },
    {
      id: 'owl',
      at: 20,
      until: 30,
      done: { gift: true, after: 0.5 },
      script: [
        { t: 0, creative: { zoom: 1.2 }, gate: 18 * G },
        { t: 0, bubble: { who: 'owl', text: 'I am grey too, you know.' } },
        { t: 0, drawing: { x: 12 * G, y: TOP - 6 * G, w: 7 * G, h: 4 * G } },
      ],
    },
    {
      id: 'colour',
      at: 30,
      until: 33,
      done: { bucket: true },
      script: [
        { t: 0, gate: null, owl: { path: [{ t: 0, x: 19 * G, y: TOP - 72 }, { t: 1, x: 29 * G, y: TOP - 12 * G }], mood: 'happy' } },
        { t: 0.5, bucket: true },
        { t: 1.2, owl: null },
      ],
    },
    {
      id: 'colour',
      at: 33,
      until: 38,
      script: [
        { t: 0, lock: true, creative: false, shake: { for: 1, strength: 8 }, rise: { for: 1.2 } },
        { t: 1.2, burst: { x: 22 * G, y: TOP - 8 * G }, dark: { to: 1, for: 0.2 } },
        { t: 1.5, flood: { for: 1.5 }, mood: 'happy', dark: { to: 0, for: 1 } },
        { t: 3.5, lock: false },
      ],
    },
  ],
}

export const testLevels = [testLevel, testLevelTwo]
