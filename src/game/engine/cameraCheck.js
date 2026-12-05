import { observe } from './index.js'

const SCREEN = { w: 640, h: 486 }
const LIMITS = { jump: 6, zoomStep: 0.02, edge: 60, flips: 3, flipWindow: 30 }
const fmt = (v, d = 1) => (typeof v === 'number' ? v.toFixed(d) : String(v))

const runs = new Map()

observe(({ state, input, level }) => {
  let run = runs.get(state)
  if (!run) {
    run = { level, frames: [], character: state.player.character }
    runs.set(state, run)
  }
  if (run.level !== level) return
  const c = state.camera
  const p = state.player
  run.frames.push({
    t: state.time,
    beat: state.beat,
    mode: state.mode,
    locked: state.locked,
    cx: c.x,
    cy: c.y,
    zoom: c.zoom,
    shake: c.shake,
    px: p.x,
    py: p.y,
    vx: p.vx,
    facing: p.facing,
    visible: p.visible !== false,
    held: Boolean(input?.action) || Boolean(input?.pointer?.down),
    walking: Boolean(input?.left) !== Boolean(input?.right),
    events: state.events.map((e) => e.type),
    owl: state.owl.visible ? { x: state.owl.x, y: state.owl.y, w: state.owl.w ?? 64, h: state.owl.h ?? 72, paintable: state.beat === 'owl' && !state.owl.painted } : null,
    flowers: state.flowers.filter((f) => !f.painted).map((f) => ({ x: f.x, y: f.y, w: f.w, h: f.h })),
    buds: (state.buds ?? []).filter((f) => !f.painted).map((f) => ({ x: f.x, y: f.y, w: f.w, h: f.h })),
    bodies: state.bodies.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, movable: b.movable && !b.held && !b.background, background: b.background })),
    branches: (state.branches ?? []).filter((b) => b.growth >= 1).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
    cursorX: state.cursor.x,
    cursorY: state.cursor.y,
    mode2: state.camera.mode,
    drawing: state.drawing.active ? { x: state.drawing.x, y: state.drawing.y, w: state.drawing.w, h: state.drawing.h } : null,
  })
})

const log = console.log
const quiet = []
console.log = (...args) => quiet.push(args.join(' '))
const exit = process.exit
let levelsPassed = true
process.exit = (code) => {
  levelsPassed = !code
}
await import('../level/check.js')
console.log = log
process.exit = exit

function gap(a, b) {
  const dx = Math.max(b.x - (a.x + a.w), 0, a.x - (b.x + b.w))
  const dy = Math.max(b.y - (a.y + a.h), 0, a.y - (b.y + b.h))
  return Math.hypot(dx, dy)
}

function analyse(run) {
  const { frames, level } = run
  const found = {
    jumps: [],
    zoomSteps: [],
    jitter: [],
    nearEdge: 0,
    nearEdgeWorst: null,
    lookFrames: 0,
    lookBad: 0,
    lookStreak: 0,
    paintMove: 0,
    paintPan: 0,
    enterHeld: 0,
    paintMoveMax: 0,
    paintFrames: 0,
    entries: 0,
    entryMisses: [],
    transitions: {},
    outside: 0,
    sky: {},
    play: 0,
  }
  const flips = []
  let streak = 0
  let lastSign = 0
  const settle = []
  let entered = -1000
  for (let i = 1; i < frames.length; i++) {
    const f = frames[i]
    const g = frames[i - 1]
    const w = SCREEN.w / f.zoom
    const h = SCREEN.h / f.zoom
    const moved = Math.hypot(f.cx - g.cx, f.cy - g.cy)
    const onScreen = moved * f.zoom
    const cut = f.events.includes('level') || f.events.includes('respawn')
    const where = `${fmt(f.t)} s, ${f.beat}, figure x ${fmt(f.px, 0)}`

    if (onScreen > LIMITS.jump) found.jumps.push({ where, px: onScreen, kind: cut ? 'respawn or level' : f.mode !== g.mode ? 'mode change' : f.mode2 ?? f.mode })
    if (Math.abs(f.zoom - g.zoom) > LIMITS.zoomStep) found.zoomSteps.push({ where, step: f.zoom - g.zoom })

    const v = f.cx - g.cx
    const sign = Math.abs(v) > 0.05 ? Math.sign(v) : 0
    if (sign && lastSign && sign !== lastSign) flips.push(i)
    if (sign) lastSign = sign
    while (flips.length && flips[0] < i - LIMITS.flipWindow) flips.shift()
    if (flips.length >= LIMITS.flips) {
      found.jitter.push({ where, flips: flips.length })
      flips.length = 0
    }

    if (f.cx < -0.01 || f.cy < -0.01 || f.cx + w > level.width + 0.01 || f.cy + h > level.height + 0.01) found.outside++

    for (const type of ['mode', 'respawn', 'level']) if (f.events.includes(type)) settle.push({ type, until: i + 90 })
    for (const s of settle) if (i <= s.until && !cut) found.transitions[s.type] = Math.max(found.transitions[s.type] ?? 0, onScreen)

    if (f.mode === 'creative' && f.held && g.held && g.mode2 === 'creative') {
      found.paintFrames++
      const ex = (g.cursorX - g.cx) / (SCREEN.w / g.zoom)
      const ey = (g.cursorY - g.cy) / (SCREEN.h / g.zoom)
      const atEdge = ex < 0.16 || ex > 0.84 || ey < 0.16 || ey > 0.84
      if (f.mode2 === 'enter') found.enterHeld++
      if (moved > 0.01 && atEdge) found.paintPan++
      if (moved > 0.01 && !atEdge) {
        found.paintMove++
        found.paintMoveMax = Math.max(found.paintMoveMax, onScreen)
      }
    }

    if (f.mode === 'creative' && g.mode === 'play') {
      entered = i
      found.entries++
      const me = { x: f.px, y: f.py, w: 24, h: 30 }
      const things = [...f.flowers, ...f.buds, ...f.bodies.filter((b) => b.movable)]
      if (f.owl?.paintable) things.push(f.owl)
      if (f.drawing) things.push(f.drawing)
      let best = null
      let bestGap = 420
      for (const thing of things) {
        const d = gap(me, thing)
        if (d < bestGap) {
          bestGap = d
          best = thing
        }
      }
      let j = i
      while (j < frames.length - 1 && j < i + 90 && frames[j + 1].mode === 'creative') j++
      const later = frames[j]
      const lw = SCREEN.w / later.zoom
      const lh = SCREEN.h / later.zoom
      const inView = (o) => o.x >= later.cx - 0.5 && o.y >= later.cy - 0.5 && o.x + o.w <= later.cx + lw + 0.5 && o.y + o.h <= later.cy + lh + 0.5
      const fits = best && best.w <= lw && best.h <= lh
      if (best && fits && !inView(best)) found.entryMisses.push({ where, thing: `${fmt(best.x, 0)},${fmt(best.y, 0)} ${fmt(best.w, 0)}x${fmt(best.h, 0)}`, view: `${fmt(later.cx, 0)},${fmt(later.cy, 0)} zoom ${fmt(later.zoom, 2)}` })
      if (!inView(me)) found.entryMisses.push({ where, thing: 'the figure', view: `${fmt(later.cx, 0)},${fmt(later.cy, 0)} zoom ${fmt(later.zoom, 2)}` })
    }

    if (f.mode !== 'play' || !f.visible) continue
    found.play++
    const sx = (f.px + 12 - f.cx) * f.zoom
    const sy = (f.py + 15 - f.cy) * f.zoom
    const clampedLeft = f.cx <= 0.5
    const clampedRight = f.cx + w >= level.width - 0.5
    const clampedTop = f.cy <= 0.5
    const clampedBottom = f.cy + h >= level.height - 0.5
    const margins = [clampedLeft ? Infinity : sx, clampedRight ? Infinity : SCREEN.w - sx, clampedTop ? Infinity : sy, clampedBottom ? Infinity : SCREEN.h - sy]
    const closest = Math.min(...margins)
    if (closest < LIMITS.edge && f.mode2 !== 'script' && f.mode2 !== 'return') {
      found.nearEdge++
      if (!found.nearEdgeWorst || closest < found.nearEdgeWorst.px) found.nearEdgeWorst = { where, px: closest }
    }

    if (f.walking && Math.abs(f.vx) > 30 && !f.locked) {
      const dir = Math.sign(f.vx)
      const clampedAhead = dir > 0 ? clampedRight : clampedLeft
      if (!clampedAhead) {
        found.lookFrames++
        const ahead = dir > 0 ? SCREEN.w - sx : sx
        if (ahead < SCREEN.w / 2) {
          found.lookBad++
          streak++
          found.lookStreak = Math.max(found.lookStreak, streak)
        } else {
          streak = 0
        }
      }
    } else {
      streak = 0
    }

    const tops = [f.py]
    if (f.owl) tops.push(f.owl.y)
    for (const s of level.solids) if (s.x < f.cx + w && s.x + s.w > f.cx && s.y >= f.cy && s.y < f.cy + h) tops.push(s.y)
    for (const b of [...f.bodies, ...f.branches]) if (b.x < f.cx + w && b.x + b.w > f.cx && b.y >= f.cy && b.y < f.cy + h) tops.push(b.y)
    const share = Math.max(0, Math.min(1, ((Math.min(...tops) - f.cy) * f.zoom) / SCREEN.h))
    const bucket = (found.sky[f.beat] ??= { sum: 0, n: 0 })
    bucket.sum += share
    bucket.n++
  }
  return found
}

function show(title, list, line, limit = 5) {
  if (list.length === 0) return
  log(`    ${title}: ${list.length}`)
  for (const item of list.slice(0, limit)) log(`      ${line(item)}`)
  if (list.length > limit) log(`      and ${list.length - limit} more`)
}

const byLevel = new Map()
for (const run of runs.values()) {
  if (run.frames.length < 60) continue
  const list = byLevel.get(run.level) ?? []
  list.push(run)
  byLevel.set(run.level, list)
}

const totals = { jumps: 0, zoomSteps: 0, jitter: 0, paintMove: 0, entryMisses: 0, outside: 0 }
let levelNumber = 0
for (const [level, list] of byLevel) {
  levelNumber++
  log(`\n== Camera, level ${levelNumber}${level.name ? `: ${level.name}` : ''} (${list.length} runs) ==`)
  list.forEach((run, index) => {
    const f = analyse(run)
    totals.jumps += f.jumps.length
    totals.zoomSteps += f.zoomSteps.length
    totals.jitter += f.jitter.length
    totals.paintMove += f.paintMove
    totals.entryMisses += f.entryMisses.length
    totals.outside += f.outside
    const seconds = run.frames.length / 60
    const look = f.lookFrames ? (100 * f.lookBad) / f.lookFrames : 0
    const edge = f.play ? (100 * f.nearEdge) / f.play : 0
    log(`  run ${index + 1}, ${run.character}, ${fmt(seconds)} s: jumps ${f.jumps.length}, zoom steps ${f.zoomSteps.length}, jitter ${f.jitter.length}, outside world ${f.outside} frames`)
    if (index > 0) {
      show('camera jumps over 6 px a frame', f.jumps, (j) => `${j.where}: ${fmt(j.px)} px (${j.kind})`)
      return
    }
    show('camera jumps over 6 px a frame', f.jumps, (j) => `${j.where}: ${fmt(j.px)} px (${j.kind})`)
    show('zoom steps over 0.02 a frame', f.zoomSteps, (z) => `${z.where}: ${fmt(z.step, 3)}`)
    show('jitter, 3 direction changes within half a second', f.jitter, (j) => j.where)
    log(`    figure within 60 px of the screen edge: ${fmt(edge)} % of play frames${f.nearEdgeWorst ? `, worst ${fmt(f.nearEdgeWorst.px, 0)} px at ${f.nearEdgeWorst.where}` : ''}`)
    log(`    less room ahead than behind while walking: ${fmt(look)} % of walking frames, longest stretch ${fmt(f.lookStreak / 60)} s`)
    log(`    camera moving while action is held in creative mode (after the entry move), cursor away from the edge: ${f.paintMove} of ${f.paintFrames} frames, fastest ${fmt(f.paintMoveMax, 2)} px a frame; panning with the cursor at the edge: ${f.paintPan} frames`)
    log(`    creative mode entered ${f.entries} times, target or figure not fully in view after 1.5 s: ${f.entryMisses.length}`)
    show('misses', f.entryMisses, (m) => `${m.where}: ${m.thing} with view at ${m.view}`)
    log(`    fastest camera within 1.5 s after: ${Object.entries(f.transitions).map(([k, v]) => `${k} ${fmt(v)} px a frame`).join(', ') || 'no transitions'}`)
    log(`    empty sky above the highest thing, by beat: ${Object.entries(f.sky).map(([beat, s]) => `${beat} ${fmt((100 * s.sum) / s.n, 0)} %`).join(', ')}`)
  })
}

log(`\nTotals over all runs: jumps ${totals.jumps}, zoom steps ${totals.zoomSteps}, jitter ${totals.jitter}, frames moving while painting ${totals.paintMove}, entry misses ${totals.entryMisses}, frames outside the world ${totals.outside}`)
log(levelsPassed ? 'The level bot finished both levels.' : 'The level bot did not finish, numbers above are partial.')
