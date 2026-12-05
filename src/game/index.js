export const SCREEN = { width: 640, height: 486 }

const lookTests = import.meta.glob('./art/lookTest.js')

export function mountGame(container) {
  const canvas = document.createElement('canvas')
  canvas.width = SCREEN.width
  canvas.height = SCREEN.height
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' })
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')

  const keys = new Set()
  const down = (e) => {
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault()
    keys.add(e.key)
  }
  const up = (e) => keys.delete(e.key)
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)

  const box = { x: SCREEN.width / 2 - 16, y: SCREEN.height / 2 - 16, size: 32 }
  let last = performance.now()
  let frame

  let lookTest
  lookTests['./art/lookTest.js']?.().then((m) => (lookTest = m.drawLookTest))

  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (lookTest) {
      lookTest(ctx, now / 1000)
      frame = requestAnimationFrame(tick)
      return
    }
    const speed = 220
    if (keys.has('ArrowLeft')) box.x -= speed * dt
    if (keys.has('ArrowRight')) box.x += speed * dt
    if (keys.has('ArrowUp')) box.y -= speed * dt
    if (keys.has('ArrowDown')) box.y += speed * dt
    box.x = Math.max(0, Math.min(SCREEN.width - box.size, box.x))
    box.y = Math.max(0, Math.min(SCREEN.height - box.size, box.y))

    ctx.fillStyle = '#141a2e'
    ctx.fillRect(0, 0, SCREEN.width, SCREEN.height)
    ctx.strokeStyle = '#2a3354'
    for (let x = 0; x <= SCREEN.width; x += 32) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, SCREEN.height)
      ctx.stroke()
    }
    for (let y = 0; y <= SCREEN.height; y += 32) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(SCREEN.width, y)
      ctx.stroke()
    }
    ctx.fillStyle = '#f3ead7'
    ctx.fillRect(box.x, box.y, box.size, box.size)
    ctx.font = '16px monospace'
    ctx.fillText('game placeholder, arrow keys move the box', 16, 28)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return {
    destroy() {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      canvas.remove()
    },
  }
}
