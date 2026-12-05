const G = 32
const cell = (cx, cy, cw, ch) => ({ x: cx * G, y: cy * G, w: cw * G, h: ch * G })

export const testLevel = {
  width: 50 * G,
  height: 486,
  spawn: { x: 3 * G, y: 13 * G - 30 },
  solids: [
    cell(0, 13, 22, 3),
    cell(25, 13, 25, 3),
    cell(14, 12, 3, 1),
    cell(34, 10, 6, 3),
  ],
  bodies: [
    { id: 'crateA', kind: 'crate', x: 8 * G, y: 12 * G, w: G, h: G },
    { id: 'crateB', kind: 'crate', x: 29 * G, y: 12 * G, w: G, h: G },
  ],
  pots: [{ id: 'pot1', x: 37 * G, y: 9 * G }],
  zones: [],
  intro: {
    duration: 10,
    drainAt: 3,
    drainDuration: 5,
    villainPath: [
      { t: 0, x: 22 * G, y: -2 * G },
      { t: 2.5, x: 9 * G, y: 5 * G },
      { t: 8, x: 10 * G, y: 4 * G },
      { t: 10, x: 24 * G, y: -3 * G },
    ],
  },
}
