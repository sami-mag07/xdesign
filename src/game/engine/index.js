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
  airSpeed: 200,
  airAccel: 1100,
  airDrag: 500,
  groundFriction: 2600,
  coyote: 0.1,
  jumpBuffer: 0.12,
  pushSpeed: 70,
  pushAccel: 400,
  bodyFriction: 600,
  dragSpeed: 70,
  dragHopVelocity: 150,
  grabReach: 6,
  stepUp: 6,
  holeSnap: 3,
  returnDelay: 2,
  paintEvery: 0.12,
  paintRadius: 16,
  landRadius: 22,
  potRadius: 220,
  potSize: 32,
  lookAhead: 90,
  lookRate: 2,
  focusRate: 6,
  cameraRateX: 5,
  cameraRateY: 3,
  cameraReturn: 2,
  cameraFloor: 0.68,
  cameraHeadroom: 150,
  introDuration: 10,
  endDuration: 10,
  colorRate: 0.4,
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const approach = (v, target, amount) => (v < target ? Math.min(target, v + amount) : Math.max(target, v - amount))
const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, k) => a + (b - a) * k
const near = (a, b) => Math.abs(a - b) < 0.5

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

function sampleTrack(track, t) {
  if (!track || track.length === 0) return null
  if (t <= track[0].t) return track[0]
  const last = track[track.length - 1]
  if (t >= last.t) return last
  let i = 1
  while (track[i].t < t) i++
  const a = track[i - 1]
  const b = track[i]
  const k = ease((t - a.t) / (b.t - a.t))
  return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) }
}

export function createEngine({ level }) {
  const T = TUNING
  const solids = level.solids.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }))
  const lost = (level.lost ?? []).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }))
  const intro = level.intro ?? {}
  const outro = level.outro ?? {}
  const introDuration = intro.duration ?? T.introDuration
  const endDuration = outro.duration ?? T.endDuration
  const drainStart = intro.drainAt ?? introDuration * 0.3
  const drainEnd = drainStart + (intro.drainDuration ?? introDuration * 0.5)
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
  }

  const bodies = (level.bodies ?? []).map((b, i) => ({
    id: b.id ?? `body${i}`,
    kind: b.kind ?? 'crate',
    x: b.x,
    y: b.y,
    w: b.w ?? GRID,
    h: b.h ?? GRID,
    vx: 0,
    vy: 0,
    grounded: false,
    pushedNow: false,
    mass: b.mass ?? 1,
    pushable: b.pushable ?? true,
    returns: b.returns ?? false,
    lostTime: 0,
    home: { x: b.x, y: b.y },
  }))

  const pots = (level.pots ?? []).map((p, i) => ({
    id: p.id ?? `pot${i}`,
    x: p.x,
    y: p.y,
    w: p.w ?? T.potSize,
    h: p.h ?? T.potSize,
    done: false,
  }))

  const villain = { x: level.spawn.x + 180, y: level.spawn.y - 140, visible: false }
  const camera = { x: 0, y: 0 }
  const moving = [player, ...bodies, villain, camera]

  const state = {
    time: 0,
    phase: 'intro',
    phaseTime: 0,
    finished: false,
    player: { ...player },
    bodies: bodies.map((b) => ({ id: b.id, kind: b.kind, x: b.x, y: b.y, w: b.w, h: b.h })),
    pots,
    villain: { ...villain },
    camera: { ...camera },
    color: 1,
    events: [],
  }

  let accumulator = 0
  let jumpHeld = false
  let jumpBuffer = 0
  let coyote = 0
  let jumping = false
  let hopping = false
  let hopBase = 0
  let hopRest = 0
  let pushTimer = 0
  let pushEventTimer = 0
  let paintTimer = 0
  let squashVelocity = 0
  let look = 0
  let lookDir = 1
  let focusX = player.x + player.w / 2
  let floorY = player.y + player.h
  let grabbed = null
  let grabGap = 0
  let drained = false
  let safe = { x: player.x, y: player.y }
  let villainExit = null

  const emit = (type, x, y, extra) => state.events.push({ type, x, y, ...extra })
  const centerX = (o) => o.x + o.w / 2
  const feet = () => player.y + player.h

  function setPhase(phase) {
    state.phase = phase
    state.phaseTime = 0
  }

  function blockedAt(rect, ignore) {
    for (const s of solids) if (overlap(rect, s)) return true
    for (const b of bodies) if (b !== ignore && overlap(rect, b)) return true
    return false
  }

  function ridersOf(body) {
    return bodies.filter(
      (o) => o !== body && Math.abs(o.y + o.h - body.y) < 0.5 && o.x < body.x + body.w && o.x + o.w > body.x,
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
    for (const s of solids) hit(s)
    for (const o of bodies) if (o !== body) hit(o)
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
    player.x = clamp(player.x + dx, 0, level.width - player.w)
    for (const s of solids) {
      if (!overlap(player, s) || tryStepUp(s)) continue
      player.x = sign > 0 ? s.x - player.w : s.x + s.w
      player.vx = 0
    }
    for (const b of bodies) {
      if (!overlap(player, b) || tryStepUp(b)) continue
      if (dir === sign && b.pushable && b.grounded) {
        const speed = (grabbed === b ? T.dragSpeed : T.pushSpeed) / b.mass
        if (b.vx * sign < 0) b.vx = 0
        b.vx = approach(b.vx, sign * speed, (T.pushAccel / b.mass) * STEP)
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
    for (const s of solids) hit(s, true)
    for (const b of bodies) hit(b, false)
    return ground
  }

  function freePlayer() {
    for (const b of bodies) {
      if (!overlap(player, b)) continue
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
      if (!b.pushable || !b.grounded) continue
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
      if (!input.grab || !grabbed.grounded || gap > T.grabReach + 4 || shared < 4) grabbed = null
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

    const risen = hopBase - feet()
    if (jumpBuffer > 0 && coyote > 0 && !hopping) {
      startJump(dir, T.jumpVelocity)
    } else if (jumpBuffer > 0 && hopping && risen > -8) {
      startJump(dir, Math.sqrt(2 * T.gravity * Math.max(8, fullJumpHeight - risen)))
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

    if (ground?.isSolid && player.x >= ground.o.x && player.x + player.w <= ground.o.x + ground.o.w) {
      safe = { x: player.x, y: player.y }
    }

    if (player.onGround && !wasOnGround) {
      const impact = clamp(fallSpeed / 600, 0.2, 1)
      hopping = false
      player.squash = 1 - 0.35 * impact
      squashVelocity = 0
      hopRest = T.hopRest + 0.05 * impact
      paintTimer = T.paintEvery
      emit('land', centerX(player), feet(), { r: impact })
      if (state.phase !== 'intro') emit('paint', centerX(player), feet(), { r: T.landRadius + 16 * impact })
    } else if (player.onGround && state.phase !== 'intro') {
      paintTimer -= STEP
      if (paintTimer <= 0) {
        paintTimer = T.paintEvery
        emit('paint', centerX(player), feet(), { r: T.paintRadius })
      }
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
      if (!body.pushedNow && body.vx) {
        body.vx = body.grounded ? approach(body.vx, 0, T.bodyFriction * STEP) : 0
        if (body.vx && moveBodyX(body, body.vx * STEP)) settleIntoHole(body)
        else body.vx = 0
      }
      body.pushedNow = false
    }
    const order = [...bodies].sort((a, b) => b.y - a.y)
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
      for (const s of solids) hit(s)
      for (const o of bodies) if (o !== body && o.y >= body.y) hit(o)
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
      if (!body.returns) continue
      const cx = centerX(body)
      const cy = body.y + body.h / 2
      const inLost = lost.some((r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h)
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

  function stepPots() {
    if (state.phase !== 'play') return
    for (const pot of pots) {
      if (pot.done || !overlap(player, pot)) continue
      pot.done = true
      emit('pot', centerX(pot), pot.y + pot.h / 2, { id: pot.id, r: T.potRadius })
    }
    if (pots.length > 0 && pots.every((p) => p.done)) {
      setPhase('end')
      villainExit = { x: camera.x + VIEW.width * 0.75, y: camera.y + VIEW.height * 0.3 }
    }
  }

  function stepStory() {
    const t = state.phaseTime
    if (state.phase === 'intro') {
      const at = sampleTrack(intro.villainPath, t)
      if (at) {
        villain.x = at.x
        villain.y = at.y
      }
      villain.visible = true
      state.color = 1 - clamp((t - drainStart) / (drainEnd - drainStart), 0, 1)
      if (!drained && t >= drainStart) {
        drained = true
        emit('drain', villain.x, villain.y, { r: drainEnd - drainStart })
      }
      if (t >= introDuration) {
        villain.visible = false
        state.color = 0
        setPhase('play')
      }
      return
    }
    const total = pots.length || 1
    const target = state.phase === 'end' ? 1 : pots.filter((p) => p.done).length / total
    state.color = approach(state.color, target, T.colorRate * STEP)
    if (state.phase === 'end') {
      const at = sampleTrack(outro.villainPath, t)
      if (at) {
        villain.x = at.x
        villain.y = at.y
      } else {
        const k = ease(clamp(t / (endDuration * 0.7), 0, 1))
        villain.x = villainExit.x + 260 * k
        villain.y = villainExit.y - 420 * k * k
      }
      if (t < STEP * 1.5) {
        villain.px = villain.x
        villain.py = villain.y
      }
      villain.visible = t < endDuration * 0.8
      if (t >= endDuration) state.finished = true
    }
  }

  function cameraTarget() {
    const maxX = Math.max(0, level.width - VIEW.width)
    const maxY = Math.max(0, level.height - VIEW.height)
    const scripted = state.phase === 'intro' ? sampleTrack(intro.cameraPath, state.phaseTime) : null
    if (scripted) return { x: clamp(scripted.x, 0, maxX), y: clamp(scripted.y, 0, maxY) }
    return {
      x: clamp(focusX + look - VIEW.width / 2, 0, maxX),
      y: clamp(floorY - VIEW.height * T.cameraFloor, 0, maxY),
    }
  }

  function stepCamera() {
    if (player.onGround || feet() > floorY) floorY = feet()
    else if (feet() < floorY - T.cameraHeadroom) floorY = feet() + T.cameraHeadroom
    focusX += (centerX(player) - focusX) * (1 - Math.exp(-T.focusRate * STEP))
    look += (lookDir * T.lookAhead - look) * (1 - Math.exp(-T.lookRate * STEP))
    const target = cameraTarget()
    const settle = state.phase === 'play' && intro.cameraPath ? ease(clamp(state.phaseTime / T.cameraReturn, 0.02, 1)) : 1
    camera.x += (target.x - camera.x) * (1 - Math.exp(-T.cameraRateX * settle * STEP))
    camera.y += (target.y - camera.y) * (1 - Math.exp(-T.cameraRateY * settle * STEP))
  }

  const idle = { left: false, right: false, jump: false, grab: false }

  function step(input, jumpPressed) {
    for (const o of moving) {
      o.px = o.x
      o.py = o.y
    }
    state.time += STEP
    state.phaseTime += STEP
    const controls = state.phase === 'intro' ? idle : input
    stepPlayer(controls, state.phase !== 'intro' && jumpPressed)
    stepBodies()
    stepReturns()
    stepPots()
    stepStory()
    stepCamera()
  }

  function publish(alpha) {
    const place = (view, o) => {
      view.x = mix(o.px, o.x, alpha)
      view.y = mix(o.py, o.y, alpha)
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
    bodies.forEach((b, i) => place(state.bodies[i], b))
    place(state.villain, villain)
    state.villain.visible = villain.visible
    place(state.camera, camera)
  }

  function update(dt, input = idle) {
    state.events.length = 0
    accumulator += clamp(dt, 0, 0.1)
    let jumpPressed = Boolean(input.jump) && !jumpHeld
    jumpHeld = Boolean(input.jump)
    while (accumulator >= STEP) {
      accumulator -= STEP
      step(input, jumpPressed)
      jumpPressed = false
    }
    if (jumpPressed) jumpBuffer = T.jumpBuffer
    publish(accumulator / STEP)
  }

  Object.assign(camera, cameraTarget())
  for (const o of moving) {
    o.px = o.x
    o.py = o.y
  }
  publish(1)

  return { state, update }
}
