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
  safeMargin: 48,
  respawnHold: 1,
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
  flowerPoints: 400,
  flowerPointStep: 2,
  craneBuild: 1.4,
  craneLower: 0.8,
  craneCarry: 3,
  craneReturn: 0.6,
  craneSway: 0.12,
  craneArc: 70,
  craneReach: 240,
  craneWidth: 120,
  craneHeight: 200,
  plankRestOffset: 120,
  cloudStrokeLength: 160,
  cloudMinWidth: 64,
  cloudMaxWidth: 128,
  cloudHeight: 24,
  cloudMax: 3,
  budSize: 32,
  branchHeight: 16,
  branchGrow: 0.8,
  owlStrokes: 3,
  owlStrokeMin: 20,
  throwTime: 0.7,
  throwArc: 90,
  throwGap: 0.3,
  floodTime: 1.5,
  lookAhead: 100,
  lookRate: 4,
  focusRate: 6,
  cameraRateX: 6,
  playZoom: 1.12,
  closeUpFrom: 1.2,
  closeUpFull: 1.5,
  cameraMaxStep: 5.5,
  cameraCatchUp: 3,
  cameraReturn: 4,
  zoomPunch: 0.015,
  zoomPunchTime: 0.3,
  shakeMax: 10,
  shakeLanding: 2,
  shakeLandingTime: 0.15,
  hardLanding: 650,
  shakePlank: 3,
  shakeCrate: 1.5,
  shakeBodyTime: 0.2,
  shakeCrane: 2,
  shakeVacuum: 1,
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

export function stagedRecognizer(strokes, want = 'crane') {
  return want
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
  gift: 'DRAW A GIFT FOR THE OWL',
  cloud: 'DRAW A CLOUD TO STAND ON',
  thing: (kind) => `DRAW A ${kind.toUpperCase()} IN THE BOX`,
  bud: 'PAINT THE BUD TO WAKE A BRANCH',
  owl: 'PAINT THE OWL',
  back: 'V = BACK',
  width: 44,
}

const withBack = (text) => (text.length + 3 + HINTS.back.length <= HINTS.width ? `${text}   ${HINTS.back}` : `${text}\n${HINTS.back}`)

const FREE_PLAY = [{ id: 'clouds', at: 0, until: Infinity, script: [{ t: 0, creative: true }] }]

function createWorld({ level, character, recognize, hasNext, paletteIndex }) {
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
  const fullJumpHeight = (T.jumpVelocity * T.jumpVelocity) / (2 * T.gravity)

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
      background: false,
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

  const flowers = (level.flowers ?? []).map((f, i) => ({ id: f.id ?? `flower${i}`, x: f.x, y: f.y, w: T.flowerSize, h: T.flowerSize, painted: false, progress: 0, strokes: [], kind: 'flower' }))
  const buds = (level.buds ?? []).map((b, i) => ({ id: b.id ?? `bud${i}`, x: b.x, y: b.y, w: T.budSize, h: T.budSize, painted: false, progress: 0, strokes: [], kind: 'bud' }))
  const branches = (level.buds ?? []).map((b, i) => ({ id: b.id ?? `bud${i}`, x: b.branch.x, y: b.branch.y, w: b.branch.w, h: b.branch.h ?? T.branchHeight, growth: 0, growing: false }))
  const bucketBox = {
    x: level.bucket?.x ?? 0,
    y: level.bucket?.y ?? 0,
    w: level.bucket?.w ?? T.bucketWidth,
    h: level.bucket?.h ?? T.bucketHeight,
  }

  const owl = { x: 0, y: 0, w: T.owlWidth, h: T.owlHeight, visible: false, mood: 'smug', vacuum: false }
  const owlPaint = { id: 'owl', kind: 'owl', x: 0, y: 0, w: T.owlWidth, h: T.owlHeight, painted: false, progress: 0, strokes: [], active: false }
  const camera = { x: 0, y: 0, zoom: 1, shake: 0, shakeX: 0, shakeY: 0, mode: 'follow' }
  const cursor = { x: 0, y: 0, visible: false, holding: null, blocked: false, kind: 'pointer' }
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
    buds,
    branches,
    bucket: { x: bucketBox.x, y: bucketBox.y, w: bucketBox.w, h: bucketBox.h, visible: false },
    cursor: { ...cursor },
    energy: flowers.length ? 0 : 1,
    bubble: null,
    sign: { x: 0, y: 0, key: '', visible: false },
    palette: { visible: false, colors: [...(level.palette ?? PALETTE)], index: 0 },
    night: 0,
    next: false,
    hint: null,
    drawing: { active: false, x: 0, y: 0, w: 0, h: 0, becomes: null, strokes },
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
    bubbleTimed: false,
    bubbleQueue: [],
    idle: null,
    plankRest: null,
    cam: null,
    camUntil: Infinity,
    camChanged: -10,
    color: null,
    dark: null,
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
  let actionHeld = false
  let pending = { creative: false, back: false, press: false, release: false, pick: null, cycle: 0 }
  let backHeld = false
  let pickHeld = null
  let cycleHeld = 0
  let actionDown = false
  let pointerLive = false
  let strokeClock = 0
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
  let zoomBase = 1
  let chestBlend = 0
  let outX = 0
  let outY = 0
  let punchAt = -10
  let settled = false
  let punchPending = false
  const shakes = []
  let grabbed = null
  let grabGap = 0
  let safe = { x: player.x, y: player.y }
  let respawnHold = 0

  let carried = null
  let carryOffset = { x: 0, y: 0 }
  let carryOrigin = { x: 0, y: 0 }
  let carryFrom = { x: 0, y: 0 }
  let stroke = null
  let judging = false
  let judgedLength = 0
  const answers = []
  const drawn = []
  let drawnCount = 0
  let drawingMax = T.cloudMax
  let crane = null
  let fresh = true
  let gifted = false
  let entered = false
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

  function supportAt(x) {
    const y = feet()
    const holds = (s) => Math.abs(s.y - y) < 0.5 && x >= s.x && x <= s.x + s.w
    return x < 0 || x > level.width || walls.some(holds) || ledges.some(holds)
  }

  function stepPlayer(input, jumpPressed) {
    const pressed = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    if (respawnHold > 0) respawnHold = pressed ? respawnHold - STEP : 0
    const dir = respawnHold > 0 ? 0 : pressed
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

    let gravity = T.gravity
    if (player.vy > 0) gravity *= T.fallGravityScale
    else if (jumping && input.jump && player.vy > -T.apexSpeed) gravity *= T.apexGravityScale
    player.vy = Math.min(T.maxFall, player.vy + gravity * STEP)

    movePlayerX(player.vx * STEP, dir)
    pullGrabbed()
    const ground = movePlayerY(player.vy * STEP)
    player.onGround = Boolean(ground)

    if (ground?.isSolid && supportAt(player.x - T.safeMargin) && supportAt(player.x + player.w + T.safeMargin)) {
      safe = { x: player.x, y: player.y }
    }

    if (player.onGround && !wasOnGround) {
      const impact = clamp(fallSpeed / 600, 0.2, 1)
      hopping = false
      player.squash = 1 - 0.35 * impact
      squashVelocity = 0
      hopRest = T.hopRest + 0.05 * impact
      emit('land', centerX(player), feet(), { r: impact })
      if (fallSpeed >= T.hardLanding) addShake(T.shakeLanding, T.shakeLandingTime)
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
      respawnHold = T.respawnHold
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
        if (fallSpeed > 300) addShake(body.kind === 'plank' ? T.shakePlank : T.shakeCrate, T.shakeBodyTime)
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
      addShake(T.shakePlank, T.shakeBodyTime)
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
    carried = null
    cursor.holding = null
    cursor.blocked = false
    emit('drop', centerX(body), body.y + body.h / 2, { id: body.id })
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
    const things = [...paintTargets().filter((f) => !f.painted), ...bodies.filter((b) => b.movable && !b.ghost)]
    if (state.drawing.active) things.push(state.drawing)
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

  function startCrane() {
    const loose = bodies.filter((b) => b.kind === 'plank' && !b.flight && !b.background)
    const area = state.drawing
    const close = loose.filter((b) => Math.max(area.x - (b.x + b.w), 0, b.x - (area.x + area.w)) <= T.craneReach)
    const planks = close.length > 0 ? close : loose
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
    const ground = Math.max(...planks.map((b) => b.y + b.h))
    const middle = (left + right) / 2
    const side = middle >= centerX(player) ? 1 : -1
    const old = bodies.find((b) => b.kind === 'crane')
    if (old) removeBody(old)
    const body = makeBody({ id: 'crane', kind: 'crane', x: middle - T.craneWidth / 2, y: ground - T.craneHeight, w: T.craneWidth, h: T.craneHeight }, 0)
    body.ghost = true
    body.px = body.x
    body.py = body.y
    const lengths = new Map()
    for (const line of strokes) lengths.set(line.color, (lengths.get(line.color) ?? 0) + strokeLength([line]))
    body.color = [...lengths.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] ?? state.palette.colors[state.palette.index]
    body.build = 0
    body.done = false
    body.jibX = middle
    body.jibY = body.y + 20
    body.hookX = middle
    body.hookY = body.jibY + 14
    bodies.push(body)
    for (const plank of planks) {
      plank.ghost = true
      plank.vx = 0
      plank.vy = 0
    }
    const thick = Math.min(...planks.map((b) => Math.min(b.w, b.h)))
    const long = Math.max(...planks.map((b) => Math.max(b.w, b.h)))
    const rest = director.plankRest ?? level.plankRest ?? { x: middle + side * T.plankRestOffset - long / 2, y: ground }
    crane = {
      body,
      planks,
      time: 0,
      top,
      middle,
      side,
      drop: { x: rest.x + long / 2, y: rest.y - planks.length * thick },
      thick,
      offsets: planks.map((b) => ({ x: b.x + b.w / 2 - middle, y: b.y + b.h / 2 - top })),
      turn: planks.map((b) => (b.h > b.w ? side * (Math.PI / 2) : 0)),
    }
    state.drawing.active = false
    endStroke()
    emit('crane', centerX(body), body.y + body.h, { id: body.id })
  }

  function stepCrane() {
    if (!crane) return
    crane.time += STEP
    const { body, planks, top, middle } = crane
    const t = crane.time
    const lowerAt = T.craneBuild
    const grabAt = lowerAt + T.craneLower
    const dropAt = grabAt + T.craneCarry
    const rest = body.jibY + 14
    body.build = clamp(t / T.craneBuild, 0, 1)
    if (t <= lowerAt) return
    if (strokes.length > 0) strokes.length = 0
    if (t <= grabAt) {
      body.hookX = middle
      body.hookY = mix(rest, top, ease((t - lowerAt) / T.craneLower))
      return
    }
    if (t <= dropAt) {
      const since = t - grabAt
      const e = ease(since / T.craneCarry)
      body.hookX = mix(middle, crane.drop.x, e)
      body.hookY = mix(top, crane.drop.y, e) - Math.sin(Math.PI * e) * T.craneArc
      const sway = T.craneSway * Math.exp(-1.1 * since) * Math.sin(4.5 * since)
      const n = planks.length
      planks.forEach((plank, i) => {
        const o = crane.offsets[i]
        const angle = crane.turn[i] * e + sway
        const cos = Math.cos(sway)
        const sin = Math.sin(sway)
        const hangX = o.x * cos - o.y * sin
        const hangY = o.x * sin + o.y * cos
        const pileY = crane.thick / 2 + (n - 1 - i) * crane.thick
        plank.x = body.hookX + mix(hangX, 0, e) - plank.w / 2
        plank.y = body.hookY + mix(hangY, pileY, e) - plank.h / 2
        plank.angle = angle
        if (e > 0.5) plank.background = true
      })
      return
    }
    if (!crane.setDown) {
      crane.setDown = true
      addShake(T.shakeCrane, T.shakeBodyTime)
    }
    const back = clamp((t - dropAt) / T.craneReturn, 0, 1)
    body.hookX = mix(crane.drop.x, middle, ease(back))
    body.hookY = mix(crane.drop.y, rest, ease(back))
    if (back < 1) return
    body.done = true
    crane = null
  }

  function ask(lines, want, onYes) {
    const result = recognize(lines.map((line) => line.map((p) => ({ x: p.x, y: p.y }))), want)
    if (result && typeof result.then === 'function') {
      judging = true
      result.then(
        (label) => answers.push({ label: label ?? null, want, onYes }),
        () => answers.push({ label: null, want, onYes }),
      )
    } else {
      answers.push({ label: result ?? null, want, onYes })
    }
  }

  function makeDrawn(line, kind) {
    const xs = line.map((p) => p.x)
    const ys = line.map((p) => p.y)
    const left = Math.min(...xs)
    const right = Math.max(...xs)
    const top = Math.min(...ys)
    const bottom = Math.max(...ys)
    const w = clamp(right - left, T.cloudMinWidth, T.cloudMaxWidth)
    const h = kind === 'cloud' ? T.cloudHeight : clamp(bottom - top, GRID / 2, T.cloudMaxWidth)
    const body = makeBody({ id: `drawn${++drawnCount}`, kind, x: clamp((left + right) / 2 - w / 2, 0, level.width - w), y: (top + bottom) / 2 - h / 2, w, h, movable: true }, 0)
    const spot = findFree(body)
    if (!spot) return
    body.x = spot.x
    body.y = spot.y
    body.px = body.x
    body.py = body.y
    body.color = line.color
    body.strokes = [{ color: line.color, points: line.map((p) => ({ x: p.x - body.x, y: p.y - body.y })) }]
    bodies.push(body)
    drawn.push(body)
    while (drawn.length > drawingMax) {
      const oldest = drawn.shift()
      if (carried === oldest) {
        carried = null
        cursor.holding = null
        cursor.blocked = false
      }
      removeBody(oldest)
    }
    emit(kind === 'cloud' ? 'cloud' : 'drawn', centerX(body), body.y + body.h / 2, { id: body.id })
  }

  function judge(line) {
    const total = strokeLength(strokes)
    if (entries[entryIndex]?.done?.gift) {
      if (gifted || !state.drawing.active || total < T.giftStrokeLength) return
      gifted = true
      state.drawing.active = false
      emit('gift', state.drawing.x + state.drawing.w / 2, state.drawing.y + state.drawing.h / 2)
      return
    }
    const kind = state.drawing.becomes
    if (kind) {
      const i = strokes.indexOf(line)
      if (i >= 0) strokes.splice(i, 1)
      if (state.drawing.active && strokeLength([line]) >= T.cloudStrokeLength) ask([line], kind, () => makeDrawn(line, kind))
      return
    }
    if (judging || crane || !state.drawing.active || total < judgedLength + T.craneStrokeLength) return
    judgedLength = total
    ask(strokes, 'crane', startCrane)
  }

  function endStroke() {
    if (!stroke) return
    const line = stroke
    stroke = null
    judge(line)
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
    if (targetAt(cursor.x, cursor.y)) return
    if (state.drawing.active && inside(cursor.x, cursor.y, state.drawing) && strokes.reduce((n, s) => n + s.length, 0) < T.strokePoints) {
      stroke = [{ x: cursor.x, y: cursor.y }]
      stroke.color = state.palette.colors[state.palette.index]
      strokes.push(stroke)
    }
  }

  function paintTargets() {
    const list = buds.length ? [...flowers, ...buds] : flowers
    return owlPaint.active ? [...list, owlPaint] : list
  }

  function targetAt(x, y) {
    return paintTargets().find((f) => inside(x, y, f, T.flowerMargin))
  }

  function lineLength(points) {
    let total = 0
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    return total
  }

  function finish(target) {
    target.painted = true
    punchPending = true
    target.progress = 1
    const x = target.x + target.w / 2
    const y = target.y + target.h / 2
    if (target.kind === 'flower') {
      state.energy = flowers.filter((f) => f.painted).length / flowers.length
      emit('paint', x, y, { id: target.id })
    } else if (target.kind === 'bud') {
      emit('paint', x, y, { id: target.id })
      const branch = branches.find((b) => b.id === target.id)
      branch.growing = true
      emit('grow', branch.x + branch.w / 2, branch.y, { id: target.id })
    } else {
      emit('owlPainted', x, y, { id: target.id })
    }
  }

  function stepBranches() {
    for (const branch of branches) {
      if (!branch.growing) continue
      branch.growth = Math.min(1, branch.growth + STEP / T.branchGrow)
      if (branch.growth < 1) continue
      branch.growing = false
      ledges.push({ x: branch.x, y: branch.y, w: branch.w, h: branch.h })
    }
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
    if (flower.painted) return
    if (flower.kind === 'owl') {
      const lines = flower.strokes.filter((line) => lineLength(line.points) >= T.owlStrokeMin).length
      flower.progress = Math.min(flower.progress, lines / T.owlStrokes)
    }
    if (flower.progress >= 1) finish(flower)
  }

  function brush() {
    strokeClock = Math.max(0, strokeClock - STEP)
    const painting = actionDown && !carried && !stroke
    const flower = painting ? targetAt(cursor.x, cursor.y) : null
    const dragged = painting && brushHeld
    brushHeld = painting
    if (!flower) {
      if (brushing && dragged) {
        const last = brushing.line.points[brushing.line.points.length - 1]
        sweep(brushing.flower, last, { x: cursor.x - brushing.flower.x, y: cursor.y - brushing.flower.y })
      }
      brushing = null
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

    if (carried) {
      carried.x = clamp(cursor.x - carryOffset.x, 0, level.width - carried.w)
      carried.y = cursor.y - carryOffset.y
      cursor.blocked = !fits(carried, carried.x, carried.y)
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

    if (stroke) {
      const last = stroke[stroke.length - 1]
      const x = clamp(cursor.x, state.drawing.x, state.drawing.x + state.drawing.w)
      const y = clamp(cursor.y, state.drawing.y, state.drawing.y + state.drawing.h)
      if (Math.hypot(x - last.x, y - last.y) >= T.strokeStep) stroke.push({ x, y })
    }
  }

  function applyAnswer() {
    while (answers.length > 0) {
      const { label, want, onYes } = answers.shift()
      judging = false
      if (label === want) onYes()
    }
  }

  function addShake(strength, seconds) {
    shakes.push({ strength, start: state.time, seconds })
  }

  function showBubble(bubble) {
    state.bubble = { who: bubble.who, text: bubble.text }
    director.bubbleUntil = bubble.for ? state.time + bubble.for : Infinity
    director.bubbleTimed = Boolean(bubble.for)
    const at = bubble.who === 'owl' ? owl : player
    emit('bubble', centerX(at), at.y, { id: bubble.who })
  }

  function sayBubble(bubble) {
    const spoken = bubble.who === 'owl' || bubble.who === 'player'
    if (spoken && state.bubble && director.bubbleTimed) director.bubbleQueue.push(bubble)
    else showBubble(bubble)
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
      if (director.hintUntil === 'creative' && state.mode === 'creative') director.hint = null
    }
    if ('visible' in step) player.visible = Boolean(step.visible)
    if (step.next && hasNext) state.next = true
    if (step.emit) emit(step.emit.type, step.emit.x ?? centerX(player), step.emit.y ?? player.y, { id: step.emit.id, r: step.emit.r })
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
        director.bubbleQueue.length = 0
      } else {
        sayBubble(step.bubble)
      }
    }
    if ('camera' in step) {
      director.cam = step.camera ?? null
      director.camHold = Boolean(step.camera) && !step.camera.for && !step.camera.look && step.camera.x == null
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
    if (step.shake) addShake(step.shake.strength ?? 6, step.shake.for ?? 0.5)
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
    if ('drawing' in step) {
      strokes.length = 0
      stroke = null
      judgedLength = 0
      if (step.drawing) {
        Object.assign(state.drawing, { active: true, x: step.drawing.x, y: step.drawing.y, w: step.drawing.w, h: step.drawing.h, becomes: step.drawing.becomes ?? null })
        drawingMax = step.drawing.max ?? T.cloudMax
        director.plankRest = step.drawing.rest ?? null
      } else {
        state.drawing.active = false
        state.drawing.becomes = null
      }
    }
  }

  function conditionMet(done) {
    if ('energy' in done) return state.energy >= done.energy
    if (done.clear) {
      if (waiting.length > 0 && director.throws.length > 0) return false
      return !bodies.some((b) => b.kind === 'plank' && !b.background && overlap(b, done.clear))
    }
    if ('reach' in done) {
      if (typeof done.reach === 'number') return player.x + player.w >= done.reach
      return overlap(player, done.reach)
    }
    if (done.bucket) return state.bucket.visible && overlap(player, bucketBox)
    if (done.gift) return gifted
    if (done.paintOwl) return owlPaint.painted
    if (done.enter) return entered
    return false
  }

  function enterEntry(index) {
    const previous = entries[entryIndex]
    entryIndex = index
    entryTime = 0
    nextStep = 0
    doneAt = null
    if (!director.bubbleTimed) {
      state.bubble = null
      director.bubbleUntil = Infinity
    }
    if (director.hintUntil !== 'forever') director.hint = null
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

    if (state.bubble && now >= director.bubbleUntil) {
      state.bubble = null
      director.bubbleTimed = false
    }
    if (!state.bubble && director.bubbleQueue.length > 0) showBubble(director.bubbleQueue.shift())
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
    owlPaint.x = owl.x
    owlPaint.y = owl.y
    owlPaint.active = owl.visible && !owlPaint.painted && !state.finished && Boolean(entries[entryIndex]?.done?.paintOwl)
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
    state.locked = director.lock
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
    const grey = paintTargets().filter((f) => !f.painted)
    if (state.mode !== 'creative') {
      if (!state.palette.visible || !director.creative || !player.visible) return null
      const body = nearest(player, movable)
      const flower = nearest(player, grey)
      const box = state.drawing.active ? gapBetween(player, state.drawing) : Infinity
      const closest = Math.min(body.distance, flower.distance, box)
      if (closest === Infinity) return null
      return flower.distance === closest ? HINTS.openPaint : HINTS.openChange
    }
    if (carried) return withBack(carried.kind === 'cloud' ? HINTS.place : HINTS.aside)
    if (owlPaint.active) return withBack(HINTS.owl)
    const point = { x: cursor.x, y: cursor.y, w: 0, h: 0 }
    const body = nearest(point, movable)
    const flower = nearest(point, grey)
    const paintHint = () => (flower.thing.kind === 'bud' ? HINTS.bud : flower.thing.kind === 'owl' ? HINTS.owl : HINTS.paint)
    if (state.drawing.active) {
      if (body.distance <= T.hintReach) return withBack(HINTS.grab(body.thing.kind))
      if (flower.distance <= T.hintReach) return withBack(paintHint())
      const kind = state.drawing.becomes
      if (kind) return withBack(kind === 'cloud' ? HINTS.cloud : HINTS.thing(kind))
      return withBack(entries[entryIndex]?.done?.gift ? HINTS.gift : HINTS.crane)
    }
    if (!body.thing && !flower.thing) return HINTS.back
    return withBack(body.distance < flower.distance ? HINTS.grab(body.thing.kind) : paintHint())
  }

  function scriptCenter(w, h) {
    const cam = director.cam
    if (!cam) return null
    if (cam.look) return { x: cam.look.x, y: cam.look.y }
    if (cam.x != null && cam.y != null) return { x: cam.x + w / 2, y: cam.y + h / 2 }
    return null
  }

  function cameraCenter() {
    const w = viewWidth()
    const h = viewHeight()
    const fixed = scriptCenter(w, h)
    const cx = fixed ? fixed.x : focusX + look / camera.zoom
    const cy = fixed ? fixed.y : floorY - h * T.cameraFloor + h / 2
    return {
      x: level.width > w ? clamp(cx, w / 2, level.width - w / 2) : level.width / 2,
      y: level.height > h ? clamp(cy, h / 2, level.height - h / 2) : level.height - h / 2,
    }
  }

  function stepShake(still) {
    const now = state.time
    let total = owl.vacuum ? T.shakeVacuum : 0
    for (let i = shakes.length - 1; i >= 0; i--) {
      const k = progress(now, shakes[i].start, shakes[i].seconds)
      if (k >= 1) shakes.splice(i, 1)
      else total += shakes[i].strength * (1 - k)
    }
    camera.shake = still ? 0 : Math.min(T.shakeMax, total)
    const w = viewWidth()
    const h = viewHeight()
    const roomX = level.width > w ? [-camera.x, level.width - w - camera.x] : [0, 0]
    const roomY = level.height > h ? [-camera.y, level.height - h - camera.y] : [0, 0]
    camera.shakeX = clamp(Math.sin(now * 83) * camera.shake, roomX[0], roomX[1])
    camera.shakeY = clamp(Math.cos(now * 97) * camera.shake, roomY[0], roomY[1])
  }

  function stepCamera() {
    if (player.onGround || feet() > floorY) floorY = feet()
    else if (feet() < floorY - T.cameraHeadroom) floorY = feet() + T.cameraHeadroom
    focusX += (centerX(player) - focusX) * (1 - Math.exp(-T.focusRate * STEP))
    look += (lookDir * T.lookAhead - look) * (1 - Math.exp(-T.lookRate * STEP))
    const creative = state.mode === 'creative'
    const still = creative && actionDown && settled
    stepShake(still)
    if (still) {
      camera.mode = 'creative'
      const w = viewWidth()
      const h = viewHeight()
      const edge = T.creativeEdge
      const push = (v) => (v < edge ? -(edge - v) / edge : v > 1 - edge ? (v - (1 - edge)) / edge : 0)
      const wishX = clamp(push((cursor.x - camera.x) / w), -1, 1) * T.creativePan * STEP
      const wishY = clamp(push((cursor.y - camera.y) / h), -1, 1) * T.creativePan * STEP
      const nextX = level.width > w ? clamp(camera.x + wishX, 0, level.width - w) : camera.x
      const nextY = level.height > h ? clamp(camera.y + wishY, 0, level.height - h) : camera.y
      const movedX = nextX - camera.x
      const movedY = nextY - camera.y
      camera.x = nextX
      camera.y = nextY
      outX += movedX
      outY += movedY
      frame.x += movedX
      frame.y += movedY
      focusPX += movedX
      focusPY += movedY
      return
    }
    const fixed = Boolean(scriptCenter(1, 1))
    camera.mode = creative ? (settled ? 'creative' : 'enter') : fixed ? 'script' : 'follow'
    const zoom = creative ? Math.min(frame.zoom, director.creativeZoom) : director.cam?.zoom ?? T.playZoom
    if (zoom !== zoomTo) {
      zoomFrom = zoomBase
      zoomTo = zoom
      zoomClock = 0
    }
    zoomClock = Math.min(1, zoomClock + STEP / T.zoomTime)
    zoomBase = mix(zoomFrom, zoomTo, ease(zoomClock))
    if (punchPending) {
      punchPending = false
      punchAt = state.time
    }
    const punch = progress(state.time, punchAt, T.zoomPunchTime)
    camera.zoom = zoomBase * (1 + T.zoomPunch * Math.sin(Math.PI * punch))
    const closeUp = clamp((zoomTo - T.closeUpFrom) / (T.closeUpFull - T.closeUpFrom), 0, 1)
    chestBlend = approach(chestBlend, creative ? 1 : fixed ? 0 : closeUp, STEP / T.zoomTime)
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
    const pull = 1 - Math.exp(-(creative ? T.zoomFocusRate * 1.5 : T.zoomFocusRate) * STEP)
    focusPX += (aimX - focusPX) * pull
    focusPY += (aimY - focusPY) * pull
    const target = cameraCenter()
    const blend = ease(clamp((state.time - director.camChanged) / T.cameraBlend, 0.02, 1))
    centerX0 += (target.x - centerX0) * (1 - Math.exp(-T.cameraRateX * blend * STEP))
    centerY0 += (target.y - centerY0) * (1 - Math.exp(-T.cameraRateY * blend * STEP))
    const k = ease(chestBlend)
    const w = viewWidth()
    const h = viewHeight()
    const wantX = level.width > w ? clamp(mix(centerX0, focusPX, k), w / 2, level.width - w / 2) : level.width / 2
    const wantY = level.height > h ? clamp(mix(centerY0, focusPY, k), h / 2, level.height - h / 2) : level.height - h / 2
    const sx = (centerX(player) - (outX - w / 2)) / w
    const sy = (player.y + player.h / 2 - (outY - h / 2)) / h
    const returning = !fixed && state.time - director.camChanged < T.cameraReturn
    if (returning && !creative) camera.mode = 'return'
    const lost = !fixed && !creative && !returning && player.visible && (sx < 0 || sx > 1 || sy < 0 || sy > 1)
    const limit = ((T.cameraMaxStep * (lost ? T.cameraCatchUp : 1)) / camera.zoom) * (STEP * 60)
    const dx = wantX - outX
    const dy = wantY - outY
    const distance = Math.hypot(dx, dy)
    const scale = distance > limit ? limit / distance : 1
    outX += dx * scale
    outY += dy * scale
    if (creative && zoomClock >= 1 && chestBlend >= 1 && distance <= 0.5 && Math.hypot(aimX - focusPX, aimY - focusPY) < 1) settled = true
    if (!creative) settled = false
    camera.x = level.width > w ? clamp(outX - w / 2, 0, level.width - w) : (level.width - w) / 2
    camera.y = level.height > h ? clamp(outY - h / 2, 0, level.height - h) : level.height - h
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
    if (waitsAtDoor && input.up && state.mode === 'play' && !director.lock && player.onGround && overlap(player, door)) {
      entered = true
      player.visible = false
      player.vx = 0
      emit('enter', door.x + door.w / 2, door.y + door.h / 2)
    }
    const free = state.mode === 'play' && !director.lock && player.visible
    stepPlayer(free ? input : idle, free && edges.jump)
    stepThrows()
    stepCrane()
    stepBranches()
    stepBodies()
    stepReturns()
    stepStory()
    stepCamera()
  }

  function cursorKind() {
    if (carried) return 'grip'
    if (bodies.some((b) => b.movable && !b.ghost && inside(cursor.x, cursor.y, b, T.cursorMargin))) return 'hand'
    if (paintTargets().some((f) => !f.painted && inside(cursor.x, cursor.y, f, T.flowerMargin))) return 'brush'
    if (state.drawing.active && inside(cursor.x, cursor.y, state.drawing)) return 'brush'
    return 'pointer'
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
      b.view.background = b.background
      if (b.color) b.view.color = b.color
      if (b.strokes) b.view.strokes = b.strokes
      if (b.kind === 'crane') {
        b.view.build = b.build
        b.view.done = b.done
        b.view.jibX = b.jibX
        b.view.jibY = b.jibY
        b.view.hookX = b.hookX
        b.view.hookY = b.hookY
      }
      state.bodies.push(b.view)
    }
    place(state.owl, owl)
    state.owl.visible = owl.visible
    state.owl.mood = owl.mood
    state.owl.vacuum = owl.vacuum
    state.owl.progress = owlPaint.progress
    state.owl.strokes = owlPaint.strokes
    state.owl.painted = owlPaint.painted
    place(state.cursor, cursor)
    state.cursor.visible = cursor.visible
    state.cursor.holding = cursor.holding
    state.cursor.blocked = cursor.blocked
    state.cursor.kind = cursorKind()
    place(state.camera, camera)
    state.camera.zoom = mix(camera.pzoom ?? camera.zoom, camera.zoom, alpha)
    state.camera.shake = camera.shake
    state.camera.shakeX = camera.shakeX
    state.camera.shakeY = camera.shakeY
    state.camera.mode = camera.mode
    if (state.mode === 'creative' && pointerLive && pointerTarget) {
      state.cursor.x = state.camera.x + pointerTarget.x / state.camera.zoom
      state.cursor.y = state.camera.y + pointerTarget.y / state.camera.zoom
    }
  }

  function update(dt, input = idle) {
    if (!fresh) state.events.length = 0
    fresh = false
    const jump = Boolean(input.jump)
    const creative = Boolean(input.creative)
    const action = Boolean(input.action) || Boolean(input.pointer?.down)
    // Holding Escape fast-forwards locked story beats (cutscenes without a goal): deliberate
    // enough for a presenter, out of reach of a button-mashing child.
    const entry = entries[entryIndex]
    const skip = Boolean(input.back) && director.lock && entry && !entry.done && !state.finished && !state.next
    accumulator += clamp(dt, 0, 0.1) * (skip ? 8 : 1)
    let jumpPressed = jump && !jumpHeld
    if (creative && !creativeHeld) pending.creative = true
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
      pending = { creative: false, back: false, press: false, release: false, pick: null, cycle: 0 }
    }
    if (jumpPressed) jumpBuffer = T.jumpBuffer
    publish(accumulator / STEP)
  }

  stepStory()
  camera.zoom = director.cam?.zoom ?? T.playZoom
  zoomFrom = camera.zoom
  zoomTo = camera.zoom
  zoomBase = camera.zoom
  chestBlend = scriptCenter(1, 1) ? 0 : clamp((camera.zoom - T.closeUpFrom) / (T.closeUpFull - T.closeUpFrom), 0, 1)
  const start = cameraCenter()
  centerX0 = start.x
  centerY0 = start.y
  outX = mix(centerX0, focusPX, ease(chestBlend))
  outY = mix(centerY0, focusPY, ease(chestBlend))
  director.camChanged = -10
  camera.x = clamp(centerX0 - viewWidth() / 2, 0, Math.max(0, level.width - viewWidth()))
  camera.y = level.height > viewHeight() ? clamp(centerY0 - viewHeight() / 2, 0, level.height - viewHeight()) : level.height - viewHeight()
  publish(1)

  const settle = () => {
    fresh = false
  }

  return { state, update, settle }
}

let observer = null

export function observe(fn) {
  observer = fn
}

export function createEngine({ level, levels, character, recognize = stagedRecognizer }) {
  const list = levels ?? [level]
  let index = 0
  const make = (paletteIndex) => createWorld({ level: list[index], character, recognize, hasNext: index < list.length - 1, paletteIndex })
  let world = make(null)
  const state = { level: index, ...world.state }

  function update(dt, input) {
    world.update(dt, input)
    if (world.state.next) {
      const events = world.state.events
      index += 1
      world = make(world.state.palette.index)
      world.settle()
      world.state.events.unshift(...events)
      world.state.events.push({ type: 'level', x: world.state.player.x, y: world.state.player.y, id: index })
    }
    Object.assign(state, world.state, { level: index })
    if (observer) observer({ state, input, dt, level: list[index] })
  }

  return { state, update }
}
