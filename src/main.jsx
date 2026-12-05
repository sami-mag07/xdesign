import { Component, StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

const App = lazy(() => import('./App.jsx'))
const PhonePlay = lazy(() => import('./PhonePlay.jsx'))

// Phones get the game straight away, full screen in landscape: the 3D room needs more graphics
// memory than a phone browser allows. Tablets and laptops get the room. ?play forces the phone
// version, ?room forces the room.
const PARAMS = new URLSearchParams(window.location.search)
const shortSide = Math.min(window.screen?.width ?? 1e4, window.screen?.height ?? 1e4)
const PHONE =
  PARAMS.has('play') ||
  (!PARAMS.has('room') && window.matchMedia?.('(pointer: coarse)').matches && shortSide < 600)

// if the room fails to start (no WebGL, out of memory), play the game without it
class RoomOrGame extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <PhonePlay /> : this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={null}>
      {PHONE ? (
        <PhonePlay />
      ) : (
        <RoomOrGame>
          <App />
        </RoomOrGame>
      )}
    </Suspense>
  </StrictMode>,
)

// a room that is still loading after 20 s: offer the game without it
setTimeout(() => {
  const boot = document.getElementById('boot')
  if (!boot || boot.classList.contains('done') || boot.querySelector('.boot-skip')) return
  const a = document.createElement('a')
  a.className = 'boot-skip'
  a.href = '?play'
  a.textContent = 'Taking long? Play without the room'
  Object.assign(a.style, {
    position: 'absolute', left: '50%', bottom: '12%', transform: 'translateX(-50%)', color: '#fff4dc',
    font: '600 15px system-ui, sans-serif', padding: '12px 18px', borderRadius: '14px',
    border: '1px solid rgba(255,248,232,0.35)', textDecoration: 'none', zIndex: 10,
  })
  boot.appendChild(a)
}, 20000)
