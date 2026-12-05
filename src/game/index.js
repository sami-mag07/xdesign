import { createEngine } from './engine/index.js'
import { testLevel } from './engine/testLevel.js'
import { characters } from './characters.js'

export const SCREEN = { width: 640, height: 486 }

const optional = (modules) => Object.values(modules)[0]
const levelModule = optional(import.meta.glob('./level/index.js', { eager: true }))
const artModule = optional(import.meta.glob('./art/index.js', { eager: true }))
const lookModule = optional(import.meta.glob('./art/lookTest.js', { eager: true }))
const uiModule = optional(import.meta.glob('./ui/index.js', { eager: true }))
const soundModule = optional(import.meta.glob('./sound/index.js', { eager: true }))

const KEYS = {
  left: ['ArrowLeft', 'a', 'A'],
  right: ['ArrowRight', 'd', 'D'],
  up: ['ArrowUp', 'w', 'W'],
  down: ['ArrowDown', 's', 'S'],
  jump: [' ', 'ArrowUp', 'w', 'W'],
  grab: ['Shift', 'x', 'X'],
  creative: ['v', 'V'],
  action: [' '],
  start: ['Enter'],
  next: ['e', 'E'],
  prev: ['q', 'Q'],
  pick: ['1', '2', '3', '4', '5'],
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

export function mountGame(container) {
  const canvas = document.createElement('canvas')
  canvas.width = SCREEN.width
  canvas.height = SCREEN.height
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' })
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')

  const params = new URLSearchParams(window.location.search)
  const lookOnly = params.has('look') && lookModule?.drawLookTest
  const levels = params.has('testlevel') || !levelModule?.levels ? [testLevel] : levelModule.levels
  const level = levels[0]
  const renderer = artModule?.createRenderer?.({ level })
  const menu = { characters, index: 0, time: 0 }
  let engine = null
  const start = () => {
    engine = createEngine({ level, levels, character: characters[menu.index] })
  }
  if (!uiModule?.drawMenu || params.has('nomenu')) start()

  let pointer = null
  const point = (e) => {
    const box = canvas.getBoundingClientRect()
    return { x: ((e.clientX - box.left) / box.width) * SCREEN.width, y: ((e.clientY - box.top) / box.height) * SCREEN.height }
  }
  const move = (e) => (pointer = { ...point(e), down: pointer?.down ?? false })
  const press = (e) => (pointer = { ...point(e), down: true })
  const release = () => pointer && (pointer = { ...pointer, down: false })
  const leave = () => (pointer = null)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointerleave', leave)
  const sound = soundModule?.createSound?.()

  const held = new Set()
  const down = (e) => {
    if (!GAME_KEYS.has(e.key)) return
    e.preventDefault()
    if (!engine && !e.repeat) {
      const n = characters.length
      if (KEYS.left.includes(e.key)) menu.index = (menu.index + n - 1) % n
      else if (KEYS.right.includes(e.key)) menu.index = (menu.index + 1) % n
      else if (KEYS.start.includes(e.key) || e.key === ' ') start()
    }
    held.add(e.key)
    sound?.setMuted(false)
  }
  const up = (e) => held.delete(e.key)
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
        pick: KEYS.pick.findIndex((k) => held.has(k)) + 1 || null,
        cycle: (pressed('next') ? 1 : 0) - (pressed('prev') ? 1 : 0),
        pointer,
      })
      const { state } = engine
      if (renderer) renderer.draw(ctx, state)
      else drawDebug(ctx, state, level)
      uiModule?.drawHud?.(ctx, state)
      sound?.handle(state.events)
    }
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return {
    destroy() {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      canvas.remove()
    },
  }
}
