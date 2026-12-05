import { useEffect, useRef, useState } from 'react'
import './touch.css'

// On-screen controls for the iPad app. They drive the game through game.press(code, on), the
// same key codes the keyboard uses, and read game.view() every frame to show only what fits the
// moment: arrows and the character Play in the menu; walk, jump and (once the palette is out) the
// brush while playing; colour pots and Done while painting; nothing during a cutscene. The finger
// paints and draws directly on the TV picture, so painting needs no buttons of its own.

const ICONS = {
  left: <path d="M31 10 L14 24 L31 38 Z" className="fill" />,
  right: <path d="M17 10 L34 24 L17 38 Z" className="fill" />,
  jump: (
    <>
      <path d="M24 8 L39 26 L29 26 L29 37 L19 37 L19 26 L9 26 Z" className="fill" />
    </>
  ),
  brush: (
    <>
      <path d="M37 7 C40 5 43 8 41 11 L26 29 L19 22 Z" className="fill" />
      <path d="M18 24 L24 30 C22 37 15 41 8 40 C10 35 9 27 18 24 Z" className="tip" />
    </>
  ),
  done: <path d="M11 25 L20 34 L37 14" className="line" />,
  home: (
    <>
      <path d="M8 23 L24 9 L40 23" className="line" />
      <path d="M13 21 L13 38 L21 38 L21 29 L27 29 L27 38 L35 38 L35 21" className="line" />
    </>
  ),
  play: <path d="M17 10 L37 24 L17 38 Z" className="fill" />,
  power: <path d="M27 5 L12 27 L22 27 L19 43 L36 19 L26 19 Z" className="fill" />,
  ramp: (
    <>
      <path d="M7 38 Q20 34 41 12" className="line" />
      <path d="M33 11 L42 10 L41 19" className="line" />
    </>
  ),
}

function Icon({ name }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="tp-icon">
      {ICONS[name]}
    </svg>
  )
}

// A button that holds its key while the finger is on it (several can be held at once: walk and
// jump). It lets go when the finger lifts or slides off, and when the button disappears.
function Hold({ game, code, icon, label, className = '', hint, off = false }) {
  const [on, setOn] = useState(false)
  const held = useRef(false)
  const set = (next) => {
    if (held.current === next) return
    held.current = next
    setOn(next)
    game.press(code, next)
  }
  useEffect(() => () => held.current && game.press(code, false), [game, code])
  useEffect(() => {
    if (off && held.current) set(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off])
  return (
    <button
      type="button"
      aria-label={label}
      data-hint={hint}
      aria-disabled={off}
      className={`tp-btn ${className} ${on ? 'is-down' : ''} ${off ? 'is-off' : ''}`}
      onPointerDown={(e) => {
        e.preventDefault()
        set(true)
        // keeps the hold while the finger wanders a little off the button; never blocks the press
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId)
        } catch {
          /* no capture for this pointer */
        }
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon name={icon} />
    </button>
  )
}

// The two walk buttons as one pad, the way virtual d-pads work: the finger can slide from one
// arrow to the other without lifting and the direction follows it at once. The side is picked by
// the finger's position against the middle of the pad; lifting (or the pad going away) lets go.
function DPad({ game, off = false }) {
  const [side, setSide] = useState(null)
  const held = useRef(null)
  const finger = useRef(null)
  const go = (next) => {
    if (held.current === next) return
    if (held.current) game.press(held.current, false)
    held.current = next
    if (next) game.press(next, true)
    setSide(next)
  }
  useEffect(() => () => held.current && game.press(held.current, false), [game])
  useEffect(() => {
    if (off && held.current) go(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off])
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    return e.clientX < r.left + r.width / 2 ? 'ArrowLeft' : 'ArrowRight'
  }
  const end = (e) => {
    if (finger.current !== e.pointerId) return
    finger.current = null
    go(null)
  }
  return (
    <div
      className={`tp-dpad ${off ? 'is-off' : ''}`}
      data-hint="walk"
      onPointerDown={(e) => {
        e.preventDefault()
        finger.current = e.pointerId
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId)
        } catch {
          /* no capture for this pointer */
        }
        go(pick(e))
      }}
      onPointerMove={(e) => finger.current === e.pointerId && go(pick(e))}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span role="button" aria-label="Left" className={`tp-btn ${side === 'ArrowLeft' ? 'is-down' : ''}`}>
        <Icon name="left" />
      </span>
      <span role="button" aria-label="Right" className={`tp-btn ${side === 'ArrowRight' ? 'is-down' : ''}`}>
        <Icon name="right" />
      </span>
    </div>
  )
}

// A button that taps its key once (down, then up a moment later, so the game sees the edge).
function Tap({ game, code, icon, label, className = '', children, hint, off = false, style }) {
  const [on, setOn] = useState(false)
  return (
    <button
      type="button"
      aria-label={label}
      data-hint={hint}
      aria-disabled={off}
      className={`tp-btn ${className} ${on ? 'is-down' : ''} ${off ? 'is-off' : ''}`}
      style={style}
      onPointerDown={(e) => {
        e.preventDefault()
        if (off) return
        setOn(true)
        game.press(code, true)
        setTimeout(() => game.press(code, false), 90)
      }}
      onPointerUp={() => setOn(false)}
      onPointerCancel={() => setOn(false)}
      onPointerLeave={() => setOn(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}

// The ramp pen: pick it, draw one line anywhere, the line becomes a path to walk on, then it cools
// down (the ring fills back up, the seconds left in the middle).
function PenButton({ game, pen }) {
  const left = Math.ceil(pen.cooldown)
  const share = pen.ready ? 1 : 1 - pen.cooldown / pen.total
  return (
    <button
      type="button"
      aria-label={pen.ready ? 'Ramp pen' : `Ramp pen, ready in ${left} seconds`}
      aria-pressed={pen.active}
      data-hint="ramp pen"
      className={`tp-btn tp-pen ${pen.active ? 'is-on' : ''} ${pen.ready ? '' : 'is-cooling'}`}
      style={{ '--cool': `${share * 360}deg` }}
      onPointerDown={(e) => {
        e.preventDefault()
        if (!pen.ready) return
        game.press('KeyR', true)
        setTimeout(() => game.press('KeyR', false), 90)
      }}
    >
      {pen.ready ? <Icon name="ramp" /> : <span className="tp-pen-left">{left}</span>}
    </button>
  )
}

// a paint pot shaped like a dab of paint
const BLOB = 'M24 4 C35 4 44 11 44 22 C44 33 37 44 25 44 C13 44 4 36 4 25 C4 13 12 4 24 4 Z'

function Pots({ game, palette }) {
  return (
    <div className="tp-pots" role="radiogroup" aria-label="Colours" data-hint="colours">
      {palette.colors.map((color, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={i === palette.index}
          aria-label={`Colour ${i + 1}`}
          className={`tp-pot ${i === palette.index ? 'is-chosen' : ''}`}
          style={{ '--pot': color, '--tilt': `${(i % 2 ? 1 : -1) * (6 + i * 3)}deg` }}
          onPointerDown={(e) => {
            e.preventDefault()
            const code = `Digit${i + 1}`
            game.press(code, true)
            setTimeout(() => game.press(code, false), 90)
          }}
        >
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d={BLOB} />
            <ellipse cx="17" cy="15" rx="6" ry="4" className="shine" />
          </svg>
        </button>
      ))}
    </div>
  )
}

// what to show; a string so the controls only re-render when it changes
// What the controls show. They never disappear while the game runs: walk, jump, brush and power
// stay where they are and only dim while they can't be used (a story moment, no painting here, the
// power not charged yet). Paint mode swaps the right side for the colours, the ramp pen and Done.
// The result is a string so the controls re-render only when something changes.
function pick(view) {
  if (!view) return 'none'
  if (view.menu) return 'menu'
  if (view.reel) return 'reel'
  const flags = [
    view.locked ? 'L' : '',
    view.canPaint ? 'P' : '',
    view.powerReady ? 'R' : '',
    view.hasPower ? `c${Math.floor((view.powerCharge ?? 0) * 10)}` : '',
  ].join('')
  if (view.mode === 'creative') {
    const pen = view.pen ? `:pen${view.pen.active ? 1 : 0}${view.pen.ready ? 1 : 0}${Math.ceil(view.pen.cooldown)}` : ''
    return `paint:${flags}:${view.palette?.index ?? 0}:${view.palette?.colors?.join(',') ?? ''}${pen}`
  }
  return `play:${flags}`
}

export default function TouchPad({ game, visible, onHome }) {
  const [key, setKey] = useState('none')
  const view = useRef(null)
  useEffect(() => {
    if (!game) return
    let frame
    const look = () => {
      view.current = game.view()
      const next = pick(view.current)
      setKey((k) => (k === next ? k : next))
      frame = requestAnimationFrame(look)
    }
    look()
    return () => cancelAnimationFrame(frame)
  }, [game])

  const show = visible && game
  const kind = show ? key.split(':')[0] : 'none'
  const palette = view.current?.palette
  const v = view.current ?? {}

  return (
    // level 1 explains its buttons: a faint word over each one
    <div className={`touchpad ${show ? 'is-on' : ''} ${view.current?.level === 0 ? 'tp-explain' : ''}`}>
      {onHome && (
        <button type="button" className="tp-btn tp-home" aria-label="Back to the room" data-hint="room" onPointerDown={(e) => (e.preventDefault(), onHome())}>
          <Icon name="home" />
        </button>
      )}

      {show && kind !== 'none' && (
        <div className="tp-cluster tp-left" key="walk">
          <DPad game={game} off={kind === 'reel' || (kind === 'play' && v.locked)} />
        </div>
      )}

      {show && kind === 'menu' && (
        <div className="tp-cluster tp-right" key="menu">
          <Tap game={game} code="Enter" icon="play" label="Play" className="tp-play">
            <span>Play</span>
          </Tap>
        </div>
      )}

      {show && (kind === 'play' || kind === 'reel') && (
        <div className="tp-cluster tp-right" key="play">
          <Tap game={game} code="KeyV" icon="brush" label="Paint" className={`tp-brush ${v.canPaint && !v.locked ? '' : 'is-quiet'}`} hint="paint" off={kind === 'reel' || !v.canPaint} />
          {v.hasPower && (
            <Tap
              game={game}
              code="KeyF"
              icon="power"
              label={v.powerReady ? 'Superpower' : 'Superpower, charging'}
              className={`tp-power ${v.powerReady ? '' : 'is-charging'}`}
              hint="superpower"
              off={kind === 'reel' || !v.powerReady || v.locked}
              style={{ '--charge': `${Math.min(1, v.powerCharge ?? 0) * 360}deg` }}
            />
          )}
          {/* ArrowUp is both jump and "up", so the same button also walks in through the hut door */}
          <Hold game={game} code="ArrowUp" icon="jump" label="Jump" className="tp-jump" hint="jump" off={kind === 'reel' || v.locked} />
        </div>
      )}

      {show && kind === 'paint' && palette && (
        <div className="tp-cluster tp-right tp-paint" key="paint">
          <Pots game={game} palette={palette} />
          {v.pen && <PenButton game={game} pen={v.pen} />}
          <Tap game={game} code="Escape" icon="done" label="Done painting" className="tp-done" hint="done" />
        </div>
      )}
    </div>
  )
}
