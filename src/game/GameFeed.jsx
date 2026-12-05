import { useEffect, useRef } from 'react'
import { mountGame } from './index.js'

// touch: the iPad app, see mountGame. onGame receives the mounted game (press, view) so the
// on-screen controls can drive it, and null when it goes away.
export default function GameFeed({ touch = false, onGame, startLevel = 0, pathMode }) {
  const ref = useRef()
  useEffect(() => {
    const game = mountGame(ref.current, { touch, startLevel, pathMode })
    onGame?.(game)
    return () => {
      onGame?.(null)
      game.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [touch, startLevel, pathMode])
  return <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
}
