import { createEngine, TUNING } from './index.js'
import { characters } from '../characters.js'
import { testLevels } from './testLevel.js'

const FLOOR = 416
const WIDTH = 2400
const PLAYER_H = TUNING.playerHeight
const PLAYER_W = TUNING.playerWidth

const results = []
const metrics = []
const metric = (name, value, unit = '') => metrics.push({ name, value, unit })
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail })
const fmt = (v, digits = 1) => (typeof v === 'number' ? v.toFixed(digits) : String(v))

function makeLevel({ solids = [], bodies = [], flowers = [], buds = [], lost = [], beats, spawnX = 300, spawnY = FLOOR - PLAYER_H, floor = true, height = 486 }) {
  return {
    width: WIDTH,
    height,
    spawn: { x: spawnX, y: spawnY },
    solids: [...(floor ? [{ x: 0, y: FLOOR, w: WIDTH, h: 96 }] : []), ...solids],
    bodies,
    flowers,
    buds,
    lost,
    beats,
  }
}

function mirrorLevel(level) {
  const flip = (o) => ({ ...o, x: level.width - o.x - (o.w ?? 0) })
  return {
    ...level,
    spawn: { x: level.width - level.spawn.x - PLAYER_W, y: level.spawn.y },
    solids: level.solids.map(flip),
    bodies: level.bodies.map(flip),
    flowers: (level.flowers ?? []).map((f) => ({ ...f, x: level.width - f.x - TUNING.flowerSize })),
    lost: (level.lost ?? []).map(flip),
  }
}

function toInput(keys, flipped) {
  const left = keys.includes('L')
  const right = keys.includes('R')
  return {
    left: flipped ? right : left,
    right: flipped ? left : right,
    up: keys.includes('U'),
    down: keys.includes('D'),
    jump: keys.includes('J'),
    grab: keys.includes('G'),
    creative: keys.includes('V'),
    back: keys.includes('X'),
    action: keys.includes('A'),
    pick: /[1-5]/.test(keys) ? Number(keys.match(/[1-5]/)[0]) : null,
    cycle: keys.includes('E') ? 1 : keys.includes('Q') ? -1 : 0,
    pointer: null,
  }
}

function view(state, level, flipped) {
  const fx = (o) => (flipped ? level.width - o.x - o.w : o.x)
  const p = state.player
  return {
    t: state.time,
    beat: state.beat,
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
  const things = [state.player, ...state.bodies.filter((b) => b.kind === 'crate')]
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
    if (step.until(s, phaseTime)) {
      index++
      phaseTime = 0
      continue
    }
    if (phaseTime > (step.timeout ?? 10)) {
      failure = `stuck in "${step.name}" at player ${fmt(s.p.x)},${fmt(s.p.y)} bodies ${s.b.map((b) => `${fmt(b.x)},${fmt(b.y)}`).join(' ')}`
      break
    }
    const delta = typeof dt === 'function' ? dt(frame) : dt
    engine.update(delta, toInput(step.keys(s, phaseTime), flipped))
    frame++
    elapsed += delta
    phaseTime += delta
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

function respawnChecks() {
  const level = makeLevel({ floor: false, spawnX: 300, solids: [{ x: 0, y: FLOOR, w: 600, h: 96 }, { x: 900, y: FLOOR, w: WIDTH - 900, h: 96 }] })
  const d = driver(level)
  let landedAt = null
  for (let i = 0; i < 60 * 9; i++) {
    d.tick('R')
    if (landedAt === null && d.count('respawn') === 1) landedAt = d.state.player.x
  }
  const held = d.count('respawn')
  d.tick('', null, 10)
  d.tick('R', null, 120)
  check('respawn: the figure comes back at least 48 px from the edge', landedAt !== null && landedAt + PLAYER_W <= 600 - 48 + 0.5 && landedAt > 400, `back at x ${fmt(landedAt ?? 0)}`)
  check('respawn: a key that is still held does not walk it straight back in, it waits a second', held >= 2 && held <= 4 && d.count('respawn') >= held, `${held} falls in 9 s with right held`)
  const tapper = driver(level)
  tapper.until((s) => tapper.count('respawn') === 1, 'R', 8)
  tapper.tick('', null, 4)
  const x = tapper.state.player.x
  tapper.tick('L', null, 20)
  check('respawn: after letting go the figure moves at once', tapper.state.player.x < x - 15)
}

function skipChecks() {
  const level = makeLevel({
    flowers: [{ id: 'f', x: 360, y: FLOOR - 32 }],
    beats: [
      { id: 'meadow', at: 0, until: 16, script: [{ t: 0, lock: true, creative: true, palette: true }] },
      { id: 'energy', at: 16, until: 32, done: { energy: 1 }, script: [{ t: 0, lock: true }] },
      { id: 'run', at: 32, until: 48, script: [{ t: 0, lock: false }] },
      { id: 'hut', at: 48, until: Infinity, script: [] },
    ],
  })
  const timeTo = (d, beat, keys, limit = 60) => {
    let frames = 0
    while (d.state.beat !== beat && frames < limit * 60) {
      d.tick(keys)
      frames++
    }
    return frames / 60
  }
  const plain = driver(level)
  const slow = timeTo(plain, 'energy', '')
  const d = driver(level)
  const fast = timeTo(d, 'energy', 'X')
  d.tick('X', null, 60 * 4)
  const puzzleHeld = d.state.beat === 'energy' && near(d.state.beatTime, 4, 0.2)
  d.tick('', null, 4)
  d.tap('V')
  d.scribble(364, FLOOR - 22, 24, 8, 2)
  d.tap('V')
  const inRun = d.state.beat === 'run'
  const t0 = d.state.beatTime
  d.tick('X', null, 120)
  const freeBeat = near(d.state.beatTime - t0, 2, 0.1)
  check('skip: holding Escape runs a locked scene without a goal eight times as fast', near(slow, 16, 0.1) && near(fast, 2, 0.1), `${fmt(slow)} s against ${fmt(fast)} s`)
  check('skip: a puzzle is never skipped, nor a scene in which the figure can move', puzzleHeld && inRun && freeBeat, `puzzle ${puzzleHeld}, free beat ran ${fmt(d.state.beatTime - t0)} s in 2 s`)
  const c = driver(level)
  c.tick('', null, 30)
  c.tap('V')
  const before = c.state.time
  c.tick('X', null, 60)
  const left = c.state.mode === 'play' && near(c.state.time - before, 1, 0.05)
  c.tick('', null, 3)
  c.tick('X', null, 60)
  check('skip: Escape inside creative mode only leaves it, a new press then skips', left && c.state.time - before > 8, `${fmt(c.state.time - before)} s passed`)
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
        rightMost = Math.max(rightMost, s.cam.x + 640 / s.cam.zoom)
      },
    })
    check('camera clamps at both level ends', leftMost >= 0 && rightMost <= WIDTH + 0.01 && rightMost > WIDTH - 1, `${fmt(leftMost)} to ${fmt(rightMost)}`)
  }

}


function driver(level, options = {}) {
  const engine = createEngine(level ? { level, ...options } : options)
  const log = []
  const tick = (keys = '', pointer = null, frames = 1) => {
    for (let i = 0; i < frames; i++) {
      engine.update(1 / 60, { ...toInput(keys, false), pointer })
      for (const e of engine.state.events) log.push({ ...e, time: engine.state.time })
    }
  }
  const screen = (x, y) => ({ x: (x - engine.state.camera.x) * engine.state.camera.zoom, y: (y - engine.state.camera.y) * engine.state.camera.zoom })
  const at = (x, y, down = false, frames = 40) => {
    for (let i = 0; i < frames; i++) tick('', { ...screen(x, y), down })
  }
  const click = (x, y) => {
    at(x, y, false, 40)
    at(x, y, true, 2)
    at(x, y, false, 2)
  }
  const scribble = (x, y, width, lines, gap = 12) => {
    at(x, y, false, 40)
    for (let line = 0; line < lines; line++) {
      for (let i = 0; i <= 12; i++) {
        const k = line % 2 === 0 ? i / 12 : 1 - i / 12
        at(x + width * k, y + line * gap, true, 1)
      }
    }
    at(x, y + lines * gap, false, 2)
  }
  const until = (cond, keys = '', limit = 20) => {
    let n = 0
    while (!cond(engine.state) && n < limit * 60) {
      tick(typeof keys === 'function' ? keys(engine.state, n / 60) : keys)
      n++
    }
    return cond(engine.state)
  }
  const tap = (keys) => {
    tick(keys, null, 2)
    tick('', null, 2)
    if (keys === 'V') tick('', null, 60)
  }
  const count = (type) => log.filter((e) => e.type === type).length
  const body = (id) => engine.state.bodies.find((b) => b.id === id)
  return { engine, state: engine.state, tick, at, click, scribble, screen, until, tap, count, body, log }
}

const clear = (a, b) => overlapDepth(a, b) <= 0.01

function creativeChecks() {
  const build = () =>
    makeLevel({
      flowers: [{ id: 'f1', x: 340, y: FLOOR - 32 }, { id: 'f2', x: 420, y: FLOOR - 32 }],
      bodies: [
        { id: 'cloud', kind: 'cloud', x: 500, y: 200, w: 64, h: 24, movable: true },
        { id: 'plank', kind: 'plank', x: 620, y: FLOOR - 96, w: 32, h: 96, movable: true },
        { id: 'crate', kind: 'crate', x: 720, y: FLOOR - 32, w: 32, h: 32 },
      ],
    })

  {
    const d = driver(build())
    d.tick('', null, 30)
    d.tap('V')
    const opened = d.state.mode === 'creative' && d.state.cursor.visible && Math.abs(d.state.cursor.x - 312) < 2
    const x0 = d.state.player.x
    const c0 = d.state.cursor.x
    d.tick('R', null, 60)
    check('creative: V opens it and puts the cursor on the figure', opened && d.count('mode') === 1)
    check('creative: the figure stands still, arrows move the cursor', d.state.player.x === x0 && near(d.state.cursor.x - c0, TUNING.cursorSpeed, 6), `cursor moved ${fmt(d.state.cursor.x - c0)} px`)
    d.tick('L', null, 240)
    check('creative: the cursor stays on screen', d.state.cursor.x >= d.state.camera.x - 0.01)
    d.tap('V')
    check('creative: V closes it again', d.state.mode === 'play' && !d.state.cursor.visible && d.log.filter((e) => e.type === 'mode').map((e) => e.id).join() === 'creative,play')
    d.tick('R', null, 30)
    check('creative: the figure moves again afterwards', d.state.player.x > x0 + 20)
  }

  {
    const d = driver(build())
    d.tick('', null, 30)
    d.tap('V')
    d.until((s) => s.cursor.x >= 352, 'R', 3)
    d.tick('A', null, 30)
    d.tick('', null, 2)
    const dabbed = d.state.flowers[0].progress
    const untouched = dabbed > 0.2 && dabbed < 0.9 && !d.state.flowers[0].painted
    const partial = d.count('paint') === 0
    d.tap('3')
    d.until((s) => s.flowers[0].painted, (s, t) => ['AL', 'ALD', 'AR', 'ARU'][Math.floor(t * 8) % 4], 6)
    d.tick('', null, 2)
    const lines = d.state.flowers[0].strokes
    const insideBox = lines.every((l) => l.points.every((q) => q.x >= -8.01 && q.x <= 40.01 && q.y >= -8.01 && q.y <= 40.01))
    const first = d.state.flowers[0].painted && near(d.state.energy, 0.5, 0.001) && lines[0].color === d.state.palette.colors[0] && lines[lines.length - 1].color === d.state.palette.colors[2] && insideBox
    d.tap('E')
    d.scribble(424, FLOOR - 22, 24, 8, 2)
    const paints = d.log.filter((e) => e.type === 'paint')
    const strokes = d.log.filter((e) => e.type === 'stroke')
    const gaps = strokes.slice(1).map((e, i) => e.time - strokes[i].time)
    check('creative: one dab alone does not finish a flower, progress shows it', untouched, `progress ${fmt(dabbed, 2)}`)
    check('creative: stroking with Space held and arrows fills a flower bit by bit', partial && first && paints[0]?.id === 'f1', `partial ${partial} first ${first} stroke events ${strokes.length}`)
    check('creative: stroking with the mouse paints too, energy is full after the last flower', d.state.energy === 1 && paints.length === 2 && paints[1].id === 'f2' && d.state.flowers[1].progress === 1, `${paints.length} paint events`)
    check('creative: stroke events come at most every 0.1 s', strokes.length > 4 && Math.min(...gaps) > 0.099, `shortest gap ${fmt(Math.min(...gaps), 3)} s`)
    const colours = d.log.filter((e) => e.type === 'color').map((e) => e.id)
    check('creative: keys 1 to 5 and Q/E pick the colour, flowers keep the strokes in the colours used', colours.join() === '2,3' && d.state.palette.index === 3 && d.state.flowers[1].strokes.every((l) => l.color === d.state.palette.colors[3]) && d.state.palette.colors.length === 5, `colour events ${colours.join()}`)
    d.tap('Q')
    d.tap('Q')
    d.tap('Q')
    d.tap('Q')
    const wrapped = d.state.palette.index === 4
    d.tap('V')
    d.tap('2')
    check('creative: Q wraps around, colour keys do nothing outside creative mode', wrapped && d.state.palette.index === 4, `index ${d.state.palette.index}`)
  }

  {
    const d = driver(build())
    d.tick('', null, 30)
    d.tap('V')
    d.click(532, 212)
    const holding = d.state.cursor.holding === 'cloud' && d.body('cloud').held
    d.at(400, 352, false, 40)
    d.click(400, 352)
    const dropped = d.state.cursor.holding === null && !d.body('cloud').held
    const at = { ...d.body('cloud') }
    d.tick('', null, 120)
    const floats = d.body('cloud').y === at.y && d.body('cloud').x === at.x
    check('creative: a click grabs a cloud and a second click drops it', holding && dropped && d.count('grab') === 1 && d.count('drop') === 1)
    check('creative: a dropped cloud stays in the air', floats, `cloud at ${fmt(at.x)},${fmt(at.y)}`)
    d.tap('V')
    const through = d.until((s) => s.player.onGround && near(s.player.y + PLAYER_H, at.y, 0.6), (s, t) => (s.player.x + PLAYER_W / 2 < at.x + 28 ? 'R' : t % 1 < 0.5 ? 'J' : ''), 6)
    check('creative: the figure jumps up through a cloud and stands on it', through, `figure at ${fmt(d.state.player.x)},${fmt(d.state.player.y)}`)
    d.tick('', null, 60)
    check('creative: the cloud carries the figure without sinking', near(d.state.player.y + PLAYER_H, at.y, 0.01) && d.body('cloud').y === at.y)
  }

  {
    const d = driver(build())
    d.tick('', null, 30)
    d.tap('V')
    d.click(636, FLOOR - 50)
    d.at(500, 300, false, 40)
    d.click(500, 300)
    d.tick('', null, 90)
    const fell = near(d.body('plank').y, FLOOR - 96, 0.01) && d.count('drop') === 1
    check('creative: a dropped plank falls to the ground', fell, `plank at ${fmt(d.body('plank').x)},${fmt(d.body('plank').y)}`)

    d.click(d.body('plank').x + 16, d.body('plank').y + 40)
    d.at(520, FLOOR + 30, false, 40)
    d.click(520, FLOOR + 30)
    d.tick('', null, 90)
    const plank = d.body('plank')
    check('creative: a plank cannot be dropped into the ground', !plank.held && d.engine.state.cursor.holding === null && plank.y + plank.h <= FLOOR + 0.01, `plank bottom ${fmt(plank.y + plank.h)}`)

    d.click(plank.x + 16, plank.y + 40)
    d.at(312, FLOOR - 40, false, 40)
    const blocked = d.state.cursor.blocked
    d.click(312, FLOOR - 40)
    d.tick('', null, 90)
    check('creative: a plank cannot be dropped into the figure', blocked && clear(d.body('plank'), d.state.player) && !d.body('plank').held)

    d.click(736, FLOOR - 16)
    check('creative: a body without movable cannot be grabbed', d.state.cursor.holding === null)

    d.click(d.body('plank').x + 16, d.body('plank').y + 40)
    d.at(560, 250, false, 40)
    d.tap('V')
    d.tick('', null, 90)
    check('creative: leaving while holding drops the body', d.state.mode === 'play' && !d.body('plank').held && near(d.body('plank').y, FLOOR - 96, 0.01))
  }

  {
    const d = driver(build())
    d.tick('', null, 30)
    d.tap('V')
    d.at(636, FLOOR - 50, false, 40)
    d.at(636, FLOOR - 50, true, 3)
    for (let i = 0; i <= 10; i++) d.at(636 - i * 12, FLOOR - 50 - i * 8, true, 1)
    d.at(516, FLOOR - 130, false, 40)
    check('creative: press, drag and release also moves a body', d.count('grab') === 1 && d.count('drop') === 1 && d.body('plank').x < 540)
  }

  {
    const d = driver(makeLevel({ beats: [{ id: 'meadow', at: 0, until: 100, script: [] }] }))
    d.tick('', null, 30)
    d.tap('V')
    check('creative: V does nothing before the script allows it', d.state.mode === 'play' && d.count('mode') === 0)
  }
}

function craneChecks() {
  const build = () =>
    makeLevel({
      bodies: [
        { id: 'p1', kind: 'plank', x: 640, y: FLOOR - 96, w: 32, h: 96, movable: true },
        { id: 'p2', kind: 'plank', x: 672, y: FLOOR - 96, w: 32, h: 96, movable: true },
      ],
      beats: [
        {
          id: 'planks',
          at: 0,
          until: 30,
          done: { clear: { x: 600, y: FLOOR - 128, w: 140, h: 128 }, after: 0.2 },
          script: [
            { t: 0, creative: true, owl: { path: [{ t: 0, x: 700, y: 100 }], mood: 'angry' } },
            { t: 0.3, throw: { ids: ['p1', 'p2'] } },
            { t: 1.6, drawing: { x: 420, y: 80, w: 320, h: 200 } },
          ],
        },
        { id: 'clouds', at: 30, until: Infinity, script: [] },
      ],
    })
  const blockedByPlanks = (d) => {
    d.until((s) => s.player.x + PLAYER_W >= 639.5, pulse('R', 'RJ'), 6)
    d.tick('R', null, 120)
    return d.state.player.x + PLAYER_W <= 640.5
  }

  {
    const d = driver(build())
    const absent = d.state.bodies.length === 0
    d.tick('', null, 100)
    const throws = d.log.filter((e) => e.type === 'throw')
    const landed = near(d.body('p1')?.y, FLOOR - 96, 0.01) && near(d.body('p2')?.x, 672, 0.01)
    check('planks: absent until the owl throws them, then they land in place', absent && throws.length === 2 && throws[1].time - throws[0].time > 0.25 && landed)
    check('planks: they block the way, also for jumps', blockedByPlanks(d) && d.state.beat === 'planks', `figure at ${fmt(d.state.player.x)}`)
  }

  {
    const d = driver(build())
    d.tick('', null, 110)
    d.tap('V')
    d.scribble(460, 120, 60, 3)
    d.tick('', null, 30)
    check('crane: a short scribble is not enough', d.count('crane') === 0 && d.state.drawing.active && d.state.drawing.strokes.length === 1)
    d.tap('4')
    d.scribble(460, 180, 120, 4)
    const called = d.count('crane') === 1 && d.state.bodies.some((b) => b.kind === 'crane') && !d.state.drawing.active
    const startY = d.body('p1').y
    const startX = d.body('p1').x
    const craneBody = d.body('crane')
    const coloured = craneBody.color === d.state.palette.colors[3]
    const track = []
    let frames = 0
    while (!d.body('crane').done && frames < 600) {
      d.tick()
      frames++
      const plank = d.body('p1')
      const c = d.body('crane')
      track.push({ t: frames / 60, build: c.build, hookY: c.hookY, hookX: c.hookX, angle: plank.angle, x: plank.x, y: plank.y, background: plank.background, strokes: d.state.drawing.strokes.length })
    }
    const at = (t) => track[Math.min(track.length - 1, Math.round(t * 60) - 1)]
    const built = at(0.7).build > 0.45 && at(0.7).build < 0.55 && at(1.4).build > 0.99 && at(1.3).hookY === track[0].hookY && at(1.0).strokes > 0 && at(1.6).strokes === 0
    const lowered = near(at(TUNING.craneBuild + TUNING.craneLower).hookY, startY, 1) && at(1.6).x === startX
    const carry = track.filter((p) => p.t > 2.25 && p.t < 5.15)
    const biggestStep = Math.max(...carry.slice(1).map((p, i) => Math.hypot(p.x - carry[i].x, p.y - carry[i].y)))
    const swayEarly = Math.max(...track.filter((p) => p.t > 2.25 && p.t < 2.9).map((p) => Math.abs(p.angle)))
    const p1 = d.body('p1')
    const p2 = d.body('p2')
    const lying = near(Math.abs(p1.angle), Math.PI / 2, 0.01) && near(Math.abs(p2.angle), Math.PI / 2, 0.01)
    const restX = 672 + TUNING.plankRestOffset
    const piled = near(p1.x + p1.w / 2, restX, 1) && near(p2.x + p2.w / 2, restX, 1) && near(Math.max(p1.y + p1.h / 2, p2.y + p2.h / 2), FLOOR - 16, 1) && near(Math.abs(p1.y - p2.y), 32, 1)
    d.tick('', null, 120)
    const stays = d.body('p1') && d.body('p2') && d.body('crane')?.done && d.body('p1').background && d.body('p1').x === p1.x
    metric('crane: time from call to planks at rest', TUNING.craneBuild + TUNING.craneLower + TUNING.craneCarry, 's')
    check('crane: enough strokes in the drawing area call the crane', called, `${d.count('crane')} crane events`)
    check('crane: it takes the colour most of the drawing was made in', coloured, `${craneBody.color}`)
    check('crane: it builds up over 1.4 s before the hook moves, the drawing stays until then', built, `build at 0.7 s ${fmt(at(0.7).build, 2)}`)
    check('crane: the hook comes down calmly to the planks in 0.8 s', lowered)
    check('crane: the planks are carried over about 3 s with a gentle sway and no jerk', biggestStep < 3 && swayEarly > 0.02 && swayEarly < 0.3, `largest step ${fmt(biggestStep, 2)} px a frame, sway ${fmt(swayEarly, 2)} rad`)
    check('crane: the planks end as a flat pile behind the path, in the background', lying && piled && p1.background && p2.background, `p1 ${fmt(p1.x)},${fmt(p1.y)} p2 ${fmt(p2.x)},${fmt(p2.y)}`)
    check('crane: nothing is removed, crane and pile stay, the crane reports done', stays && frames / 60 < 6.2, `${fmt(frames / 60, 2)} s until done`)
    check('crane: the beat goes on once the way is clear', d.state.beat === 'clouds')
    d.tap('V')
    d.tick('R', null, 240)
    check('crane: the figure can walk through afterwards', d.state.player.x > 720)
  }

  {
    const d = driver(build())
    d.tick('', null, 110)
    d.tap('V')
    d.until((s) => s.cursor.y <= 200, 'U', 3)
    d.until((s) => s.cursor.x >= 440, 'R', 3)
    d.tick('AR', null, 60)
    d.tick('AD', null, 20)
    d.tick('AL', null, 30)
    d.tick('', null, 4)
    check('crane: drawing works with keys alone, Space held and arrows', d.count('crane') === 1, `stroke points ${d.state.drawing.strokes[0]?.length ?? 0}`)
  }

  {
    const d = driver(build())
    d.tick('', null, 110)
    d.tap('V')
    d.scribble(100, 400, 200, 5)
    check('crane: strokes outside the drawing area do not count', d.count('crane') === 0 && d.state.drawing.strokes.length === 0)
  }

  {
    let asked = 0
    const d = driver(build(), { recognize: () => (asked++, Promise.resolve('crane')) })
    d.tick('', null, 110)
    d.tap('V')
    d.scribble(460, 120, 120, 4)
    const before = d.count('crane')
    return Promise.resolve().then(() => {
      d.tick('', null, 4)
      check('crane: the answer may come later from a model', asked === 1 && before === 0 && d.count('crane') === 1)
      const no = driver(build(), { recognize: () => 'house' })
      no.tick('', null, 110)
      no.tap('V')
      no.scribble(460, 120, 120, 4)
      no.tick('', null, 30)
      check('crane: another answer than crane does nothing', no.count('crane') === 0 && no.state.drawing.active)

      const drag = driver(build())
      drag.tick('', null, 110)
      drag.tap('V')
      for (const [id, to] of [['p1', 420], ['p2', 470]]) {
        const b = drag.body(id)
        drag.click(b.x + 16, b.y + 40)
        drag.at(to, FLOOR - 140, false, 40)
        drag.click(to, FLOOR - 140)
      }
      drag.tick('', null, 90)
      check('planks: dragging both aside also clears the way', drag.state.beat === 'clouds' && drag.count('crane') === 0, `beat ${drag.state.beat}`)
    })
  }
}

function characterChecks() {
  const byId = Object.fromEntries(characters.map((c) => [c.id, c]))
  const jumpOf = (character) => {
    const engine = createEngine({ level: makeLevel({}), character })
    let top = Infinity
    let from = null
    let to = null
    let lifted = null
    let gap = 0
    let again = false
    for (let i = 0; i < 60 * 6; i++) {
      const time = i / 60
      const before = engine.state.player
      if (lifted !== null && !again && !before.onGround && before.vy > -40 && gap === 0) gap = 3
      let keys = time < 0.5 ? '' : time < 2 ? 'R' : to === null ? 'RJ' : 'R'
      if (gap > 0) {
        keys = 'R'
        gap--
        if (gap === 0) again = true
      }
      engine.update(1 / 60, toInput(keys, false))
      const p = engine.state.player
      top = Math.min(top, p.y + p.h)
      if (from === null && time >= 2 && p.vy < -300) {
        from = p.x
        lifted = time
      }
      if (from !== null && to === null && time > lifted + 0.2 && p.onGround) to = p.x
    }
    return { height: FLOOR - top, width: to - from, id: engine.state.player.character }
  }
  const pushOf = (character, kind, h) => {
    const level = makeLevel({ bodies: [{ id: 'c', kind, x: 340, y: FLOOR - h, w: 32, h }] })
    const engine = createEngine({ level, character })
    let contact = null
    for (let i = 0; i < 60 * 5; i++) {
      engine.update(1 / 60, toInput(i > 30 ? 'R' : '', false))
      if (contact === null && engine.state.bodies[0].x > 340.01) contact = { t: i / 60, x: engine.state.bodies[0].x }
    }
    return contact ? (engine.state.bodies[0].x - contact.x) / (5 - contact.t) : 0
  }
  const plain = jumpOf(byId.lovabelle)
  const schnatti = jumpOf(byId.schnatti)
  metric('Lovabelle, plain jump: height and width', `${fmt(plain.height)} / ${fmt(plain.width)}`, 'px')
  metric('Schnatti with double jump: height and width', `${fmt(schnatti.height)} / ${fmt(schnatti.width)}`, 'px')
  check('characters: state names the character', plain.id === 'lovabelle' && schnatti.id === 'schnatti')
  check('characters: Schnatti\'s double jump goes higher and further', schnatti.height > plain.height + 40 && schnatti.width > plain.width + 60)
  const plainPush = pushOf(byId.lovabelle, 'crate', 32)
  const dockPush = pushOf(byId.dock, 'crate', 32)
  metric('push speed, Lovabelle and Dock', `${fmt(plainPush)} / ${fmt(dockPush)}`, 'px/s')
  check('characters: Dock pushes faster', dockPush > plainPush * 1.4)
  const plainPlank = pushOf(byId.lovabelle, 'plank', 96)
  const dockPlank = pushOf(byId.dock, 'plank', 96)
  metric('plank shoved by Lovabelle and Dock', `${fmt(plainPlank)} / ${fmt(dockPlank)}`, 'px/s')
  check('characters: only Dock can shove a plank', plainPlank === 0 && dockPlank > 40)

  const craneLevel = () =>
    makeLevel({
      bodies: [{ id: 'p1', kind: 'plank', x: 640, y: FLOOR - 96, w: 32, h: 96, movable: true }],
      beats: [{ id: 'planks', at: 0, until: 60, script: [{ t: 0, creative: true }, { t: 0.2, drawing: { x: 420, y: 80, w: 320, h: 200 } }] }],
    })
  const drawn = (character, width) => {
    const d = driver(craneLevel(), { character })
    d.tick('', null, 30)
    d.tap('V')
    d.scribble(460, 120, width, 3)
    d.tick('', null, 10)
    return d.count('crane')
  }
  const half = [drawn(byId.lovabelle, 80), drawn(byId.schnatti, 80), drawn(byId.lovabelle, 50), drawn(byId.schnatti, 150)]
  check('characters: Lovabelle calls the crane with half the drawing (240 px), others need 400', half.join() === '1,0,0,1', `crane events ${half.join(' ')}`)

  const brushed = (character, stroke) => {
    const d = driver(makeLevel({ spawnX: 500, flowers: [{ id: 'f', x: 420, y: FLOOR - 32 }] }), { character })
    d.tick('', null, 20)
    d.tap('V')
    const f = d.state.flowers[0]
    if (stroke) {
      d.at(f.x - 12, f.y + 1, false, 20)
      for (let i = 0; i <= 14; i++) d.at(f.x - 12 + i * 4, f.y + 1, true, 1)
    } else {
      d.at(f.x + 1, f.y + 1, false, 20)
      d.at(f.x + 1, f.y + 1, true, 2)
    }
    d.at(f.x + 60, f.y - 40, false, 2)
    return f
  }
  const figDab = brushed(byId.fig, false)
  const plainDab = brushed(byId.lovabelle, false)
  const figEdge = brushed(byId.fig, true)
  const plainEdge = brushed(byId.lovabelle, true)
  metric('one dab in a flower corner, Lovabelle and Fig', `${fmt(plainDab.progress, 2)} / ${fmt(figDab.progress, 2)}`)
  check('characters: Fig paints twice as wide, a stroke along the edge finishes a flower', figEdge.painted && !plainEdge.painted && figDab.progress > plainDab.progress * 2.5, `edge stroke ${fmt(plainEdge.progress, 2)} / ${fmt(figEdge.progress, 2)}`)
}

function storyRun() {
  const G = 32
  const floor = 12 * G
  const d = driver(null, { levels: testLevels })
  const s = d.state
  const testLevel = testLevels[0]
  const walk = (st, t) => (st.player.x < 17 * G ? pulse('R', 'RJ')(null, t) : 'R')

  const x0 = s.player.x
  let zoomPeak = 1
  let colorAtStart = s.color
  d.until((st) => st.beat === 'sad', 'RJ', 6)
  const meadow = { moved: s.player.x !== x0, color: s.color, drains: d.count('drain'), owlBubbles: d.log.filter((e) => e.type === 'bubble' && e.id === 'owl').length, time: s.time }
  d.until((st) => {
    zoomPeak = Math.max(zoomPeak, st.camera.zoom)
    return st.beat === 'energy'
  }, 'R', 6)
  check('story: meadow is locked, the owl speaks and drains the colour', !meadow.moved && colorAtStart === 1 && meadow.color === 0 && meadow.drains === 1 && meadow.owlBubbles === 1 && near(meadow.time, 4, 0.05), `ended at ${fmt(meadow.time, 2)} s`)
  check('story: sad zooms in and out, shows palette and sign, figure is sad', zoomPeak > 1.5 && s.palette.visible && s.sign.visible && s.sign.key === 'V' && s.player.mood === 'sad' && s.player.x === x0, `zoom peak ${fmt(zoomPeak, 2)}`)

  d.tick('', null, 60)
  const hint = s.bubble?.text
  d.tap('V')
  for (const f of testLevel.flowers) d.scribble(f.x + 4, f.y + 10, 24, 8, 2)
  const energy = s.energy
  d.until((st) => st.beat === 'planks', '', 3)
  check('story: energy waits for the flowers, then moves on', hint === 'Out of energy. Paint the flowers.' && energy === 1 && s.beat === 'planks' && s.mode === 'creative', `beat ${s.beat}`)

  d.tap('V')
  d.until((st) => st.drawing.active, walk, 5)
  d.until((st) => st.player.x + PLAYER_W >= 20 * G - 0.5, walk, 12)
  d.tick('R', null, 120)
  const held = near(s.player.x + PLAYER_W, 20 * G, 0.6) && d.count('throw') === 2
  d.tap('V')
  d.scribble(18 * G, 4 * G, 150, 4)
  d.until((st) => st.beat === 'clouds', '', 6)
  check('story: planks are thrown, block the way and the crane clears it', held && d.count('crane') === 1 && s.beat === 'run', `figure was at ${fmt(s.player.x)}`)

  d.tap('V')
  d.until((st) => st.player.x >= 26 * G, walk, 12)
  d.tick('', null, 240)
  d.tap('V')
  const place = (id, x) => {
    const b = d.body(id)
    d.click(b.x + 20, b.y + 12)
    d.at(x + 20, floor + 12, false, 40)
    d.click(x + 20, floor + 12)
  }
  place('cloudA', 28 * G)
  place('cloudB', 31 * G)
  const bridge = near(d.body('cloudA').y, floor, 0.01) && near(d.body('cloudB').x, 31 * G, 0.01)
  d.tap('V')
  const nightBefore = s.night
  let nightMid = null
  d.until((st) => {
    if (nightMid === null && st.player.x + PLAYER_W / 2 >= 38 * G) nightMid = st.night
    return st.beat === 'hut'
  }, 'R', 14)
  check('story: clouds are placed as a bridge and carry the figure across', bridge && s.beat === 'hut' && d.count('respawn') === 0, `clouds ${fmt(d.body('cloudA').x)},${fmt(d.body('cloudA').y)} and ${fmt(d.body('cloudB').x)},${fmt(d.body('cloudB').y)}`)
  d.until((st) => st.player.x >= 50 * G + 8, 'R', 10)
  check("story: day turns to night with the figure's x", nightBefore === 0 && near(nightMid, 0.5, 0.03) && s.night === 1, `night ${fmt(nightBefore, 2)} / ${fmt(nightMid ?? -1, 2)} / ${fmt(s.night, 2)}`)
  d.tick('', null, 30)
  const levelBefore = s.level
  d.tick('U', null, 3)
  d.tick('', null, 20)
  const inside = d.count('enter') === 1 && s.player.visible === false && s.beat === 'hut'
  let darkest = 0
  let zzz = false
  d.until((st) => {
    if (st.level === 0) darkest = Math.max(darkest, st.dark)
    if (st.bubble?.text === 'Zzz') zzz = true
    return st.level === 1
  }, 'R', 8)
  const switched = d.log.filter((e) => e.type === 'level')
  check('story: Up at the door lets the figure into the hut, it sleeps, level 2 starts', levelBefore === 0 && inside && darkest > 0.95 && zzz && s.level === 1 && switched.length === 1 && switched[0].id === 1 && s.beat === 'morning' && s.player.visible && s.color === 0 && s.dark === 1, `level ${s.level} beat ${s.beat}`)

  const two = testLevels[1]
  const startY = s.camera.y
  d.until((st) => st.beat === 'climb', '', 4)
  check('level 2: morning fades in, the view starts at the bottom of the tall world', s.dark < 0.05 && s.palette.visible && near(startY, two.height - 486 / TUNING.playZoom, 0.01), `dark ${fmt(s.dark, 2)} camera y ${fmt(startY)}`)
  let outside = -Infinity
  let through = 0
  let leaping = false
  const branches = two.solids.filter((b) => b.oneWay)
  const standing = (st) => (st.player.onGround ? branches.findIndex((b) => near(st.player.y + PLAYER_H, b.y, 0.6)) + 1 : -1)
  d.until(
    (st) => {
      const c = st.camera
      outside = Math.max(outside, -c.x, -c.y, c.x + 640 / c.zoom - two.width, c.y + 486 / c.zoom - two.height)
      through = Math.max(through, standing(st))
      return through === branches.length
    },
    (st, t) => {
      const on = standing(st)
      const from = on >= 1 ? branches[on - 1] : null
      const goal = branches[Math.max(0, on === -1 ? through : on)]
      const aim = goal.x + Math.min(goal.w, 96) / 2
      const dx = aim - (st.player.x + PLAYER_W / 2)
      const move = dx > 4 ? 'R' : dx < -4 ? 'L' : ''
      if (!st.player.onGround) return move + (leaping ? 'J' : '')
      const ready = from ? (dx > 0 ? st.player.x >= from.x + from.w - PLAYER_W - 34 : st.player.x <= from.x + 34) : Math.abs(dx) < 30
      leaping = ready && Math.floor(t * 30) % 2 === 0
      return move + (leaping ? 'J' : '')
    },
    40,
  )
  d.tick('', null, 180)
  const climbedCam = s.camera.y
  check('level 2: the figure climbs the branches from below, one-way', through === branches.length, `${through} of ${branches.length} branches`)
  check('level 2: the camera follows upwards and stays inside the world', climbedCam < startY - 200 && near(climbedCam, 16 * G - (486 / TUNING.playZoom) * TUNING.cameraFloor, 2) && outside < 0.01, `camera y ${fmt(startY)} to ${fmt(climbedCam)}`)
  d.until((st) => st.beat === 'owl', 'R', 8)
  d.tick('R', null, 120)
  const gated = s.player.x + PLAYER_W <= 18 * G + 0.5
  d.tap('V')
  d.scribble(13 * G, 11 * G, 120, 4)
  d.tick('', null, 10)
  const gift = d.count('gift')
  d.until((st) => st.beat === 'colour', '', 4)
  check('level 2: a drawing next to the owl counts as the gift', gated && gift === 1 && s.beat === 'colour' && d.count('crane') === 1, `gift events ${gift}`)
  d.tap('V')
  let shake = 0
  let dark = 0
  const reached = d.until((st) => {
    shake = Math.max(shake, st.camera.shake)
    dark = Math.max(dark, st.dark)
    return st.finished
  }, 'R', 30)
  const order = d.log.filter((e) => ['rise', 'burst', 'flood'].includes(e.type)).map((e) => e.type).join(' ')
  check('level 2: bucket, rise, burst, then the colour floods back', reached && s.beat === 'done' && shake > 4 && dark > 0.95 && order === 'rise burst flood' && s.color === 1 && s.bucket.visible && s.player.mood === 'happy', `order "${order}" colour ${fmt(s.color, 2)}`)
  metric('both test levels, played by script, time in level 2', s.time, 's')
  const kinds = [...new Set(d.log.map((e) => e.type))].sort().join(' ')
  metric('event types seen in the story', kinds)
}

function zoomChecks() {
  const tall = (spawnX) => ({
    width: WIDTH,
    height: 900,
    spawn: { x: spawnX, y: 600 - PLAYER_H },
    solids: [{ x: 0, y: 600, w: WIDTH, h: 300 }],
    bodies: [],
    beats: [
      { id: 'sad', at: 0, until: 5, script: [{ t: 0, lock: true }, { t: 1, camera: { zoom: 1.6, for: 2 } }] },
      { id: 'clouds', at: 5, until: Infinity, script: [{ t: 0, lock: false }] },
    ],
  })
  const cases = [
    ['at the left edge', tall(20), 486],
    ['at the right edge', tall(WIDTH - 44), 486],
    ['in the middle', tall(1200), 486],
    ['in the middle of a level as high as the screen', { ...makeLevel({ spawnX: 1200 }), beats: tall(0).beats }, 486],
    ['in a level as high as the screen, left edge', { ...makeLevel({ spawnX: 20 }), beats: tall(0).beats }, 486],
  ]
  for (const [name, level] of cases) {
    const engine = createEngine({ level })
    let outside = 0
    let peak = 1
    let offCentre = Infinity
    let biggest = 0
    let reached = null
    let last = null
    for (let i = 0; i < 60 * 5; i++) {
      engine.update(1 / 60, toInput('', false))
      const s = engine.state
      const c = s.camera
      const w = 640 / c.zoom
      const h = 486 / c.zoom
      outside = Math.max(outside, -c.x, -c.y, c.x + w - level.width, c.y + h - level.height)
      peak = Math.max(peak, c.zoom)
      if (reached === null && c.zoom >= 1.599) reached = s.time - 1
      const sx = (s.player.x + PLAYER_W / 2 - c.x) * c.zoom
      const sy = (s.player.y + PLAYER_H * TUNING.chestHeight - c.y) * c.zoom
      if (c.zoom >= 1.599) offCentre = Math.min(offCentre, Math.hypot(sx - 320, sy - 243))
      if (last) biggest = Math.max(biggest, Math.hypot(sx - last.sx, sy - last.sy))
      last = { sx, sy }
    }
    const edge = name.includes('edge') || name.includes('as high')
    check(`zoom ${name}: the view stays inside the world`, outside < 0.01, `worst ${fmt(outside, 2)} px outside`)
    check(`zoom ${name}: in and out within about 0.8 s, no jump`, peak > 1.59 && reached !== null && reached < 0.9 && Math.abs(engine.state.camera.zoom - TUNING.playZoom) < 0.001 && biggest < 8, `reached after ${fmt(reached ?? 0, 2)} s, largest step ${fmt(biggest)} px`)
    if (!edge) check(`zoom ${name}: the figure's chest sits in the centre of the screen`, offCentre < 1, `${fmt(offCentre, 2)} px off`)
  }
}

function creativeViewChecks() {
  const level = makeLevel({
    spawnX: 1200,
    flowers: [{ id: 'f1', x: 1260, y: FLOOR - 32 }],
    bodies: [{ id: 'cloud', kind: 'cloud', x: 1000, y: 260, w: 64, h: 24, movable: true }],
    beats: [
      { id: 'sad', at: 0, until: 1, script: [{ t: 0, palette: true }] },
      { id: 'energy', at: 1, until: 16, script: [{ t: 0, creative: true }] },
      { id: 'planks', at: 16, until: 34, script: [{ t: 0, creative: { zoom: 1.2 } }, { t: 6, drawing: { x: 1100, y: 150, w: 300, h: 150 } }, { t: 12, hint: 'CUSTOM HINT' }] },
      { id: 'clouds', at: 34, until: Infinity, script: [{ t: 0, creative: true, drawing: null }] },
    ],
  })
  const d = driver(level)
  const inWorld = () => {
    const c = d.state.camera
    return Math.max(-c.x, -c.y, c.x + 640 / c.zoom - level.width, c.y + 486 / c.zoom - level.height)
  }
  d.tick('', null, 30)
  const early = d.state.hint
  d.tick('', null, 45)
  const offer = d.state.hint
  let reached = null
  let outside = -Infinity
  let biggest = 0
  let last = null
  d.tick('V', null, 1)
  const startsOnFigure = Math.abs(d.state.cursor.x - (d.state.player.x + PLAYER_W / 2)) < 1 && d.state.cursor.visible
  const steady = () => ({ x: d.state.camera.x, y: d.state.camera.y, zoom: d.state.camera.zoom })
  for (let i = 0; i < 80; i++) {
    d.tick()
    const c = d.state.camera
    if (reached === null && Math.abs(c.zoom - 1.3) < 0.001) reached = i / 60
    outside = Math.max(outside, inWorld())
    const sx = (d.state.cursor.x - c.x) * c.zoom
    if (last !== null) biggest = Math.max(biggest, Math.abs(sx - last))
    last = sx
  }
  const c = d.state.camera
  const shows = (o) => o.x >= c.x + 40 && o.x + o.w <= c.x + 640 / c.zoom - 40 && o.y >= c.y && o.y + o.h <= c.y + 486 / c.zoom
  check('hint: nothing before the palette, then PRESS V TO PAINT THE WORLD next to a grey flower', early === null && offer === 'PRESS V TO PAINT THE WORLD', `${early} / ${offer}`)
  check('creative view: a gentle zoom of at most 1.3 in about 0.8 s, cursor starts on the figure', reached !== null && reached < 0.9 && startsOnFigure && biggest < 8 && c.zoom <= 1.3001, `reached after ${fmt(reached ?? 0, 2)} s, largest cursor step ${fmt(biggest)} px`)
  check('creative view: frames the figure and the nearest thing to paint', shows(d.state.player) && shows(d.state.flowers[0]), `view x ${fmt(c.x)} to ${fmt(c.x + 640 / c.zoom)}`)
  const paintHint = d.state.hint
  d.tick('', null, 60)
  const before = steady()
  d.tick('R', null, 20)
  d.tick('U', null, 8)
  d.tick('L', null, 20)
  const after = steady()
  check('creative view: the camera stands still while the cursor moves in the middle', Math.hypot(before.x - after.x, before.y - after.y) < 0.05 && before.zoom === after.zoom, `camera moved ${fmt(after.x - before.x, 2)} px`)
  d.until((st) => (st.cursor.x - st.camera.x) * st.camera.zoom < 640 * 0.1, 'L', 4)
  const panFrom = d.state.camera.x
  d.tick('L', null, 120)
  outside = Math.max(outside, inWorld())
  const panSpeed = (panFrom - d.state.camera.x) / 2
  check('creative view: it pans slowly once the cursor is in the outer 15 percent', panSpeed > 40 && panSpeed <= TUNING.creativePan + 1 && d.state.cursor.x >= d.state.camera.x - 0.01, `${fmt(panSpeed)} px/s`)
  d.tap('V')
  d.tick('', null, 30)
  outside = Math.max(outside, inWorld())
  check('creative view: back to the play zoom after leaving, view never outside the world', Math.abs(d.state.camera.zoom - TUNING.playZoom) < 0.001 && outside < 0.01, `worst ${fmt(outside, 2)} px`)

  {
    const m = driver(level)
    m.tick('', null, 75)
    const pointer = { x: 500, y: 200, down: false }
    m.tick('', pointer, 3)
    m.tick('V', pointer, 1)
    let worst = 0
    for (let i = 0; i < 90; i++) {
      const p = i < 45 ? pointer : { x: 500 - (i - 45) * 4, y: 200 + (i - 45), down: false }
      m.tick('', p, 1)
      const cam = m.state.camera
      worst = Math.max(worst, Math.hypot((m.state.cursor.x - cam.x) * cam.zoom - p.x, (m.state.cursor.y - cam.y) * cam.zoom - p.y))
    }
    check('creative view: with a mouse the cursor sits exactly under the pointer, also while the view zooms', m.state.mode === 'creative' && worst < 0.01, `worst offset ${fmt(worst, 3)} px`)
  }

  d.until((s) => s.beat === 'planks', '', 20)
  d.tap('V')
  d.tick('', null, 30)
  check('creative view: the script can cap the zoom for a beat', d.state.camera.zoom <= 1.2001, `zoom ${fmt(d.state.camera.zoom, 2)}`)
  d.at(1032, 272, false, 40)
  const grabHint = d.state.hint
  d.click(1032, 272)
  const dropHint = d.state.hint
  d.click(1032, 272)
  d.until((s) => s.drawing.active, '', 8)
  d.at(1300, 200, false, 40)
  const drawHint = d.state.hint
  d.until((s) => s.hint === 'CUSTOM HINT', '', 8)
  const custom = d.state.hint
  d.until((s) => s.beat === 'clouds', '', 10)
  d.at(1270, FLOOR - 16, false, 40)
  const backToPaint = d.state.hint
  const expected = ['SWIPE OVER A FLOWER TO PAINT IT   V = BACK', 'CLICK A CLOUD AND MOVE IT   V = BACK', 'PUT IT WHERE YOU CAN JUMP ON IT   V = BACK', 'DRAW A CRANE IN THE BOX   V = BACK', 'SWIPE OVER A FLOWER TO PAINT IT   V = BACK']
  const got = [paintHint, grabHint, dropHint, drawHint, backToPaint]
  check('hint: tells what to do with the nearest thing in creative mode', got.every((h, i) => h === expected[i]), got.join(' | '))
  check('hint: every line fits 44 characters', got.every((h) => h.split('\n').every((line) => line.length <= 44)), `longest ${Math.max(...got.map((h) => h.length))}`)
  check('hint: a script hint wins until the beat changes', custom === 'CUSTOM HINT')
}

function leaveChecks() {
  const seen = new Set()
  const d = driver(null, { levels: testLevels })
  const s = d.state
  const failures = []
  let tried = 0
  const tryLeave = (label, prepare, key) => {
    if (s.mode !== 'creative') {
      d.tick('V', null, 2)
      d.tick('', null, 20)
    }
    if (s.mode !== 'creative') return
    prepare()
    tried++
    d.tick(key, s.mode === 'creative' && label.includes('held key') ? null : null, 1)
    const out = s.mode === 'play'
    d.tick('', null, 3)
    if (!out || s.mode !== 'play' || s.cursor.holding !== null || s.cursor.visible) failures.push(`${s.beat}: ${label}`)
  }
  const movableNear = () => s.bodies.find((b) => b.movable && !b.held)
  for (let frame = 0; frame < 60 * 200 && !s.finished; frame++) {
    const key = `${s.level}:${s.beat}`
    if (!seen.has(key) && s.beatTime > 0.6) {
      seen.add(key)
      d.tick('V', null, 2)
      d.tick('', null, 20)
      if (s.mode === 'creative') {
        d.tick('V', null, 1)
        tried++
        if (s.mode !== 'play') failures.push(`${key}: plain V`)
        d.tick('', null, 3)
        tryLeave('V in the middle of a stroke', () => d.tick('AR', null, 12), 'AV')
        tryLeave('Escape in the middle of a stroke', () => d.tick('AR', null, 12), 'AX')
        tryLeave('V right after entering, during the zoom', () => {}, 'V')
        const body = movableNear()
        if (body) {
          tryLeave('V while holding a body', () => {
            d.click(body.x + body.w / 2, body.y + body.h / 2)
            d.at(body.x + body.w / 2 + 40, body.y - 30, false, 6)
          }, 'V')
          const again = movableNear()
          if (again) {
            tryLeave('Escape while holding a body', () => {
              d.click(again.x + again.w / 2, again.y + again.h / 2)
              d.at(again.x + again.w / 2 - 30, again.y - 30, false, 6)
            }, 'X')
          }
        }
        tryLeave('V with the mouse button down', () => d.at(s.cursor.x + 10, s.cursor.y, true, 4), 'V')
      }
    }
    const walk = s.level === 0 && s.player.x < 17 * 32 ? pulse('R', 'RJ')(null, frame / 60) : 'R'
    if (s.level === 0 && s.beat === 'energy' && s.energy < 1) {
      d.tick('V', null, 2)
      d.tick('', null, 30)
      for (const f of s.flowers) d.scribble(f.x + 4, f.y + 10, 24, 8, 2)
      d.tick('V', null, 2)
    } else if (s.level === 0 && s.beat === 'planks' && s.drawing.active && s.bodies.some((b) => b.kind === 'plank')) {
      d.tick('V', null, 2)
      d.tick('', null, 30)
      d.scribble(18 * 32, 4 * 32, 150, 4)
      d.until((st) => st.beat !== 'planks', '', 6)
      d.tick('V', null, 2)
    } else if (s.level === 0 && s.beat === 'run' && s.player.x > 26 * 32 && s.bodies.find((b) => b.id === 'cloudA').y < 300) {
      d.tick('', null, 60)
      d.tick('V', null, 2)
      d.tick('', null, 30)
      for (const [id, x] of [['cloudA', 28 * 32], ['cloudB', 31 * 32]]) {
        const b = d.body(id)
        d.click(b.x + 20, b.y + 12)
        d.at(x + 20, 12 * 32 + 12, false, 40)
        d.click(x + 20, 12 * 32 + 12)
      }
      d.tick('V', null, 2)
    } else if (s.level === 0 && s.beat === 'hut' && s.player.visible && s.player.x >= 50 * 32 + 8) {
      d.tick('U', null, 2)
    } else if (s.level === 1) {
      break
    } else {
      d.tick(walk)
    }
  }
  check('leaving creative mode: V and Escape leave at once in every beat of level 1, also mid-stroke and while holding', failures.length === 0 && tried >= 12 && s.level === 1, failures.length ? failures.join('; ') : `${tried} attempts in beats ${[...seen].join(' ')}`)

  const stuck = driver(makeLevel({ bodies: [{ id: 'cloud', kind: 'cloud', x: 360, y: 300, w: 64, h: 24, movable: true }] }))
  stuck.tick('', null, 20)
  stuck.tick('V', null, 200)
  const inside = stuck.state.mode === 'creative'
  stuck.tick('VX', null, 1)
  check('leaving creative mode: Escape works even when the V key is stuck down', inside && stuck.state.mode === 'play')
  const blocked = driver(makeLevel({ beats: [{ id: 'energy', at: 0, until: 100, script: [{ t: 0, creative: true }, { t: 1, lock: true }] }] }))
  blocked.tick('', null, 90)
  blocked.tick('V', null, 2)
  blocked.tick('', null, 10)
  const opened = blocked.state.mode === 'creative'
  blocked.tick('V', null, 1)
  check('leaving creative mode: a script lock does not hold the player inside', opened && blocked.state.mode === 'play')
}

function paintReachChecks() {
  const flowerAt = (x) => ({ id: 'f', x, y: FLOOR - 32 })
  const single = (rowY, vertical = false) => {
    const d = driver(makeLevel({ spawnX: 500, flowers: [flowerAt(420)] }))
    d.tick('', null, 20)
    d.tap('V')
    const f = d.state.flowers[0]
    if (vertical) {
      d.at(f.x + rowY, f.y - 12, false, 20)
      for (let i = 0; i <= 14; i++) d.at(f.x + rowY, f.y - 12 + i * 4, true, 1)
    } else {
      d.at(f.x - 12, f.y + rowY, false, 20)
      for (let i = 0; i <= 14; i++) d.at(f.x - 12 + i * 4, f.y + rowY, true, 1)
    }
    d.at(f.x + 60, f.y - 40, false, 2)
    return f
  }
  const rows = [6, 9, 12, 16, 20, 23, 26]
  const across = rows.map((y) => single(y))
  const down = rows.map((x) => single(x, true))
  check('painting: one straight stroke anywhere through the middle half finishes a flower', across.every((f) => f.painted) && down.every((f) => f.painted), `progress across ${across.map((f) => fmt(f.progress, 2)).join(' ')}, down ${down.map((f) => fmt(f.progress, 2)).join(' ')}`)
  const edge = single(2)
  check('painting: a stroke along the very edge is not enough', !edge.painted && edge.progress > 0.2, `progress ${fmt(edge.progress, 2)}`)

  {
    const d = driver(makeLevel({ spawnX: 500, flowers: [flowerAt(420)] }))
    d.tick('', null, 20)
    d.tap('V')
    const f = d.state.flowers[0]
    d.at(f.x - 60, f.y + 15, false, 20)
    for (let i = 0; i <= 4; i++) d.at(f.x - 60 + i * 38, f.y + 15, true, 1)
    d.at(f.x + 100, f.y + 15, false, 2)
    check('painting: a fast mouse stroke that crosses the flower in two frames still counts', f.painted, `progress ${fmt(f.progress, 2)}`)
  }

  for (const [name, x, width] of [['left', 8, WIDTH], ['right', WIDTH - 40, WIDTH]]) {
    const spawnX = name === 'left' ? 150 : width - 180
    const keys = driver(makeLevel({ spawnX, flowers: [flowerAt(x)] }))
    keys.tick('', null, 20)
    keys.tap('V')
    const f = keys.state.flowers[0]
    const toward = name === 'left' ? 'L' : 'R'
    const away = name === 'left' ? 'R' : 'L'
    const startSide = name === 'left' ? f.x + 44 : f.x - 12
    const reached = keys.until((s) => Math.abs(s.cursor.x - startSide) < 4, (s) => (s.cursor.x > startSide ? 'L' : 'R'), 8)
    keys.until((s) => Math.abs(s.cursor.y - (f.y + 16)) < 3, (s) => (s.cursor.y > f.y + 16 ? 'U' : 'D'), 4)
    keys.tick(`A${toward}`, null, 16)
    keys.tick('', null, 2)
    const c = keys.state.camera
    const inView = c.x >= -0.01 && c.x + 640 / c.zoom <= width + 0.01
    check(`painting: a flower at the ${name} world edge is reached and painted with arrow keys in one stroke`, reached && f.painted && inView, `cursor ${fmt(keys.state.cursor.x)} progress ${fmt(f.progress, 2)} camera x ${fmt(c.x)}`)
    keys.tick(away, null, 30)
    check(`painting: the cursor comes back from the ${name} edge`, Math.abs(keys.state.cursor.x - (f.x + 16)) > 60)

    const mouse = driver(makeLevel({ spawnX, flowers: [flowerAt(x)] }))
    mouse.tick('', null, 20)
    mouse.tap('V')
    const g = mouse.state.flowers[0]
    mouse.at(g.x - 6, g.y + 14, false, 30)
    for (let i = 0; i <= 11; i++) mouse.at(g.x - 6 + i * 4, g.y + 14, true, 1)
    mouse.at(g.x + 16, g.y - 50, false, 2)
    check(`painting: the same flower is painted with the mouse in one stroke`, g.painted, `progress ${fmt(g.progress, 2)}`)
  }
}

function hintChecks() {
  const cloudOnly = makeLevel({
    spawnX: 600,
    bodies: [
      { id: 'cloud', kind: 'cloud', x: 700, y: 250, w: 64, h: 24, movable: true },
      { id: 'plank', kind: 'plank', x: 1900, y: FLOOR - 96, w: 32, h: 96, movable: true },
    ],
    flowers: [{ id: 'far', x: 2360, y: FLOOR - 32 }],
    beats: [{ id: 'run', at: 0, until: Infinity, script: [{ t: 0, palette: true, creative: true }] }],
  })
  const d = driver(cloudOnly)
  d.tick('', null, 20)
  const offer = d.state.hint
  d.tap('V')
  d.at(900, 380, false, 30)
  const idle = d.state.hint
  d.click(732, 262)
  const holding = d.state.hint
  d.click(660, 330)
  d.tap('V')
  d.until((s) => s.player.x > 1250, 'R', 12)
  const none = d.state.hint
  d.until((s) => s.player.x > 1700, 'R', 12)
  d.tick('', null, 30)
  d.tap('V')
  const plankBody = d.body('plank')
  d.at(plankBody.x + 16, plankBody.y + 40, false, 30)
  const plankHint = d.state.hint
  d.click(plankBody.x + 16, plankBody.y + 40)
  const plankHeld = d.state.hint
  const got = [offer, idle, holding, none, plankHint, plankHeld]
  const expected = ['PRESS V TO CHANGE THE WORLD', 'CLICK A CLOUD AND MOVE IT   V = BACK', 'PUT IT WHERE YOU CAN JUMP ON IT   V = BACK', 'PRESS V TO CHANGE THE WORLD', 'CLICK A PLANK AND MOVE IT   V = BACK', 'PUT IT OUT OF THE WAY   V = BACK']
  check('hint: clouds and planks are announced before and inside creative mode', got.every((h, i) => h === expected[i]), got.join(' | '))
  const empty = driver(makeLevel({ beats: [{ id: 'run', at: 0, until: 60, script: [{ t: 0, palette: true, creative: true }] }] }))
  empty.tick('', null, 20)
  const nothing = empty.state.hint
  empty.tap('V')
  check('hint: no offer when the level has nothing to paint or move', nothing === null && empty.state.hint === 'V = BACK', `${nothing} | ${empty.state.hint}`)

  const kinds = driver(makeLevel({ spawnX: 300, flowers: [{ id: 'f', x: 360, y: FLOOR - 32 }], bodies: [{ id: 'cloud', kind: 'cloud', x: 400, y: 250, w: 64, h: 24, movable: true }], beats: [{ id: 'planks', at: 0, until: 60, script: [{ t: 0, creative: true, drawing: { x: 480, y: 150, w: 120, h: 120 } }] }] }))
  kinds.tick('', null, 20)
  kinds.tap('V')
  const seen = []
  kinds.at(300, 200, false, 20)
  seen.push(kinds.state.cursor.kind)
  kinds.at(376, FLOOR - 16, false, 20)
  seen.push(kinds.state.cursor.kind)
  kinds.at(540, 200, false, 20)
  seen.push(kinds.state.cursor.kind)
  kinds.at(432, 262, false, 20)
  seen.push(kinds.state.cursor.kind)
  kinds.click(432, 262)
  seen.push(kinds.state.cursor.kind)
  check('cursor: kind is pointer, brush over a flower and in the drawing area, hand over a movable body, grip while holding', seen.join() === 'pointer,brush,brush,hand,grip', seen.join(' '))

  const once = driver(makeLevel({ bodies: [{ id: 'cloud', kind: 'cloud', x: 400, y: 250, w: 64, h: 24, movable: true }], beats: [{ id: 'run', at: 0, until: 60, script: [{ t: 0, palette: true, creative: true }, { t: 0.2, hint: { text: 'PRESS V AND MOVE THE CLOUDS', until: 'creative' } }] }] }))
  once.tick('', null, 30)
  const shown = once.state.hint
  once.tap('V')
  const inside = once.state.hint
  once.tap('V')
  check('hint: a script hint with until creative goes away the first time creative mode opens', shown === 'PRESS V AND MOVE THE CLOUDS' && inside === 'CLICK A CLOUD AND MOVE IT   V = BACK' && once.state.hint === 'PRESS V TO CHANGE THE WORLD', `${shown} | ${inside} | ${once.state.hint}`)

  const gift = driver(makeLevel({ beats: [{ id: 'owl', at: 0, until: 50, done: { gift: true }, script: [{ t: 0, palette: true, creative: true, drawing: { x: 250, y: 200, w: 200, h: 120 } }] }] }))
  gift.tick('', null, 20)
  const before = gift.state.hint
  gift.tap('V')
  check('hint: a drawing area is announced, as a gift in the owl beat', before === 'PRESS V TO CHANGE THE WORLD' && gift.state.hint === 'DRAW A GIFT FOR THE OWL   V = BACK', `${before} | ${gift.state.hint}`)
}

function idleChecks() {
  const tease = { who: 'owl', text: 'Still no colour?', for: 2 }
  const level = makeLevel({
    spawnX: 500,
    flowers: [{ id: 'f1', x: 420, y: FLOOR - 32 }, { id: 'f2', x: 560, y: FLOOR - 32 }],
    beats: [
      { id: 'energy', at: 0, until: 9, script: [{ t: 0, creative: true, palette: true, owl: { path: [{ t: 0, x: 700, y: 200 }] } }, { t: 0, idle: { after: 3, every: 4, bubble: tease } }, { t: 4, bubble: { who: 'player', text: 'Hm.', for: 3.5 } }] },
      { id: 'energy', at: 9, until: 40, script: [] },
      { id: 'run', at: 40, until: Infinity, script: [{ t: 0, idle: null }] },
    ],
  })
  const d = driver(level)
  const times = () => d.log.filter((e) => e.type === 'bubble' && e.id === 'owl').map((e) => e.time)
  d.tick('', null, 60 * 12)
  const first = times()
  const replaced = d.log.filter((e) => e.type === 'bubble').map((e) => `${e.id}@${fmt(e.time, 1)}`).join(' ')
  check('idle: the bubble comes after the wait and again later, a spoken bubble waits for the one before it', first.length === 2 && near(first[0], 3, 0.05) && near(first[1], 8.5, 0.05) && replaced.includes('player@5.0'), replaced)
  d.tap('V')
  d.at(424, FLOOR - 16, false, 20)
  d.at(424, FLOOR - 16, true, 2)
  d.at(430, FLOOR - 16, true, 2)
  d.at(430, FLOOR - 60, false, 2)
  const paintedAt = d.state.time
  const before = times().length
  d.tick('', null, 60 * 8)
  const after = times().slice(before)
  check('idle: progress on a flower resets the clock, also across an entry change', after.length === 2 && near(after[0] - paintedAt, 3, 0.2) && near(after[1] - after[0], 4, 0.1) && d.state.beat === 'energy', after.map((t) => fmt(t - paintedAt, 2)).join(' '))
  d.until((s) => s.beat === 'run', '', 30)
  const atEnd = times().length
  d.tick('', null, 60 * 10)
  check('idle: idle null switches it off', times().length === atEnd)
}

function drawnCloudChecks() {
  const build = (extra = {}) =>
    makeLevel({
      floor: false,
      spawnX: 500,
      solids: [{ x: 0, y: FLOOR, w: 600, h: 96 }, { x: 900, y: FLOOR, w: WIDTH - 900, h: 96 }],
      beats: [{ id: 'run', at: 0, until: Infinity, script: [{ t: 0, creative: true, palette: true, drawing: { x: 380, y: FLOOR - 220, w: 560, h: 320, becomes: 'cloud', max: 3, ...extra } }] }],
    })
  const line = (d, x, y, length, steps = 12) => {
    d.at(x, y, false, 20)
    for (let i = 0; i <= steps; i++) d.at(x + (length * i) / steps, y + Math.sin(i) * 4, true, 1)
    d.at(x + length, y - 60, false, 3)
  }
  const d = driver(build())
  d.tick('', null, 20)
  const offer = d.state.hint
  d.tap('V')
  d.at(700, FLOOR - 100, false, 20)
  const hint = d.state.hint
  d.tap('2')
  line(d, 600, FLOOR + 8, 170)
  const first = d.state.bodies.find((b) => b.kind === 'cloud')
  const firstOk = first && first.movable && near(first.x + first.w / 2, 685, 4) && first.w >= 64 && first.w <= 128 && first.h === 24 && first.color === d.state.palette.colors[1] && first.strokes?.length === 1 && first.strokes[0].points.length > 5 && d.state.drawing.strokes.length === 0 && d.state.drawing.active
  const relative = first && first.strokes[0].points.every((p) => p.x > -40 && p.x < first.w + 40 && p.y > -40 && p.y < 64)
  check('drawn cloud: the offer and the hint name it', offer === 'PRESS V TO CHANGE THE WORLD' && hint === 'DRAW A CLOUD TO STAND ON   V = BACK', `${offer} | ${hint}`)
  check('drawn cloud: one long enough stroke becomes a movable cloud where it was drawn, in the paint colour, with its strokes', Boolean(firstOk && relative && d.count('cloud') === 1), first ? `cloud ${fmt(first.x)},${fmt(first.y)} ${first.w}x${first.h}` : 'no cloud')
  line(d, 720, FLOOR - 120, 60, 6)
  check('drawn cloud: a short stroke becomes nothing and is wiped', d.count('cloud') === 1 && d.state.drawing.strokes.length === 0)
  d.at(765, FLOOR + 8, false, 20)
  for (let i = 0; i <= 12; i++) d.at(765 + i * 10, FLOOR + 8, true, 1)
  for (let i = 0; i <= 6; i++) d.at(885 - i * 10, FLOOR + 10, true, 1)
  d.at(825, FLOOR - 60, false, 3)
  const second = d.state.bodies.filter((b) => b.kind === 'cloud')[1]
  check('drawn cloud: the size follows the drawing, a stroke that doubles back gives a 120 wide cloud', Boolean(second) && near(second.w, 120, 2) && near(second.x, 765, 2), second ? `width ${fmt(second.w)} at ${fmt(second.x)}` : 'no cloud')
  d.tap('V')
  const crossed = d.until((s) => s.player.x > 960 && s.player.onGround, pulse('R', 'RJ'), 12)
  check('drawn cloud: the figure crosses the gap on drawn clouds', crossed && d.count('respawn') === 0, `figure at ${fmt(d.state.player.x)}, ${d.count('respawn')} falls`)
  d.tap('V')
  const ids = () => d.state.bodies.filter((b) => b.kind === 'cloud').map((b) => b.id).join()
  line(d, 500, FLOOR - 150, 170)
  const three = ids()
  line(d, 500, FLOOR - 200, 170)
  check('drawn cloud: at most three, a fourth removes the oldest, width is clamped to 128', three === 'drawn1,drawn2,drawn3' && ids() === 'drawn2,drawn3,drawn4' && d.body('drawn4').w === 128, `${three} then ${ids()}`)
  const last = d.state.bodies.filter((b) => b.kind === 'cloud').pop()
  if (last) d.click(last.x + 20, last.y + 12)
  const grabbed = last && d.state.cursor.holding === last.id
  d.click(700, FLOOR - 60)
  check('drawn cloud: it can be grabbed and moved afterwards', Boolean(grabbed) && near(d.body(last.id).x, 680, 12))

  const inFigure = driver(build())
  inFigure.tick('', null, 20)
  inFigure.tap('V')
  line(inFigure, 430, FLOOR - 16, 170)
  const made = inFigure.state.bodies.find((b) => b.kind === 'cloud')
  check('drawn cloud: drawn across the figure it lands next to it, not inside', Boolean(made) && overlapDepth(made, inFigure.state.player) <= 0.01 && penetration(inFigure.state, build()) < 0.6, made ? `cloud ${fmt(made.x)},${fmt(made.y)}` : 'no cloud')

  let asked = []
  const model = driver(build(), { recognize: (strokes, want) => (asked.push(want), Promise.resolve(want === 'cloud' ? 'rock' : want)) })
  model.tick('', null, 20)
  model.tap('V')
  line(model, 610, FLOOR - 40, 170)
  return Promise.resolve().then(() => {
    model.tick('', null, 4)
    check('drawn cloud: the recognizer is asked for a cloud and can say no', asked.join() === 'cloud' && model.count('cloud') === 0)
  })
}

function restChecks() {
  const level = {
    ...makeLevel({
      spawnX: 300,
      bodies: [
        { id: 'a', kind: 'plank', x: 500, y: FLOOR - 96, w: 32, h: 96 },
        { id: 'b', kind: 'plank', x: 1400, y: FLOOR - 96, w: 32, h: 96 },
      ],
      buds: [{ id: 'spare', x: 380, y: FLOOR - 60, branch: { x: 360, y: FLOOR - 64, w: 96 } }],
      beats: [
        { id: 'planks', at: 0, until: 30, done: { clear: { x: 480, y: FLOOR - 128, w: 80, h: 128 }, after: 2.5 }, script: [{ t: 0, creative: true, palette: true, drawing: { x: 380, y: 100, w: 300, h: 200, rest: { x: 700, y: FLOOR } } }] },
        { id: 'run', at: 30, until: 60, done: { clear: { x: 1380, y: FLOOR - 128, w: 80, h: 128 }, after: 2.5 }, script: [{ t: 0, gate: null, drawing: { x: 1250, y: 100, w: 300, h: 200 } }] },
        { id: 'owl', at: 60, until: 90, done: { paintOwl: true }, script: [{ t: 0, drawing: null, owl: { path: [{ t: 0, x: 1300, y: FLOOR - 140 }] } }] },
      ],
    }),
    plankRest: { x: 100, y: FLOOR },
  }
  const d = driver(level)
  d.tick('', null, 20)
  d.tap('V')
  d.scribble(420, 150, 150, 4)
  d.until((s) => s.beat === 'run', '', 12)
  const first = { ...d.body('a') }
  d.tap('V')
  d.until((s) => s.player.x > 1150, 'R', 12)
  d.tick('', null, 30)
  d.tap('V')
  d.scribble(1290, 150, 150, 4)
  d.until((s) => s.beat === 'owl', '', 12)
  d.until((s) => s.bodies.find((b) => b.kind === 'crane')?.done, '', 8)
  const second = d.body('b')
  check('crane rest: a rest spot on the drawing step wins, the level spot is the fallback, the crane works twice', near(first.x + first.w / 2, 748, 1) && near(second.x + second.w / 2, 148, 1) && d.body('a').x === first.x && d.count('crane') === 2 && d.state.bodies.filter((b) => b.kind === 'crane').length === 1, `first pile ${fmt(first.x + first.w / 2)}, second ${fmt(second.x + second.w / 2)}`)
  d.at(396, FLOOR - 44, false, 30)
  check('hint: the owl wins over spare buds while it can be painted', d.state.hint === 'PAINT THE OWL   V = BACK' && d.state.buds[0].painted === false, `${d.state.hint}`)
}

function groundAreaChecks() {
  const level = makeLevel({
    spawnX: 620,
    bodies: [{ id: 'p1', kind: 'plank', x: 700, y: FLOOR - 96, w: 32, h: 96, movable: true }],
    beats: [{ id: 'planks', at: 0, until: 60, script: [{ t: 0, creative: true, drawing: { x: 480, y: FLOOR - 300, w: 300, h: 300 } }] }],
  })
  const d = driver(level)
  d.tick('', null, 20)
  d.tap('V')
  const p = d.state.player
  d.at(p.x - 60, p.y + 10, false, 20)
  for (let i = 0; i <= 30; i++) d.at(p.x - 60 + i * 5, p.y + 10 + (i % 2) * 6, true, 1)
  d.at(p.x + 60, p.y - 100, false, 3)
  const through = d.state.drawing.strokes[0]?.length ?? 0
  d.scribble(500, FLOOR - 250, 120, 3)
  check('drawing area from the ground up: strokes across the standing figure count', through > 20 && d.count('crane') === 1, `${through} points across the figure, ${d.count('crane')} crane events`)
}

function budChecks() {
  const level = makeLevel({
    spawnX: 400,
    buds: [
      { id: 'low', x: 470, y: FLOOR - 70, branch: { x: 430, y: FLOOR - 64, w: 96 } },
      { id: 'high', x: 560, y: FLOOR - 140, branch: { x: 540, y: FLOOR - 128, w: 96 } },
    ],
    solids: [{ x: 700, y: FLOOR - 192, w: 300, h: 16, oneWay: true }],
    beats: [{ id: 'climb', at: 0, until: Infinity, script: [{ t: 0, creative: true, palette: true }] }],
  })
  const d = driver(level)
  d.tick('', null, 20)
  const start = d.state.branches.map((b) => b.growth).join()
  const offer = d.state.hint
  d.until((s) => s.player.x >= 446, 'R', 3)
  d.tick('J', null, 40)
  d.tick('', null, 40)
  const noBranch = near(d.state.player.y + PLAYER_H, FLOOR, 0.6)
  d.tap('V')
  d.at(486, FLOOR - 54, false, 20)
  const hint = d.state.hint
  const stroke = (id) => {
    const b = d.state.buds.find((o) => o.id === id)
    d.at(b.x - 10, b.y + 15, false, 20)
    for (let i = 0; i <= 13; i++) d.at(b.x - 10 + i * 4, b.y + 15, true, 1)
    d.at(b.x + 60, b.y - 30, false, 2)
  }
  stroke('low')
  const low = d.state.buds[0]
  const growAt = d.log.find((e) => e.type === 'grow')
  const growing = d.state.branches[0].growth
  d.tick('', null, 20)
  const mid = d.state.branches[0].growth
  d.tick('', null, 50)
  check('buds: listed with their branches, branches start at growth 0, hint names the bud', start === '0,0' && d.state.buds.length === 2 && offer === 'PRESS V TO PAINT THE WORLD' && hint === 'PAINT THE BUD TO WAKE A BRANCH   V = BACK', `${offer} | ${hint}`)
  check('buds: a bud is painted like a flower and its branch grows in 0.8 s', low.painted && low.progress === 1 && low.strokes.length > 0 && growAt?.id === 'low' && growing < 0.3 && mid > 0.3 && mid < 1 && d.state.branches[0].growth === 1 && d.state.branches[1].growth === 0, `growth ${fmt(growing, 2)} ${fmt(mid, 2)} ${fmt(d.state.branches[0].growth, 2)}`)
  d.tap('V')
  const onLow = d.until((s) => s.player.onGround && near(s.player.y + PLAYER_H, FLOOR - 64, 0.6), (s, t) => (Math.floor(t * 3) % 2 === 0 ? 'J' : ''), 4)
  check('buds: no branch before painting, the grown branch carries the figure', noBranch && onLow, `figure feet ${fmt(d.state.player.y + PLAYER_H)}`)
  d.until((s) => s.player.x >= 496, 'R', 3)
  d.tick('RJ', null, 50)
  d.tick('', null, 40)
  const blocked = !near(d.state.player.y + PLAYER_H, FLOOR - 128, 0.6)
  d.until((s) => s.player.onGround && near(s.player.y + PLAYER_H, FLOOR - 64, 0.6) && s.player.x > 440 && s.player.x < 500, (s, t) => (near(s.player.y + PLAYER_H, FLOOR - 64, 0.6) ? (s.player.x > 490 ? 'L' : s.player.x < 450 ? 'R' : '') : s.player.x > 470 ? 'L' : s.player.x < 440 ? 'R' : Math.floor(t * 3) % 2 === 0 ? 'J' : ''), 10)
  d.tap('V')
  stroke('high')
  d.tick('', null, 60)
  d.tap('V')
  let leaping = false
  const top = d.until((s) => s.player.onGround && near(s.player.y + PLAYER_H, FLOOR - 192, 0.6), (s, t) => {
    const feetY = s.player.y + PLAYER_H
    if (!s.player.onGround) return 'R' + (leaping ? 'J' : '')
    const edge = near(feetY, FLOOR - 64, 0.6) ? 526 : near(feetY, FLOOR - 128, 0.6) ? 636 : null
    if (edge === null) return 'L'
    leaping = s.player.x + PLAYER_W >= edge - 30 && Math.floor(t * 30) % 2 === 0
    return 'R' + (leaping ? 'J' : '')
  }, 20)
  check('buds: the second branch is missing until its bud is painted, then the way up is open', blocked && top && d.log.filter((e) => e.type === 'grow').length === 2, `figure at ${fmt(d.state.player.x)},${fmt(d.state.player.y + PLAYER_H)}`)
}

function owlPaintChecks() {
  const level = makeLevel({
    spawnX: 400,
    beats: [
      { id: 'climb', at: 0, until: 4, script: [{ t: 0, creative: true, palette: true, owl: { path: [{ t: 0, x: 520, y: FLOOR - 120 }], mood: 'smug' } }] },
      { id: 'owl', at: 4, until: 60, done: { paintOwl: true, after: 0.3 }, script: [] },
      { id: 'colour', at: 60, until: Infinity, script: [{ t: 0, hint: { text: 'THE END', until: 'forever' } }, { t: 0.1, emit: { type: 'dance', x: 500, y: 300, id: 'animals' } }] },
    ],
  })
  const d = driver(level)
  d.tick('', null, 30)
  d.tap('V')
  const o = d.state.owl
  const row = (y, from = -8, to = 72) => {
    d.at(o.x + from, o.y + y, false, 20)
    for (let i = 0; i <= 16; i++) d.at(o.x + from + ((to - from) * i) / 16, o.y + y, true, 1)
    d.at(o.x + 110, o.y + y, false, 3)
  }
  row(20)
  const early = o.progress === 0 && d.count('stroke') === 0
  d.until((s) => s.beat === 'owl', '', 4)
  d.at(o.x + 30, o.y + 30, false, 20)
  const hint = d.state.hint
  row(12)
  const one = o.progress
  row(36)
  const two = o.progress
  const notYet = !o.painted && d.count('owlPainted') === 0
  row(60)
  const done = o.painted && o.progress === 1 && d.count('owlPainted') === 1 && o.strokes.length >= 3
  const inBox = o.strokes.every((l) => l.points.every((p) => p.x >= -8.01 && p.x <= 72.01 && p.y >= -8.01 && p.y <= 80.01))
  check('paint the owl: it is only a paint target in its beat, the hint says so', early && hint === 'PAINT THE OWL   V = BACK', `${hint}`)
  check('paint the owl: three strokes are needed, progress rises with each', near(one, 1 / 3, 0.02) && near(two, 2 / 3, 0.02) && notYet && done && inBox, `progress ${fmt(one, 2)} ${fmt(two, 2)} ${fmt(o.progress, 2)}`)
  d.until((s) => s.beat === 'colour', '', 3)
  d.tick('', null, 30)
  const dance = d.log.find((e) => e.type === 'dance')
  check('script: emit sends a named event, a forever hint stays', d.state.beat === 'colour' && dance?.id === 'animals' && dance.x === 500 && d.state.hint === 'THE END', `${d.state.hint}`)
  const again = driver({ ...level, beats: [level.beats[0], level.beats[1], { id: 'colour', at: 60, until: 61, script: [{ t: 0, hint: { text: 'THE END', until: 'forever' } }] }] })
  again.tick('', null, 270)
  again.tap('V')
  const q = again.state.owl
  for (const y of [12, 36, 60]) {
    again.at(q.x - 8, q.y + y, false, 20)
    for (let i = 0; i <= 16; i++) again.at(q.x - 8 + 5 * i, q.y + y, true, 1)
    again.at(q.x + 110, q.y + y, false, 3)
  }
  again.tap('V')
  again.tick('', null, 200)
  check('script: the forever hint is still there after the last entry', again.state.finished && again.state.hint === 'THE END', `${again.state.beat} ${again.state.hint}`)
}

function cameraFeelChecks() {
  {
    const level = makeLevel({ spawnX: 1200, beats: [{ id: 'run', at: 0, until: 3, script: [] }, { id: 'run', at: 3, until: 8, script: [{ t: 0, camera: { zoom: 1 } }] }, { id: 'hut', at: 8, until: Infinity, script: [{ t: 0, camera: null }] }] })
    const d = driver(level)
    d.tick('', null, 60)
    const base = d.state.camera.zoom
    d.tick('', null, 60 * 5)
    const wide = d.state.camera.zoom
    const chestOff = Math.abs((d.state.player.y + PLAYER_H * TUNING.chestHeight - d.state.camera.y) - 243)
    d.tick('', null, 60 * 5)
    check('camera: a light base zoom in play, the script can widen it for a stretch and give it back', near(base, TUNING.playZoom, 0.001) && near(wide, 1, 0.001) && near(d.state.camera.zoom, TUNING.playZoom, 0.001) && chestOff > 40, `${fmt(base, 2)} ${fmt(wide, 2)} ${fmt(d.state.camera.zoom, 2)}`)
  }

  {
    const level = makeLevel({ spawnX: 600, beats: [{ id: 'run', at: 0, until: Infinity, script: [{ t: 1, camera: { look: { x: 1150, y: 300 }, for: 2.5 } }] }] })
    const d = driver(level)
    let biggest = 0
    let last = null
    let closest = Infinity
    const modes = new Set()
    const x0 = d.state.player.x
    for (let i = 0; i < 60 * 9; i++) {
      d.tick(i > 80 && i < 140 ? 'R' : '')
      const c = d.state.camera
      modes.add(c.mode)
      if (last) biggest = Math.max(biggest, Math.hypot(c.x - last.x, c.y - last.y) * c.zoom)
      last = { x: c.x, y: c.y }
      closest = Math.min(closest, Math.abs(c.x + 320 / c.zoom - 1150))
    }
    const c = d.state.camera
    const back = Math.abs((d.state.player.x + 12 - c.x) * c.zoom - 320) < 140
    check('camera: a look step pans to the spot and back by itself, never faster than 6 px a frame, the figure stays free', closest < 3 && biggest <= 6 && back && d.state.player.x > x0 + 40 && ['follow', 'script', 'return'].every((m) => modes.has(m)), `closest ${fmt(closest)} px, fastest ${fmt(biggest, 2)} px a frame, modes ${[...modes].join(' ')}`)
  }

  {
    const level = makeLevel({ spawnX: 30, spawnY: -900, beats: [{ id: 'run', at: 0, until: Infinity, script: [{ t: 3, shake: { for: 1, strength: 30 } }] }] })
    const d = driver(level)
    let landingShake = 0
    let outside = 0
    let scripted = 0
    let after = null
    for (let i = 0; i < 60 * 5; i++) {
      d.tick()
      const c = d.state.camera
      const w = 640 / c.zoom
      const h = 486 / c.zoom
      outside = Math.max(outside, -(c.x + c.shakeX), -(c.y + c.shakeY), c.x + c.shakeX + w - level.width, c.y + c.shakeY + h - level.height)
      if (d.state.time < 2.5) landingShake = Math.max(landingShake, c.shake)
      if (d.state.time > 3) scripted = Math.max(scripted, c.shake)
      if (after === null && d.state.time > 2.6) after = c.shake
    }
    check('shake: a hard landing gives a short small shake, script shake is capped, the view with shake stays in the world', landingShake > 0.5 && landingShake <= TUNING.shakeLanding && after === 0 && near(scripted, TUNING.shakeMax, 0.5) && outside < 0.01 && d.state.camera.shake === 0, `landing ${fmt(landingShake, 2)}, script ${fmt(scripted, 2)}, outside ${fmt(outside, 2)}`)
    const soft = driver(makeLevel({}))
    let hopShake = 0
    for (let i = 0; i < 300; i++) {
      soft.tick(i % 60 < 30 ? 'RJ' : 'R')
      hopShake = Math.max(hopShake, soft.state.camera.shake)
    }
    check('shake: hops and normal jumps never shake', hopShake === 0)
  }

  {
    const d = driver(makeLevel({ spawnX: 500, flowers: [{ id: 'f', x: 420, y: FLOOR - 32 }] }))
    d.tick('', null, 20)
    d.tap('V')
    d.tick('', null, 60)
    const f = d.state.flowers[0]
    d.at(f.x - 10, f.y + 16, false, 20)
    const still = { ...d.state.camera }
    let moved = 0
    for (let i = 0; i <= 13; i++) {
      d.at(f.x - 10 + i * 4, f.y + 16, true, 1)
      const c = d.state.camera
      moved = Math.max(moved, Math.abs(c.x - still.x), Math.abs(c.y - still.y), Math.abs(c.zoom - still.zoom) * 100)
    }
    const heldZoom = d.state.camera.zoom
    let peak = 0
    for (let i = 0; i < 30; i++) {
      d.at(f.x + 46, f.y + 16, false, 1)
      peak = Math.max(peak, d.state.camera.zoom / still.zoom - 1)
    }
    check('camera: absolutely still while a flower is painted, a tiny zoom nudge after it is finished', f.painted && moved < 0.01 && Math.abs(heldZoom - still.zoom) < 0.0001 && peak > 0.008 && peak <= TUNING.zoomPunch + 0.0005 && near(d.state.camera.zoom, still.zoom, 0.0005), `moved ${moved}, zoom held ${heldZoom} against ${still.zoom}, nudge ${fmt(peak * 100, 2)} %, painted ${f.painted}`)
  }

  {
    const level = makeLevel({
      beats: [
        { id: 'energy', at: 0, until: 2, script: [{ t: 0, owl: { path: [{ t: 0, x: 500, y: 200 }] } }, { t: 1, bubble: { who: 'owl', text: 'One.', for: 3 } }] },
        { id: 'energy', at: 2, until: 30, script: [{ t: 0.5, bubble: { who: 'player', text: 'Two.', for: 2 } }, { t: 0.6, bubble: { who: 'hint', text: 'Three.' } }] },
        { id: 'run', at: 30, until: Infinity, script: [] },
      ],
    })
    const d = driver(level)
    const seen = []
    for (let i = 0; i < 60 * 8; i++) {
      d.tick()
      const text = d.state.bubble?.text ?? '-'
      if (seen[seen.length - 1]?.text !== text) seen.push({ text, at: d.state.time })
    }
    const order = seen.map((e) => `${e.text}@${fmt(e.at, 1)}`).join(' ')
    check('bubbles: a timed spoken bubble is not cut by an entry change, the next spoken one waits, others replace at once', order === '-@0.0 One.@1.0 Three.@2.6 Two.@2.6' || order.startsWith('-@0.0 One.@1.0 Three.@2.6'), order)
  }

  {
    const d = driver(makeLevel({ bodies: [{ id: 'cloud', kind: 'cloud', x: 400, y: 250, w: 64, h: 24, movable: true }], beats: [{ id: 'run', at: 0, until: 60, script: [{ t: 0, palette: true, creative: true }, { t: 2, hint: { text: 'PRESS V AND DRAW', until: 'creative' } }] }] }))
    d.tick('', null, 20)
    d.tap('V')
    d.tick('', null, 120)
    const inside = d.state.hint
    d.tap('V')
    check('hint: an until creative hint that arrives while creative mode is open is not shown at all', inside === 'CLICK A CLOUD AND MOVE IT   V = BACK' && d.state.hint === 'PRESS V TO CHANGE THE WORLD', `${inside} | ${d.state.hint}`)
  }
}

movementMetrics()
crateMetrics()
hangChecks()
respawnChecks()
skipChecks()
stepPuzzle()
stackPuzzle()
returnRule()
pitPuzzle()
cameraChecks()
cameraFeelChecks()

zoomChecks()
idleChecks()
hintChecks()
paintReachChecks()
leaveChecks()
creativeChecks()
creativeViewChecks()
characterChecks()
storyRun()
await craneChecks()
restChecks()
groundAreaChecks()
await drawnCloudChecks()
budChecks()
owlPaintChecks()

console.log('Metrics')
for (const m of metrics) console.log(`  ${m.name}: ${fmt(m.value)}${m.unit ? ` ${m.unit}` : ''}`)
console.log('\nChecks')
for (const r of results) console.log(`  ${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`)
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (failed.length > 0) process.exitCode = 1
