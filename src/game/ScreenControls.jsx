import { useEffect, useRef, useState } from 'react'
import TouchPad from './TouchPad.jsx'
import { SCREEN } from './index.js'
import { blockPageZoom } from '../noZoom.js'

// The iPad app's touch layer. The TV picture is HTML placed in 3D on the set (CSS3DRenderer), and
// taps on it are not reliably hit-tested, so while the game is played full screen this flat layer
// is laid exactly over the picture's on-screen box, following it every frame. It carries the glass
// buttons (TouchPad, laid out in the picture's own 640 px page units and scaled to fit) and,
// underneath them, a surface that hands the finger to the game for painting and drawing.
export default function ScreenControls({ game, feedEl, active, onHome }) {
  const layer = useRef()
  const [box, setBox] = useState(null)

  // the iPad in a browser: no double-tap zoom while playing (the app's web view never zooms)
  useEffect(() => (active ? blockPageZoom() : undefined), [active])

  useEffect(() => {
    if (!active || !feedEl) return
    let frame
    let last = ''
    const follow = () => {
      const r = feedEl.getBoundingClientRect()
      const key = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`
      if (key !== last) {
        last = key
        setBox({ left: r.left, top: r.top, width: r.width, height: r.height })
      }
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [active, feedEl])

  if (!active || !box || !game) return null

  const finger = (kind) => (e) => {
    const r = layer.current.getBoundingClientRect()
    game.pointer(kind, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }
  const scale = box.width / SCREEN.width

  return (
    <div
      ref={layer}
      className="screen-controls"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
    >
      <div
        className="screen-surface"
        onPointerDown={(e) => {
          e.preventDefault()
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            /* no capture for this pointer */
          }
          finger('down')(e)
        }}
        onPointerMove={finger('move')}
        onPointerUp={finger('up')}
        onPointerCancel={finger('up')}
      />
      <div className="screen-page" style={{ width: SCREEN.width, height: box.height / scale, transform: `scale(${scale})` }}>
        <TouchPad game={game} visible onHome={onHome} />
      </div>
    </div>
  )
}
