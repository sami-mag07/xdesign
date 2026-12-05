import { createEngine } from './engine/index.js'
import { testLevel } from './engine/testLevel.js'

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
  jump: [' ', 'ArrowUp', 'w', 'W'],
  grab: ['Shift', 'x', 'X'],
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
  for (const p of state.pots) {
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
  ctx.fillText(`${state.phase}  color ${state.color.toFixed(2)}  no renderer yet`, 12, 20)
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
  const level = params.has('testlevel') || !levelModule?.level ? testLevel : levelModule.level
  const engine = createEngine({ level })
  const renderer = artModule?.createRenderer?.({ level })
  const sound = soundModule?.createSound?.()

  const held = new Set()
  const down = (e) => {
    if (!GAME_KEYS.has(e.key)) return
    e.preventDefault()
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
    } else {
      engine.update(dt, { left: pressed('left'), right: pressed('right'), jump: pressed('jump'), grab: pressed('grab') })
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
