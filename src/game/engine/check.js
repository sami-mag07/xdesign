import { createEngine, TUNING } from './index.js'
import { testLevel } from './testLevel.js'

const FLOOR = 416
const WIDTH = 2400
const PLAYER_H = TUNING.playerHeight
const PLAYER_W = TUNING.playerWidth

const results = []
const metrics = []
const metric = (name, value, unit = '') => metrics.push({ name, value, unit })
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail })
const fmt = (v, digits = 1) => (typeof v === 'number' ? v.toFixed(digits) : String(v))

function makeLevel({ solids = [], bodies = [], pots = [], lost = [], spawnX = 300, spawnY = FLOOR - PLAYER_H, floor = true, height = 486 }) {
  return {
    width: WIDTH,
    height,
    spawn: { x: spawnX, y: spawnY },
    solids: [...(floor ? [{ x: 0, y: FLOOR, w: WIDTH, h: 96 }] : []), ...solids],
    bodies,
    pots,
    lost,
    zones: [],
    intro: { duration: 0.01, drainAt: 0, drainDuration: 0.005 },
  }
}

function mirrorLevel(level) {
  const flip = (o) => ({ ...o, x: level.width - o.x - (o.w ?? 0) })
  return {
    ...level,
    spawn: { x: level.width - level.spawn.x - PLAYER_W, y: level.spawn.y },
    solids: level.solids.map(flip),
    bodies: level.bodies.map(flip),
    pots: level.pots.map((p) => ({ ...p, x: level.width - p.x - (p.w ?? TUNING.potSize) })),
    lost: (level.lost ?? []).map(flip),
  }
}

function toInput(keys, flipped) {
  const left = keys.includes('L')
  const right = keys.includes('R')
  return { left: flipped ? right : left, right: flipped ? left : right, jump: keys.includes('J'), grab: keys.includes('G') }
}

function view(state, level, flipped) {
  const fx = (o) => (flipped ? level.width - o.x - o.w : o.x)
  const p = state.player
  return {
    t: state.time,
    phase: state.phase,
    p: { x: fx(p), y: p.y, feet: p.y + p.h, onGround: p.onGround, vx: flipped ? -p.vx : p.vx, vy: p.vy, pushing: p.pushing, grabbing: p.grabbing, squash: p.squash },
    b: state.bodies.map((b) => ({ id: b.id, x: fx(b), y: b.y, w: b.w, h: b.h })),
    cam: state.camera,
    events: state.events,
    raw: state,
  }
}

const overlapDepth = (a, b) => Math.min(a.x + a.w - b.x, b.x + b.w - a.x, a.y + a.h - b.y, b.y + b.h - a.y)

function penetration(state, level) {
  let worst = 0
  const things = [state.player, ...state.bodies]
  for (let i = 0; i < things.length; i++) {
    for (const s of level.solids) worst = Math.max(worst, overlapDepth(things[i], s))
    for (let j = i + 1; j < things.length; j++) worst = Math.max(worst, overlapDepth(things[i], things[j]))
  }
  return worst
}

function simulate(level, { seconds, dt = 1 / 60, keys = () => '', flipped = false, watch, stop }) {
  const engine = createEngine({ level })
  let worst = 0
  let elapsed = 0
  let frame = 0
  while (elapsed < seconds) {
    const step = typeof dt === 'function' ? dt(frame) : dt
    const before = view(engine.state, level, flipped)
    engine.update(step, toInput(keys(before, elapsed), flipped))
    elapsed += step
    frame++
    const now = view(engine.state, level, flipped)
    worst = Math.max(worst, penetration(engine.state, level))
    watch?.(now, elapsed)
    if (stop?.(now, elapsed)) break
  }
  return { engine, state: view(engine.state, level, flipped), worst, elapsed }
}

function runBot(name, level, steps, { flipped = false, dt = 1 / 60, watch } = {}) {
  const used = flipped ? mirrorLevel(level) : level
  const engine = createEngine({ level: used })
  let index = 0
  let phaseTime = 0
  let elapsed = 0
  let worst = 0
  let frame = 0
  let failure = ''
  while (index < steps.length) {
    const step = steps[index]
    const s = view(engine.state, used, flipped)
    if (s.phase !== 'intro' && step.until(s, phaseTime)) {
      index++
      phaseTime = 0
      continue
    }
    if (phaseTime > (step.timeout ?? 10)) {
      failure = `stuck in "${step.name}" at player ${fmt(s.p.x)},${fmt(s.p.y)} bodies ${s.b.map((b) => `${fmt(b.x)},${fmt(b.y)}`).join(' ')}`
      break
    }
    const delta = typeof dt === 'function' ? dt(frame) : dt
    engine.update(delta, toInput(s.phase === 'intro' ? '' : step.keys(s, phaseTime), flipped))
    frame++
    elapsed += delta
    if (s.phase !== 'intro') phaseTime += delta
    worst = Math.max(worst, penetration(engine.state, used))
    watch?.(view(engine.state, used, flipped))
  }
  const label = `${name}${flipped ? ' (mirrored)' : ''}${dt === 1 / 60 ? '' : ` dt ${typeof dt === 'function' ? 'uneven' : `1/${Math.round(1 / dt)}`}`}`
  check(label, !failure && worst < 0.6, failure || (worst >= 0.6 ? `overlap ${fmt(worst)} px` : `${fmt(elapsed)} s`))
  return { ok: !failure, elapsed }
}

const pulse = (hold, tap, rate = 2.5) => (s, t) => (Math.floor(t * rate * 2) % 2 === 0 ? tap : hold)
const near = (a, b, eps = 0.6) => Math.abs(a - b) <= eps
const standsAt = (s, feet) => s.p.onGround && near(s.p.feet, feet)

function movementMetrics() {
  const flat = makeLevel({})

  {
    let first = null
    simulate(flat, {
      seconds: 1.5,
      keys: (s, t) => (t >= 0.5 ? 'R' : ''),
      watch: (s, t) => {
        if (first === null && s.p.x > 300.01) first = t - 0.5
      },
    })
    metric('key press to first movement', first * 1000, 'ms')
    check('movement starts within 2 frames', first <= 2 / 60 + 1e-6)
  }

  {
    let hops = 0
    let top = Infinity
    const run = simulate(flat, {
      seconds: 10.5,
      keys: (s, t) => (t >= 0.5 ? 'R' : ''),
      watch: (s) => {
        hops += s.events.filter((e) => e.type === 'hop').length
        top = Math.min(top, s.p.feet)
      },
    })
    metric('hops per second', hops / 10)
    metric('hop height', FLOOR - top, 'px')
    metric('hop travel speed', (run.state.p.x - 300) / 10, 'px/s')
  }

  {
    let worst = 0
    for (let phase = 0; phase < 20; phase++) {
      const release = 2 + phase / 60
      let at = null
      const run = simulate(flat, {
        seconds: 4,
        keys: (s, t) => (t >= 0.5 && t < release ? 'R' : ''),
        watch: (s, t) => {
          if (at === null && t >= release) at = s.p.x
        },
      })
      worst = Math.max(worst, run.state.p.x - at)
    }
    metric('longest stopping distance after release', worst, 'px')
    check('stopping distance under one grid cell', worst < 32, `${fmt(worst)} px`)
  }

  {
    let top = Infinity
    let from = null
    let to = null
    let t0 = 0
    let t1 = 0
    simulate(flat, {
      seconds: 5,
      keys: (s, t) => (t < 0.5 ? '' : t >= 2 && t < 4 ? 'RJ' : 'R'),
      watch: (s, t) => {
        top = Math.min(top, s.p.feet)
        if (from === null && t >= 2 && s.p.vy < -300) {
          from = s.p.x
          t0 = t
        }
        if (from !== null && to === null && t > t0 + 0.1 && s.p.onGround) {
          to = s.p.x
          t1 = t
        }
      },
    })
    metric('jump height, key held', FLOOR - top, 'px')
    metric('jump width while moving', to - from, 'px')
    metric('jump air time', t1 - t0, 's')
  }

  {
    let top = Infinity
    simulate(flat, {
      seconds: 3,
      keys: (s, t) => (t >= 1 && t < 1.04 ? 'J' : ''),
      watch: (s) => {
        top = Math.min(top, s.p.feet)
      },
    })
    metric('jump height, tap', FLOOR - top, 'px')
  }

  {
    let slowest = 0
    let highest = 0
    let lowest = Infinity
    let missed = 0
    for (let phase = 0; phase < 40; phase++) {
      const press = 2 + phase / 120
      let rose = null
      let top = Infinity
      simulate(flat, {
        seconds: 4,
        dt: 1 / 120,
        keys: (s, t) => (t < 0.5 ? '' : t >= press && t < press + 0.8 ? 'RJ' : 'R'),
        watch: (s, t) => {
          if (t >= press) top = Math.min(top, s.p.feet)
          if (rose === null && t >= press && s.p.vy < -300) rose = t - press
        },
      })
      if (rose === null) missed++
      else slowest = Math.max(slowest, rose)
      highest = Math.max(highest, FLOOR - top)
      lowest = Math.min(lowest, FLOOR - top)
    }
    metric('jump press to lift-off while hopping, worst case', slowest * 1000, 'ms')
    metric('jump height while hopping, lowest to highest', `${fmt(lowest)} to ${fmt(highest)}`, 'px')
    check('no jump press is lost while hopping', missed === 0, `${missed} of 40 lost`)
    check('jump answers within 3 frames while hopping', slowest <= 0.05, `${fmt(slowest * 1000, 0)} ms`)
    check('jump never reaches a 96 ledge', highest < 96 - TUNING.stepUp, `${fmt(highest)} px`)
    check('jump always reaches a 64 ledge', lowest > 70, `${fmt(lowest)} px`)
  }

  {
    const edge = makeLevel({ floor: false, solids: [{ x: 0, y: FLOOR, w: 600, h: 96 }, { x: 728, y: FLOOR, w: 1000, h: 96 }], spawnX: 500 })
    let jumped = false
    simulate(edge, {
      seconds: 3,
      keys: (s) => (s.p.x + PLAYER_W > 606 && s.p.x < 700 ? 'RJ' : 'R'),
      watch: (s) => {
        if (s.p.vy < -300 && s.p.x > 580) jumped = true
      },
    })
    check('late jump past a ledge still works (coyote)', jumped)
  }
}

function crateMetrics() {
  for (const size of [32, 64]) {
    const level = makeLevel({ bodies: [{ id: 'c', kind: 'crate', x: 340, y: FLOOR - size, w: size, h: size }] })
    let atRelease = null
    let contact = null
    const run = simulate(level, {
      seconds: 8,
      keys: (s, t) => (t >= 0.5 && t < 5.5 ? 'R' : ''),
      watch: (s, t) => {
        if (contact === null && s.b[0].x > 340.01) contact = { t, x: s.b[0].x }
        if (atRelease === null && t >= 5.5) atRelease = s.b[0].x
      },
    })
    metric(`push speed, ${size} crate`, (atRelease - contact.x) / (5.5 - contact.t), 'px/s')
    metric(`crate slide after release, ${size} crate`, run.state.b[0].x - atRelease, 'px')
    check(`${size} crate stops within 6 px`, run.state.b[0].x - atRelease < 6)
    check(`${size} crate push leaves no overlap`, run.worst < 0.6, `${fmt(run.worst)} px`)
  }

  {
    const level = makeLevel({ bodies: [{ id: 'c', kind: 'crate', x: 340, y: FLOOR - 64, w: 64, h: 64 }] })
    let start = null
    let atRelease = null
    const run = simulate(level, {
      seconds: 9,
      keys: (s, t) => (t < 0.5 ? '' : s.p.x + PLAYER_W < s.b[0].x - 2 && t < 2 ? 'R' : t < 2 ? '' : t < 6 ? 'LG' : ''),
      watch: (s, t) => {
        if (start === null && t >= 2) start = s.b[0].x
        if (atRelease === null && t >= 6) atRelease = s.b[0].x
      },
    })
    metric('pull speed, 64 crate', (start - atRelease) / 4, 'px/s')
    metric('crate slide after letting go', atRelease - run.state.b[0].x, 'px')
    check('pulled crate follows the figure', start - atRelease > 100, `${fmt(start - atRelease)} px in 4 s`)
    check('pulled crate stops dead', Math.abs(atRelease - run.state.b[0].x) < 1)
  }

  {
    const level = makeLevel({
      bodies: [
        { id: 'big', kind: 'crate', x: 340, y: FLOOR - 64, w: 64, h: 64 },
        { id: 'small', kind: 'crate', x: 356, y: FLOOR - 96, w: 32, h: 32 },
      ],
    })
    let drift = 0
    let wobble = 0
    const run = simulate(level, {
      seconds: 8,
      keys: (s, t) => (t >= 0.5 && t < 4 ? 'R' : t >= 4.5 && t < 7.5 ? 'LG' : ''),
      watch: (s) => {
        drift = Math.max(drift, Math.abs(s.b[1].x - s.b[0].x - 16))
        wobble = Math.max(wobble, Math.abs(s.b[1].y - (FLOOR - 96)))
      },
    })
    metric('stack: sideways drift of the upper crate', drift, 'px')
    metric('stack: vertical wobble of the upper crate', wobble, 'px')
    check('stack stays together when pushed and pulled', drift < 0.01 && wobble < 0.01 && run.state.b[0].x !== 340)
  }

  {
    const level = makeLevel({
      spawnX: 352,
      spawnY: FLOOR - 96 - PLAYER_H,
      bodies: [
        { id: 'big', kind: 'crate', x: 340, y: FLOOR - 64, w: 64, h: 64 },
        { id: 'small', kind: 'crate', x: 348, y: FLOOR - 96, w: 32, h: 32 },
      ],
    })
    let wobble = 0
    let squashWobble = 0
    simulate(level, {
      seconds: 4,
      watch: (s, t) => {
        if (t < 1) return
        wobble = Math.max(wobble, Math.abs(s.p.feet - (FLOOR - 96)), Math.abs(s.b[1].y - (FLOOR - 96)))
        squashWobble = Math.max(squashWobble, Math.abs(s.p.squash - 1))
      },
    })
    metric('standing on a stack: vertical jitter', wobble, 'px')
    check('no jitter standing on a stack', wobble < 0.001 && squashWobble < 0.01)
  }
}

function hangChecks() {
  {
    const level = makeLevel({
      spawnX: 260,
      solids: [{ x: 0, y: 0, w: 200, h: FLOOR }],
      bodies: [{ id: 'c', kind: 'crate', x: 400, y: FLOOR - 64, w: 64, h: 64 }],
    })
    runBot('wedged between wall and crate, figure gets out', level, [
      { name: 'walk to crate', keys: () => 'R', until: (s) => s.p.x + PLAYER_W >= s.b[0].x - 2 && s.p.onGround },
      { name: 'pull crate to the wall', keys: () => 'LG', until: (s, t) => t > 6 },
      { name: 'jump over the crate', keys: pulse('R', 'RJ'), until: (s) => s.p.x > s.b[0].x + 64 && standsAt(s, FLOOR), timeout: 6 },
    ])
  }

  for (const size of [32, 64]) {
    const level = makeLevel({
      spawnX: 500,
      solids: [{ x: 0, y: 0, w: 200, h: FLOOR }],
      bodies: [{ id: 'c', kind: 'crate', x: 200, y: FLOOR - size, w: size, h: size }],
    })
    for (const flipped of [false, true]) {
      runBot(`${size} crate in a corner can be pulled out`, level, [
        { name: 'walk to crate', keys: () => 'L', until: (s) => s.p.x <= s.b[0].x + size + 2 && s.p.onGround },
        { name: 'pull', keys: () => 'RG', until: (s) => s.b[0].x >= 300, timeout: 8 },
      ], { flipped })
    }
  }

  {
    const level = makeLevel({
      spawnX: 404,
      bodies: [{ id: 'c', kind: 'crate', x: 400, y: 100, w: 32, h: 32 }],
    })
    let rested = false
    const run = simulate(level, {
      seconds: 5,
      keys: (s, t) => (t > 2.5 ? 'R' : ''),
      watch: (s, t) => {
        if (t > 1.5 && t < 2.4 && near(s.b[0].y + 32, s.p.y, 0.01)) rested = true
      },
    })
    check('crate landing on the head rests there and drops when the figure leaves', rested && near(run.state.b[0].y, FLOOR - 32, 0.01) && run.worst < 0.6, `overlap ${fmt(run.worst)} px`)
  }

  {
    const level = makeLevel({
      spawnX: 300,
      spawnY: -2000,
      height: 486,
      floor: false,
      solids: [{ x: 0, y: FLOOR, w: WIDTH, h: 16 }],
      bodies: [{ id: 'c', kind: 'crate', x: 600, y: -2000, w: 32, h: 32 }],
    })
    for (const dt of [1 / 30, 1 / 60, 1 / 144, 1 / 20]) {
      const run = simulate(level, { seconds: 6, dt })
      check(`no tunnelling through a thin floor at dt 1/${Math.round(1 / dt)}`, near(run.state.p.feet, FLOOR, 0.01) && near(run.state.b[0].y, FLOOR - 32, 0.01))
    }
  }

  {
    const distances = []
    for (const dt of [1 / 30, 1 / 60, 1 / 144, (i) => [1 / 60, 1 / 45, 1 / 144, 1 / 30][i % 4]]) {
      let elapsed = 0
      const run = simulate(makeLevel({}), {
        seconds: 6,
        dt,
        keys: (s, t) => {
          elapsed = t
          return t > 0.5 ? (Math.floor(t) % 2 === 1 ? 'RJ' : 'R') : ''
        },
      })
      distances.push((run.state.p.x - 300) / (elapsed - 0.5))
    }
    const spread = Math.max(...distances) - Math.min(...distances)
    metric('travel speed at 30, 60, 144 Hz and uneven frames', distances.map((d) => fmt(d)).join(' / '), 'px/s')
    check('same speed at every frame rate', spread < 6, `spread ${fmt(spread)} px/s`)
  }
}

function stepPuzzle() {
  const ledge = { x: 800, y: FLOOR - 128, w: 600, h: 128 }
  const climb = [
    { name: 'push crate to the ledge', keys: () => 'R', until: (s) => near(s.b[0].x, 736, 0.05), timeout: 15 },
    { name: 'jump on the crate', keys: pulse('R', 'RJ'), until: (s) => s.p.feet <= FLOOR - 63.5, timeout: 5 },
    { name: 'jump on the ledge', keys: (s, t) => (s.p.x >= 800 ? '' : pulse('R', 'RJ')(s, t)), until: (s) => standsAt(s, FLOOR - 128) && s.p.x >= 800, timeout: 5 },
  ]
  const open = makeLevel({ solids: [ledge], bodies: [{ id: 'c', kind: 'crate', x: 500, y: FLOOR - 64, w: 64, h: 64 }] })
  const cornered = makeLevel({
    spawnX: 420,
    solids: [ledge, { x: 0, y: 0, w: 200, h: FLOOR }],
    bodies: [{ id: 'c', kind: 'crate', x: 200, y: FLOOR - 64, w: 64, h: 64 }],
  })
  const recover = [
    { name: 'walk to the cornered crate', keys: () => 'L', until: (s) => s.p.x <= s.b[0].x + 66 && s.p.onGround },
    { name: 'pull it out of the corner', keys: () => 'RG', until: (s) => s.b[0].x >= 290, timeout: 8 },
    { name: 'jump behind the crate', keys: pulse('L', 'LJ'), until: (s) => standsAt(s, FLOOR) && s.p.x + PLAYER_W <= s.b[0].x, timeout: 6 },
    ...climb,
  ]
  for (const flipped of [false, true]) {
    runBot('puzzle 1: crate as a step to a 128 ledge', open, climb, { flipped })
    runBot('puzzle 1: crate starts in the wrong corner', cornered, recover, { flipped })
  }
  runBot('puzzle 1: crate as a step to a 128 ledge', open, climb, { dt: 1 / 30 })
  runBot('puzzle 1: crate as a step to a 128 ledge', open, climb, { dt: 1 / 144 })

  const bare = makeLevel({ solids: [ledge] })
  const noCrate = simulate(bare, { seconds: 8, keys: pulse('R', 'RJ') })
  check('a 128 ledge cannot be climbed without a crate', noCrate.state.p.x < 800)
  const bare96 = makeLevel({ solids: [{ x: 800, y: FLOOR - 96, w: 600, h: 96 }] })
  const no96 = simulate(bare96, { seconds: 8, keys: pulse('R', 'RJ') })
  check('a 96 ledge cannot be climbed without a crate', no96.state.p.x < 800)
  const bare64 = makeLevel({ solids: [{ x: 800, y: FLOOR - 64, w: 600, h: 64 }] })
  const yes64 = simulate(bare64, { seconds: 8, keys: pulse('R', 'RJ') })
  check('a 64 ledge can be climbed with a jump', yes64.state.p.x > 800)
}

function stackPuzzle() {
  const level = makeLevel({
    spawnX: 300,
    solids: [
      { x: 0, y: FLOOR - 160, w: 200, h: 160 },
      { x: 600, y: FLOOR - 96, w: 160, h: 96 },
    ],
    bodies: [
      { id: 'big', kind: 'crate', x: 400, y: FLOOR - 64, w: 64, h: 64 },
      { id: 'small', kind: 'crate', x: 632, y: FLOOR - 128, w: 32, h: 32 },
    ],
  })
  let drift = 0
  let stacked = false
  const steps = [
    { name: 'push the big crate to the pedestal', keys: () => 'R', until: (s) => near(s.b[0].x, 536, 0.05), timeout: 10 },
    { name: 'jump on the big crate', keys: pulse('R', 'RJ'), until: (s) => standsAt(s, FLOOR - 64) || s.p.feet < FLOOR - 70, timeout: 5 },
    { name: 'get behind the small crate', keys: (s, t) => (standsAt(s, FLOOR - 128) ? 'R' : s.p.x >= s.b[1].x + 8 ? '' : pulse('R', 'RJ', 1.5)(s, t)), until: (s) => standsAt(s, FLOOR - 96) && s.p.x >= s.b[1].x + 32, timeout: 8 },
    {
      name: 'push the small crate onto the big one',
      keys: () => 'L',
      until: (s) => {
        const done = near(s.b[1].y, FLOOR - 96, 0.05) && s.b[1].x + 32 <= 600.01
        if (done) stacked = true
        return done
      },
      timeout: 8,
    },
    { name: 'get down in front of the stack', keys: pulse('L', 'LJ', 1.2), until: (s) => standsAt(s, FLOOR) && s.p.x + PLAYER_W <= s.b[0].x, timeout: 8 },
    { name: 'turn to the stack', keys: () => 'R', until: (s) => s.p.x + PLAYER_W >= s.b[0].x - 2 && s.p.onGround, timeout: 4 },
    { name: 'pull the stack to the high ledge', keys: () => 'LG', until: (s) => s.p.x <= 200.5, timeout: 12 },
    { name: 'jump on the big crate', keys: (s, t) => (s.p.feet <= FLOOR - 63.5 ? '' : pulse('R', 'RJ')(s, t)), until: (s) => standsAt(s, FLOOR - 64), timeout: 6 },
    { name: 'jump on the small crate', keys: (s, t) => (s.p.x >= s.b[1].x - 16 && s.p.feet < FLOOR - 64 ? '' : pulse('R', 'RJ')(s, t)), until: (s) => standsAt(s, FLOOR - 96), timeout: 6 },
    { name: 'jump on the 160 ledge', keys: pulse('L', 'LJ'), until: (s) => standsAt(s, FLOOR - 160) && s.p.x + PLAYER_W <= 200, timeout: 6 },
  ]
  for (const flipped of [false, true]) {
    drift = 0
    stacked = false
    runBot('puzzle 2: small crate drops on the big one, stack is moved', level, steps, {
      flipped,
      watch: (s) => {
        if (stacked && near(s.b[1].y, FLOOR - 96, 0.05)) drift = Math.max(drift, Math.abs(s.b[1].x - s.b[0].x - (s.b[1].x - s.b[0].x > 16 ? 32 : 0)))
      },
    })
  }

  const pushed = makeLevel({
    spawnX: 700,
    bodies: [
      { id: 'big', kind: 'crate', x: 536, y: FLOOR - 64, w: 64, h: 64 },
      { id: 'small', kind: 'crate', x: 568, y: FLOOR - 96, w: 32, h: 32 },
    ],
  })
  for (const flipped of [false, true]) {
    let offset = 0
    runBot('puzzle 2: stack can also be pushed', pushed, [{ name: 'push the stack', keys: () => 'L', until: (s) => s.b[0].x <= 300, timeout: 10 }], {
      flipped,
      watch: (s) => {
        offset = Math.max(offset, Math.abs(s.b[1].x - s.b[0].x - 32))
      },
    })
    check(`puzzle 2: upper crate keeps its place while pushed${flipped ? ' (mirrored)' : ''}`, offset < 0.01, `${fmt(offset, 2)} px`)
  }
}

function returnRule() {
  const build = (extra = []) =>
    makeLevel({
      spawnX: 700,
      solids: [{ x: 600, y: FLOOR - 64, w: 64, h: 64 }],
      lost: [{ x: 300, y: FLOOR - 64, w: 300, h: 64 }],
      bodies: [{ id: 'small', kind: 'crate', x: 616, y: FLOOR - 96, w: 32, h: 32, returns: true }, ...extra],
    })
  const drop = (level, flipped, keysAfter = (s, t) => (t < 1 ? 'R' : '')) => {
    const used = flipped ? mirrorLevel(level) : level
    const engine = createEngine({ level: used })
    const events = []
    let landedAt = null
    let time = 0
    let worst = 0
    while (time < 14) {
      const s = view(engine.state, used, flipped)
      const onPedestal = near(s.p.feet, FLOOR - 64) && s.p.onGround
      const keys = landedAt !== null ? keysAfter(s, time - landedAt) : s.p.x >= 660 && !onPedestal ? pulse('L', 'LJ')(s, time) : 'L'
      engine.update(1 / 60, toInput(keys, flipped))
      time += 1 / 60
      worst = Math.max(worst, penetration(engine.state, used))
      const now = view(engine.state, used, flipped)
      if (landedAt === null && near(now.b[0].y, FLOOR - 32, 0.01)) landedAt = time
      for (const e of now.events) if (e.type === 'return') events.push({ at: time - landedAt, id: e.id })
    }
    return { state: view(engine.state, used, flipped), events, worst }
  }
  for (const flipped of [false, true]) {
    const tag = flipped ? ' (mirrored)' : ''
    const plain = drop(build(), flipped)
    const back = near(plain.state.b[0].x, 616, 0.01) && near(plain.state.b[0].y, FLOOR - 96, 0.01)
    check(`return rule: lost crate goes home after 2 s${tag}`, plain.events.length === 1 && plain.events[0].id === 'small' && plain.events[0].at > 1.9 && plain.events[0].at < 3.2 && back && plain.worst < 0.6, plain.events.map((e) => fmt(e.at, 2)).join(' ') || 'no event')

    const blocked = drop(build(), flipped, (s, t) => (t > 6 ? 'R' : s.p.x >= 600 && s.p.x <= 636 && s.p.feet <= FLOOR - 63.5 ? '' : s.p.x > 636 ? pulse('L', 'LJ')(s, t) : pulse('R', 'RJ')(s, t)))
    check(`return rule: waits while the figure is on the start position${tag}`, blocked.events.length === 1 && blocked.events[0].at > 6, blocked.events.map((e) => fmt(e.at, 2)).join(' ') || 'no event')

    const pushedAround = makeLevel({ lost: [{ x: 300, y: 0, w: 1200, h: FLOOR }], bodies: [{ id: 'c', kind: 'crate', x: 400, y: FLOOR - 32, w: 32, h: 32, returns: true }] })
    const times = []
    simulate(flipped ? mirrorLevel(pushedAround) : pushedAround, {
      seconds: 9,
      flipped,
      keys: (s, t) => (t > 0.5 && t < 5 ? 'R' : ''),
      watch: (s, t) => {
        for (const e of s.events) if (e.type === 'return') times.push(t)
      },
    })
    check(`return rule: a crate that keeps being pushed does not return${tag}`, times.length === 1 && times[0] > 6.9 && times[0] < 7.3, times.map((t) => fmt(t, 2)).join(' ') || 'no event')
  }

  const outside = makeLevel({ lost: [{ x: 1000, y: 0, w: 100, h: FLOOR }], bodies: [{ id: 'c', kind: 'crate', x: 400, y: FLOOR - 32, w: 32, h: 32, returns: true }] })
  let returned = 0
  simulate(outside, {
    seconds: 6,
    keys: (s, t) => (t < 2 ? 'R' : ''),
    watch: (s) => {
      returned += s.events.filter((e) => e.type === 'return').length
    },
  })
  check('return rule: nothing happens outside the lost areas', returned === 0)

  const riding = makeLevel({
    spawnX: 404,
    spawnY: FLOOR - 32 - PLAYER_H,
    lost: [{ x: 300, y: FLOOR - 64, w: 300, h: 64 }],
    bodies: [{ id: 'c', kind: 'crate', x: 400, y: FLOOR - 32, w: 32, h: 32, returns: true }],
  })
  const ridingEngine = createEngine({ level: riding })
  let early = 0
  for (let i = 0; i < 60 * 5; i++) {
    ridingEngine.update(1 / 60, toInput('', false))
    early += ridingEngine.state.events.filter((e) => e.type === 'return').length
  }
  check('return rule: waits while the figure stands on the crate', early === 0)
}

function pitPuzzle() {
  for (const size of [32, 64]) {
    const pit = { from: 608, to: 608 + size }
    const level = makeLevel({
      floor: false,
      spawnX: 300,
      solids: [
        { x: 0, y: FLOOR, w: pit.from, h: 96 },
        { x: pit.to, y: FLOOR, w: WIDTH - pit.to, h: 96 },
        { x: pit.from, y: FLOOR + size, w: size, h: 96 - size },
      ],
      bodies: [{ id: 'c', kind: 'crate', x: 420, y: FLOOR - size, w: size, h: size }],
    })
    for (const flipped of [false, true]) {
      runBot(`puzzle 3: ${size} crate pushed into its pit lies flush and is a bridge`, level, [
        { name: 'push the crate into the pit', keys: () => 'R', until: (s) => near(s.b[0].x, pit.from, 0.01) && near(s.b[0].y, FLOOR, 0.01), timeout: 12 },
        { name: 'hop across without jumping', keys: () => 'R', until: (s) => s.p.x > pit.to + 60 && standsAt(s, FLOOR), timeout: 5 },
        { name: 'hop back', keys: () => 'L', until: (s) => s.p.x < pit.from - 60 && standsAt(s, FLOOR), timeout: 5 },
      ], { flipped })
    }
  }

  const level = makeLevel({
    floor: false,
    spawnX: 760,
    solids: [
      { x: 0, y: FLOOR, w: 608, h: 96 },
      { x: 672, y: FLOOR, w: WIDTH - 672, h: 96 },
      { x: 608, y: FLOOR + 64, w: 64, h: 32 },
      { x: 904, y: FLOOR - 160, w: 400, h: 160 },
    ],
    bodies: [{ id: 'c', kind: 'crate', x: 840, y: FLOOR - 64, w: 64, h: 64 }],
  })
  const steps = [
    { name: 'walk to the crate at the wall', keys: () => 'R', until: (s) => s.p.x + PLAYER_W >= s.b[0].x - 2 && s.p.onGround, timeout: 5 },
    { name: 'pull the crate towards the pit', keys: () => 'LG', until: (s) => s.p.feet > FLOOR + 20 || s.b[0].x <= 680, timeout: 15 },
    { name: 'land in the pit', keys: () => '', until: (s) => s.p.onGround, timeout: 3 },
    { name: 'jump out on the near side', keys: pulse('L', 'LJ'), until: (s) => standsAt(s, FLOOR) && s.p.x + PLAYER_W <= 600, timeout: 6 },
    { name: 'jump across onto the crate', keys: (s, t) => (s.p.feet > FLOOR + 1 ? pulse('L', 'LJ')(s, t) : s.p.x + PLAYER_W >= 594 ? 'RJ' : 'R'), until: (s) => s.p.x >= s.b[0].x + 64 && standsAt(s, FLOOR), timeout: 8 },
    { name: 'push the crate into the pit', keys: () => 'L', until: (s) => near(s.b[0].x, 608, 0.01) && near(s.b[0].y, FLOOR, 0.01), timeout: 12 },
    { name: 'hop across the bridge', keys: () => 'L', until: (s) => s.p.x < 500 && standsAt(s, FLOOR), timeout: 5 },
  ]
  for (const flipped of [false, true]) runBot('puzzle 3: crate pulled from the wall, then into the pit', level, steps, { flipped })

  const wide = makeLevel({
    floor: false,
    spawnX: 300,
    solids: [
      { x: 0, y: FLOOR, w: 608, h: 96 },
      { x: 736, y: FLOOR, w: WIDTH - 736, h: 96 },
      { x: 608, y: FLOOR + 64, w: 128, h: 32 },
    ],
    bodies: [{ id: 'c', kind: 'crate', x: 420, y: FLOOR - 64, w: 64, h: 64 }],
  })
  for (const flipped of [false, true]) {
    runBot('puzzle 3: crate in a wider pit can be moved along the pit floor and used as a step', wide, [
      { name: 'push the crate in', keys: () => 'R', until: (s) => near(s.b[0].y, FLOOR, 0.01), timeout: 12 },
      { name: 'drop into the pit', keys: pulse('R', 'RJ'), until: (s) => standsAt(s, FLOOR + 64) || s.p.x > 760, timeout: 6 },
      { name: 'leave the pit', keys: pulse('R', 'RJ'), until: (s) => standsAt(s, FLOOR) && s.p.x > 760, timeout: 8 },
    ], { flipped })
  }
}

function cameraChecks() {
  {
    const tall = { ...makeLevel({}), height: 900, solids: [{ x: 0, y: 800, w: WIDTH, h: 100 }], spawn: { x: 700, y: 800 - PLAYER_H } }
    let minY = Infinity
    let maxY = -Infinity
    const speeds = []
    let lastX = null
    simulate(tall, {
      seconds: 9,
      keys: (s, t) => (t > 0.5 ? 'R' : ''),
      watch: (s, t) => {
        if (t > 4) {
          minY = Math.min(minY, s.cam.y)
          maxY = Math.max(maxY, s.cam.y)
          if (lastX !== null) speeds.push((s.cam.x - lastX) * 60)
        }
        lastX = s.cam.x
      },
    })
    const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length
    const ripple = (Math.max(...speeds) - Math.min(...speeds)) / mean
    metric('camera: vertical movement while hopping', maxY - minY, 'px')
    metric('camera: speed while hopping, slowest to fastest', `${fmt(Math.min(...speeds))} to ${fmt(Math.max(...speeds))}`, 'px/s')
    check('camera does not bob with the hops', maxY - minY < 0.5, `${fmt(maxY - minY, 2)} px`)
    check('camera speed ripple under 25 percent', ripple < 0.25, `${fmt(ripple * 100, 0)} %`)
  }

  {
    const tall = { ...makeLevel({}), height: 900, solids: [{ x: 0, y: 800, w: WIDTH, h: 100 }], spawn: { x: 700, y: 800 - PLAYER_H } }
    let minY = Infinity
    let maxY = -Infinity
    let biggest = 0
    let last = null
    simulate(tall, {
      seconds: 8,
      keys: pulse('', 'J', 0.8),
      watch: (s, t) => {
        if (t > 2) {
          minY = Math.min(minY, s.cam.y)
          maxY = Math.max(maxY, s.cam.y)
        }
        if (last) biggest = Math.max(biggest, Math.hypot(s.cam.x - last.x, s.cam.y - last.y))
        last = { ...s.cam }
      },
    })
    metric('camera: vertical movement while jumping on the spot', maxY - minY, 'px')
    check('camera stays level during jumps on the spot', maxY - minY < 0.5)
    check('camera never jumps more than 6 px in a frame', biggest < 6, `${fmt(biggest)} px`)
  }

  {
    let leftMost = Infinity
    let rightMost = -Infinity
    simulate(makeLevel({ spawnX: 40 }), {
      seconds: 30,
      keys: (s, t) => (t < 4 ? 'L' : 'R'),
      watch: (s) => {
        leftMost = Math.min(leftMost, s.cam.x)
        rightMost = Math.max(rightMost, s.cam.x)
      },
    })
    check('camera clamps at both level ends', leftMost >= 0 && rightMost <= WIDTH - 640 && rightMost > WIDTH - 641, `${fmt(leftMost)} to ${fmt(rightMost)}`)
  }

  {
    const level = {
      ...makeLevel({}),
      intro: {
        duration: 4,
        drainAt: 1,
        drainDuration: 2,
        villainPath: [{ t: 0, x: 900, y: 0 }, { t: 4, x: 1200, y: 100 }],
        cameraPath: [{ t: 0, x: 1000, y: 0 }, { t: 3, x: 400, y: 0 }],
      },
    }
    const engine = createEngine({ level })
    const startX = engine.state.camera.x
    let moved = false
    let biggest = 0
    let last = engine.state.camera.x
    let drainEvents = 0
    let colorMid = null
    for (let i = 0; i < 60 * 7; i++) {
      engine.update(1 / 60, { left: false, right: true, jump: false, grab: false })
      const s = engine.state
      if (s.phase === 'intro' && s.player.x !== 300) moved = true
      drainEvents += s.events.filter((e) => e.type === 'drain').length
      if (i === 120) colorMid = s.color
      biggest = Math.max(biggest, Math.abs(s.camera.x - last))
      last = s.camera.x
    }
    check('intro: camera starts on cameraPath', near(startX, 1000, 0.01), fmt(startX))
    check('intro: figure cannot be moved', !moved)
    check('intro: one drain event, colour falls to 0', drainEvents === 1 && near(colorMid, 0.5, 0.02) && engine.state.color === 0)
    check('intro: camera returns to the figure without a cut', biggest < 8 && engine.state.phase === 'play', `largest step ${fmt(biggest)} px`)
  }
}

function playthrough() {
  const FLOOR = 384
  const steps = [
    { name: 'push the first crate to the step', keys: () => 'R', until: (s) => near(s.b[0].x, 416, 0.05), timeout: 10 },
    { name: 'over the crate and the step', keys: pulse('R', 'RJ'), until: (s) => s.p.x > 560 && standsAt(s, FLOOR), timeout: 8 },
    { name: 'jump the gap', keys: (s) => (s.p.x > 655 && s.p.x < 760 ? 'RJ' : 'R'), until: (s) => s.p.x > 820 && standsAt(s, FLOOR), timeout: 8 },
    { name: 'push the second crate to the ledge', keys: () => 'R', until: (s) => near(s.b[1].x, 1056, 0.05), timeout: 10 },
    { name: 'climb to the pot', keys: pulse('R', 'RJ'), until: (s) => s.phase === 'end', timeout: 10 },
    { name: 'end phase runs out', keys: () => 'R', until: (s) => s.raw.finished, timeout: 11 },
  ]
  for (const dt of [1 / 60, 1 / 30, 1 / 144]) runBot('test level from intro to end', testLevel, steps, { dt })
}

movementMetrics()
crateMetrics()
hangChecks()
stepPuzzle()
stackPuzzle()
returnRule()
pitPuzzle()
cameraChecks()
playthrough()

console.log('Metrics')
for (const m of metrics) console.log(`  ${m.name}: ${fmt(m.value)}${m.unit ? ` ${m.unit}` : ''}`)
console.log('\nChecks')
for (const r of results) console.log(`  ${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`)
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (failed.length > 0) process.exitCode = 1
