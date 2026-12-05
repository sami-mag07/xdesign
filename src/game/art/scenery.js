import { PAL, mix } from './kit.js'
import { sky, hills, canopy, tree, shaft, fern, blades, leafBranch, HILL_FAR, HILL_NEAR, FAR_TREES } from './forest.js'

const GLINT = mix(PAL.teal, PAL.mist, 0.5)
const NEAR_GLINT = mix(PAL.petrol, PAL.teal, 0.55)
const KINDS = ['broad', 'tall', 'tiered']
export const FAR_DIP = { period: 96, phase: 0.4, depth: 96 }
export const MID_DIP = { period: 150, phase: 2.2, depth: 46 }

export function drawSkyLayer(ctx, th, width, height, r) {
  sky(ctx, th, width, height, r)
  hills(ctx, th, HILL_FAR, width, height, 250, 70, 120, 0.6)
}

export function drawFarLayer(ctx, th, width, height, r) {
  hills(ctx, th, HILL_NEAR, width, height, 290, 62, 150, 2.4)
  for (let x = 40 + r() * 60; x < width; x += 90 + r() * 130) {
    tree(ctx, th, KINDS[(r() * 3) | 0], x, 300, 96 + r() * 50, 26 + r() * 12, FAR_TREES, FAR_TREES, null, (r() - 0.5) * 16)
  }
  canopy(ctx, th, FAR_TREES, width, height, 286, 30, 54, r, FAR_DIP)
}

export function drawMidLayer(ctx, th, width, height, r) {
  canopy(ctx, th, PAL.teal, width, height, 336, 28, 50, r, MID_DIP)
  let i = 0
  for (let x = 90; x < width; x += 200 + r() * 150, i++) {
    const kind = KINDS[(i + ((r() * 2) | 0)) % 3]
    const size = 54 + r() * 20
    tree(ctx, th, kind, x, 392, 250 + r() * 124, size, PAL.teal, PAL.petrol, GLINT, (r() - 0.5) * 44)
    if (r() < 0.45) tree(ctx, th, KINDS[(i + 1) % 3], x + size * 1.2, 392, 170 + r() * 40, size * 0.72, PAL.teal, PAL.petrol, GLINT, (r() - 0.5) * 30)
  }
}

export function drawShaftLayer(ctx, th, width, height, r) {
  for (let x = 220 + r() * 120; x < width; x += 330 + r() * 260) shaft(ctx, x, 56 + r() * 40, height, 150)
}

export function drawNearLayer(ctx, th, width, height, r) {
  canopy(ctx, th, PAL.petrol, width, height, 376, 15, 28, r)
  let i = 0
  for (let x = 420 + r() * 160; x < width; x += 520 + r() * 320, i++) {
    tree(ctx, th, KINDS[i % 3], x, 398, 330 + r() * 60, 92 + r() * 24, PAL.petrol, PAL.deep, NEAR_GLINT, (r() - 0.5) * 60)
  }
}

function leafRoof(ctx, width, r, keep) {
  const blocked = x => keep.some(([a, b]) => x > a - 70 && x < b + 70)
  ctx.fillStyle = 'rgb(14,40,52)'
  for (let x = -40; x < width + 40; x += 38 + r() * 18) {
    const size = 30 + r() * 26
    const drop = r() * 14
    const twig = r() < 0.16
    if (blocked(x) || Math.sin(x / 310 + 1.3) > 0.5) continue
    ctx.beginPath()
    ctx.ellipse(x, -12 + drop, size * 1.15, size, 0, 0, Math.PI * 2)
    ctx.fill()
    if (twig) leafBranch(ctx, x, 18 + drop, 62 + r() * 30, 1.05 + r() * 0.5)
  }
}

export function drawFrontLayer(ctx, th, width, height, r, keep = null) {
  if (keep) leafRoof(ctx, width, r, keep)
  let i = 0
  for (let x = 30; x < width; x += 250 + r() * 240, i++) {
    if (i % 3 === 0) {
      fern(ctx, x, height + 4, 104, -0.2)
      fern(ctx, x + 78, height + 8, 76, 0.3)
    } else if (i % 3 === 1) {
      blades(ctx, x, height + 2, 62, 8)
    } else {
      fern(ctx, x, height + 8, 92, 0.24)
    }
  }
  for (let x = -20 + r() * 200; x < width; x += 700 + r() * 500) {
    if (keep && keep.some(([a, b]) => x + 210 > a && x < b)) continue
    leafBranch(ctx, x, -6, 210, 0.28)
  }
}
