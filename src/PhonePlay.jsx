import { useEffect, useRef, useState } from 'react'
import GameFeed from './game/GameFeed.jsx'
import TouchPad from './game/TouchPad.jsx'
import { SCREEN } from './game/index.js'
import { hideBoot } from './boot.js'
import { blockPageZoom } from './noZoom.js'
import './game/touch.css'
import './phone.css'

// The phone version: no 3D room (too heavy for a phone's memory), straight into the game, full
// screen in landscape. The picture keeps its 640 x 486 shape in the middle; the glass buttons sit
// on a layer over the whole screen, so they land under the thumbs at the sides. Portrait shows a
// "turn your phone" card. Also the fallback when the room can't load (?play forces it anywhere).
const PARAMS = new URLSearchParams(window.location.search)
const START = Math.max(0, Math.min(4, Number(PARAMS.get('level') ?? 1) - 1)) || 0

export default function PhonePlay() {
  const safe = useRef()
  const [game, setGame] = useState(null)
  const [box, setBox] = useState(null)
  const [round, setRound] = useState(0)

  useEffect(() => blockPageZoom(), [])

  useEffect(() => {
    hideBoot()
    document.documentElement.classList.add('is-phone')
    let frame
    let last = ''
    const follow = () => {
      const r = safe.current?.getBoundingClientRect()
      if (r) {
        const key = `${r.left},${r.top},${r.width},${r.height}`
        if (key !== last) {
          last = key
          setBox({ left: r.left, top: r.top, width: r.width, height: r.height })
        }
      }
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [])

  // Android: the first touch asks for full screen (iPhone Safari has no full screen for pages;
  // Add to Home Screen gives it there)
  useEffect(() => {
    const go = () => {
      const el = document.documentElement
      if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
      screen.orientation?.lock?.('landscape').catch(() => {})
    }
    window.addEventListener('pointerup', go, { once: true })
    return () => window.removeEventListener('pointerup', go)
  }, [])

  // the picture: as large as fits, in its own shape
  const fit = box && Math.min(box.width / SCREEN.width, box.height / SCREEN.height)
  const pic = box && {
    width: SCREEN.width * fit,
    height: SCREEN.height * fit,
    left: box.left + (box.width - SCREEN.width * fit) / 2,
    top: box.top + (box.height - SCREEN.height * fit) / 2,
  }
  // the buttons: page units like on the TV, scaled so they are thumb sized on a small screen
  const scale = box && Math.max(0.82, Math.min(1.5, box.height / 420))

  const finger = (kind) => (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    game?.pointer(kind, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
  }

  return (
    <div className="phone">
      <div className="phone-safe" ref={safe} />
      {pic && (
        <div className="phone-picture" style={pic}>
          <GameFeed key={round} touch onGame={setGame} startLevel={START} pathMode="ability" />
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
        </div>
      )}
      {box && game && (
        <div
          className="screen-page phone-page"
          style={{ left: box.left, top: box.top, width: box.width / scale, height: box.height / scale, transform: `scale(${scale})` }}
        >
          <TouchPad game={game} visible onHome={() => setRound((n) => n + 1)} />
        </div>
      )}
      <div className="phone-turn" role="status">
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <rect x="22" y="8" width="20" height="36" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M14 50 a20 20 0 0 0 32 4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <path d="M46 46 l0 8 l-8 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <strong>Turn your phone sideways</strong>
        <span>Imaginate plays in landscape.</span>
      </div>
    </div>
  )
}
