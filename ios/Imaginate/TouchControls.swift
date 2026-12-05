// The on-screen controls now live in the web app itself (src/game/TouchPad.jsx, shown with ?app),
// so the native side only stops page gestures: no pinch zoom and no double-tap zoom.
enum TouchControls {
    static let script = #"""
(() => {
  document.addEventListener('gesturestart', (e) => e.preventDefault())
  document.addEventListener('dblclick', (e) => e.preventDefault())
})()
"""#
}
