const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]
const VOLUME = 0.45
const MAX_VOICES = 24

export function createSound() {
  let ctx = null
  let master = null
  let noise = null
  let muted = true
  let voices = 0
  let strokeStep = 0

  function ensure() {
    if (ctx) return true
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext
    if (!Audio) return false
    ctx = new Audio()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 3200
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(filter)
    filter.connect(ctx.destination)
    const length = Math.floor(ctx.sampleRate * 1.5)
    noise = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = noise.getChannelData(0)
    let last = 0
    for (let i = 0; i < length; i++) {
      last = last * 0.82 + (Math.random() * 2 - 1) * 0.18
      data[i] = last * 2.4
    }
    return true
  }

  function envelope(at, seconds, gain, attack = 0.012) {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(gain, at + Math.min(attack, seconds / 2))
    g.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    g.connect(master)
    return g
  }

  function track(node, at, seconds) {
    voices++
    node.onended = () => voices--
    node.start(at)
    node.stop(at + seconds + 0.03)
  }

  function tone({ from, to = from, seconds = 0.12, gain = 0.1, type = 'sine', delay = 0, attack }) {
    if (voices >= MAX_VOICES) return
    const at = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(from, at)
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + seconds)
    osc.connect(envelope(at, seconds, gain, attack))
    track(osc, at, seconds)
  }

  function hiss({ from, to = from, seconds = 0.2, gain = 0.08, q = 1.2, delay = 0, attack }) {
    if (voices >= MAX_VOICES) return
    const at = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = q
    band.frequency.setValueAtTime(from, at)
    if (to !== from) band.frequency.exponentialRampToValueAtTime(to, at + seconds)
    src.connect(band)
    band.connect(envelope(at, seconds, gain, attack))
    track(src, at, seconds)
  }

  const wobble = () => 0.94 + Math.random() * 0.12
  const note = (i) => SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length]
  const chime = (indices, { gap = 0.07, seconds = 0.28, gain = 0.07, type = 'sine', delay = 0 } = {}) =>
    indices.forEach((n, i) => tone({ from: note(n), seconds, gain, type, delay: delay + i * gap }))

  const sounds = {
    hop: (e) => (e.r >= 2 ? tone({ from: 300, to: 520, seconds: 0.14, gain: 0.07 }) : tone({ from: 240 * wobble(), to: 300 * wobble(), seconds: 0.05, gain: 0.018 })),
    land: (e) => {
      const impact = e.r ?? 0.4
      tone({ from: e.id ? 110 : 150, to: e.id ? 52 : 80, seconds: 0.1 + 0.08 * impact, gain: (e.id ? 0.16 : 0.08) * (0.4 + impact) })
      if (e.id) hiss({ from: 500, to: 180, seconds: 0.14, gain: 0.05 * impact })
    },
    push: () => hiss({ from: 260 * wobble(), to: 190, seconds: 0.2, gain: 0.1, q: 2, attack: 0.04 }),
    mode: (e) => chime(e.id === 'creative' ? [3, 5, 7] : [7, 5, 3], { gap: 0.06, seconds: 0.22, gain: 0.06, type: 'triangle' }),
    grab: () => tone({ from: 392, to: 587, seconds: 0.09, gain: 0.07, type: 'triangle' }),
    drop: () => {
      tone({ from: 440, to: 262, seconds: 0.11, gain: 0.07, type: 'triangle' })
      tone({ from: 131, to: 98, seconds: 0.09, gain: 0.06, delay: 0.08 })
    },
    stroke: () => {
      strokeStep++
      hiss({ from: 1300 * wobble(), to: 850, seconds: 0.09, gain: 0.02, q: 0.8, attack: 0.03 })
      if (strokeStep % 3 === 0) tone({ from: note(5 + ((strokeStep / 3) % 3)), seconds: 0.1, gain: 0.012, attack: 0.03 })
    },
    paint: () => chime([4, 6, 8, 9], { gap: 0.06, seconds: 0.32, gain: 0.06 }),
    color: (e) => tone({ from: note(3 + (Number(e.id) || 0)), seconds: 0.12, gain: 0.07, type: 'triangle' }),
    throw: () => {
      hiss({ from: 400, to: 1500, seconds: 0.3, gain: 0.07, q: 1.5, attack: 0.1 })
      tone({ from: 220, to: 330, seconds: 0.25, gain: 0.03 })
    },
    crane: () => {
      chime([0, 2, 3, 5], { gap: 0.11, seconds: 0.2, gain: 0.06, type: 'triangle' })
      hiss({ from: 160, to: 320, seconds: 0.7, gain: 0.05, q: 3, attack: 0.2 })
    },
    drain: (e) => {
      const seconds = Math.max(0.6, e.r ?? 2)
      hiss({ from: 2200, to: 260, seconds, gain: 0.09, q: 1.1, attack: 0.3 })
      tone({ from: 660, to: 110, seconds, gain: 0.05, attack: 0.3 })
      tone({ from: 495, to: 82, seconds, gain: 0.04, type: 'triangle', attack: 0.3 })
    },
    flood: (e) => {
      const seconds = Math.max(0.8, e.r ?? 1.5)
      hiss({ from: 300, to: 2600, seconds, gain: 0.06, q: 0.9, attack: 0.3 })
      chime([0, 2, 3, 5, 7, 8, 9], { gap: seconds / 9, seconds: 0.5, gain: 0.07 })
      chime([5, 7, 9], { gap: 0, seconds: 1.1, gain: 0.05, delay: seconds * 0.8 })
    },
    bubble: (e) => {
      if (e.id === 'owl') {
        tone({ from: 233, to: 208, seconds: 0.16, gain: 0.09 })
        tone({ from: 233, to: 196, seconds: 0.26, gain: 0.09, delay: 0.2 })
      } else if (e.id === 'player') {
        tone({ from: 494, to: 415, seconds: 0.14, gain: 0.06, type: 'triangle' })
      } else {
        chime([5, 8], { gap: 0.08, seconds: 0.16, gain: 0.05 })
      }
    },
    enter: () => {
      tone({ from: 147, to: 110, seconds: 0.09, gain: 0.1 })
      tone({ from: 131, to: 98, seconds: 0.12, gain: 0.09, delay: 0.16 })
      chime([7, 5, 4, 2, 0], { gap: 0.22, seconds: 0.5, gain: 0.05, delay: 0.5 })
    },
    level: () => chime([0, 3, 5, 7], { gap: 0.14, seconds: 0.45, gain: 0.05 }),
    gift: () => chime([3, 5, 7, 9, 8], { gap: 0.08, seconds: 0.4, gain: 0.06 }),
    rise: () => {
      tone({ from: 196, to: 1568, seconds: 1.1, gain: 0.06, attack: 0.2 })
      hiss({ from: 500, to: 3000, seconds: 1.1, gain: 0.05, q: 2, attack: 0.3 })
    },
    burst: () => {
      tone({ from: 120, to: 45, seconds: 0.5, gain: 0.15 })
      hiss({ from: 2400, to: 300, seconds: 0.7, gain: 0.1, q: 0.7 })
      chime([9, 7, 8, 5, 6, 4], { gap: 0.05, seconds: 0.6, gain: 0.05, delay: 0.05 })
    },
    door: (e) => (e.id === 'open' ? tone({ from: 180, to: 260, seconds: 0.22, gain: 0.05, type: 'triangle', attack: 0.06 }) : tone({ from: 120, to: 70, seconds: 0.12, gain: 0.1 })),
    lights: () => tone({ from: 880, to: 440, seconds: 0.06, gain: 0.04, type: 'triangle' }),
    cloud: () => {
      hiss({ from: 500, to: 1100, seconds: 0.35, gain: 0.05, q: 0.7, attack: 0.12 })
      chime([4, 6], { gap: 0.09, seconds: 0.3, gain: 0.05 })
    },
    drawn: () => chime([2, 4], { gap: 0.07, seconds: 0.2, gain: 0.05, type: 'triangle' }),
    grow: () => {
      tone({ from: 196, to: 392, seconds: 0.7, gain: 0.05, type: 'triangle', attack: 0.15 })
      chime([3, 5, 7], { gap: 0.2, seconds: 0.3, gain: 0.04, delay: 0.1 })
    },
    owlPainted: () => chime([0, 2, 4, 5, 7, 9], { gap: 0.09, seconds: 0.5, gain: 0.06 }),
    pull: () => hiss({ from: 300, to: 1800, seconds: 1.6, gain: 0.08, q: 1.2, attack: 0.5 }),
    pop: () => {
      tone({ from: 240, to: 60, seconds: 0.25, gain: 0.14 })
      hiss({ from: 1800, to: 400, seconds: 0.3, gain: 0.08, q: 0.8 })
    },
    dance: () => chime([0, 2, 4, 5, 4, 5, 7, 9], { gap: 0.16, seconds: 0.3, gain: 0.05, type: 'triangle' }),
    respawn: () => chime([3, 0], { gap: 0.09, seconds: 0.16, gain: 0.05, type: 'triangle' }),
    return: () => chime([2, 4], { gap: 0.06, seconds: 0.14, gain: 0.04 }),
  }

  function handle(events) {
    if (muted || !ctx || !events?.length || ctx.state !== 'running') return
    for (const event of events) sounds[event.type]?.(event)
  }

  function setMuted(next) {
    const wanted = Boolean(next)
    if (wanted === muted && (wanted || ctx)) return
    muted = wanted
    if (!muted && !ensure()) return
    if (!ctx) return
    if (!muted && ctx.state === 'suspended') ctx.resume().catch(() => {})
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.03)
  }

  return { handle, setMuted }
}
