# Easter Egg: Wecker mit echter Uhrzeit

Im Raum-Modell steht jetzt ein roter Retro-Wecker auf der Kommode (ersetzt die Platzhalter-Box 6).
Das Anzeige-Mesh heißt **`ClockDisplay`**. Der Code unten malt die echte aktuelle Uhrzeit
als rote Digitalziffern darauf — beim Pitch zeigt er also automatisch die Pitch-Zeit.

## Einbau in `src/Room.jsx`

Nach dem Laden des GLB (dort, wo `scene` / `nodes` verfügbar sind):

```jsx
import { useEffect } from 'react'
import * as THREE from 'three'

function useLiveClock(scene) {
  useEffect(() => {
    const mesh = scene.getObjectByName('ClockDisplay')
    if (!mesh) return
    const canvas = document.createElement('canvas')
    canvas.width = 256; canvas.height = 96
    const ctx = canvas.getContext('2d')
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    mesh.material = new THREE.MeshBasicMaterial({ map: tex })

    const draw = () => {
      ctx.fillStyle = '#0a0a0c'
      ctx.fillRect(0, 0, 256, 96)
      const now = new Date()
      const hh = String(now.getHours()).padStart(2, '0')
      const mm = String(now.getMinutes()).padStart(2, '0')
      const blink = now.getSeconds() % 2 === 0 ? ':' : ' '
      ctx.font = 'bold 64px "Courier New", monospace'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.shadowColor = '#ff2a1a'; ctx.shadowBlur = 18
      ctx.fillStyle = '#ff3b2a'
      ctx.fillText(`${hh}${blink}${mm}`, 128, 50)
      tex.needsUpdate = true
    }
    draw()
    const id = setInterval(draw, 1000)
    return () => clearInterval(id)
  }, [scene])
}
```

Aufruf in der Room-Komponente: `useLiveClock(scene)`.

Hinweise:
- Falls die Ziffern gespiegelt/verdreht erscheinen: `tex.flipY = false` testen oder die
  Plane-UVs im GLB sind gedreht — dann `tex.rotation = Math.PI` und `tex.center.set(0.5, 0.5)`.
- Doppelpunkt blinkt im Sekundentakt (echter Radiowecker-Look).
- Pitch-Line fürs Q&A: „Die Uhr im Zimmer geht richtig — das Zimmer ist jetzt."
