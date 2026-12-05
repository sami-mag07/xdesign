// Touch screens: the game is played with fast taps, and Safari reads two quick taps as "double-tap
// to zoom" (and two fingers as a pinch), zooming the page into the button that was tapped. While
// the game runs, page zoom is switched off; the buttons work on pointer events, so they still see
// every tap.
export function blockPageZoom() {
  const meta = document.querySelector('meta[name="viewport"]')
  const before = meta?.getAttribute('content')
  meta?.setAttribute(
    'content',
    'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover',
  )
  let lastEnd = 0
  const quickSecondTap = (e) => {
    const now = e.timeStamp
    if (now - lastEnd < 450) e.preventDefault()
    lastEnd = now
  }
  const twoFingers = (e) => {
    if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault()
  }
  const stop = (e) => e.preventDefault()
  const opts = { passive: false }
  document.addEventListener('touchend', quickSecondTap, opts)
  document.addEventListener('touchmove', twoFingers, opts)
  document.addEventListener('gesturestart', stop, opts)
  document.addEventListener('gesturechange', stop, opts)
  document.addEventListener('dblclick', stop, opts)
  return () => {
    if (before) meta?.setAttribute('content', before)
    document.removeEventListener('touchend', quickSecondTap, opts)
    document.removeEventListener('touchmove', twoFingers, opts)
    document.removeEventListener('gesturestart', stop, opts)
    document.removeEventListener('gesturechange', stop, opts)
    document.removeEventListener('dblclick', stop, opts)
  }
}
