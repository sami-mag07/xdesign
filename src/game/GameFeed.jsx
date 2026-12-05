import { useEffect, useRef } from 'react'
import { mountGame } from './index.js'

export default function GameFeed() {
  const ref = useRef()
  useEffect(() => {
    const game = mountGame(ref.current)
    return () => game.destroy()
  }, [])
  return <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
}
