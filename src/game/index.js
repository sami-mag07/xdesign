import { createEngine } from './engine/index.js'
import { testLevel } from './engine/testLevel.js'
import { characters } from './characters.js'
import voices from './sound/voices.json'
import { createMoments } from './moments.js'
import { asset } from '../asset.js'

export const SCREEN = { width: 640, height: 486 }

const optional = (modules) => Object.values(modules)[0]
const levelModule = optional(import.meta.glob('./level/index.js', { eager: true }))
const artModule = optional(import.meta.glob('./art/index.js', { eager: true }))
const lookModule = optional(import.meta.glob('./art/lookTest.js', { eager: true }))
const uiModule = optional(import.meta.glob('./ui/index.js', { eager: true }))
const soundModule = optional(import.meta.glob('./sound/index.js', { eager: true }))

const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'ArrowUp', 'KeyW'],
  grab: ['ShiftLeft', 'ShiftRight', 'KeyX'],
  creative: ['KeyV'],
  power: ['KeyF'],
  pen: ['KeyR'],
  back: ['Escape'],
  action: ['Space'],
  start: ['Enter', 'NumpadEnter'],
  next: ['KeyE'],
  prev: ['KeyQ'],
  pick: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'],
}
const GAME_KEYS = new Set(Object.values(KEYS).flat())

function drawDebug(ctx, state, level) {
  const { camera } = state
  ctx.fillStyle = state.color > 0.5 ? '#2b2542' : '#3a3d45'
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height)
  ctx.save()
  ctx.translate(-Math.round(camera.x), -Math.round(camera.y))
  ctx.fillStyle = '#6b7080'
  for (const s of level.solids) ctx.fillRect(s.x, s.y, s.w, s.h)
  ctx.fillStyle = '#c98a4b'
  for (const b of state.bodies) ctx.fillRect(b.x, b.y, b.w, b.h)
  for (const p of state.pots ?? []) {
    ctx.fillStyle = p.done ? '#e2725b' : '#9aa0ad'
    ctx.fillRect(p.x, p.y, 32, 32)
  }
  if (state.villain?.visible) {
    ctx.fillStyle = '#15161a'
    ctx.fillRect(state.villain.x, state.villain.y, 40, 40)
  }
  const p = state.player
  const h = p.h * p.squash
  const w = p.w / p.squash
  ctx.fillStyle = p.grabbing ? '#ffd166' : '#f3ead7'
  ctx.fillRect(p.x + (p.w - w) / 2, p.y + p.h - h, w, h)
  ctx.restore()
  ctx.fillStyle = '#f3ead7'
  ctx.font = '12px monospace'
  ctx.fillText(`${state.beat ?? state.phase}  no renderer yet`, 12, 20)
}

export function mountGame(container, options = {}) {
  // options.touch: the iPad app. Hints name the finger and buttons instead of keys (see ui), and
  // a tap in the menu picks: left third previous figure, right third next, middle starts.
  const touch = Boolean(options.touch)
  // drawn ramps: 'ability' (a ramp pen for every figure, with a cooldown), 'fields' (only in marked
  // fields at big obstacles) or 'off'; from options or ?ramps=
  const pathMode = options.pathMode ?? new URLSearchParams(window.location.search).get('ramps') ?? 'ability'
  uiModule?.setTouch?.(touch)
  const canvas = document.createElement('canvas')
  canvas.width = SCREEN.width
  canvas.height = SCREEN.height
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' })
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')

  const params = new URLSearchParams(window.location.search)
  const lookOnly = params.has('look') && lookModule?.drawLookTest
  const all = options.levels ?? (params.has('testlevel') || !levelModule?.levels ? [testLevel] : levelModule.levels)
  // ?level=3 starts at level 3 (for testing a level without playing the ones before it)
  const from = Math.max(0, Math.min(all.length - 1, (options.startLevel ?? Number(params.get('level') ?? 1) - 1) || 0))
  const levels = all.slice(from)
  const level = levels[0]
  const renderer = artModule?.createRenderer?.({ level, levels })
  // best moments: clips of creative things that worked, replayed at the end of each level and in
  // the outro after the last one (moments.js)
  const moments = createMoments({ width: SCREEN.width, height: SCREEN.height, drawCharacter: artModule?.drawCharacter, levelNames: all.map((l) => l.name) })
  let lastLevel = 0
  let outroDone = false
  const restart = () => {
    engine = null
    lastLevel = 0
    outroDone = false
    menu.time = 0
  }
  const menu = { characters, index: 0, time: 0, level: { number: from + 1, name: level.name ?? '' } }
  let engine = null
  const start = () => {
    engine = createEngine({ level, levels, character: characters[menu.index], pathMode })
  }
  if (options.character) menu.index = Math.max(0, characters.findIndex((c) => c.id === options.character))
  if (!uiModule?.drawMenu || params.has('nomenu') || options.menu === false) start()

  let spoken = null
  let voice = null
  let heard = false
  const speak = (bubble) => {
    const key = bubble ? `${bubble.who}:${bubble.text}` : null
    if (key === spoken) return
    spoken = key
    voice?.pause()
    voice = null
    if (!key || !heard || !voices[key]) return
    voice = new Audio(asset(voices[key]))
    voice.volume = 0.9
    voice.play().catch(() => {})
  }

  let pointer = null
  const point = (e) => {
    const box = canvas.getBoundingClientRect()
    return { x: ((e.clientX - box.left) / box.width) * SCREEN.width, y: ((e.clientY - box.top) / box.height) * SCREEN.height }
  }
  const move = (e) => (pointer = { ...point(e), down: pointer?.down ?? false })
  const press = (e) => pressAt(point(e))
  const pressAt = (at) => {
    if (moments.active) {
      if (moments.skip() === 'again') restart()
      return
    }
    pointer = { ...at, down: true }
    heard = true
    sound?.setMuted(false)
    if (!touch || engine) return
    const n = characters.length
    if (pointer.x < SCREEN.width / 3) menu.index = (menu.index + n - 1) % n
    else if (pointer.x > (SCREEN.width * 2) / 3) menu.index = (menu.index + 1) % n
    else start()
  }
  const release = () => pointer && (pointer = { ...pointer, down: false })
  const leave = () => (pointer = null)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', release)
  // the finger paints on the canvas; the page must not scroll, zoom or start a text selection
  if (touch) Object.assign(canvas.style, { touchAction: 'none', userSelect: 'none', webkitUserSelect: 'none' })
  const sound = soundModule?.createSound?.()

  const held = new Set()
  const down = (e) => {
    if (!GAME_KEYS.has(e.code)) return
    e.preventDefault()
    if (moments.active && !e.repeat && (KEYS.start.includes(e.code) || e.code === 'Space')) {
      if (moments.skip() === 'again') restart()
      return
    }
    if (!engine && !e.repeat) {
      const n = characters.length
      if (KEYS.left.includes(e.code)) menu.index = (menu.index + n - 1) % n
      else if (KEYS.right.includes(e.code)) menu.index = (menu.index + 1) % n
      else if (KEYS.start.includes(e.code) || e.code === 'Space') start()
    }
    held.add(e.code)
    heard = true
    sound?.setMuted(false)
  }
  const up = (e) => held.delete(e.code)
  const clear = () => held.clear()
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clear)
  // leaving the app (home button, app switcher) lets go of every key and the finger, so nothing
  // keeps walking or painting when it comes back
  const away = () => {
    if (document.visibilityState !== 'hidden') return
    held.clear()
    release()
  }
  document.addEventListener('visibilitychange', away)
  const pressed = (name) => KEYS[name].some((k) => held.has(k))

  let last = performance.now()
  let frame
  const tick = (now) => {
    const dt = (now - last) / 1000
    last = now
    if (lookOnly) {
      lookModule.drawLookTest(ctx, now / 1000)
    } else if (!engine) {
      menu.time += dt
      uiModule.drawMenu(ctx, menu)
    } else if (moments.active) {
      // a reel or the outro plays; the game waits
      moments.draw(ctx, Math.min(dt, 0.1), now / 1000)
    } else {
      engine.update(dt, {
        left: pressed('left'),
        right: pressed('right'),
        up: pressed('up'),
        down: pressed('down'),
        jump: pressed('jump'),
        grab: pressed('grab'),
        creative: pressed('creative'),
        power: pressed('power'),
        pen: pressed('pen'),
        action: pressed('action'),
        back: pressed('back'),
        pick: KEYS.pick.findIndex((k) => held.has(k)) + 1 || null,
        cycle: (pressed('next') ? 1 : 0) - (pressed('prev') ? 1 : 0),
        pointer,
      })
      const { state } = engine
      if (renderer) renderer.draw(ctx, state)
      else drawDebug(ctx, state, level)
      uiModule?.drawHud?.(ctx, state)
      const here = from + (state.level ?? 0)
      moments.notice(state.events, state, here)
      moments.capture(canvas, Math.min(dt, 0.1), state)
      if ((state.level ?? 0) !== lastLevel) {
        moments.levelEnded(from + lastLevel)
        lastLevel = state.level ?? 0
      }
      if (state.finished && !outroDone) {
        outroDone = true
        moments.finale()
      }
      sound?.handle(state.events)
      speak(state.bubble)
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return {
    // On-screen buttons hold a key the same way the keyboard does, by its code (KEYS above).
    press(code, on = true) {
      if (on) down({ code, repeat: false, preventDefault() {} })
      else up({ code })
    },
    // A touch layer laid over the picture (the iPad app) feeds the finger in directly, as fractions
    // of the picture: kind is 'down', 'move', 'up' or 'leave'.
    pointer(kind, fx, fy) {
      const at = { x: fx * SCREEN.width, y: fy * SCREEN.height }
      if (kind === 'down') pressAt(at)
      else if (kind === 'move') pointer = { ...at, down: pointer?.down ?? false }
      else if (kind === 'up') release()
      else leave()
    },
    // what the touch controls need to know to show the right buttons
    view() {
      if (moments.active) return { menu: false, reel: true, level: from + lastLevel }
      if (!engine) return { menu: true, level: from }
      const { state } = engine
      return {
        menu: false,
        level: from + (state.level ?? 0),
        mode: state.mode,
        locked: Boolean(state.locked) || !state.player?.visible,
        finished: Boolean(state.finished),
        palette: state.palette?.visible ? state.palette : null,
        canPaint: Boolean(state.canPaint),
        powerReady: Boolean(state.power?.ready),
        hasPower: Boolean(state.power?.id),
        powerCharge: state.power?.charge ?? 0,
        pen: state.pen,
      }
    },
    destroy() {
      cancelAnimationFrame(frame)
      voice?.pause()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', away)
      canvas.remove()
    },
  }
}
