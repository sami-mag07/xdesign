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
  const boxes = level.beats.flatMap((b) => b.script ?? []).map((step) => step.drawing).filter((d) => d?.becomes === 'cloud')
  const drawn = (x0, x1) => boxes.filter((d) => d.x <= x0 && d.x + d.w >= x1).reduce((n, d) => Math.max(n, d.max ?? 1), 0)
  const cloudSpan = clouds.reduce((n, c) => n + c.w, 0)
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
      const steps = drawn(j * G - 96, j * G)
      if (here - there > REACH.ledge * (1 + steps)) problems.push(`ledge of ${here - there} at x ${j * G} is too high`)
      else if (here - there > REACH.ledge) notes.push(`ledge of ${here - there} at x ${j * G} needs a drawn cloud as a step, ${steps} may be drawn there`)
    } else if (gap <= REACH.gap) {
      if (here - there > 0) problems.push(`gap of ${gap} at x ${(i + 1) * G} lands on higher ground`)
    } else if (gap < REACH.cloudGap) {
      problems.push(`gap of ${gap} at x ${(i + 1) * G} is neither a jump nor a cloud gap`)
    } else {
      widest = Math.max(widest, gap)
      const count = drawn((i + 1) * G, j * G)
      const narrow = count * 64 + (count + 1) * REACH.gap
      const single = 128 + 2 * 123
      if (count) {
        if (narrow < gap) problems.push(`gap of ${gap} at x ${(i + 1) * G} cannot be bridged with ${count} drawn clouds of the smallest size`)
        else notes.push(`cloud gap of ${gap} at x ${(i + 1) * G}, up to ${count} clouds may be drawn, ${gap > single ? 'one is not enough' : 'one cloud is enough'}`)
      } else if (cloudSpan + 2 * TUNING.playerWidth < gap) problems.push(`gap of ${gap} at x ${(i + 1) * G} is wider than the clouds can bridge`)
      else notes.push(`cloud gap of ${gap} at x ${(i + 1) * G}, ${clouds.length} clouds of ${cloudSpan} in total`)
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
  let creative = false
  for (const beat of level.beats) {
    const steps = [...(beat.script ?? [])].sort((a, b) => (a.t ?? 0) - (b.t ?? 0))
    if (beat.id === 'run' && !creative && !steps.some((step) => step.t === 0 && step.creative)) problems.push('creative mode is closed during the run, a fallen or misplaced cloud could not be fixed')
    for (const step of steps) {
      if (!('creative' in step)) continue
      creative = Boolean(step.creative)
      if (beat.id === 'run' && !creative) problems.push('a step closes creative mode during the run')
    }
  }
  const stuck = level.bodies.filter((b) => b.kind === 'crate' && !b.returns && !b.movable)
  if (stuck.length) notes.push(`${stuck.length} crates can be pushed and never return`)
  const branches = [...level.solids.filter((s) => s.oneWay), ...(level.buds ?? []).map((b) => b.branch)].sort((a, b) => b.y - a.y)
  const stands = level.solids.filter((s) => !s.oneWay)
  for (const b of branches) {
    const from = stands.find((o) => o.y > b.y && o.y - b.y <= REACH.ledge && Math.max(b.x - (o.x + o.w), o.x - (b.x + b.w)) <= REACH.ledge)
    if (!from) problems.push(`branch at ${b.x},${b.y} is out of reach from below`)
    else if (b.w < 96) problems.push(`branch at ${b.x},${b.y} is narrower than 96`)
    stands.push(b)
  }
  if (branches.length) notes.push(`${branches.length} branches${level.buds?.length ? `, ${level.buds.length} of them sleep in buds` : ''}, each one 64 above a neighbour, a fall always lands on a branch or the ground`)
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
  const ground = (s) => [...level.solids, ...s.bodies.filter((b) => b.kind === 'cloud' && !b.held)]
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
    const wall = level.solids.some((o) => !o.oneWay && overlap(ahead, o))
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
      const f = [...s.flowers, ...(s.buds ?? [])].find((o) => o.id === id)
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
    until: (s) => [...s.flowers, ...(s.buds ?? [])].find((o) => o.id === id).painted,
  })

  const scribble = (done, timeout = 20) => ({
    name: 'draw in the drawing area',
    timeout,
    keys: (s, t) => {
      const d = s.drawing
      const cx = d.x + d.w / 2
      const cy = d.y + d.h / 2
      const reach = Math.min(90, d.w / 2 - 30)
      if (Math.abs(s.cursor.y - cy) > 40 || Math.abs(s.cursor.x - cx) > d.w / 2 - 12) return steer(s, cx, cy, 10)
      if (s.cursor.x > cx + reach) sweep = -1
      if (s.cursor.x < cx - reach) sweep = 1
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

  const line = (what, x0, y, x1) => [
    { name: `move the pen for ${what}`, timeout: 10, keys: (s) => steer(s, x0, y, 2.5), until: (s) => Math.abs(s.cursor.x - x0) <= 2.5 && Math.abs(s.cursor.y - y) <= 2.5 },
    {
      name: `draw ${what}`,
      timeout: 6,
      keys: (s) => `AR${s.cursor.y < y - 2 ? 'D' : s.cursor.y > y + 2 ? 'U' : ''}`,
      until: (s) => s.cursor.x >= x1,
    },
    { name: `lift the pen after ${what}`, timeout: 2, keys: () => '', until: (s, t) => t > 0.15 },
  ]

  return { walk, paint, scribble, line, steer, openCreative, closeCreative, moveCloud, tap }
}

function planGreyForest(level, bot, { clumsy }) {
  const columns = skyline(level)
  const floor = columns[Math.floor(level.spawn.x / G)]
  const from = columns.findIndex((c, i) => c === null && columns.slice(i, i + 5).every((v) => v === null))
  const gapX = from * G
  let to = from
  while (columns[to] === null) to++
  const gapEnd = to * G
  const wallX = (columns.findIndex((c, i) => i > to && columns[i - 1] !== null && columns[i - 1] - c > REACH.ledge)) * G
  const wallTop = columns[wallX / G]
  const planks = level.bodies.filter((b) => b.kind === 'plank')
  const firstLeft = Math.min(...planks.filter((b) => b.x < gapX).map((b) => b.x))
  const logs = planks.filter((b) => b.x > gapX)
  const logLeft = Math.min(...logs.map((b) => b.x))
  const door = level.door
  const open = (s, group) => s.bodies.some((b) => b.kind === 'plank' && !b.background && group(b))
  const clouds = (s) => s.bodies.filter((b) => b.kind === 'cloud')
  const toGap = { name: 'run to the cloud gap', timeout: 40, keys: (s) => bot.walk(s), until: (s) => s.player.onGround && s.player.x + s.player.w >= gapX - 44 && s.player.x < gapX }
  const atDoor = (s) => s.player.x >= door.x + 4 && s.player.x + s.player.w <= door.x + door.w - 4
  return [
    { name: 'watch the owl and the sad figure', timeout: 40, keys: () => '', until: (s) => s.beat === 'energy' },
    bot.openCreative,
    ...level.flowers.map((f) => bot.paint(f.id)),
    { name: 'wait for the planks', timeout: 20, keys: () => '', until: (s) => s.beat === 'planks' && s.drawing.active && !s.locked },
    { name: 'walk to the planks', timeout: 15, keys: (s) => bot.walk(s), until: (s) => s.player.x + s.player.w >= firstLeft - 6 },
    bot.openCreative,
    bot.scribble((s) => !open(s, (b) => b.x < gapX) || s.beat === 'run'),
    { name: 'wait for the run', timeout: 15, keys: () => '', until: (s) => s.beat === 'run' },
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
    ...bot.line('first cloud', gapX + 35, floor + 12, gapX + 205),
    ...bot.line('second cloud', gapX + 219, floor + 12, gapX + 389),
    { name: 'see two clouds in the gap', timeout: 2, keys: () => '', until: (s) => clouds(s).length >= 2 },
    bot.closeCreative,
    { name: 'cross on the drawn clouds', timeout: 20, keys: (s) => bot.walk(s), until: (s) => s.player.onGround && s.player.x >= gapEnd + 8 },
    { name: 'walk to the high wall', timeout: 15, keys: (s) => bot.walk(s), until: (s) => s.player.onGround && s.player.x + s.player.w >= wallX - 200 },
    bot.openCreative,
    ...bot.line('a step', wallX - 165, floor - 64 + 12, wallX - 2),
    bot.closeCreative,
    { name: 'climb the wall over the step', timeout: 15, keys: (s) => bot.walk(s), until: (s) => s.player.onGround && s.player.y + s.player.h <= wallTop + 1 && s.player.x >= wallX },
    { name: 'walk to the logs', timeout: 15, keys: (s) => bot.walk(s), until: (s) => s.player.onGround && s.player.x + s.player.w >= logLeft - 40 },
    { name: 'wait for the logs to land', timeout: 10, keys: () => '', until: (s) => logs.every((l) => s.bodies.some((b) => b.id === l.id && b.y + b.h >= floor - 1)) && s.drawing.active },
    bot.openCreative,
    bot.scribble((s) => !open(s, (b) => b.x > gapX)),
    bot.closeCreative,
    { name: 'run to the hut', timeout: 50, keys: (s) => (atDoor(s) ? '' : s.player.x > door.x + door.w / 2 ? 'L' : bot.walk(s)), until: (s) => s.player.onGround && atDoor(s) },
    { name: 'wait for the hut beat', timeout: 5, keys: () => '', until: (s) => s.beat === 'hut' },
    { name: 'enter the hut', timeout: 5, keys: (s, t) => (Math.floor(t * 6) % 2 ? '' : 'U'), until: (s, t, seen) => seen.has('enter') },
    { name: 'sleep', timeout: 20, keys: () => '', until: (s, t, seen) => s.finished || s.beat === 'done' || seen.has('level') || (s.level ?? 0) > 0 },
  ]
}

function route(level) {
  const top = level.solids.filter((s) => s.oneWay).sort((a, b) => a.y - b.y)[0]
  const ground = level.solids.find((s) => !s.oneWay)
  const near = (a, b) => a.y - b.y === REACH.ledge && Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)) <= REACH.ledge
  const nodes = level.buds.map((b) => ({ id: b.id, ...b.branch }))
  const search = (from, path) => {
    if (near(from, top)) return path
    let best = null
    for (const n of nodes) {
      if (path.includes(n) || !near(from, n)) continue
      const found = search(n, [...path, n])
      if (found && (!best || found.length < best.length)) best = found
    }
    return best
  }
  return { top, path: search(ground, []) ?? [] }
}

function planOwlsTree(level, bot) {
  const { top, path } = route(level)
  let lastJump = false
  let leaping = false
  let standing = 0
  const climbTo = (target) => ({
    name: `jump up to the branch at ${target.x},${target.y}`,
    timeout: 12,
    keys: (s) => {
      const p = s.player
      const feet = p.y + p.h
      if (p.onGround) standing = feet
      const cx = p.x + p.w / 2
      const tx = Math.min(target.x + target.w / 2, target.x + 96)
      const within = cx > target.x + 14 && cx < target.x + target.w - 14
      const dir = cx < tx - 6 ? 'R' : cx > tx + 6 ? 'L' : ''
      const close = Math.max(target.x - (p.x + p.w), p.x - (target.x + target.w), 0) <= 40
      const ready = p.onGround || (p.vy > -230 && p.vy < 120 && Math.abs(feet - standing) < 16)
      if (p.vy >= 0) leaping = false
      const start = ready && close && !lastJump && !leaping && feet > target.y + 1
      if (start) leaping = true
      const jump = start || (leaping && p.vy < 0)
      lastJump = jump
      return `${within && !p.onGround ? '' : dir}${jump ? 'J' : ''}`
    },
    until: (s) => s.player.onGround && Math.abs(s.player.y + s.player.h - target.y) < 1 && s.player.x + s.player.w > target.x && s.player.x < target.x + target.w,
  })
  const wake = (node) => [
    bot.openCreative,
    bot.paint(node.id),
    bot.closeCreative,
    { name: `wait for the branch of ${node.id}`, timeout: 5, keys: () => '', until: (s) => (s.branches.find((b) => b.id === node.id)?.growth ?? 0) >= 1 },
    climbTo(node),
  ]
  const owlRow = (s, k) => s.owl.y + 14 + k * 22
  const strokes = [0, 1, 2].flatMap((k) => [
    { name: `move the brush to the owl, row ${k + 1}`, timeout: 10, keys: (s) => bot.steer(s, s.owl.x + 4, owlRow(s, k), 2.5), until: (s) => Math.abs(s.cursor.x - s.owl.x - 4) <= 2.5 && Math.abs(s.cursor.y - owlRow(s, k)) <= 2.5 },
    { name: `paint the owl, row ${k + 1}`, timeout: 6, keys: () => 'AR', until: (s) => s.cursor.x >= s.owl.x + 60 || s.owl.painted },
    { name: 'lift the brush', timeout: 2, keys: () => '', until: (s, t) => t > 0.15 },
  ])
  return [
    { name: 'come out of the hut', timeout: 20, keys: () => '', until: (s) => s.beat === 'climb' && !s.locked },
    ...path.flatMap(wake),
    climbTo(top),
    { name: 'walk to the owl', timeout: 20, keys: (s) => (s.beat === 'owl' ? '' : 'R'), until: (s) => s.beat === 'owl' },
    { name: 'listen to the owl', timeout: 20, keys: () => '', until: (s) => s.beat === 'owl' && !s.locked },
    bot.openCreative,
    ...strokes,
    { name: 'see the owl painted', timeout: 3, keys: () => '', until: (s, t, seen) => seen.has('owlPainted') },
    { name: 'watch the burst', timeout: 40, keys: () => '', until: (s) => s.finished || s.beat === 'done' },
  ]
}

const PLANS = { 'grey-forest': planGreyForest, 'owls-tree': planOwlsTree }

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
      break
    }
    engine.update(DT, toInput(step.keys(state, phaseTime)))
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
    for (const [type, word] of [['cloud', 'clouds drawn'], ['crane', 'cranes called'], ['grow', 'branches woken'], ['owlPainted', 'owl painted']]) if (result.counts[type]) extras.push(`${result.counts[type]} ${word}`)
    if (result.counts.respawn) extras.push(`${result.counts.respawn} falls, each one came back`)
    if (result.night.length) {
      const known = result.night.filter((n) => typeof n === 'number')
      extras.push(known.length ? `night from ${fmt(known[0], 2)} to ${fmt(known[known.length - 1], 2)} during the run` : 'engine does not report night yet')
    }
    if (extras.length) console.log(`           ${extras.join(', ')}`)
    if (result.failure) ok = false
  }
  return ok
}

const wanted = process.argv[2] ? [Number(process.argv[2]) - 1] : levels.map((_, i) => i)
const results = wanted.map(report)
console.log(results.every(Boolean) ? '\nAll levels play from start to end.' : '\nNot everything passes, see above.')
process.exit(results.every(Boolean) ? 0 : 1)
