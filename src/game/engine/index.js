export const STEP = 1 / 120
export const VIEW = { width: 640, height: 486 }

export const TUNING = {
  gravity: 1800,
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
  dragSpeed: 60,
  dragHopVelocity: 150,
  grabReach: 6,
  stepUp: 6,
  paintEvery: 0.12,
  paintRadius: 16,
  landRadius: 22,
  potRadius: 220,
  potSize: 32,
  lookAhead: 70,
  introDuration: 10,
  endDuration: 10,
  colorRate: 0.4,
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const approach = (v, target, amount) => (v < target ? Math.min(target, v + amount) : Math.max(target, v - amount))
const ease = (t) => t * t * (3 - 2 * t)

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
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
}

export function createEngine({ level }) {
  const T = TUNING
  const solids = level.solids.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }))
  const intro = level.intro ?? {}
  const outro = level.outro ?? {}
  const introDuration = intro.duration ?? T.introDuration
  const endDuration = outro.duration ?? T.endDuration
  const drainStart = intro.drainAt ?? introDuration * 0.3
  const drainEnd = drainStart + (intro.drainDuration ?? introDuration * 0.5)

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
    w: b.w ?? 32,
    h: b.h ?? 32,
    vy: 0,
    grounded: false,
    mass: b.mass ?? 1,
    pushable: b.pushable ?? true,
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

  const state = {
    time: 0,
    phase: 'intro',
    phaseTime: 0,
    finished: false,
    player,
    bodies,
    pots,
    villain: { x: level.spawn.x + 180, y: level.spawn.y - 140, visible: false },
    camera: { x: 0, y: 0 },
    color: 1,
    events: [],
  }

  let accumulator = 0
  let jumpHeld = false
  let jumpBuffer = 0
  let coyote = 0
  let jumping = false
  let hopRest = 0
  let pushTimer = 0
  let pushEventTimer = 0
  let paintTimer = 0
  let squashVelocity = 0
  let look = 0
  let grabbed = null
  let grabGap = 0
  let drained = false
  let safe = { x: player.x, y: player.y }
  let villainExit = null

  const emit = (type, x, y, extra) => state.events.push({ type, x, y, ...extra })
  const centerX = (o) => o.x + o.w / 2

  function setPhase(phase) {
    state.phase = phase
    state.phaseTime = 0
  }

  function blockedAt(rect, ignore) {
    for (const s of solids) if (overlap(rect, s)) return true
    for (const b of bodies) if (b !== ignore && overlap(rect, b)) return true
    return false
  }

  function moveBodyX(body, dx, pushed = false) {
    if (!dx) return 0
    const startX = body.x
    const riders = bodies.filter(
      (o) => o !== body && Math.abs(o.y + o.h - body.y) < 0.5 && o.x < body.x + body.w && o.x + o.w > body.x,
    )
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

  function notePush(body) {
    pushTimer = 0.15
    if (pushEventTimer <= 0) {
      pushEventTimer = 0.3
      emit('push', centerX(body), body.y + body.h, { id: body.id })
    }
  }

  function tryStepUp(o) {
    const depth = player.y + player.h - o.y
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
      const depth = sign > 0 ? player.x + player.w - b.x : b.x + b.w - player.x
      if (dir === sign && b.pushable && b.grounded) {
        const speed = (grabbed === b ? T.dragSpeed : T.pushSpeed) / b.mass
        if (moveBodyX(b, sign * Math.min(depth, speed * STEP), true)) notePush(b)
        player.vx = sign * Math.min(Math.abs(player.vx), speed)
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

  function findGrab() {
    let best = null
    let bestScore = Infinity
    for (const b of bodies) {
      if (!b.pushable || !b.grounded) continue
      const shared = Math.min(player.y + player.h, b.y + b.h) - Math.max(player.y, b.y)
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
      const shared = Math.min(player.y + player.h, grabbed.y + grabbed.h) - Math.max(player.y, grabbed.y)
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
    if (delta * side < -0.001 && moveBodyX(grabbed, delta)) notePush(grabbed)
  }

  function stepPlayer(input, jumpPressed) {
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    const wasOnGround = player.onGround
    const fallSpeed = player.vy

    updateGrab(input)
    if (grabbed) player.facing = grabSide()
    else if (dir) player.facing = dir

    jumpBuffer = jumpPressed ? T.jumpBuffer : Math.max(0, jumpBuffer - STEP)
    coyote = player.onGround ? T.coyote : Math.max(0, coyote - STEP)
    hopRest = Math.max(0, hopRest - STEP)

    if (jumpBuffer > 0 && coyote > 0) {
      player.vy = -T.jumpVelocity
      if (dir) player.vx = dir * T.airSpeed
      player.onGround = false
      jumping = true
      jumpBuffer = 0
      coyote = 0
      grabbed = null
      player.grabbing = false
      player.squash = 1.3
      squashVelocity = 0
      emit('hop', centerX(player), player.y + player.h, { r: 2 })
    } else if (player.onGround && dir && hopRest <= 0) {
      player.vy = -(grabbed ? T.dragHopVelocity : T.hopVelocity)
      player.vx = dir * (grabbed ? T.dragSpeed : T.hopSpeed)
      player.onGround = false
      player.squash = 1.15
      squashVelocity = 0
      emit('hop', centerX(player), player.y + player.h, { r: 1 })
    }

    if (jumping && !input.jump && player.vy < -T.jumpCut) player.vy = -T.jumpCut
    if (player.vy >= 0) jumping = false

    if (player.onGround) {
      player.vx = approach(player.vx, 0, T.groundFriction * STEP)
    } else if (dir) {
      const top = grabbed ? T.dragSpeed : jumping || Math.abs(player.vx) > T.hopSpeed ? T.airSpeed : T.hopSpeed
      player.vx = approach(player.vx, dir * top, T.airAccel * STEP)
    } else {
      player.vx = approach(player.vx, 0, T.airDrag * STEP)
    }

    player.vy = Math.min(T.maxFall, player.vy + T.gravity * STEP)

    movePlayerX(player.vx * STEP, dir)
    pullGrabbed()
    const ground = movePlayerY(player.vy * STEP)
    player.onGround = Boolean(ground)

    if (ground?.isSolid && player.x >= ground.o.x && player.x + player.w <= ground.o.x + ground.o.w) {
      safe = { x: player.x, y: player.y }
    }

    if (player.onGround && !wasOnGround) {
      const impact = clamp(fallSpeed / 600, 0.2, 1)
      player.squash = 1 - 0.35 * impact
      squashVelocity = 0
      hopRest = T.hopRest + 0.05 * impact
      paintTimer = T.paintEvery
      emit('land', centerX(player), player.y + player.h, { r: impact })
      if (state.phase !== 'intro') {
        emit('paint', centerX(player), player.y + player.h, { r: T.landRadius + 16 * impact })
      }
    } else if (player.onGround && state.phase !== 'intro') {
      paintTimer -= STEP
      if (paintTimer <= 0) {
        paintTimer = T.paintEvery
        emit('paint', centerX(player), player.y + player.h, { r: T.paintRadius })
      }
    }

    if (player.y > level.height + 120) {
      player.x = safe.x
      player.y = safe.y
      player.vx = 0
      player.vy = 0
      grabbed = null
      emit('respawn', centerX(player), player.y + player.h)
    }

    pushTimer = Math.max(0, pushTimer - STEP)
    pushEventTimer = Math.max(0, pushEventTimer - STEP)
    player.pushing = pushTimer > 0

    squashVelocity += (1 - player.squash) * 420 * STEP
    squashVelocity *= Math.exp(-16 * STEP)
    player.squash = clamp(player.squash + squashVelocity * STEP, 0.55, 1.4)
  }

  function stepBodies() {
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
        body.vy = 0
      }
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
      villainExit = { x: state.camera.x + VIEW.width * 0.75, y: state.camera.y + VIEW.height * 0.3 }
    }
  }

  function stepStory() {
    const t = state.phaseTime
    const villain = state.villain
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
      x: clamp(centerX(player) + look - VIEW.width / 2, 0, maxX),
      y: clamp(player.y + player.h - VIEW.height * 0.68, 0, maxY),
    }
  }

  function stepCamera() {
    look += (player.facing * T.lookAhead - look) * (1 - Math.exp(-2.5 * STEP))
    const target = cameraTarget()
    state.camera.x += (target.x - state.camera.x) * (1 - Math.exp(-5 * STEP))
    state.camera.y += (target.y - state.camera.y) * (1 - Math.exp(-4 * STEP))
  }

  const idle = { left: false, right: false, jump: false, grab: false }

  function step(input, jumpPressed) {
    state.time += STEP
    state.phaseTime += STEP
    const controls = state.phase === 'intro' ? idle : input
    stepPlayer(controls, state.phase !== 'intro' && jumpPressed)
    stepBodies()
    stepPots()
    stepStory()
    stepCamera()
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
  }

  Object.assign(state.camera, cameraTarget())

  return { state, update }
}
