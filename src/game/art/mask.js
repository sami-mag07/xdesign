import { makeCanvas, buildStamp, stamp } from './kit.js'

const ease = t => t * t * (3 - 2 * t)

export function createPaintMask(worldW, worldH, scale = 4) {
  const canvas = makeCanvas(Math.ceil(worldW / scale) + 2, Math.ceil(worldH / scale) + 2)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const sprite = buildStamp()
  const jobs = []
  ctx.setTransform(1 / scale, 0, 0, 1 / scale, 0, 0)
  ctx.fillStyle = '#000'

  const api = {
    canvas,
    scale,
    clear() {
      ctx.clearRect(-8, -8, worldW + 16, worldH + 16)
    },
    fill() {
      ctx.fillRect(-8, -8, worldW + 16, worldH + 16)
    },
    cancel() {
      jobs.length = 0
    },
    dab(x, y, r) {
      stamp(ctx, sprite, x, y, r)
    },
    disc(x, y, r) {
      if (r <= 0) return
      if (r < 52) {
        stamp(ctx, sprite, x, y, r)
        return
      }
      ctx.beginPath()
      ctx.arc(x, y, r - 14, 0, Math.PI * 2)
      ctx.fill()
      const count = Math.ceil((Math.PI * 2 * r) / 16)
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2
        const reach = r - 10 + 10 * Math.sin(i * 1.7) + 7 * Math.sin(i * 0.37 + r * 0.02)
        stamp(ctx, sprite, x + Math.cos(a) * reach, y + Math.sin(a) * reach, 18)
      }
    },
    band(x0, x1) {
      ctx.fillRect(x0, -8, x1 - x0, worldH + 16)
      for (let y = 0, i = 0; y <= worldH; y += 20, i++) {
        const reach = 14 + 16 * Math.sin(i * 2.3 + x0 * 0.01) + 12 * Math.sin(i * 0.9)
        stamp(ctx, sprite, x0 - reach, y, 20)
        stamp(ctx, sprite, x1 + reach, y + 10, 20)
      }
    },
    rect(x, y, w, h) {
      ctx.fillRect(x, y, w, h)
      for (let px = x; px <= x + w; px += 14) {
        stamp(ctx, sprite, px, y, 12)
        stamp(ctx, sprite, px, y + h, 12)
      }
      for (let py = y; py <= y + h; py += 14) {
        stamp(ctx, sprite, x, py, 12)
        stamp(ctx, sprite, x + w, py, 12)
      }
    },
    grow({ x, y, r, time = 2, then }) {
      jobs.push({ t: 0, time, then, step: k => api.disc(x, y, r * k) })
    },
    spread({ x, x0, x1, time = 2, then }) {
      jobs.push({ t: 0, time, then, step: k => api.band(x - (x - x0) * k, x + (x1 - x) * k) })
    },
    reveal({ x, y, w, h, time = 0.6, then }) {
      const cx = x + w / 2
      const cy = y + h / 2
      jobs.push({ t: 0, time, then, step: k => api.rect(cx - (w / 2) * k, cy - (h / 2) * k, w * k, h * k) })
    },
    update(dt) {
      for (let i = jobs.length - 1; i >= 0; i--) {
        const job = jobs[i]
        job.t += dt
        job.step(ease(Math.min(1, job.t / job.time)))
        if (job.t >= job.time) {
          jobs.splice(i, 1)
          job.then?.()
        }
      }
    },
  }
  return api
}
