import { createEngine } from './engine/index.js'
import { testLevel } from './engine/testLevel.js'
import { characters } from './characters.js'
import voices from './sound/voices.json'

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
  const canvas = document.createElement('canvas')
  canvas.width = SCREEN.width
  canvas.height = SCREEN.height
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' })
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')

  const params = new URLSearchParams(window.location.search)
  const touch = Boolean(options.touch)
  uiModule?.setTouch?.(touch)
  const lookOnly = params.has('look') && lookModule?.drawLookTest
  const all = options.levels ?? (params.has('testlevel') || !levelModule?.levels ? [testLevel] : levelModule.levels)
  const asked = options.startLevel != null ? options.startLevel + 1 : Number(params.get('level')) || 1
  const first = Math.min(all.length, Math.max(1, asked)) - 1
  const levels = all.slice(first)
  const level = levels[0]
  const renderer = artModule?.createRenderer?.({ level, levels })
  const menu = { characters, index: 0, time: 0 }
  let engine = null
  const start = () => {
    engine = createEngine({ level, levels, character: characters[menu.index] })
  }
  const picked = options.character ?? params.get('character')
  if (picked) menu.index = Math.max(0, characters.findIndex((c) => c.id === picked))
  if (!uiModule?.drawMenu || params.has('nomenu') || options.menu === false) start()

  let spoken = null
  let voice = null
  let heard = false
  const speak = (bubble) => {
    const key = bubble ? `${bubble.who}:${bubble.text}` : null
    if (key === spoken) return
    spoken = key
    if (!key || !heard || !voices[key]) return
    voice?.pause()
    voice = new Audio(voices[key])
    voice.volume = 0.9
    voice.play().catch(() => {})
  }

  let pointer = null
  const point = (e) => {
    const box = canvas.getBoundingClientRect()
    return { x: ((e.clientX - box.left) / box.width) * SCREEN.width, y: ((e.clientY - box.top) / box.height) * SCREEN.height }
  }
  const move = (e) => (pointer = { ...point(e), down: pointer?.down ?? false })
  const pressAt = (at) => {
    pointer = { ...at, down: true }
    heard = true
    sound?.setMuted(false)
    if (!touch || engine) return
    const n = characters.length
    if (at.x < SCREEN.width / 3) menu.index = (menu.index + n - 1) % n
    else if (at.x > (SCREEN.width * 2) / 3) menu.index = (menu.index + 1) % n
    else start()
  }
  const press = (e) => pressAt(point(e))
  const release = () => pointer && (pointer = { ...pointer, down: false })
  const leave = () => (pointer = null)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', release)
  if (touch) Object.assign(canvas.style, { touchAction: 'none', userSelect: 'none', webkitUserSelect: 'none' })
  const away = () => {
    if (document.visibilityState !== 'hidden') return
    held.clear()
    release()
  }
  document.addEventListener('visibilitychange', away)
  const sound = soundModule?.createSound?.()

  const held = new Set()
  const down = (e) => {
    if (!GAME_KEYS.has(e.code)) return
    e.preventDefault()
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
    } else {
      engine.update(dt, {
        left: pressed('left'),
        right: pressed('right'),
        up: pressed('up'),
        down: pressed('down'),
        jump: pressed('jump'),
        grab: pressed('grab'),
        creative: pressed('creative'),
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
      sound?.handle(state.events)
      speak(state.bubble)
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return {
    press(code, on = true) {
      if (on) down({ code, repeat: false, preventDefault() {} })
      else up({ code })
    },
    pointer(kind, fx, fy) {
      const at = { x: fx * SCREEN.width, y: fy * SCREEN.height }
      if (kind === 'down') pressAt(at)
      else if (kind === 'move') pointer = { ...at, down: pointer?.down ?? false }
      else if (kind === 'up') release()
      else leave()
    },
    view() {
      if (!engine) return { menu: true }
      const { state } = engine
      return {
        menu: false,
        mode: state.mode,
        locked: Boolean(state.locked) || state.player?.visible === false,
        finished: Boolean(state.finished),
        palette: state.palette?.visible ? state.palette : null,
        canPaint: Boolean(state.palette?.visible) && !state.locked,
        powerReady: false,
      }
    },
    destroy() {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', away)
      voice?.pause()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      canvas.remove()
    },
  }
}
