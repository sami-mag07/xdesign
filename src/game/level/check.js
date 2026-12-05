import { createEngine, TUNING } from '../engine/index.js'
import { characters } from '../characters.js'
import { levels } from './index.js'

const G = 32
const DT = 1 / 120
const REACH = { ledge: 64, gap: 96, cloudGap: 160, headroom: 64 }
const fmt = (v, d = 1) => (typeof v === 'number' ? v.toFixed(d) : String(v))
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

function toInput(keys) {
  return {
    left: keys.includes('L'),
    right: keys.includes('R'),
    up: keys.includes('U'),
    down: keys.includes('D'),
    jump: keys.includes('J'),
    grab: false,
    creative: keys.includes('V'),
    action: keys.includes('A'),
    pointer: null,
  }
}

function skyline(level) {
  const columns = []
  for (let x = 0; x < level.width; x += G) {
    const tops = level.solids.filter((s) => !s.oneWay && s.x <= x && s.x + s.w >= x + G).map((s) => s.y)
    columns.push(tops.length ? Math.min(...tops) : null)
  }
  return columns
}

function analyse(level) {
  const notes = []
  const problems = []
  const offGrid = [...level.solids, ...level.bodies.filter((b) => b.kind !== 'cloud'), level.door].filter(Boolean).filter((r) => (r.oneWay ? [r.x, r.y, r.w] : [r.x, r.y, r.w, r.h]).some((v) => v % G !== 0))
  if (offGrid.length) problems.push(`${offGrid.length} rectangles are off the 32 grid`)
  const columns = skyline(level)
  const clouds = level.bodies.filter((b) => b.kind === 'cloud' && b.movable)
  // levels with the operated crane: planks and blocks are building material too (bridges, stairs)
  const operated = level.beats.some((b) => b.script?.some((step) => step.drawing?.crane === 'operate'))
  const material = operated ? level.bodies.filter((b) => b.kind === 'plank' || b.kind === 'crate') : []
  const cloudSpan = clouds.reduce((n, c) => n + c.w, 0) + material.reduce((n, b) => n + Math.max(b.w, b.h), 0)
  const stackable = material.filter((b) => b.kind === 'crate').reduce((n, b) => n + b.h, 0)
  const start = Math.floor(level.spawn.x / G)
  const end = level.door ? Math.floor(level.door.x / G) : columns.length - 1
  let widest = 0
  let i = start
  while (i < end) {
    const here = columns[i]
    let j = i + 1
    while (j <= end && columns[j] === null) j++
    const gap = (j - i - 1) * G
    const there = columns[j]
    if (there === null || there === undefined) {
      problems.push(`no ground after x ${i * G + G}`)
      break
    }
    if (gap === 0) {
      if (here - there > REACH.ledge) {
        if (operated && stackable + REACH.ledge >= here - there) notes.push(`wall of ${here - there} at x ${j * G}, climbed on stairs built from ${stackable} of blocks`)
        else problems.push(`ledge of ${here - there} at x ${j * G} is too high`)
      }
    } else if (gap <= REACH.gap) {
      if (here - there > 0) problems.push(`gap of ${gap} at x ${(i + 1) * G} lands on higher ground`)
    } else if (gap < REACH.cloudGap && !operated) {
      problems.push(`gap of ${gap} at x ${(i + 1) * G} is neither a jump nor a cloud gap`)
    } else {
      widest = Math.max(widest, gap)
      if (cloudSpan + 2 * TUNING.playerWidth < gap) problems.push(`gap of ${gap} at x ${(i + 1) * G} is wider than the clouds can bridge`)
      else notes.push(`gap of ${gap} at x ${(i + 1) * G}, bridged with ${clouds.length} clouds and ${material.length} crane pieces (${cloudSpan} in total)`)
    }
    i = j
  }
  for (let c = 0; c < columns.length; c++) {
    if (columns[c] === null) continue
    const column = { x: c * G, y: columns[c] - REACH.headroom - TUNING.playerHeight, w: G, h: REACH.headroom + TUNING.playerHeight }
    if (level.solids.some((s) => !s.oneWay && overlap(column, s))) problems.push(`less than ${REACH.headroom} headroom at x ${c * G}`)
  }
  for (let c = 1; c < columns.length - 1; c++) {
    if (columns[c] === null) continue
    let l = c
    while (l > 0 && columns[l - 1] === columns[c]) l--
    let r = c
    while (r < columns.length - 1 && columns[r + 1] === columns[c]) r++
    const left = l > 0 ? columns[l - 1] : -Infinity
    const right = r < columns.length - 1 ? columns[r + 1] : -Infinity
    if (l === 0 && r === columns.length - 1) break
    if (left !== null && right !== null && columns[c] - left > REACH.ledge && columns[c] - right > REACH.ledge) problems.push(`pit without a way out at x ${l * G}`)
    c = r
  }
  const stuck = level.bodies.filter((b) => b.kind === 'crate' && !b.returns && !b.movable)
  if (stuck.length) notes.push(`${stuck.length} crates can be pushed and never return`)
  const branches = level.solids.filter((s) => s.oneWay).sort((a, b) => b.y - a.y)
  const stands = level.solids.filter((s) => !s.oneWay)
  for (const b of branches) {
    const from = stands.find((o) => o.y > b.y && o.y - b.y <= REACH.ledge && Math.max(b.x - (o.x + o.w), o.x - (b.x + b.w)) <= REACH.ledge)
    if (!from) problems.push(`branch at ${b.x},${b.y} is out of reach from below`)
    else if (b.w < 96) problems.push(`branch at ${b.x},${b.y} is narrower than 96`)
    stands.push(b)
  }
  if (branches.length) notes.push(`${branches.length} branches, each one 64 above a neighbour, a fall always lands on a branch or the ground`)
  const paints = level.beats.some((b) => b.id === 'energy')
  if (paints && (level.flowers.length < 4 || level.flowers.length > 10)) problems.push(`${level.flowers.length} flowers, expected 4 to 10`)
  if (level.flowers.length && !(level.palette?.length === 5 && level.palette.every((c) => /^#[0-9a-f]{6}$/i.test(c)))) problems.push('palette needs five hex colours')
  if (level.night && widest && widest < REACH.cloudGap) problems.push('cloud gap is below 160')
  return { notes, problems }
}

function createBot(level) {
  let lastJump = false
  let leaping = false
  let sweep = 1
  const ground = (s) => [...level.solids, ...s.bodies.filter((b) => (b.kind === 'cloud' || b.kind === 'plank' || b.kind === 'crate') && !b.held)]
  const tap = (key) => (s, t) => (t % 0.4 < 0.03 ? key : '')

  const steer = (s, tx, ty, tol = 3) => {
    const dx = tx - s.cursor.x
    const dy = ty - s.cursor.y
    return (dx > tol ? 'R' : dx < -tol ? 'L' : '') + (dy > tol ? 'D' : dy < -tol ? 'U' : '')
  }

  const walk = (s) => {
    const p = s.player
    const feet = p.y + p.h
    const probeX = p.x + p.w / 2 + 24
    const things = ground(s)
    const below = things.some((o) => o.x <= probeX && o.x + o.w >= probeX && o.y >= feet - 1)
    const ahead = { x: p.x + p.w, y: p.y, w: 20, h: p.h - 7 }
    const wall = [...level.solids, ...s.bodies.filter((b) => (b.kind === 'plank' || b.kind === 'crate') && !b.held)].some((o) => !o.oneWay && overlap(ahead, o))
    const want = (p.onGround || (p.vy > -230 && p.vy < 120)) && (wall || !below)
    if (p.vy >= 0) leaping = false
    const start = want && !lastJump && !leaping
    if (start) leaping = true
    const jump = start || (leaping && p.vy < 0)
    lastJump = jump
    return jump ? 'RJ' : 'R'
  }

  const paint = (id) => ({
    name: `paint ${id}`,
    timeout: 8,
    keys: (s) => {
      const f = s.flowers.find((o) => o.id === id)
      const cx = f.x + 16
      const cy = f.y + 16
      if (Math.abs(s.cursor.y - cy) > 6) return steer(s, s.cursor.x, cy)
      if (Math.abs(s.cursor.x - cx) > 30) return steer(s, cx, cy, 12)
      if (s.cursor.x > cx + 12) sweep = -1
      if (s.cursor.x < cx - 12) sweep = 1
      const rowY = cy + sweep * 5
      const row = s.cursor.y < rowY - 1.5 ? 'D' : s.cursor.y > rowY + 1.5 ? 'U' : ''
      return `A${sweep > 0 ? 'R' : 'L'}${row}`
    },
    until: (s) => s.flowers.find((o) => o.id === id).painted,
  })

  // with a guide the bot traces it: it moves the pen from one uncovered outline point to the next
  let target = null
  const trace = (s) => {
    const d = s.drawing
    const at = (i) => ({ x: d.x + d.samples[i][0] * d.w, y: d.y + d.samples[i][1] * d.h })
    if (target === null || d.covered[target]) {
      let best = null
      let bestDist = Infinity
      d.samples.forEach((_, i) => {
        if (d.covered[i]) return
        const p = at(i)
        const dist = Math.hypot(p.x - s.cursor.x, p.y - s.cursor.y)
        if (dist < bestDist) {
          best = i
          bestDist = dist
        }
      })
      target = best
    }
    if (target === null) return ''
    const p = at(target)
    const far = Math.hypot(p.x - s.cursor.x, p.y - s.cursor.y) > 40
    const inArea = s.cursor.x >= d.x && s.cursor.x <= d.x + d.w && s.cursor.y >= d.y && s.cursor.y <= d.y + d.h
    return `${far || !inArea ? '' : 'A'}${steer(s, p.x, p.y, 2)}`
  }

  const scribble = (done, timeout = 20) => ({
    name: 'draw in the drawing area',
    timeout,
    keys: (s, t) => {
      const d = s.drawing
      if (d.guide && d.samples?.length) return trace(s)
      const cx = d.x + d.w / 2
      const cy = d.y + d.h / 2
      if (Math.abs(s.cursor.y - cy) > 40 || Math.abs(s.cursor.x - cx) > d.w / 2 - 20) return steer(s, cx, cy, 10)
      if (s.cursor.x > cx + 90) sweep = -1
      if (s.cursor.x < cx - 90) sweep = 1
      const pen = t % 2.6 < 2.3 ? 'A' : ''
      return `${pen}${sweep > 0 ? 'R' : 'L'}`
    },
    until: done,
  })

  const openCreative = { name: 'open creative mode', timeout: 3, keys: tap('V'), until: (s) => s.mode === 'creative' }
  const closeCreative = { name: 'leave creative mode', timeout: 3, keys: tap('V'), until: (s) => s.mode === 'play' }

  const moveCloud = (id, x, y) => {
    let offset = null
    return [
      {
        name: `grab ${id}`,
        timeout: 8,
        keys: (s, t) => {
          const c = s.bodies.find((b) => b.id === id)
          const keys = steer(s, c.x + c.w / 2, c.y + c.h / 2, 4)
          if (keys) return keys
          offset = { x: s.cursor.x - c.x, y: s.cursor.y - c.y }
          return Math.floor(t * 20) % 2 ? 'A' : ''
        },
        until: (s) => s.cursor.holding === id,
      },
      {
        name: `carry ${id}`,
        timeout: 10,
        keys: (s) => {
          const c = s.bodies.find((b) => b.id === id)
          return steer(s, s.cursor.x + (x - c.x), s.cursor.y + (y - c.y), 2.5)
        },
        until: (s) => {
          const c = s.bodies.find((b) => b.id === id)
          return Math.abs(c.x - x) <= 2.5 && Math.abs(c.y - y) <= 2.5
        },
      },
      { name: `drop ${id}`, timeout: 3, keys: tap('A'), until: (s) => s.cursor.holding === null },
    ]
  }

  return { walk, paint, scribble, openCreative, closeCreative, moveCloud, tap }
}

function planGreyForest(level, bot, { clumsy }) {
  const columns = skyline(level)
  const floor = columns[Math.floor(level.spawn.x / G)]
  const planks = level.bodies.filter((b) => b.kind === 'plank')
  const plankLeft = Math.min(...planks.map((b) => b.x))
  const clouds = level.bodies.filter((b) => b.kind === 'cloud')
  let from = columns.findIndex((c, i) => c === null && columns.slice(i, i + 5).every((v) => v === null))
  const gapX = from * G
  let to = from
  while (columns[to] === null) to++
  const spare = (to - from) * G - clouds.reduce((n, c) => n + c.w, 0)
  const pad = Math.max(0, Math.floor(spare / (clouds.length + 1) / 8) * 8)
  let x = gapX + pad
  const cloudSteps = clouds.flatMap((c) => {
    const steps = bot.moveCloud(c.id, x, floor)
    x += c.w + pad
    return steps
  })
  const door = level.door
  const toGap = { name: 'run to the cloud gap', timeout: 40, keys: (s) => bot.walk(s), until: (s) => s.player.onGround && s.player.x + s.player.w >= gapX - 44 && s.player.x < gapX }
  const atDoor = (s) => s.player.x >= door.x + 4 && s.player.x + s.player.w <= door.x + door.w - 4
  return [
    { name: 'watch the owl and the sad figure', timeout: 40, keys: () => '', until: (s) => s.beat === 'energy' },
    bot.openCreative,
    ...level.flowers.map((f) => bot.paint(f.id)),
    { name: 'wait for the planks', timeout: 20, keys: () => '', until: (s) => s.beat === 'planks' && s.drawing.active && !s.locked },
    { name: 'walk to the planks', timeout: 15, keys: (s) => bot.walk(s), until: (s) => s.player.x + s.player.w >= plankLeft - 6 },
    bot.openCreative,
    bot.scribble((s) => !s.bodies.some((b) => b.kind === 'plank')),
    { name: 'wait for the run', timeout: 10, keys: () => '', until: (s) => s.beat === 'run' },
    bot.closeCreative,
    toGap,
    ...(clumsy
      ? [
          { name: 'fall into the cloud gap', timeout: 10, keys: () => 'R', until: (s, t, seen) => seen.has('respawn') },
          { name: 'stand again after the fall', timeout: 5, keys: () => '', until: (s) => s.player.onGround && s.player.x < gapX },
          toGap,
        ]
      : []),
    bot.openCreative,
    ...cloudSteps,
    bot.closeCreative,
    { name: 'run to the hut', timeout: 50, keys: (s) => (atDoor(s) ? '' : s.player.x > door.x + door.w / 2 ? 'L' : bot.walk(s)), until: (s) => s.player.onGround && atDoor(s) },
    { name: 'wait for the hut beat', timeout: 5, keys: () => '', until: (s) => s.beat === 'hut' },
    { name: 'enter the hut', timeout: 5, keys: (s, t) => (Math.floor(t * 6) % 2 ? '' : 'U'), until: (s, t, seen) => seen.has('enter') },
    { name: 'sleep', timeout: 20, keys: () => '', until: (s, t, seen) => s.finished || s.beat === 'done' || seen.has('level') || (s.level ?? 0) > 0 },
  ]
}

function planOwlsTree(level, bot) {
  const branches = level.solids.filter((s) => s.oneWay).sort((a, b) => b.y - a.y)
  let target = branches[0]
  let standing = 0
  let leaping = false
  let lastJump = false
  const climb = (s) => {
    const p = s.player
    const feet = p.y + p.h
    if (p.onGround) {
      standing = feet
      target = branches.find((b) => b.y < feet - 1) ?? target
    }
    const cx = p.x + p.w / 2
    const tx = Math.min(target.x + target.w / 2, target.x + 96)
    const within = cx > target.x + 14 && cx < target.x + target.w - 14
    const dir = cx < tx - 6 ? 'R' : cx > tx + 6 ? 'L' : ''
    const close = Math.max(target.x - (p.x + p.w), p.x - (target.x + target.w), 0) <= 40
    const ready = p.onGround || (p.vy > -230 && p.vy < 120 && Math.abs(feet - standing) < 16)
    if (p.vy >= 0) leaping = false
    const start = ready && close && !lastJump && !leaping
    if (start) leaping = true
    const jump = start || (leaping && p.vy < 0)
    lastJump = jump
    return `${within && !p.onGround ? '' : dir}${jump ? 'J' : ''}`
  }
  const top = branches[branches.length - 1]
  return [
    { name: 'come out of the hut', timeout: 20, keys: () => '', until: (s) => s.beat === 'climb' && !s.locked },
    { name: 'climb the tree', timeout: 90, keys: climb, until: (s) => s.player.onGround && Math.abs(s.player.y + s.player.h - top.y) < 1 },
    { name: 'walk to the owl', timeout: 20, keys: (s) => (s.beat === 'owl' ? '' : 'R'), until: (s) => s.beat === 'owl' && s.drawing.active && !s.locked },
    bot.openCreative,
    bot.scribble((s, t, seen) => seen.has('gift') || s.beat === 'colour'),
    { name: 'wait for the bucket', timeout: 20, keys: () => '', until: (s) => s.bucket.visible && !s.locked },
    { name: 'leave creative mode', timeout: 3, keys: (s, t) => (s.mode === 'creative' && t % 0.4 < 0.03 ? 'V' : ''), until: (s) => s.mode === 'play' },
    {
      name: 'grab the colour',
      timeout: 20,
      keys: (s) => (s.player.x + s.player.w / 2 < s.bucket.x + s.bucket.w / 2 ? 'R' : 'L'),
      until: (s) => overlap(s.player, s.bucket),
    },
    { name: 'watch the burst', timeout: 30, keys: () => '', until: (s) => s.finished || s.beat === 'done' },
  ]
}

// The owl's tests (levels 3 to 5): the bot builds what a player would, with the operated crane.
const lift = (bot, id, x, y) => [
  ...bot.moveCloud(id, x, y),
  { name: `let ${id} settle`, timeout: 1.2, keys: () => '', until: (s, t) => t > 1 },
]
const toX = (bot, x) => ({ name: `walk to x ${x}`, timeout: 30, keys: (s) => bot.walk(s), until: (s) => s.player.onGround && s.player.x + s.player.w / 2 >= x })
const craneDrawn = (bot) => bot.scribble((s) => s.bodies.some((b) => b.kind === 'crane'), 30)
const waitCrane = { name: 'wait for the crane to park', timeout: 5, keys: () => '', until: (s, t) => t > 0.8 }
const leaveLevel = { name: 'leave the level', timeout: 30, keys: () => '', until: (s) => s.finished || s.beat === 'done' }
const walkOn = (bot) => ({ name: 'walk on to the end', timeout: 60, keys: (s) => bot.walk(s), until: (s) => s.finished || s.beat === 'done' || s.locked })

function planBrokenBridge(level, bot) {
  const FLOOR = 12 * G
  return [
    { name: 'watch the owl', timeout: 15, keys: () => '', until: (s) => s.beat === 'river' && !s.locked },
    toX(bot, 16 * G),
    bot.openCreative,
    craneDrawn(bot),
    waitCrane,
    // a staircase out over the river: each plank rests on the bank or the one before it
    ...lift(bot, 'beamA', 33 * G, FLOOR - 2 * G),
    ...lift(bot, 'beamB', 36 * G, FLOOR - 3 * G),
    ...lift(bot, 'beamC', 39 * G, FLOOR - 4 * G),
    bot.closeCreative,
    walkOn(bot),
    leaveLevel,
  ]
}

function planTallWall(level, bot) {
  const FLOOR = 12 * G
  return [
    { name: 'watch the owl', timeout: 15, keys: () => '', until: (s) => s.beat === 'climb' && !s.locked },
    toX(bot, 9 * G),
    bot.openCreative,
    craneDrawn(bot),
    waitCrane,
    // stairs against the wall: two blocks stacked at the wall, one in front
    ...lift(bot, 'blockA', 30 * G, FLOOR - 3 * G),
    ...lift(bot, 'blockB', 30 * G, FLOOR - 5 * G),
    ...lift(bot, 'blockC', 28 * G, FLOOR - 3 * G),
    // the long plank across the pit on top of the wall
    ...lift(bot, 'longPlank', 43 * G, 5 * G),
    bot.closeCreative,
    walkOn(bot),
    leaveLevel,
  ]
}

function planOwlsStorm(level, bot) {
  const FLOOR = 12 * G
  return [
    { name: 'watch the owl', timeout: 15, keys: () => '', until: (s) => s.beat === 'energy' && !s.locked },
    bot.openCreative,
    ...level.flowers.map((f) => bot.paint(f.id)),
    { name: 'wait for the crane beat', timeout: 10, keys: () => '', until: (s) => s.beat === 'crane' },
    bot.closeCreative,
    toX(bot, 20 * G),
    bot.openCreative,
    craneDrawn(bot),
    waitCrane,
    // the plank rests on the near bank, the cloud floats level with it, a short hop to the far bank
    ...lift(bot, 'plankA', 39 * G, FLOOR - 2 * G),
    ...bot.moveCloud('cloudA', 43 * G, FLOOR - G),
    ...lift(bot, 'blockA', 66 * G, FLOOR - 3 * G),
    ...lift(bot, 'blockB', 66 * G, FLOOR - 5 * G),
    ...lift(bot, 'blockC', 64 * G, FLOOR - 3 * G),
    bot.closeCreative,
    walkOn(bot),
    leaveLevel,
  ]
}

const PLANS = { 'grey-forest': planGreyForest, 'owls-tree': planOwlsTree, 'broken-bridge': planBrokenBridge, 'tall-wall': planTallWall, 'owls-storm': planOwlsStorm }

function play(index, character, options = {}) {
  const level = levels[index]
  const engine = createEngine({ levels: levels.slice(index), level, character })
  const { state } = engine
  const bot = createBot(level)
  const steps = PLANS[level.id](level, bot, options)
  const seen = new Set()
  const counts = {}
  const beats = [{ id: state.beat, at: 0 }]
  const night = []
  let noCreative = 0
  let stepIndex = 0
  let phaseTime = 0
  let failure = ''
  const startLevel = state.level ?? 0
  let clock = 0
  // Like a kid, the bot paints when the grey holds it back: stuck for a while, low on energy and
  // allowed to paint, it opens paint mode, paints around the figure for a moment and goes on.
  let still = 0
  let lastX = state.player.x
  let lastY = state.player.y
  let painting = null
  const paintKeys = () => {
    painting.t += DT
    if (painting.phase === 'open') {
      if (state.mode === 'creative') Object.assign(painting, { phase: 'paint', t: 0 })
      return painting.t % 0.4 < 0.03 ? 'V' : ''
    }
    if (painting.phase === 'paint') {
      if (painting.t > 1.4) Object.assign(painting, { phase: 'close', t: 0 })
      const k = Math.floor(painting.t * 5) % 4
      return 'A' + ['R', 'D', 'L', 'U'][k]
    }
    if (state.mode === 'play' || painting.t > 3) {
      painting = null
      still = 0
      return ''
    }
    return painting.t % 0.4 < 0.03 ? 'V' : ''
  }
  while (stepIndex < steps.length) {
    const step = steps[stepIndex]
    if (step.until(state, phaseTime, seen)) {
      stepIndex++
      phaseTime = 0
      continue
    }
    if (phaseTime > step.timeout) {
      const p = state.player
      failure = `stuck in "${step.name}" at ${fmt(clock)} s, beat ${state.beat}, figure at ${fmt(p.x, 0)},${fmt(p.y, 0)}, cursor at ${fmt(state.cursor.x, 0)},${fmt(state.cursor.y, 0)}`
      if (state.drawing?.guide) failure += `, ${state.drawing.guide} drawn ${fmt((state.drawing.coverage ?? 0) * 100, 0)}%, area ${fmt(state.drawing.x, 0)},${fmt(state.drawing.y, 0)} ${fmt(state.drawing.w, 0)}x${fmt(state.drawing.h, 0)}, mode ${state.mode}`
      break
    }
    if (!painting) {
      // progress is where the figure stands: further along, or higher up (jumps don't count)
      const p = state.player
      const moved = p.onGround && (lastY - p.y > 24 || (Math.abs(p.y - lastY) < 4 && Math.abs(p.x - lastX) > 150))
      if (moved || state.mode !== 'play' || state.locked) {
        still = 0
        lastX = state.player.x
        lastY = state.player.y
      } else still += DT
      if (still > 2.5 && (state.vigor ?? 1) < 0.95 && state.canPaint) {
        painting = { phase: 'open', t: 0 }
        counts.botPaint = (counts.botPaint ?? 0) + 1
      }
    }
    engine.update(DT, toInput(painting ? paintKeys() : step.keys(state, phaseTime)))
    phaseTime += DT
    clock += DT
    for (const e of state.events) {
      seen.add(e.type)
      counts[e.type] = (counts[e.type] ?? 0) + 1
    }
    if ((state.level ?? 0) !== startLevel) break
    if (state.beat !== beats[beats.length - 1].id) beats.push({ id: state.beat, at: clock })
    if (state.beat === 'run') {
      night.push(state.night)
      if (state.mode === 'play' && !state.locked && state.hint === null) noCreative += DT
    }
  }
  const total = clock
  const durations = beats.map((b, i) => ({ id: b.id, seconds: (beats[i + 1]?.at ?? total) - b.at })).filter((b) => b.id !== 'done')
  return { level, failure, durations, total, counts, night, noCreative }
}

function report(index) {
  const level = levels[index]
  console.log(`\n== Level ${index + 1}: ${level.name} ==`)
  const { notes, problems } = analyse(level)
  for (const n of notes) console.log(`  note     ${n}`)
  for (const p of problems) console.log(`  PROBLEM  ${p}`)
  if (!problems.length) console.log('  layout   no place without a way out, every ledge and gap is in reach')
  let ok = problems.length === 0
  const runs = [
    ...characters.map((c) => ({ label: c.name, character: c, options: {} })),
    ...(level.id === 'grey-forest' ? [{ label: `${characters[0].name}, falls into the cloud gap first`, character: characters[0], options: { clumsy: true } }] : []),
  ]
  for (const run of runs) {
    let result
    try {
      result = play(index, run.character, run.options)
    } catch (error) {
      console.log(`  FAIL     ${run.label}: ${error.message}`)
      ok = false
      continue
    }
    const line = result.durations.map((d) => `${d.id} ${fmt(d.seconds)}`).join(', ')
    console.log(`  ${result.failure ? 'FAIL    ' : 'pass    '} ${run.label}: ${fmt(result.total)} s in total`)
    console.log(`           beats: ${line}`)
    if (result.failure) console.log(`           ${result.failure}`)
    const extras = []
    if (result.counts.respawn) extras.push(`${result.counts.respawn} falls, each one came back`)
    if (result.counts.botPaint) extras.push(`painted ${result.counts.botPaint} times to get its energy back`)
    if (result.night.length) {
      const known = result.night.filter((n) => typeof n === 'number')
      extras.push(known.length ? `night from ${fmt(known[0], 2)} to ${fmt(known[known.length - 1], 2)} during the run` : 'engine does not report night yet')
    }
    if (result.noCreative > 0.5) extras.push(`creative mode was closed for ${fmt(result.noCreative)} s of the run`)
    if (extras.length) console.log(`           ${extras.join(', ')}`)
    if (result.failure || result.noCreative > 0.5) ok = false
  }
  return ok
}

const wanted = process.argv[2] ? [Number(process.argv[2]) - 1] : levels.map((_, i) => i)
const results = wanted.map(report)
console.log(results.every(Boolean) ? '\nAll levels play from start to end.' : '\nNot everything passes, see above.')
process.exit(results.every(Boolean) ? 0 : 1)
