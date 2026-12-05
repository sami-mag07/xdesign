export const STEP = 1 / 120
export const VIEW = { width: 640, height: 486 }
export const GRID = 32

export const TUNING = {
  gravity: 1800,
  apexGravityScale: 0.5,
  apexSpeed: 70,
  fallGravityScale: 1.15,
  maxFall: 900,
  playerWidth: 24,
  playerHeight: 30,
  hopVelocity: 225,
  hopSpeed: 150,
  hopRest: 0.06,
  jumpVelocity: 550,
  jumpCut: 180,
  airJumps: 0,
  airJumpScale: 0.85,
  airSpeed: 200,
  airAccel: 1100,
  airDrag: 500,
  groundFriction: 2600,
  coyote: 0.1,
  jumpBuffer: 0.12,
  pushSpeed: 70,
  pushAccel: 400,
  pushPower: 1,
  pushSpeedMax: 130,
  bodyFriction: 600,
  dragSpeed: 70,
  dragHopVelocity: 150,
  grabReach: 6,
  stepUp: 6,
  holeSnap: 3,
  returnDelay: 2,
  cursorSpeed: 260,
  cursorMargin: 6,
  flowerSize: 32,
  flowerMargin: 8,
  flowerCoverage: 0.5,
  flowerCell: 4,
  brushRadius: 9,
  strokeEvery: 0.1,
  creativeZoom: 1.3,
  creativeFrameReach: 420,
  creativeFrameMargin: 90,
  creativeEdge: 0.15,
  creativePan: 160,
  zoomFocusRate: 6,
  hintReach: 48,
  owlWidth: 64,
  owlHeight: 72,
  bucketWidth: 40,
  bucketHeight: 32,
  dropSearch: 96,
  dropGrid: 8,
  dragDrop: 10,
  strokeStep: 3,
  strokePoints: 2000,
  craneStrokeLength: 400,
  giftStrokeLength: 300,
  // share of a drawing guide's outline that has to be drawn over
  guideCoverage: 0.5,
  // drawn paths (ramp fields): how far up a path may lift the feet in one step, so slopes can be
  // walked but walls drawn straight up cannot; how many paths a field keeps; spacing of their points
  pathClimb: 3.2,
  pathsKept: 4,
  pathStep: 6,
  pathCooldown: 10,
  flowerPoints: 400,
  flowerPointStep: 2,
  craneArrive: 0.5,
  craneLower: 0.35,
  craneJerk: 0.15,
  craneSwing: 1.9,
  craneWidth: 96,
  craneHeight: 128,
  // the operated crane (a level's drawing step with crane: 'operate'): how far the jib reaches
  // from the mast, and how quickly a hooked plank follows the finger (it lags, like a load on a rope)
  craneReach: 1400,
  craneFollow: 9,
  throwTime: 0.7,
  throwArc: 90,
  throwGap: 0.3,
  floodTime: 1.5,
  lookAhead: 90,
  lookRate: 2,
  focusRate: 6,
  cameraRateX: 5,
  cameraRateY: 3,
  cameraFloor: 0.68,
  cameraHeadroom: 150,
  cameraBlend: 1.5,
  zoomTime: 0.8,
  chestHeight: 0.4,
}

const KINDS = {
  crate: { pushable: true, gravity: true },
  plank: { pushable: true, needsPower: 2, gravity: true },
  cloud: { pushable: false, gravity: false, oneWay: true },
  crane: { pushable: false, gravity: false },
  // Fig's Frame Drop: a platform drawn out of thin air, stood on like a cloud, gone after a while
  frame: { pushable: false, gravity: false, oneWay: true },
  // Elle's Echo Stairs: sung notes hanging in the air as steps
  note: { pushable: false, gravity: false, oneWay: true },
}

// Superpowers (characters.js `power.id`). The meter fills with creative acts and one use empties it.
export const POWER = {
  charge: { paint: 0.34, crane: 0.3, build: 0.25, gift: 0.5, used: 0.35 },
  heartHeight: 250,
  slingSpeed: 560,
  slingTime: 0.85,
  frameCells: 5,
  frameLife: 10,
  digReach: 520,
  noteSteps: 3,
  noteRise: 56,
  noteWidth: 56,
  noteLife: 10,
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const approach = (v, target, amount) => (v < target ? Math.min(target, v + amount) : Math.max(target, v - amount))
const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, k) => a + (b - a) * k
const near = (a, b) => Math.abs(a - b) < 0.5
const progress = (now, start, seconds) => (seconds > 0 ? clamp((now - start) / seconds, 0, 1) : 1)

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
const inside = (x, y, r, margin = 0) => x >= r.x - margin && x <= r.x + r.w + margin && y >= r.y - margin && y <= r.y + r.h + margin

function samplePath(path, t) {
  if (t <= path[0].t) return path[0]
  const last = path[path.length - 1]
  if (t >= last.t) return last
  let i = 1
  while (path[i].t < t) i++
  const a = path[i - 1]
  const b = path[i]
  const k = ease((t - a.t) / (b.t - a.t))
  return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) }
}

export function strokeLength(strokes) {
  let total = 0
  for (const stroke of strokes) {
    for (let i = 1; i < stroke.length; i++) total += Math.hypot(stroke[i].x - stroke[i - 1].x, stroke[i].y - stroke[i - 1].y)
  }
  return total
}

export function stagedRecognizer() {
  return 'crane'
}

// Drawing guides: the rough shape a drawing area asks for, as polylines in 0..1 of the area. The
// area shows it as a dashed outline; the crane (or the gift) only comes once enough of the outline
// is drawn over, so a random scribble no longer does it. Each point along the outline counts as
// covered when a stroke passes within GUIDE_REACH (a share of the area's size).
export const GUIDES = {
  crane: [
    [[0.14, 0.94], [0.38, 0.94]],
    [[0.26, 0.94], [0.26, 0.16]],
    [[0.08, 0.18], [0.92, 0.18]],
    [[0.26, 0.16], [0.4, 0.05], [0.6, 0.18]],
    [[0.78, 0.18], [0.78, 0.6]],
    [[0.72, 0.6], [0.84, 0.6], [0.84, 0.7]],
  ],
  flower: [
    [[0.5, 0.96], [0.5, 0.52]],
    [[0.5, 0.75], [0.36, 0.66], [0.3, 0.74], [0.5, 0.75]],
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2
      const cx = 0.5 + Math.cos(a) * 0.15
      const cy = 0.32 + Math.sin(a) * 0.18
      return Array.from({ length: 9 }, (_, k) => {
        const b = (k / 8) * Math.PI * 2
        return [cx + Math.cos(b) * 0.08, cy + Math.sin(b) * 0.09]
      })
    }),
  ],
}
export const GUIDE_REACH = 0.08
export function guideSamples(name) {
  const out = []
  for (const line of GUIDES[name] ?? []) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1]
      const [bx, by] = line[i]
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.04))
      for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n])
    }
  }
  return out
}

const PALETTE = ['#e4572e', '#f2c14e', '#4f9d69', '#3d7ea6', '#a05cc5']

const HINTS = {
  openPaint: 'PRESS V TO PAINT THE WORLD',
  openChange: 'PRESS V TO CHANGE THE WORLD',
  paint: 'SWIPE OVER A FLOWER TO PAINT IT',
  grab: (kind) => `CLICK A ${kind.toUpperCase()} AND MOVE IT`,
  place: 'PUT IT WHERE YOU CAN JUMP ON IT',
  aside: 'PUT IT OUT OF THE WAY',
  crane: 'DRAW A CRANE IN THE BOX',
  build: 'SET IT DOWN: A BRIDGE, A STEP, A WAY',
  gift: 'DRAW A GIFT FOR THE OWL',
  back: 'V = BACK',
  width: 44,
}

const withBack = (text) => (text.length + 3 + HINTS.back.length <= HINTS.width ? `${text}   ${HINTS.back}` : `${text}\n${HINTS.back}`)

const FREE_PLAY = [{ id: 'clouds', at: 0, until: Infinity, script: [{ t: 0, creative: true }] }]

// pathMode: how drawn paths (ramps, bridges) work. 'ability' (default): every figure has a ramp pen
// in paint mode, usable anywhere on screen, then it cools down. 'fields': only in the fields a level
// marks with `pathArea`. 'off': no drawn paths.
function createWorld({ level, character, recognize, hasNext, paletteIndex, powerCharge = 0, pathMode = 'ability' }) {
  const T = { ...TUNING, ...(character?.tuning ?? {}) }
  const walls = level.solids.filter((s) => !s.oneWay).map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }))
  const ledges = level.solids.filter((s) => s.oneWay).map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }))
  const door = level.door ?? null
  const lost = (level.lost ?? []).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }))
  const entries = (level.beats?.length ? level.beats : FREE_PLAY).map((b) => ({
    id: b.id,
    duration: (b.until ?? Infinity) - (b.at ?? 0),
    script: [...(b.script ?? [])].sort((p, q) => (p.t ?? 0) - (q.t ?? 0)),
    done: b.done ?? null,
  }))
  let fullJumpHeight = (T.jumpVelocity * T.jumpVelocity) / (2 * T.gravity)

  // Energy is the colour around the figure. Where the world is grey it walks slower and jumps lower
  // (about two thirds of the height: the 64 high ledges need colour or a drawing, small steps don't);
  // painting the place around it brings it back. Never a punishment: it only ever slows, and colour
  // anywhere near is enough. Colour comes from the whole world being in colour, painted flowers and
  // the patches the brush paints (`spots`).
  const spots = []
  let vigor = 1
  const BASE = { jumpVelocity: T.jumpVelocity, hopSpeed: T.hopSpeed, airSpeed: T.airSpeed }
  const colourAt = (x, y) => {
    if (state.color >= 0.95) return 1
    let v = state.color
    for (const p of spots) {
      const d = Math.hypot(p.x - x, p.y - y)
      if (d < p.r) v += (1 - d / p.r) * p.k
      if (v >= 1) return 1
    }
    return clamp(v, 0, 1)
  }
  const addSpot = (x, y, r, k) => {
    spots.push({ x, y, r, k })
    if (spots.length > 900) spots.splice(0, spots.length - 900)
  }
  // light a level starts with (sunlit patches in a grey world): `level.light [{ x, y, r }]`
  for (const l of level.light ?? []) addSpot(l.x, l.y, l.r ?? 150, l.k ?? 1)

  // a level opts in with `colourEnergy: true`; without it energy stays full (the engine's own tests)
  function stepVigor() {
    if (!level.colourEnergy) return
    const target = colourAt(centerX(player), player.y + player.h / 2)
    vigor = approach(vigor, target, (target > vigor ? 1.6 : 0.5) * STEP)
    const run = 0.7 + 0.3 * vigor
    const jump = 0.81 + 0.19 * vigor
    T.jumpVelocity = BASE.jumpVelocity * jump
    T.hopSpeed = BASE.hopSpeed * run
    T.airSpeed = BASE.airSpeed * run
    fullJumpHeight = (T.jumpVelocity * T.jumpVelocity) / (2 * T.gravity)
  }

  const player = {
    x: level.spawn.x,
    y: level.spawn.y,
    w: T.playerWidth,
    h: T.playerHeight,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    squash: 1,
    pushing: false,
    grabbing: false,
    mood: 'neutral',
    visible: true,
    character: character?.id ?? 'lovabelle',
  }

  const thrownIds = new Set()
  for (const entry of entries) for (const step of entry.script) for (const id of step.throw?.ids ?? []) thrownIds.add(id)

  const makeBody = (b, i) => {
    const kind = b.kind ?? 'crate'
    const rules = KINDS[kind] ?? KINDS.crate
    return {
      id: b.id ?? `body${i}`,
      kind,
      x: b.x,
      y: b.y,
      w: b.w ?? GRID,
      h: b.h ?? GRID,
      vx: 0,
      vy: 0,
      grounded: false,
      pushedNow: false,
      mass: b.mass ?? 1,
      pushable: b.pushable ?? (rules.pushable && (rules.needsPower ?? 0) <= T.pushPower),
      gravity: rules.gravity,
      oneWay: Boolean(rules.oneWay),
      movable: b.movable ?? false,
      held: false,
      angle: 0,
      ghost: false,
      flight: null,
      returns: b.returns ?? false,
      lostTime: 0,
      home: { x: b.x, y: b.y },
      view: null,
    }
  }
  const everyBody = (level.bodies ?? []).map(makeBody)
  const waiting = everyBody.filter((b) => thrownIds.has(b.id))
  const bodies = everyBody.filter((b) => !thrownIds.has(b.id))

  const flowers = (level.flowers ?? []).map((f, i) => ({ id: f.id ?? `flower${i}`, x: f.x, y: f.y, w: T.flowerSize, h: T.flowerSize, painted: false, progress: 0, strokes: [] }))
  const bucketBox = {
    x: level.bucket?.x ?? 0,
    y: level.bucket?.y ?? 0,
    w: level.bucket?.w ?? T.bucketWidth,
    h: level.bucket?.h ?? T.bucketHeight,
  }

  const owl = { x: 0, y: 0, w: T.owlWidth, h: T.owlHeight, visible: false, mood: 'smug', vacuum: false }
  const camera = { x: 0, y: 0, zoom: 1, shake: 0 }
  const cursor = { x: 0, y: 0, visible: false, holding: null, blocked: false }
  const strokes = []

  const state = {
    time: 0,
    beat: entries[0].id,
    beatTime: 0,
    finished: false,
    mode: 'play',
    locked: false,
    player: { ...player },
    owl: { ...owl },
    bodies: [],
    flowers,
    bucket: { x: bucketBox.x, y: bucketBox.y, w: bucketBox.w, h: bucketBox.h, visible: false },
    cursor: { ...cursor },
    energy: flowers.length ? 0 : 1,
    bubble: null,
    sign: { x: 0, y: 0, key: '', visible: false },
    palette: { visible: false, colors: [...(level.palette ?? PALETTE)], index: 0 },
    night: 0,
    next: false,
    hint: null,
    drawing: { active: false, x: 0, y: 0, w: 0, h: 0, strokes },
    camera: { ...camera },
    color: level.color ?? 1,
    dark: 0,
    events: [],
  }

  const director = {
    lock: false,
    creative: false,
    creativeZoom: T.creativeZoom,
    hint: null,
    gate: null,
    owlPath: null,
    owlStart: 0,
    owlVacuum: false,
    bubbleUntil: Infinity,
    idle: null,
    cam: null,
    camUntil: Infinity,
    camChanged: -10,
    color: null,
    dark: null,
    shake: null,
    drainUntil: -1,
    throws: [],
  }

  let entryIndex = 0
  let entryTime = 0
  let nextStep = 0
  let doneAt = null

  let accumulator = 0
  let jumpHeld = false
  let creativeHeld = false
  let powerHeld = false
  const power = { id: character?.power?.id ?? null, charge: powerCharge, active: null, until: 0, frames: 0 }
  const charge = (kind) => {
    if (!power.id) return
    const before = power.charge
    power.charge = Math.min(1, power.charge + (POWER.charge[kind] ?? 0) * (character?.chargeRate ?? 1))
    if (before < 1 && power.charge >= 1) emit('powerReady', centerX(player), player.y, { id: power.id })
  }
  let actionHeld = false
  let pending = { creative: false, back: false, press: false, release: false, pick: null, cycle: 0, power: false, pen: false }
  let penHeld = false
  let backHeld = false
  let pickHeld = null
  let cycleHeld = 0
  let actionDown = false
  let pointerLive = false
  let strokeClock = 0
  // painting outside a flower: 'daub' events let the renderer bring colour back where the brush goes
  let daubClock = 0
  let focusPX = player.x + player.w / 2
  let focusPY = player.y + player.h * T.chestHeight
  let lastPointer = null
  let pointerTarget = null
  let jumpBuffer = 0
  let coyote = 0
  let jumping = false
  let hopping = false
  let hopBase = 0
  let hopRest = 0
  let airJumpsLeft = 0
  let pushTimer = 0
  let pushEventTimer = 0
  let squashVelocity = 0
  let look = 0
  let lookDir = 1
  let focusX = player.x + player.w / 2
  let floorY = player.y + player.h
  let centerX0 = 0
  let centerY0 = 0
  let zoomFrom = 1
  let zoomTo = 1
  let zoomClock = 1
  let chestBlend = 0
  let grabbed = null
  let grabGap = 0
  let safe = { x: player.x, y: player.y }

  let carried = null
  let carryOffset = { x: 0, y: 0 }
  let carryOrigin = { x: 0, y: 0 }
  let carryFrom = { x: 0, y: 0 }
  let stroke = null
  let judging = false
  let judgedLength = 0
  let answer
  let crane = null
  let fresh = true
  let gifted = false
  let entered = false
  // Ramp fields: a level step `pathArea { x, y, w, h }` marks a field in front of a big obstacle.
  // A line drawn in it in creative mode becomes a path in the air: it does not fall, the figure
  // lands on it from above and walks along it like ground (slopes too, up to a steepness).
  const paths = []
  let pathStroke = null
  // the ramp pen (pathMode 'ability'): picked in paint mode, one line, then it cools down
  const pen = { active: false, readyAt: 0 }
  const penReady = () => state.time >= pen.readyAt
  // where a path may be drawn right now: a level's field, or (with the pen) the visible screen
  const pathField = () => {
    if (pathMode === 'fields') return state.pathArea ?? null
    // the pen starts on screen (the cursor never leaves it) and may run on as the view pans
    if (pathMode === 'ability' && pen.active && penReady()) return { x: 0, y: 0, w: level.width, h: level.height }
    return null
  }
  // The hut also opens by tapping its door (from close by) or by painting it: strokes on the hut
  // count up, and a fully painted hut lets the figure in.
  let hutPaint = 0
  const HUT_STROKES = 36
  const hutBox = door ? { x: door.x - 120, y: door.y + door.h - 112 - 64, w: 120 + door.w + 64, h: 112 + 64 } : null
  let brushing = null
  let brushHeld = false
  const cover = new Map()
  let frame = { x: 0, y: 0, zoom: 1 }
  if (paletteIndex != null) state.palette.index = paletteIndex % state.palette.colors.length

  const emit = (type, x, y, extra) => state.events.push({ type, x, y, ...extra })
  const centerX = (o) => o.x + o.w / 2
  const feet = () => player.y + player.h
  const isBlock = (b) => !b.ghost && !b.oneWay
  const viewWidth = () => VIEW.width / camera.zoom
  const viewHeight = () => VIEW.height / camera.zoom

  function blockedAt(rect, ignore) {
    for (const s of walls) if (overlap(rect, s)) return true
    for (const b of bodies) if (b !== ignore && isBlock(b) && overlap(rect, b)) return true
    return false
  }

  function ridersOf(body) {
    return bodies.filter(
      (o) => o !== body && isBlock(o) && Math.abs(o.y + o.h - body.y) < 0.5 && o.x < body.x + body.w && o.x + o.w > body.x,
    )
  }

  function moveBodyX(body, dx, pushed = false) {
    if (!dx) return 0
    const startX = body.x
    const riders = ridersOf(body)
    body.x = clamp(body.x + dx, 0, level.width - body.w)
    const hit = (o) => {
      if (!overlap(body, o)) return
      body.x = dx > 0 ? Math.max(startX, Math.min(body.x, o.x - body.w)) : Math.min(startX, Math.max(body.x, o.x + o.w))
    }
    for (const s of walls) hit(s)
    for (const o of bodies) if (o !== body && isBlock(o)) hit(o)
    if (!pushed) hit(player)
    const moved = body.x - startX
    if (moved) for (const r of riders) moveBodyX(r, moved, pushed)
    return moved
  }

  function settleIntoHole(body) {
    if (!body.grounded) return
    const probe = { x: body.x + T.holeSnap, y: body.y + 1, w: body.w - 2 * T.holeSnap, h: body.h }
    if (blockedAt(probe, body) || overlap(probe, player)) return
    const aligned = Math.round(body.x / GRID) * GRID
    if (aligned === body.x || Math.abs(aligned - body.x) > T.holeSnap) return
    const here = { x: aligned, y: body.y, w: body.w, h: body.h }
    const below = { x: aligned, y: body.y + 1, w: body.w, h: body.h }
    if (blockedAt(here, body) || blockedAt(below, body) || overlap(here, player) || overlap(below, player)) return
    const riders = ridersOf(body)
    const delta = aligned - body.x
    body.x = aligned
    body.vx = 0
    for (const r of riders) moveBodyX(r, delta)
  }

  function notePush(body) {
    pushTimer = 0.15
    if (pushEventTimer <= 0) {
      pushEventTimer = 0.3
      emit('push', centerX(body), body.y + body.h, { id: body.id })
    }
  }

  function tryStepUp(o) {
    const depth = feet() - o.y
    if (player.vy < 0 || depth <= 0 || depth > T.stepUp) return false
    const lifted = { x: player.x, y: o.y - player.h, w: player.w, h: player.h }
    if (blockedAt(lifted)) return false
    player.y = lifted.y
    return true
  }

  function movePlayerX(dx, dir) {
    if (!dx) return
    const sign = Math.sign(dx)
    const limit = director.gate === null ? level.width : Math.min(level.width, Math.max(director.gate, player.x + player.w))
    player.x = clamp(player.x + dx, 0, limit - player.w)
    for (const s of walls) {
      if (!overlap(player, s) || tryStepUp(s)) continue
      player.x = sign > 0 ? s.x - player.w : s.x + s.w
      player.vx = 0
    }
    for (const b of bodies) {
      if (!isBlock(b) || !overlap(player, b) || tryStepUp(b)) continue
      if (dir === sign && b.pushable && b.grounded) {
        const base = grabbed === b ? T.dragSpeed : T.pushSpeed
        const speed = Math.min(T.pushSpeedMax, (base * T.pushPower) / b.mass)
        if (b.vx * sign < 0) b.vx = 0
        b.vx = approach(b.vx, sign * speed, ((T.pushAccel * T.pushPower) / b.mass) * STEP)
        b.pushedNow = true
        if (moveBodyX(b, b.vx * STEP, true)) {
          notePush(b)
          settleIntoHole(b)
        } else {
          b.vx = 0
        }
        player.vx = sign * Math.min(Math.abs(player.vx), Math.max(Math.abs(b.vx), 20))
      } else {
        player.vx = 0
      }
      player.x = sign > 0 ? b.x - player.w : b.x + b.w
    }
  }

  function movePlayerY(dy) {
    const before = feet()
    player.y += dy
    let ground = null
    const hit = (o, isSolid) => {
      if (!overlap(player, o)) return
      if (dy > 0) {
        player.y = o.y - player.h
        ground = { o, isSolid }
      } else {
        player.y = o.y + o.h
      }
      player.vy = 0
    }
    for (const s of walls) hit(s, true)
    if (dy > 0) for (const s of ledges) if (before <= s.y + 0.01) hit(s, true)
    for (const b of bodies) {
      if (b.ghost) continue
      if (!b.oneWay) hit(b, false)
      else if (dy > 0 && before <= b.y + 0.01) hit(b, false)
    }
    return ground
  }

  function freePlayer() {
    for (const b of bodies) {
      if (!isBlock(b) || !overlap(player, b)) continue
      const left = { x: b.x - player.w, y: player.y, w: player.w, h: player.h }
      const right = { x: b.x + b.w, y: player.y, w: player.w, h: player.h }
      const options = [left, right]
        .filter((r) => r.x >= 0 && r.x + r.w <= level.width && !blockedAt(r))
        .sort((p, q) => Math.abs(p.x - player.x) - Math.abs(q.x - player.x))
      if (options.length > 0) player.x = options[0].x
    }
  }

  function findGrab() {
    let best = null
    let bestScore = Infinity
    for (const b of bodies) {
      if (!isBlock(b) || !b.pushable || !b.grounded) continue
      const shared = Math.min(feet(), b.y + b.h) - Math.max(player.y, b.y)
      if (shared < player.h * 0.5) continue
      const right = b.x - (player.x + player.w)
      const left = player.x - (b.x + b.w)
      const side = right >= -1 && right <= T.grabReach ? 1 : left >= -1 && left <= T.grabReach ? -1 : 0
      if (!side) continue
      const score = (side > 0 ? right : left) + (side === player.facing ? 0 : 100)
      if (score < bestScore) {
        bestScore = score
        best = { body: b, gap: Math.max(0, side > 0 ? right : left) }
      }
    }
    return best
  }

  function grabSide() {
    return centerX(grabbed) > centerX(player) ? 1 : -1
  }

  function updateGrab(input) {
    if (grabbed) {
      const side = grabSide()
      const gap = side > 0 ? grabbed.x - (player.x + player.w) : player.x - (grabbed.x + grabbed.w)
      const shared = Math.min(feet(), grabbed.y + grabbed.h) - Math.max(player.y, grabbed.y)
      if (!input.grab || grabbed.ghost || !grabbed.grounded || gap > T.grabReach + 4 || shared < 4) grabbed = null
    }
    if (!grabbed && input.grab && player.onGround) {
      const found = findGrab()
      if (found) {
        grabbed = found.body
        grabGap = found.gap
      }
    }
    player.grabbing = Boolean(grabbed)
  }

  function pullGrabbed() {
    if (!grabbed) return
    const side = grabSide()
    const target = side > 0 ? player.x + player.w + grabGap : player.x - grabGap - grabbed.w
    const delta = target - grabbed.x
    if (delta * side >= -0.001) return
    grabbed.vx = 0
    grabbed.pushedNow = true
    if (moveBodyX(grabbed, delta)) {
      notePush(grabbed)
      settleIntoHole(grabbed)
    }
  }

  function startJump(dir, velocity) {
    player.vy = -velocity
    if (dir) player.vx = dir * T.airSpeed
    player.onGround = false
    jumping = true
    hopping = false
    jumpBuffer = 0
    coyote = 0
    grabbed = null
    player.grabbing = false
    player.squash = 1.3
    squashVelocity = 0
    emit('hop', centerX(player), feet(), { r: 2 })
  }

  // Dock's Dig Dive: the first place ahead, past a wall or up on a ledge too high to climb, where the
  // figure can stand; null when there is nothing to dig through
  function digSpot() {
    const dir = player.facing < 0 ? -1 : 1
    const here = feet()
    const solidsAt = (x) => [...walls, ...bodies.filter((b) => !b.ghost && !b.oneWay && b.kind !== 'cloud')].filter((o) => o.x < x + player.w && o.x + o.w > x)
    let passed = false
    for (let d = 16; d <= POWER.digReach; d += 8) {
      const x = player.x + dir * d
      if (x < 0 || x + player.w > level.width) break
      const column = solidsAt(x)
      const inWay = column.some((o) => o.y < here - 4 && o.y + o.h > player.y + 4)
      if (inWay) passed = true
      const tops = column.map((o) => o.y).filter((y) => y >= 0)
      if (!tops.length) continue
      const top = Math.min(...tops)
      if (!passed && here - top <= 64) continue
      const spot = { x, y: top - player.h, w: player.w, h: player.h }
      if (spot.y < 0) continue
      if (!column.some((o) => overlap(spot, o)) && !bodies.some((b) => !b.ghost && overlap(spot, b))) return spot
    }
    return null
  }

  function usePower() {
    if (!power.id || power.charge < 1 || state.mode !== 'play') return
    const dir = player.facing < 0 ? -1 : 1
    if (power.id === 'heart') {
      player.vy = -Math.sqrt(2 * T.gravity * POWER.heartHeight)
      player.onGround = false
      hopping = false
      jumping = false
    } else if (power.id === 'sling') {
      power.active = 'sling'
      power.until = state.time + POWER.slingTime
      player.onGround = false
      hopping = false
    } else if (power.id === 'frame') {
      const w = POWER.frameCells * GRID
      const x = clamp(dir > 0 ? player.x + player.w + 6 : player.x - 6 - w, 0, level.width - w)
      const body = makeBody({ id: `frame${++power.frames}`, kind: 'frame', x, y: feet(), w, h: 16 }, 0)
      body.expires = state.time + POWER.frameLife
      body.px = body.x
      body.py = body.y
      bodies.push(body)
    } else if (power.id === 'echo') {
      // three notes, each a step higher than the last, rising ahead of the figure
      // they climb from where the figure stands towards where it faces, and back away from any
      // wall in the way, so singing right in front of a wall still builds a way up it
      for (let i = 0; i < POWER.noteSteps; i++) {
        const w = POWER.noteWidth
        const y = feet() - (i + 1) * POWER.noteRise
        let x = clamp(centerX(player) + dir * (i * 30 - 10) - w / 2, 0, level.width - w)
        for (let k = 0; k < 40 && walls.some((o) => overlap({ x, y, w, h: 14 }, o)); k++) x = clamp(x - dir * 8, 0, level.width - w)
        const body = makeBody({ id: `note${++power.frames}`, kind: 'note', x, y, w, h: 14 }, 0)
        body.expires = state.time + POWER.noteLife
        body.px = body.x
        body.py = body.y
        body.tone = i
        bodies.push(body)
      }
    } else if (power.id === 'dig') {
      const spot = digSpot()
      if (!spot) {
        emit('powerFizzle', centerX(player), feet(), { id: power.id })
        return
      }
      emit('dig', centerX(player), feet(), { id: 'in' })
      player.x = spot.x
      player.y = spot.y
      player.px = player.x
      player.py = player.y
      player.vx = 0
      player.vy = 0
      emit('dig', centerX(player), feet(), { id: 'out' })
    }
    power.charge = 0
    emit('power', centerX(player), feet(), { id: power.id })
  }

  function stepPowers() {
    for (const body of [...bodies]) if (body.expires && state.time >= body.expires) {
      emit('return', centerX(body), body.y, { id: body.id })
      removeBody(body)
    }
    if (power.active === 'sling' && state.time >= power.until) power.active = null
  }

  function stepPlayer(input, jumpPressed) {
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    const wasOnGround = player.onGround
    const fallSpeed = player.vy

    freePlayer()
    updateGrab(input)
    if (grabbed) player.facing = grabSide()
    else if (dir) player.facing = dir
    if (dir) lookDir = dir

    jumpBuffer = jumpPressed ? T.jumpBuffer : Math.max(0, jumpBuffer - STEP)
    coyote = player.onGround ? T.coyote : Math.max(0, coyote - STEP)
    hopRest = Math.max(0, hopRest - STEP)
    if (player.onGround) airJumpsLeft = T.airJumps

    const risen = hopBase - feet()
    if (jumpBuffer > 0 && coyote > 0 && !hopping) {
      startJump(dir, T.jumpVelocity)
    } else if (jumpBuffer > 0 && hopping && risen > -8) {
      startJump(dir, Math.sqrt(2 * T.gravity * Math.max(8, fullJumpHeight - risen)))
    } else if (jumpBuffer > 0 && !player.onGround && airJumpsLeft > 0) {
      airJumpsLeft--
      startJump(dir, T.jumpVelocity * T.airJumpScale)
    } else if (player.onGround && dir && hopRest <= 0) {
      player.vy = -(grabbed ? T.dragHopVelocity : T.hopVelocity)
      player.vx = dir * (grabbed ? T.dragSpeed : T.hopSpeed)
      player.onGround = false
      hopping = true
      hopBase = feet()
      coyote = 0
      player.squash = 1.15
      squashVelocity = 0
      emit('hop', centerX(player), feet(), { r: 1 })
    }

    if (jumping && !input.jump && player.vy < -T.jumpCut) player.vy = -T.jumpCut
    if (player.vy >= 0) jumping = false

    if (player.onGround) {
      player.vx = approach(player.vx, 0, T.groundFriction * STEP)
    } else if (dir) {
      const top = grabbed ? T.dragSpeed : hopping && Math.abs(player.vx) <= T.hopSpeed ? T.hopSpeed : T.airSpeed
      player.vx = approach(player.vx, dir * top, T.airAccel * STEP)
    } else {
      player.vx = approach(player.vx, 0, T.airDrag * STEP)
    }

    if (power.active === 'sling') {
      // Bubble Sling: a fast, nearly level glide in the facing direction
      player.vx = (player.facing < 0 ? -1 : 1) * POWER.slingSpeed
      player.vy = -24
    }
    let gravity = power.active === 'sling' ? 0 : T.gravity
    if (player.vy > 0) gravity *= T.fallGravityScale
    else if (jumping && input.jump && player.vy > -T.apexSpeed) gravity *= T.apexGravityScale
    player.vy = Math.min(T.maxFall, player.vy + gravity * STEP)

    movePlayerX(player.vx * STEP, dir)
    pullGrabbed()
    const ground = movePlayerY(player.vy * STEP)
    player.onGround = Boolean(ground)
    // the first time it stands on a piece it moved with the crane
    const piece = ground?.o
    if (piece && crane?.operate && heavy(piece) && !piece.usedOnce && (piece.x !== piece.home.x || piece.y !== piece.home.y)) {
      piece.usedOnce = true
      emit('used', centerX(player), feet(), { id: 'piece' })
      charge('used')
    }
    // drawn paths: land on them from above and follow their slope (a little higher each step at most)
    if (!player.onGround && player.vy >= 0 && paths.length) {
      const f = feet()
      const y = pathSurface(centerX(player), f - T.pathClimb - player.vy * STEP, f + 2)
      if (y !== null && !walls.some((o) => overlap({ x: player.x, y: y - player.h, w: player.w, h: player.h }, o))) {
        player.y = y - player.h
        player.vy = 0
        player.onGround = true
        // the first time the figure stands on a path it drew: a creative moment
        if (surfacePath && !surfacePath.used) {
          surfacePath.used = true
          emit('used', centerX(player), feet(), { id: 'path' })
          charge('used')
        }
      }
    }

    if (ground?.isSolid && player.x >= ground.o.x && player.x + player.w <= ground.o.x + ground.o.w) {
      safe = { x: player.x, y: player.y }
    }

    if (player.onGround && !wasOnGround) {
      const impact = clamp(fallSpeed / 600, 0.2, 1)
      hopping = false
      player.squash = 1 - 0.35 * impact
      squashVelocity = 0
      hopRest = T.hopRest + 0.05 * impact
      emit('land', centerX(player), feet(), { r: impact })
    }

    if (player.y > level.height + 120) {
      player.x = safe.x
      player.y = safe.y
      player.px = player.x
      player.py = player.y
      player.vx = 0
      player.vy = 0
      hopping = false
      grabbed = null
      emit('respawn', centerX(player), feet())
    }

    pushTimer = Math.max(0, pushTimer - STEP)
    pushEventTimer = Math.max(0, pushEventTimer - STEP)
    player.pushing = pushTimer > 0

    squashVelocity += (1 - player.squash) * 420 * STEP
    squashVelocity *= Math.exp(-16 * STEP)
    player.squash = clamp(player.squash + squashVelocity * STEP, 0.55, 1.4)
  }

  function stepBodies() {
    for (const body of bodies) {
      if (!body.ghost && !body.pushedNow && body.vx) {
        body.vx = body.grounded ? approach(body.vx, 0, T.bodyFriction * STEP) : 0
        if (body.vx && moveBodyX(body, body.vx * STEP)) settleIntoHole(body)
        else body.vx = 0
      }
      body.pushedNow = false
    }
    const order = bodies.filter((b) => !b.ghost && b.gravity).sort((a, b) => b.y - a.y)
    for (const body of order) {
      const wasGrounded = body.grounded
      const fallSpeed = body.vy
      const previousBottom = body.y + body.h
      body.vy = Math.min(T.maxFall, body.vy + T.gravity * STEP)
      body.y += body.vy * STEP
      body.grounded = false
      const hit = (o) => {
        if (!overlap(body, o)) return
        body.y = o.y - body.h
        body.vy = 0
        body.grounded = true
      }
      for (const s of walls) hit(s)
      for (const s of ledges) if (previousBottom <= s.y + 0.01) hit(s)
      for (const o of bodies) {
        if (o === body || o.ghost || o.y < body.y) continue
        if (!o.oneWay || previousBottom <= o.y + 0.01) hit(o)
      }
      if (previousBottom <= player.y + 1) hit(player)
      if (body.grounded && !wasGrounded && fallSpeed > 120) {
        emit('land', centerX(body), body.y + body.h, { id: body.id, r: clamp(fallSpeed / 600, 0.2, 1) })
      }
      if (body.y > level.height + 200) {
        body.x = body.home.x
        body.y = body.home.y
        body.px = body.x
        body.py = body.y
        body.vx = 0
        body.vy = 0
      }
    }
  }

  function stepReturns() {
    for (const body of bodies) {
      if (!body.returns || body.ghost) continue
      // dropped into a pit: it falls out of the world and comes back to where it started
      if (body.y > level.height + 120 && !blockedAt({ x: body.home.x, y: body.home.y, w: body.w, h: body.h }, body)) {
        body.x = body.home.x
        body.y = body.home.y
        body.px = body.x
        body.py = body.y
        body.vx = 0
        body.vy = 0
        body.grounded = false
        emit('return', centerX(body), body.y + body.h, { id: body.id })
        continue
      }
      const cx = centerX(body)
      const cy = body.y + body.h / 2
      const inLost = lost.some((r) => inside(cx, cy, r))
      const resting = body.grounded && body.x === body.px && body.y === body.py && body !== grabbed
      body.lostTime = inLost && resting ? body.lostTime + STEP : 0
      if (body.lostTime < T.returnDelay) continue
      const home = { x: body.home.x, y: body.home.y, w: body.w, h: body.h }
      const ridden = near(feet(), body.y) && player.x < body.x + body.w && player.x + player.w > body.x
      if (ridden || blockedAt(home, body) || overlap(home, player)) continue
      body.x = home.x
      body.y = home.y
      body.px = body.x
      body.py = body.y
      body.vx = 0
      body.vy = 0
      body.grounded = false
      body.lostTime = 0
      emit('return', centerX(body), body.y + body.h, { id: body.id })
    }
  }

  function removeBody(body) {
    const i = bodies.indexOf(body)
    if (i >= 0) bodies.splice(i, 1)
  }

  function stepThrows() {
    while (director.throws.length > 0 && director.throws[0].at <= state.time) {
      const order = director.throws.shift()
      const i = waiting.findIndex((b) => b.id === order.id)
      if (i < 0) continue
      const body = waiting.splice(i, 1)[0]
      const from = order.from ?? { x: centerX(owl) - body.w / 2, y: owl.y + owl.h / 2 - body.h / 2 }
      body.x = from.x
      body.y = from.y
      body.px = body.x
      body.py = body.y
      body.ghost = true
      body.flight = { time: 0, from }
      bodies.push(body)
      emit('throw', centerX(body), body.y + body.h / 2, { id: body.id })
    }
    for (const body of bodies) {
      if (!body.flight) continue
      body.flight.time += STEP
      const k = clamp(body.flight.time / T.throwTime, 0, 1)
      body.x = mix(body.flight.from.x, body.home.x, k)
      body.y = mix(body.flight.from.y, body.home.y, k) - Math.sin(Math.PI * k) * T.throwArc
      if (k < 1) continue
      body.flight = null
      body.ghost = false
      body.vy = 0
      body.grounded = false
      emit('land', centerX(body), body.y + body.h, { id: body.id, r: 0.8 })
    }
  }

  function fits(body, x, y) {
    const rect = { x, y, w: body.w, h: body.h }
    if (rect.x < 0 || rect.x + rect.w > level.width) return false
    if (overlap(rect, player)) return false
    for (const s of walls) if (overlap(rect, s)) return false
    for (const b of bodies) if (b !== body && !b.ghost && overlap(rect, b)) return false
    return true
  }

  function findFree(body) {
    if (fits(body, body.x, body.y)) return { x: body.x, y: body.y }
    for (let r = 4; r <= T.dropSearch; r += 4) {
      const options = [
        [0, -r],
        [r, 0],
        [-r, 0],
        [r, -r],
        [-r, -r],
        [0, r],
      ]
      for (const [dx, dy] of options) if (fits(body, body.x + dx, body.y + dy)) return { x: body.x + dx, y: body.y + dy }
    }
    return null
  }

  function release(body, x, y) {
    body.x = x
    body.y = y
    body.px = x
    body.py = y
    body.vx = 0
    body.vy = 0
    body.grounded = false
    body.ghost = false
    body.held = false
    body.angle = 0
    carried = null
    cursor.holding = null
    cursor.blocked = false
    emit('drop', centerX(body), body.y + body.h / 2, { id: body.id })
    if (crane?.operate && heavy(body)) charge('build')
  }

  function tryDrop() {
    const snapped = { x: Math.round(carried.x / T.dropGrid) * T.dropGrid, y: Math.round(carried.y / T.dropGrid) * T.dropGrid }
    if (fits(carried, snapped.x, snapped.y)) {
      release(carried, snapped.x, snapped.y)
      return true
    }
    const spot = findFree(carried)
    if (!spot) return false
    release(carried, spot.x, spot.y)
    return true
  }

  function frameCreative() {
    const me = { x: player.x, y: player.y, w: player.w, h: player.h }
    // with the ramp pen picked the view stays on the figure, so the way ahead is in view to draw on
    const things = pen.active ? [] : [...flowers.filter((f) => !f.painted), ...bodies.filter((b) => b.movable && !b.ghost)]
    if (state.drawing.active && !pen.active) things.push(state.drawing)
    if (state.pathArea) things.push(state.pathArea)
    let best = null
    let bestDistance = T.creativeFrameReach
    for (const thing of things) {
      const dx = Math.max(thing.x - (me.x + me.w), 0, me.x - (thing.x + thing.w))
      const dy = Math.max(thing.y - (me.y + me.h), 0, me.y - (thing.y + thing.h))
      const distance = Math.hypot(dx, dy)
      if (distance < bestDistance) {
        bestDistance = distance
        best = thing
      }
    }
    const left = Math.min(me.x, best?.x ?? me.x)
    const right = Math.max(me.x + me.w, best ? best.x + best.w : 0)
    const top = Math.min(me.y, best?.y ?? me.y)
    const bottom = Math.max(me.y + me.h, best ? best.y + best.h : 0)
    const fit = Math.min(VIEW.width / (right - left + 2 * T.creativeFrameMargin), VIEW.height / (bottom - top + 2 * T.creativeFrameMargin))
    frame = { x: (left + right) / 2, y: (top + bottom) / 2, zoom: clamp(fit, 1, Math.min(T.creativeZoom, director.creativeZoom)) }
  }

  function cursorFromPointer() {
    cursor.x = camera.x + pointerTarget.x / camera.zoom
    cursor.y = camera.y + pointerTarget.y / camera.zoom
  }

  function setMode(mode) {
    if (state.mode === mode) return
    if (mode === 'play') {
      if (carried && !tryDrop()) release(carried, carryOrigin.x, carryOrigin.y)
      endStroke()
      brushing = null
      cursor.visible = false
    } else {
      if (director.hintUntil === 'creative') director.hint = null
      frameCreative()
      pointerLive = Boolean(pointerTarget)
      if (pointerLive) {
        cursorFromPointer()
      } else {
        cursor.x = centerX(player)
        cursor.y = player.y + player.h / 2
      }
      cursor.px = cursor.x
      cursor.py = cursor.y
      cursor.visible = true
      actionDown = false
    }
    state.mode = mode
    emit('mode', centerX(player), player.y, { id: mode })
  }

  // what the operated crane can lift: planks, beams and heavy blocks
  const heavy = (b) => b.kind === 'plank' || b.kind === 'crate'

  // The crane the player operates: it parks for good, wears the player's drawing, and turns every
  // plank into something the player can hook (tap), carry (drag) and set down (lift the finger).
  function parkCrane() {
    const planks = bodies.filter((b) => heavy(b) && !b.flight)
    const d = state.drawing
    const cx = planks.length ? (Math.min(...planks.map((b) => b.x)) + Math.max(...planks.map((b) => b.x + b.w))) / 2 : d.x + d.w / 2
    const top = planks.length ? Math.min(...planks.map((b) => b.y)) : d.y + d.h
    const restY = Math.max(camera.y + 24, top - T.craneHeight - 120)
    const body = makeBody({ id: 'crane', kind: 'crane', x: cx - T.craneWidth / 2, y: Math.min(camera.y, restY) - T.craneHeight - 20, w: T.craneWidth, h: T.craneHeight }, 0)
    body.ghost = true
    body.px = body.x
    body.py = body.y
    const lengths = new Map()
    for (const line of strokes) lengths.set(line.color, (lengths.get(line.color) ?? 0) + strokeLength([line]))
    body.color = [...lengths.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] ?? state.palette.colors[state.palette.index]
    // the drawing, in 0..1 of the drawing box, for the panel on the crane
    body.sketch = strokes.map((line) => ({ color: line.color, points: line.map((pt) => ({ x: (pt.x - d.x) / d.w, y: (pt.y - d.y) / d.h })) }))
    const side = cx + 150 < level.width - 60 ? 1 : -1
    body.mastX = cx + side * 150
    body.hookX = cx
    body.hookY = restY + 70
    bodies.push(body)
    for (const plank of planks) plank.movable = true
    crane = { operate: true, body, restY, time: 0, fromY: body.y, swing: 0, swingSpeed: 0, lastX: cx }
    state.drawing.active = false
    endStroke()
    emit('crane', centerX(body), restY + T.craneHeight, { id: body.id })
    charge('crane')
  }

  function stepOperatedCrane() {
    const { body } = crane
    crane.time += STEP
    if (crane.time <= T.craneArrive) {
      body.y = mix(crane.fromY, crane.restY, ease(crane.time / T.craneArrive))
      body.hookY = body.y + 70
      return
    }
    body.y = crane.restY
    const load = carried && heavy(carried) ? carried : null
    const want = load ? centerX(load) : body.hookX
    // the trolley runs along the jib to stay over the load, within the jib's reach
    const trolley = clamp(want, body.mastX - T.craneReach, body.mastX + T.craneReach)
    body.x = approach(body.x, trolley - T.craneWidth / 2, 900 * STEP)
    const speed = (centerX(body) - crane.lastX) / STEP
    crane.lastX = centerX(body)
    // a load on a rope sways against the trolley's motion and settles
    crane.swingSpeed += (-crane.swing * 60 - crane.swingSpeed * 5 - speed * 0.02) * STEP
    crane.swing += crane.swingSpeed * STEP
    if (load) {
      body.hookX = centerX(load)
      body.hookY = load.y
      load.angle = clamp(crane.swing, -0.25, 0.25)
    } else {
      body.hookX = approach(body.hookX, centerX(body), 600 * STEP)
      body.hookY = approach(body.hookY, crane.restY + 70, 500 * STEP)
    }
  }

  function startCrane() {
    if (state.drawing.crane === 'operate') {
      parkCrane()
      return
    }
    const planks = bodies.filter((b) => b.kind === 'plank' && !b.flight)
    if (planks.length === 0) return
    if (carried && carried.kind === 'plank') {
      carried.held = false
      carried = null
      cursor.holding = null
      cursor.blocked = false
    }
    const left = Math.min(...planks.map((b) => b.x))
    const right = Math.max(...planks.map((b) => b.x + b.w))
    const top = Math.min(...planks.map((b) => b.y))
    const middle = (left + right) / 2
    const restY = top - T.craneHeight - 40
    const body = makeBody({ id: 'crane', kind: 'crane', x: middle - T.craneWidth / 2, y: Math.min(camera.y, restY) - T.craneHeight - 20, w: T.craneWidth, h: T.craneHeight }, 0)
    body.ghost = true
    body.px = body.x
    body.py = body.y
    const lengths = new Map()
    for (const line of strokes) lengths.set(line.color, (lengths.get(line.color) ?? 0) + strokeLength([line]))
    body.color = [...lengths.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] ?? state.palette.colors[state.palette.index]
    body.hookX = middle
    body.hookY = body.y + 34
    bodies.push(body)
    for (const plank of planks) {
      plank.ghost = true
      plank.vx = 0
      plank.vy = 0
    }
    crane = {
      body,
      planks,
      time: 0,
      fromY: body.y,
      restY,
      top,
      middle,
      side: middle >= centerX(player) ? 1 : -1,
      offsets: planks.map((b) => ({ x: b.x + b.w / 2 - middle, y: b.y + b.h / 2 - top })),
    }
    state.drawing.active = false
    endStroke()
    emit('crane', centerX(body), restY + T.craneHeight, { id: body.id })
  }

  function stepCrane() {
    if (!crane) return
    if (crane.operate) {
      stepOperatedCrane()
      return
    }
    crane.time += STEP
    const { body, planks, top, middle, side } = crane
    const t = crane.time
    const grabAt = T.craneArrive + T.craneLower
    if (t <= T.craneArrive) {
      body.y = mix(crane.fromY, crane.restY, ease(t / T.craneArrive))
      body.hookX = middle
      body.hookY = body.y + 34
      return
    }
    if (t <= grabAt) {
      body.y = crane.restY
      body.hookX = middle
      body.hookY = mix(crane.restY + 34, top, ease((t - T.craneArrive) / T.craneLower))
      return
    }
    const since = t - grabAt
    const jerk = Math.min(1, since / T.craneJerk)
    const lift = 10 * (1 - (1 - jerk) * (1 - jerk))
    const u = clamp((since - T.craneJerk) / T.craneSwing, 0, 1)
    const e = ease(u)
    const leave = ease(clamp((u - 0.45) / 0.55, 0, 1))
    body.y = crane.restY - leave * (crane.restY + 20 - (camera.y - 300))
    const pivotY = body.y + 20
    const rope = mix(top - lift - (crane.restY + 20), 60, e)
    const swing = side * 1.25 * e
    const drift = side * 140 * leave
    body.x = middle - T.craneWidth / 2 + drift
    body.hookX = middle + drift + rope * Math.sin(swing)
    body.hookY = pivotY + rope * Math.cos(swing)
    const angle = swing * 0.5 + side * 0.4 * Math.exp(-2.4 * since) * Math.sin(10 * since)
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    planks.forEach((plank, i) => {
      const o = crane.offsets[i]
      plank.x = body.hookX + o.x * cos - o.y * sin - plank.w / 2
      plank.y = body.hookY + o.x * sin + o.y * cos - plank.h / 2
      plank.angle = angle
    })
    if (u < 1) return
    for (const plank of planks) removeBody(plank)
    removeBody(body)
    strokes.length = 0
    crane = null
  }

  // marks the guide's outline points near a new stroke point as covered
  function coverGuide(px, py) {
    const d = state.drawing
    if (!d.guide || !d.samples?.length) return
    const reach = GUIDE_REACH * Math.max(d.w, d.h)
    let count = 0
    d.samples.forEach(([u, v], i) => {
      if (!d.covered[i] && Math.hypot(d.x + u * d.w - px, d.y + v * d.h - py) <= reach) d.covered[i] = 1
      count += d.covered[i]
    })
    d.coverage = count / d.samples.length
  }

  function judge() {
    const total = strokeLength(strokes)
    if (entries[entryIndex]?.done?.gift) {
      if (gifted || !state.drawing.active) return
      if (state.drawing.guide ? state.drawing.coverage < T.guideCoverage : total < T.giftStrokeLength) return
      gifted = true
      state.drawing.active = false
      emit('gift', state.drawing.x + state.drawing.w / 2, state.drawing.y + state.drawing.h / 2)
      charge('gift')
      return
    }
    if (judging || crane || !state.drawing.active) return
    if (state.drawing.guide ? state.drawing.coverage < T.guideCoverage : total < judgedLength + T.craneStrokeLength) return
    judgedLength = total
    const result = recognize(strokes.map((s) => s.map((p) => ({ x: p.x, y: p.y }))))
    if (result && typeof result.then === 'function') {
      judging = true
      result.then(
        (label) => {
          answer = label ?? null
        },
        () => {
          answer = null
        },
      )
    } else {
      answer = result ?? null
    }
  }

  function endStroke() {
    if (!stroke) return
    stroke = null
    judge()
  }

  function pressAction() {
    if (carried) {
      tryDrop()
      return
    }
    const body = [...bodies].reverse().find((b) => b.movable && !b.ghost && inside(cursor.x, cursor.y, b, T.cursorMargin))
    if (body) {
      carried = body
      carryOffset = { x: cursor.x - body.x, y: cursor.y - body.y }
      carryOrigin = { x: body.x, y: body.y }
      carryFrom = { x: cursor.x, y: cursor.y }
      body.ghost = true
      body.held = true
      body.vx = 0
      body.vy = 0
      if (grabbed === body) grabbed = null
      cursor.holding = body.id
      emit('grab', centerX(body), body.y + body.h / 2, { id: body.id })
      return
    }
    if (flowerAt(cursor.x, cursor.y)) return
    const field = pathField()
    if (field && inside(cursor.x, cursor.y, field) && !(state.drawing.active && inside(cursor.x, cursor.y, state.drawing))) {
      pathStroke = { color: state.palette.colors[state.palette.index], points: [{ x: cursor.x, y: cursor.y }], field }
      paths.push(pathStroke)
      while (paths.filter((p) => p !== pathStroke).length >= T.pathsKept) paths.splice(paths.findIndex((p) => p !== pathStroke), 1)
      emit('stroke', cursor.x, cursor.y, { id: 'path' })
      return
    }
    if (state.drawing.active && inside(cursor.x, cursor.y, state.drawing) && strokes.reduce((n, s) => n + s.length, 0) < T.strokePoints) {
      stroke = [{ x: cursor.x, y: cursor.y }]
      coverGuide(cursor.x, cursor.y)
      stroke.color = state.palette.colors[state.palette.index]
      strokes.push(stroke)
    }
  }

  function flowerAt(x, y) {
    return flowers.find((f) => inside(x, y, f, T.flowerMargin))
  }

  function dab(flower, x, y) {
    let cells = cover.get(flower)
    const n = Math.round(flower.w / T.flowerCell)
    const m = Math.round(flower.h / T.flowerCell)
    if (!cells) {
      cells = new Uint8Array(n * m)
      cover.set(flower, cells)
    }
    let filled = 0
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5) * T.flowerCell
        const cy = (j + 0.5) * T.flowerCell
        if (Math.hypot(cx - x, cy - y) <= T.brushRadius + T.flowerCell / 2) cells[j * n + i] = 1
        filled += cells[j * n + i]
      }
    }
    if (!flower.painted) flower.progress = Math.min(1, filled / cells.length / T.flowerCoverage)
  }

  function sweep(flower, from, to) {
    const span = Math.hypot(to.x - from.x, to.y - from.y)
    const steps = Math.max(1, Math.ceil(span / 3))
    for (let i = 0; i <= steps; i++) dab(flower, mix(from.x, to.x, i / steps), mix(from.y, to.y, i / steps))
    if (flower.painted || flower.progress < 1) return
    flower.painted = true
    state.energy = flowers.filter((f) => f.painted).length / flowers.length
    emit('paint', flower.x + flower.w / 2, flower.y + flower.h / 2, { id: flower.id })
    addSpot(flower.x + flower.w / 2, flower.y + flower.h / 2, 190, 1)
    charge('paint')
  }

  function brush() {
    strokeClock = Math.max(0, strokeClock - STEP)
    daubClock = Math.max(0, daubClock - STEP)
    const painting = actionDown && !carried && !stroke && !pathStroke
    const flower = painting ? flowers.find((f) => inside(cursor.x, cursor.y, f, T.flowerMargin)) : null
    const dragged = painting && brushHeld
    brushHeld = painting
    if (!flower) {
      if (brushing && dragged) {
        const last = brushing.line.points[brushing.line.points.length - 1]
        sweep(brushing.flower, last, { x: cursor.x - brushing.flower.x, y: cursor.y - brushing.flower.y })
      }
      brushing = null
      if (painting && daubClock <= 0) {
        daubClock = 0.04
        emit('daub', cursor.x, cursor.y, { r: state.palette.index })
        if (hutBox && inside(cursor.x, cursor.y, hutBox)) hutPaint++
        addSpot(cursor.x, cursor.y, 120, 0.09)
      }
      return
    }
    const color = state.palette.colors[state.palette.index]
    const point = { x: cursor.x - flower.x, y: cursor.y - flower.y }
    const count = flower.strokes.reduce((n, line) => n + line.points.length, 0)
    let from = point
    if (!brushing || brushing.flower !== flower || brushing.line.color !== color) {
      if (dragged && brushing?.flower !== flower) from = { x: cursor.px - flower.x, y: cursor.py - flower.y }
      brushing = { flower, line: { color, points: [point] } }
      if (count < T.flowerPoints) flower.strokes.push(brushing.line)
    } else {
      from = brushing.line.points[brushing.line.points.length - 1]
      if (Math.hypot(point.x - from.x, point.y - from.y) < T.flowerPointStep) return
      brushing.line.points.push(point)
      if (count >= T.flowerPoints) brushing.line.points.shift()
    }
    sweep(flower, from, point)
    if (strokeClock <= 0) {
      strokeClock = T.strokeEvery
      emit('stroke', cursor.x, cursor.y, { id: flower.id })
    }
  }

  function pickColor(index) {
    const n = state.palette.colors.length
    const next = ((index % n) + n) % n
    if (next === state.palette.index) return
    state.palette.index = next
    emit('color', cursor.x, cursor.y, { id: next })
  }

  function releaseAction() {
    if (carried && Math.hypot(cursor.x - carryFrom.x, cursor.y - carryFrom.y) > T.dragDrop) tryDrop()
    endStroke()
    if (pathStroke) {
      if (pathStroke.points.length < 2) paths.splice(paths.indexOf(pathStroke), 1)
      else {
        emit('path', pathStroke.points[0].x, pathStroke.points[0].y, { r: pathStroke.points.length })
        if (pathMode === 'ability') {
          pen.active = false
          pen.readyAt = state.time + T.pathCooldown
        }
      }
      pathStroke = null
    }
  }

  // the highest drawn-path surface at x between y top and y bottom, or null (`surfacePath` is the
  // path it belongs to)
  let surfacePath = null
  function pathSurface(x, top, bottom) {
    let best = null
    surfacePath = null
    for (const p of paths) {
      const pts = p.points
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        const lo = Math.min(a.x, b.x)
        const hi = Math.max(a.x, b.x)
        if (x < lo || x > hi || hi - lo < 0.01) continue
        const y = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x)
        if (y >= top && y <= bottom && (best === null || y < best)) {
          best = y
          surfacePath = p
        }
      }
    }
    return best
  }

  function stepCreative(input, edges) {
    if (state.mode === 'creative' && (edges.creative || edges.back)) setMode('play')
    else if (edges.creative && director.creative) setMode('creative')
    if (state.mode === 'creative' && !director.creative) setMode('play')
    if (state.mode !== 'creative') return

    const kx = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    const ky = (input.down ? 1 : 0) - (input.up ? 1 : 0)
    const scale = kx && ky ? Math.SQRT1_2 : 1
    cursor.x += kx * scale * T.cursorSpeed * STEP
    cursor.y += ky * scale * T.cursorSpeed * STEP
    if (kx || ky) pointerLive = false
    if (pointerTarget?.fresh) pointerLive = true
    if (pointerTarget) pointerTarget.fresh = false
    if (pointerLive && pointerTarget) cursorFromPointer()
    cursor.x = clamp(cursor.x, camera.x, camera.x + viewWidth())
    cursor.y = clamp(cursor.y, camera.y, camera.y + viewHeight())

    if (carried && crane?.operate && heavy(carried)) {
      const reach = crane.body.mastX
      const tx = clamp(cursor.x - carryOffset.x, Math.max(0, reach - T.craneReach - carried.w / 2), Math.min(level.width - carried.w, reach + T.craneReach - carried.w / 2))
      const ty = Math.max(crane.restY + 40, cursor.y - carryOffset.y)
      const k = 1 - Math.exp(-T.craneFollow * STEP)
      carried.x += (tx - carried.x) * k
      carried.y += (ty - carried.y) * k
      cursor.blocked = !fits(carried, carried.x, carried.y)
    } else if (carried) {
      carried.x = clamp(cursor.x - carryOffset.x, 0, level.width - carried.w)
      carried.y = cursor.y - carryOffset.y
      cursor.blocked = !fits(carried, carried.x, carried.y)
    }
    if (edges.pen && pathMode === 'ability' && penReady() && !pathStroke) {
      pen.active = !pen.active
      frameCreative()
    }
    if (edges.pick !== null && edges.pick >= 1 && edges.pick <= state.palette.colors.length) pickColor(edges.pick - 1)
    if (edges.cycle) pickColor(state.palette.index + edges.cycle)
    if (edges.press) {
      actionDown = true
      pressAction()
    }
    if (edges.release) {
      actionDown = false
      releaseAction()
    }
    brush()

    if (pathStroke) {
      const a = pathStroke.field
      const last = pathStroke.points[pathStroke.points.length - 1]
      const x = clamp(cursor.x, a.x, a.x + a.w)
      const y = clamp(cursor.y, a.y, a.y + a.h)
      if (Math.hypot(x - last.x, y - last.y) >= T.pathStep) pathStroke.points.push({ x, y })
    }
    if (stroke) {
      const last = stroke[stroke.length - 1]
      const x = clamp(cursor.x, state.drawing.x, state.drawing.x + state.drawing.w)
      const y = clamp(cursor.y, state.drawing.y, state.drawing.y + state.drawing.h)
      if (Math.hypot(x - last.x, y - last.y) >= T.strokeStep) {
        stroke.push({ x, y })
        coverGuide(x, y)
      }
    }
  }

  function applyAnswer() {
    if (answer === undefined) return
    const label = answer
    answer = undefined
    judging = false
    if (label === 'crane') startCrane()
  }

  function showBubble(bubble) {
    state.bubble = { who: bubble.who, text: bubble.text }
    director.bubbleUntil = bubble.for ? state.time + bubble.for : Infinity
    const at = bubble.who === 'owl' ? owl : player
    emit('bubble', centerX(at), at.y, { id: bubble.who })
  }

  function stepIdle() {
    const idle = director.idle
    if (!idle) return
    const total = flowers.reduce((sum, f) => sum + f.progress, 0)
    if (total > idle.total) {
      idle.clock = 0
      idle.due = idle.after
    }
    idle.total = total
    idle.clock += STEP
    if (idle.clock < idle.due || state.bubble) return
    showBubble(idle.bubble)
    idle.due = idle.clock + idle.every
  }

  function runStep(step) {
    const now = state.time
    if ('lock' in step) director.lock = Boolean(step.lock)
    if ('creative' in step) {
      director.creative = Boolean(step.creative)
      director.creativeZoom = step.creative?.zoom ?? T.creativeZoom
    }
    if ('idle' in step) {
      director.idle = step.idle
        ? { after: step.idle.after ?? 12, every: step.idle.every ?? 20, bubble: step.idle.bubble, clock: 0, due: step.idle.after ?? 12, total: flowers.reduce((sum, f) => sum + f.progress, 0) }
        : null
    }
    if ('hint' in step) {
      director.hint = (typeof step.hint === 'string' ? step.hint : step.hint?.text) ?? null
      director.hintUntil = step.hint?.until ?? null
    }
    if ('visible' in step) player.visible = Boolean(step.visible)
    if (step.next && hasNext) state.next = true
    if (step.rise) emit('rise', bucketBox.x + bucketBox.w / 2, bucketBox.y, { r: step.rise.for ?? 1.5 })
    if (step.burst) {
      const at = step.burst === true ? {} : step.burst
      emit('burst', at.x ?? bucketBox.x + bucketBox.w / 2, at.y ?? camera.y + viewHeight() * 0.2)
    }
    if ('gate' in step) director.gate = step.gate ?? null
    if ('mood' in step) player.mood = step.mood
    if ('owl' in step) {
      if (!step.owl) {
        director.owlPath = null
        owl.visible = false
      } else {
        if (step.owl.path) {
          director.owlPath = step.owl.path
          director.owlStart = now
          const first = samplePath(step.owl.path, 0)
          owl.x = first.x
          owl.y = first.y
          if (!owl.visible) {
            owl.px = owl.x
            owl.py = owl.y
          }
        }
        if (step.owl.mood) owl.mood = step.owl.mood
        if ('vacuum' in step.owl) director.owlVacuum = Boolean(step.owl.vacuum)
        owl.visible = true
      }
    }
    if ('bubble' in step) {
      if (!step.bubble) {
        state.bubble = null
      } else {
        showBubble(step.bubble)
      }
    }
    if ('camera' in step) {
      director.cam = step.camera ?? null
      director.camUntil = step.camera?.for ? now + step.camera.for : Infinity
      director.camChanged = now
    }
    if (step.drain) {
      const seconds = step.drain.for ?? 2
      director.color = { from: state.color, to: 0, start: now, seconds }
      director.drainUntil = now + seconds
      emit('drain', centerX(owl), owl.y + owl.h / 2, { r: seconds })
    }
    if (step.flood) {
      const seconds = step.flood.for ?? T.floodTime
      director.color = { from: state.color, to: 1, start: now, seconds }
      emit('flood', bucketBox.x + bucketBox.w / 2, bucketBox.y + bucketBox.h / 2, { r: seconds })
    }
    if (step.shake) director.shake = { start: now, seconds: step.shake.for ?? 0.5, strength: step.shake.strength ?? 6 }
    if (step.dark) director.dark = { from: state.dark, to: step.dark.to ?? 1, start: now, seconds: step.dark.for ?? 0.5 }
    if (step.throw) {
      step.throw.ids.forEach((id, i) => director.throws.push({ at: now + i * T.throwGap, id, from: step.throw.from }))
      director.throws.sort((p, q) => p.at - q.at)
    }
    if ('sign' in step) {
      if (step.sign) Object.assign(state.sign, { x: step.sign.x, y: step.sign.y, key: step.sign.key, visible: true })
      else state.sign.visible = false
    }
    if ('palette' in step) state.palette.visible = Boolean(step.palette)
    if ('bucket' in step) state.bucket.visible = Boolean(step.bucket)
    if ('pathArea' in step) state.pathArea = pathMode === 'fields' && step.pathArea ? { ...step.pathArea } : null
    if ('drawing' in step) {
      strokes.length = 0
      stroke = null
      judgedLength = 0
      if (step.drawing) {
        const guide = step.drawing.guide ?? null
        const samples = guide ? guideSamples(guide) : []
        Object.assign(state.drawing, { active: true, x: step.drawing.x, y: step.drawing.y, w: step.drawing.w, h: step.drawing.h, crane: step.drawing.crane ?? 'clear', guide, samples, covered: samples.map(() => 0), coverage: 0 })
      }
      else state.drawing.active = false
    }
  }

  function conditionMet(done) {
    if ('energy' in done) return state.energy >= done.energy
    if (done.clear) {
      if (waiting.length > 0 && director.throws.length > 0) return false
      return !bodies.some((b) => b.kind === 'plank' && overlap(b, done.clear))
    }
    if (done.crane) return Boolean(crane?.operate) && crane.time > T.craneArrive
    if ('reach' in done) {
      if (typeof done.reach === 'number') return player.x + player.w >= done.reach
      return overlap(player, done.reach)
    }
    if (done.bucket) return state.bucket.visible && overlap(player, bucketBox)
    if (done.gift) return gifted
    if (done.enter) return entered
    return false
  }

  function enterEntry(index) {
    const previous = entries[entryIndex]
    entryIndex = index
    entryTime = 0
    nextStep = 0
    doneAt = null
    state.bubble = null
    director.bubbleUntil = Infinity
    director.hint = null
    if (index >= entries.length) {
      if (hasNext) {
        state.next = true
        return
      }
      state.beat = 'done'
      state.beatTime = 0
      state.finished = true
      director.lock = false
      return
    }
    if (entries[index].id !== previous?.id || index === 0) state.beatTime = 0
    state.beat = entries[index].id
  }

  function stepStory() {
    const now = state.time
    if (!state.finished && !state.next) {
      const entry = entries[entryIndex]
      while (nextStep < entry.script.length && (entry.script[nextStep].t ?? 0) <= entryTime) runStep(entry.script[nextStep++])
      let over
      if (!entry.done) {
        over = entryTime >= entry.duration
      } else {
        if (doneAt === null && nextStep >= entry.script.length && conditionMet(entry.done)) doneAt = entryTime
        over = doneAt !== null && entryTime - doneAt >= (entry.done.after ?? 0)
      }
      if (over) enterEntry(entryIndex + 1)
    }

    if (state.bubble && now >= director.bubbleUntil) state.bubble = null
    stepIdle()
    if (director.cam && now >= director.camUntil) {
      director.cam = null
      director.camChanged = now
    }
    if (director.owlPath) {
      const at = samplePath(director.owlPath, now - director.owlStart)
      owl.x = at.x
      owl.y = at.y
    }
    owl.vacuum = owl.visible && (director.owlVacuum || now < director.drainUntil)
    if (director.color) {
      const k = progress(now, director.color.start, director.color.seconds)
      state.color = mix(director.color.from, director.color.to, k)
      if (k >= 1) director.color = null
    }
    if (director.dark) {
      const k = progress(now, director.dark.start, director.dark.seconds)
      state.dark = mix(director.dark.from, director.dark.to, k)
      if (k >= 1) director.dark = null
    }
    camera.shake = 0
    if (director.shake) {
      const k = progress(now, director.shake.start, director.shake.seconds)
      if (k >= 1) director.shake = null
      else camera.shake = director.shake.strength * (1 - k)
    }
    state.locked = director.lock
    state.vigor = vigor
    state.paths = paths.map((p) => ({ color: p.color, points: p.points }))
    if (state.mode !== 'creative') pen.active = false
    state.pen = pathMode === 'ability' ? { active: pen.active, ready: penReady(), cooldown: Math.max(0, pen.readyAt - state.time), total: T.pathCooldown } : null
    state.power = { id: power.id, charge: power.charge, ready: Boolean(power.id) && power.charge >= 1, active: power.active }
    // whether V would open creative mode right now (the touch controls show the brush on it)
    state.canPaint = director.creative
    state.night = level.night ? clamp((centerX(player) - level.night.from) / (level.night.to - level.night.from), 0, 1) : 0
    state.hint = director.hint ?? autoHint()
  }

  function gapBetween(a, rect) {
    const dx = Math.max(rect.x - (a.x + a.w), 0, a.x - (rect.x + rect.w))
    const dy = Math.max(rect.y - (a.y + a.h), 0, a.y - (rect.y + rect.h))
    return Math.hypot(dx, dy)
  }

  function nearest(from, things) {
    let best = null
    let distance = Infinity
    for (const thing of things) {
      const gap = gapBetween(from, thing)
      if (gap < distance) {
        distance = gap
        best = thing
      }
    }
    return { thing: best, distance }
  }

  function autoHint() {
    const movable = bodies.filter((b) => b.movable && !b.ghost)
    const grey = flowers.filter((f) => !f.painted)
    if (state.mode !== 'creative') {
      if (!state.palette.visible || !director.creative || !player.visible) return null
      const body = nearest(player, movable)
      const flower = nearest(player, grey)
      const box = state.drawing.active ? gapBetween(player, state.drawing) : Infinity
      const closest = Math.min(body.distance, flower.distance, box)
      if (closest === Infinity) return null
      return flower.distance === closest ? HINTS.openPaint : HINTS.openChange
    }
    if (carried && crane?.operate && heavy(carried)) return withBack(HINTS.build)
    if (carried) return withBack(carried.kind === 'cloud' ? HINTS.place : HINTS.aside)
    const point = { x: cursor.x, y: cursor.y, w: 0, h: 0 }
    const body = nearest(point, movable)
    const flower = nearest(point, grey)
    if (state.drawing.active) {
      if (body.distance <= T.hintReach) return withBack(HINTS.grab(body.thing.kind))
      return withBack(entries[entryIndex]?.done?.gift ? HINTS.gift : HINTS.crane)
    }
    if (!body.thing && !flower.thing) return HINTS.back
    return withBack(body.distance < flower.distance ? HINTS.grab(body.thing.kind) : HINTS.paint)
  }

  function cameraCenter() {
    const w = viewWidth()
    const h = viewHeight()
    const fixed = director.cam && director.cam.x != null && director.cam.y != null
    const cx = fixed ? director.cam.x + w / 2 : focusX + look / camera.zoom
    const cy = fixed ? director.cam.y + h / 2 : floorY - h * T.cameraFloor + h / 2
    return {
      x: level.width > w ? clamp(cx, w / 2, level.width - w / 2) : level.width / 2,
      y: level.height > h ? clamp(cy, h / 2, level.height - h / 2) : level.height - h / 2,
    }
  }

  function stepCamera() {
    if (player.onGround || feet() > floorY) floorY = feet()
    else if (feet() < floorY - T.cameraHeadroom) floorY = feet() + T.cameraHeadroom
    focusX += (centerX(player) - focusX) * (1 - Math.exp(-T.focusRate * STEP))
    look += (lookDir * T.lookAhead - look) * (1 - Math.exp(-T.lookRate * STEP))
    const creative = state.mode === 'creative'
    const zoom = creative ? Math.min(frame.zoom, director.creativeZoom) : director.cam?.zoom ?? 1
    if (zoom !== zoomTo) {
      zoomFrom = camera.zoom
      zoomTo = zoom
      zoomClock = 0
    }
    zoomClock = Math.min(1, zoomClock + STEP / T.zoomTime)
    camera.zoom = mix(zoomFrom, zoomTo, ease(zoomClock))
    const onFigure = creative || (zoomTo > 1 && !(director.cam && director.cam.x != null && director.cam.y != null))
    chestBlend = approach(chestBlend, onFigure ? 1 : 0, STEP / T.zoomTime)
    let aimX = centerX(player)
    let aimY = player.y + player.h * T.chestHeight
    if (creative) {
      const edge = T.creativeEdge
      const sx = (cursor.x - camera.x) / viewWidth()
      const sy = (cursor.y - camera.y) / viewHeight()
      const push = (v) => (v < edge ? -(edge - v) / edge : v > 1 - edge ? (v - (1 - edge)) / edge : 0)
      const halfW = VIEW.width / frame.zoom / 2
      const halfH = VIEW.height / frame.zoom / 2
      frame.x = clamp(frame.x + clamp(push(sx), -1, 1) * T.creativePan * STEP, Math.min(halfW, level.width / 2), Math.max(level.width - halfW, level.width / 2))
      frame.y = clamp(frame.y + clamp(push(sy), -1, 1) * T.creativePan * STEP, Math.min(halfH, level.height - halfH), Math.max(level.height - halfH, halfH))
      aimX = frame.x
      aimY = frame.y
    }
    const pull = 1 - Math.exp(-T.zoomFocusRate * STEP)
    focusPX += (aimX - focusPX) * pull
    focusPY += (aimY - focusPY) * pull
    const target = cameraCenter()
    const blend = ease(clamp((state.time - director.camChanged) / T.cameraBlend, 0.02, 1))
    centerX0 += (target.x - centerX0) * (1 - Math.exp(-T.cameraRateX * blend * STEP))
    centerY0 += (target.y - centerY0) * (1 - Math.exp(-T.cameraRateY * blend * STEP))
    const k = ease(chestBlend)
    const cx = mix(centerX0, focusPX, k)
    const cy = mix(centerY0, focusPY, k)
    const w = viewWidth()
    const h = viewHeight()
    camera.x = level.width > w ? clamp(cx - w / 2, 0, level.width - w) : (level.width - w) / 2
    camera.y = level.height > h ? clamp(cy - h / 2, 0, level.height - h) : level.height - h
  }

  const idle = { left: false, right: false, up: false, down: false, jump: false, grab: false, creative: false, back: false, action: false, pick: null, cycle: 0, pointer: null }

  function step(input, edges) {
    for (const o of [player, owl, camera, cursor, ...bodies]) {
      o.px = o.x
      o.py = o.y
    }
    camera.pzoom = camera.zoom
    state.time += STEP
    state.beatTime += STEP
    entryTime += STEP
    applyAnswer()
    stepCreative(input, edges)
    const waitsAtDoor = !state.finished && entries[entryIndex]?.done?.enter && door && !entered
    const enterHut = () => {
      if (state.mode === 'creative') setMode('play')
      entered = true
      player.x = door.x + door.w / 2 - player.w / 2
      player.y = door.y + door.h - player.h
      player.px = player.x
      player.py = player.y
      player.visible = false
      player.vx = 0
      emit('enter', door.x + door.w / 2, door.y + door.h / 2)
    }
    if (waitsAtDoor && !director.lock) {
      const atDoor = input.up && state.mode === 'play' && player.onGround && overlap(player, door)
      // a tap on the door, from near enough to walk over
      const tap = edges.press && state.mode === 'play' && pointerTarget
      const tapped = tap && inside(camera.x + pointerTarget.x / (camera.zoom || 1), camera.y + pointerTarget.y / (camera.zoom || 1), door, 28)
      const near = Math.abs(centerX(player) - (door.x + door.w / 2)) < 360
      if (atDoor || (tapped && near) || hutPaint >= HUT_STROKES) enterHut()
    }
    const free = state.mode === 'play' && !director.lock && player.visible
    stepVigor()
    if (free && edges.power) usePower()
    stepPowers()
    stepPlayer(free ? input : idle, free && edges.jump)
    stepThrows()
    stepCrane()
    stepBodies()
    stepReturns()
    stepStory()
    stepCamera()
  }

  function publish(alpha) {
    const place = (view, o) => {
      view.x = mix(o.px ?? o.x, o.x, alpha)
      view.y = mix(o.py ?? o.y, o.y, alpha)
    }
    const p = state.player
    place(p, player)
    p.vx = player.vx
    p.vy = player.vy
    p.onGround = player.onGround
    p.facing = player.facing
    p.squash = player.squash
    p.pushing = player.pushing
    p.grabbing = player.grabbing
    p.mood = player.mood
    p.visible = player.visible
    state.bodies.length = 0
    for (const b of bodies) {
      if (!b.view) b.view = { id: b.id, kind: b.kind, x: b.x, y: b.y, w: b.w, h: b.h, movable: b.movable, held: false, angle: 0 }
      place(b.view, b)
      b.view.held = b.held
      b.view.angle = b.angle
      b.view.movable = b.movable
      if (b.kind === 'crane') {
        b.view.color = b.color
        b.view.hookX = b.hookX
        b.view.hookY = b.hookY
        b.view.mastX = b.mastX
        b.view.sketch = b.sketch
      }
      state.bodies.push(b.view)
    }
    place(state.owl, owl)
    state.owl.visible = owl.visible
    state.owl.mood = owl.mood
    state.owl.vacuum = owl.vacuum
    place(state.cursor, cursor)
    state.cursor.visible = cursor.visible
    state.cursor.holding = cursor.holding
    state.cursor.blocked = cursor.blocked
    place(state.camera, camera)
    state.camera.zoom = mix(camera.pzoom ?? camera.zoom, camera.zoom, alpha)
    state.camera.shake = camera.shake
    if (state.mode === 'creative' && pointerLive && pointerTarget) {
      state.cursor.x = state.camera.x + pointerTarget.x / state.camera.zoom
      state.cursor.y = state.camera.y + pointerTarget.y / state.camera.zoom
    }
  }

  function update(dt, input = idle) {
    if (!fresh) state.events.length = 0
    fresh = false
    accumulator += clamp(dt, 0, 0.1)
    const jump = Boolean(input.jump)
    const creative = Boolean(input.creative)
    const action = Boolean(input.action) || Boolean(input.pointer?.down)
    let jumpPressed = jump && !jumpHeld
    if (creative && !creativeHeld) pending.creative = true
    if (input.power && !powerHeld) pending.power = true
    if (input.pen && !penHeld) pending.pen = true
    penHeld = Boolean(input.pen)
    powerHeld = Boolean(input.power)
    const back = Boolean(input.back)
    if (back && !backHeld) pending.back = true
    backHeld = back
    if (action && !actionHeld) pending.press = true
    if (!action && actionHeld) pending.release = true
    jumpHeld = jump
    creativeHeld = creative
    actionHeld = action
    const pointer = input.pointer
    const pointerMoved = pointer && (!lastPointer || pointer.x !== lastPointer.x || pointer.y !== lastPointer.y)
    if (pointer) pointerTarget = { x: pointer.x, y: pointer.y, fresh: pointerMoved || Boolean(pointerTarget?.fresh) || (pointer.down && !lastPointer?.down) }
    else pointerTarget = null
    lastPointer = pointer ? { x: pointer.x, y: pointer.y, down: Boolean(pointer.down) } : null
    const pick = input.pick ?? null
    const cycle = input.cycle ?? 0
    if (pick !== null && pick !== pickHeld) pending.pick = pick
    if (cycle && cycle !== cycleHeld) pending.cycle = cycle
    pickHeld = pick
    cycleHeld = cycle
    while (accumulator >= STEP) {
      accumulator -= STEP
      step(input, { jump: jumpPressed, ...pending })
      jumpPressed = false
      pending = { creative: false, back: false, press: false, release: false, pick: null, cycle: 0, power: false, pen: false }
    }
    if (jumpPressed) jumpBuffer = T.jumpBuffer
    publish(accumulator / STEP)
  }

  stepStory()
  camera.zoom = director.cam?.zoom ?? 1
  zoomFrom = camera.zoom
  zoomTo = camera.zoom
  const start = cameraCenter()
  centerX0 = start.x
  centerY0 = start.y
  director.camChanged = -10
  camera.x = clamp(centerX0 - viewWidth() / 2, 0, Math.max(0, level.width - viewWidth()))
  camera.y = level.height > viewHeight() ? clamp(centerY0 - viewHeight() / 2, 0, level.height - viewHeight()) : level.height - viewHeight()
  publish(1)

  const settle = () => {
    fresh = false
  }

  return { state, update, settle }
}

export function createEngine({ level, levels, character, recognize = stagedRecognizer, powerCharge = 0, pathMode = 'ability' }) {
  const list = levels ?? [level]
  let index = 0
  const make = (paletteIndex, powerCharge = 0) => createWorld({ level: list[index], character, recognize, hasNext: index < list.length - 1, paletteIndex, powerCharge, pathMode })
  let world = make(null, powerCharge)
  const state = { level: index, ...world.state }

  function update(dt, input) {
    world.update(dt, input)
    if (world.state.next) {
      const events = world.state.events
      index += 1
      world = make(world.state.palette.index, world.state.power?.charge ?? 0)
      world.settle()
      world.state.events.unshift(...events)
      world.state.events.push({ type: 'level', x: world.state.player.x, y: world.state.player.y, id: index })
    }
    Object.assign(state, world.state, { level: index })
  }

  return { state, update }
}
