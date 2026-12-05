// Best moments: the game keeps a short rolling recording of the picture, and when the player does
// something creative that works (walks on a path they drew, stands on a piece they placed with the
// crane, uses a superpower, builds their crane, gives the owl its flower) it keeps a clip around it.
// At the end of a level the best clips play as a reel; after the last level the outro plays the
// best of the whole game and the five figures walk past as credits.

const FPS = 10
const BEFORE = 12 // frames kept before the moment
const AFTER = 14 // frames recorded after it
const CLIP_W = 200
const CLIP_H = 152
const PER_LEVEL = 4
const IN_OUTRO = 6
const FONT = "'Press Start 2P', monospace"
const NAVY = '#0f1a4a'
const PAPER = '#fff4dc'
const GOLD = '#f6b93b'
const MINT = '#9fe0c4'
const INK = '#14213d'

const POWER_WORDS = { heart: 'HEART BOUNCE!', sling: 'BUBBLE SLING!', frame: 'FRAME DROP!', dig: 'DIG DIVE!', echo: 'ECHO STAIRS!' }
function describe(event) {
  if (event.type === 'used' && event.id === 'path') return { label: 'YOU DREW YOUR OWN WAY', weight: 3 }
  if (event.type === 'used' && event.id === 'piece') return { label: 'YOU BUILT IT, YOU WALKED IT', weight: 2.5 }
  if (event.type === 'power') return { label: POWER_WORDS[event.id] ?? 'SUPERPOWER!', weight: 2.5 }
  if (event.type === 'crane') return { label: 'YOUR OWN CRANE', weight: 1.5 }
  if (event.type === 'gift') return { label: 'A FLOWER FOR THE OWL', weight: 2 }
  return null
}

function text(ctx, value, x, y, size, color, align = 'center') {
  ctx.font = `${size}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(value, x, y)
}

const SPONSORS = [
  ['lovabelle', 'LOVABELLE', 'LOVABLE'],
  ['fig', 'FIG', 'FIGMA'],
  ['schnatti', 'SCHNATTI', 'SUPERCHAT'],
  ['dock', 'DOCK', 'LANGDOCK'],
  ['elle', 'ELLE', 'ELEVENLABS'],
]

export function createMoments({ width, height, drawCharacter, levelNames = [] }) {
  const ring = []
  let sinceFrame = 0
  const recording = []
  const kept = [] // { level, label, weight, frames, at }
  let show = null // { kind: 'reel' | 'outro', clips, i, t, phase }

  const snap = (source) => {
    const c = document.createElement('canvas')
    c.width = CLIP_W
    c.height = CLIP_H
    c.getContext('2d').drawImage(source, 0, 0, CLIP_W, CLIP_H)
    return c
  }

  function capture(source, dt, state) {
    sinceFrame += dt
    if (sinceFrame < 1 / FPS) return
    sinceFrame = 0
    const frame = snap(source)
    ring.push(frame)
    if (ring.length > BEFORE) ring.shift()
    for (let i = recording.length - 1; i >= 0; i--) {
      const m = recording[i]
      m.frames.push(frame)
      if (--m.need <= 0) {
        recording.splice(i, 1)
        keep(m)
      }
    }
    void state
  }

  function keep(m) {
    const same = kept.filter((k) => k.level === m.level)
    same.push(m)
    same.sort((a, b) => b.weight - a.weight || a.at - b.at)
    const drop = same.slice(PER_LEVEL)
    for (const d of drop) kept.splice(kept.indexOf(d), 1)
    if (!drop.includes(m)) kept.push(m)
  }

  function notice(events, state, level) {
    for (const e of events ?? []) {
      const d = describe(e)
      if (!d) continue
      // one clip per kind of moment every few seconds is enough
      const recent = [...recording, ...kept].find((m) => m.level === level && m.label === d.label && state.time - m.at < 4)
      if (recent) continue
      recording.push({ ...d, level, at: state.time, frames: [...ring], need: AFTER })
    }
  }

  function levelEnded(level) {
    const clips = kept.filter((k) => k.level === level).sort((a, b) => a.at - b.at)
    if (!clips.length) return false
    show = { kind: 'reel', title: `BEST MOMENTS  ${(levelNames[level] ?? `LEVEL ${level + 1}`).toUpperCase()}`, clips, i: 0, t: 0 }
    return true
  }

  function finale() {
    const clips = [...kept].sort((a, b) => b.weight - a.weight).slice(0, IN_OUTRO).sort((a, b) => a.level - b.level || a.at - b.at)
    show = { kind: 'outro', title: 'THE COLOUR IS BACK!', clips, i: 0, t: 0, phase: clips.length ? 'clips' : 'credits' }
  }

  // draws the reel or the outro; false once it has finished
  function draw(ctx, dt, time) {
    if (!show) return false
    show.t += dt
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = NAVY
    ctx.fillRect(0, 0, width, height)
    if (show.kind === 'outro' && show.phase === 'credits') {
      drawCredits(ctx, time)
      ctx.restore()
      return true
    }
    const clip = show.clips[show.i]
    const length = clip.frames.length / FPS + 0.6
    text(ctx, show.title, width / 2, 34, 12, GOLD)
    const w = 440
    const h = (w * CLIP_H) / CLIP_W
    const x = (width - w) / 2
    const y = 62
    ctx.fillStyle = PAPER
    ctx.beginPath()
    ctx.roundRect(x - 6, y - 6, w + 12, h + 12, 10)
    ctx.fill()
    const frame = clip.frames[Math.min(clip.frames.length - 1, Math.floor(show.t * FPS))]
    if (frame) ctx.drawImage(frame, x, y, w, h)
    text(ctx, clip.label, width / 2, y + h + 34, 12, PAPER)
    show.clips.forEach((_, i) => {
      ctx.fillStyle = i === show.i ? GOLD : '#2c3d8a'
      ctx.fillRect(width / 2 - (show.clips.length * 16) / 2 + i * 16 + 3, y + h + 58, 10, 4)
    })
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 3)
    text(ctx, 'TAP TO SKIP', width / 2, height - 20, 7, MINT)
    ctx.globalAlpha = 1
    ctx.restore()
    if (show.t >= length) {
      show.i++
      show.t = 0
      if (show.i >= show.clips.length) {
        if (show.kind === 'outro') show.phase = 'credits'
        else show = null
      }
    }
    return true
  }

  // the credits: the five figures walk across, each with its partner's name, under the title
  function drawCredits(ctx, time) {
    const t = show.t
    text(ctx, 'IMAGINATE', width / 2, 60, 26, GOLD)
    text(ctx, 'THE OWL TOOK THE COLOURS. YOU PAINTED THEM BACK.', width / 2, 98, 7, PAPER)
    const spacing = 150
    const speed = 70
    SPONSORS.forEach(([id, name, partner], i) => {
      const x = -80 + ((t * speed + i * spacing) % (width + 160))
      const feet = 300 + Math.abs(Math.sin(t * 6 + i)) * -6
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
      ctx.beginPath()
      ctx.ellipse(x, 304, 26, 5, 0, 0, Math.PI * 2)
      ctx.fill()
      drawCharacter?.(ctx, id, x, feet, 2.2, 'happy')
      text(ctx, name, x, 330, 8, PAPER)
      text(ctx, partner, x, 346, 6, MINT)
    })
    text(ctx, 'MADE AT THE XDESIGN HACKATHON, BERLIN 2026', width / 2, 392, 7, PAPER)
    text(ctx, 'WITH LOVABLE  FIGMA  SUPERCHAT  LANGDOCK  ELEVENLABS', width / 2, 412, 6, MINT)
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 3)
    text(ctx, t > 3 ? 'TAP TO PLAY AGAIN' : 'THANK YOU FOR PLAYING', width / 2, 450, 10, GOLD)
    ctx.globalAlpha = 1
    void INK
  }

  return {
    capture,
    notice,
    levelEnded,
    finale,
    draw,
    get active() {
      return Boolean(show)
    },
    get inCredits() {
      return show?.kind === 'outro' && show.phase === 'credits'
    },
    // a tap: skip to the next clip, or (in the credits, after a moment) finish
    skip() {
      if (!show) return 'none'
      if (show.kind === 'outro' && show.phase === 'credits') {
        if (show.t < 3) return 'wait'
        show = null
        return 'again'
      }
      show.i++
      show.t = 0
      if (show.i >= show.clips.length) {
        if (show.kind === 'outro') show.phase = 'credits'
        else show = null
      }
      return 'next'
    },
  }
}
