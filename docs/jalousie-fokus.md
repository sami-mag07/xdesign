# Fokus-Moment: Jalousie runter beim Start des Spiels

Wenn der Player auf Play drückt und die Kamera zum TV fährt, geht die Jalousie runter
und das Raumlicht dimmt — der TV wird zur einzigen Lichtquelle (Heimkino-Moment).

Die Lamellen im GLB heißen `BlindSlat00` … `BlindSlat13` und sind aktuell oben
unter `BlindHead` gestapelt (Jalousie offen). `BlindBar` ist die Unterleiste.

## Einbau (z. B. in `App.jsx` beim Play-Flow)

```js
import * as THREE from 'three'

// einmalig nach dem GLB-Load vorbereiten:
function collectBlinds(scene) {
  const head = scene.getObjectByName('BlindHead')
  const bar = scene.getObjectByName('BlindBar')
  const slats = []
  for (let i = 0; i < 14; i++) {
    const s = scene.getObjectByName(`BlindSlat${String(i).padStart(2, '0')}`)
    if (s) slats.push(s)
  }
  const topZ = head.position.z - 0.012
  // Zielpositionen "geschlossen": gleichmäßig übers Fenster verteilt (~0.95 m hoch)
  const closed = slats.map((s, i) => topZ - (i + 1) * 0.065)
  const open = slats.map((s) => s.position.z)
  return { slats, bar, open, closed, barOpen: bar?.position.z, barClosed: topZ - 15 * 0.065 }
}

// im Play-Flow aufrufen; dauer in Sekunden, lights = [Lichter, die dimmen sollen]
function lowerBlinds(blinds, lights, duration = 2) {
  const start = performance.now()
  const dim = lights.map((l) => l.intensity)
  function tick(now) {
    const t = Math.min((now - start) / (duration * 1000), 1)
    const e = t * t * (3 - 2 * t) // smoothstep
    blinds.slats.forEach((s, i) => {
      s.position.z = THREE.MathUtils.lerp(blinds.open[i], blinds.closed[i], e)
    })
    if (blinds.bar) blinds.bar.position.z = THREE.MathUtils.lerp(blinds.barOpen, blinds.barClosed, e)
    lights.forEach((l, i) => { l.intensity = THREE.MathUtils.lerp(dim[i], dim[i] * 0.15, e) })
    if (t < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
```

Timing-Vorschlag: `lowerBlinds` starten, wenn die Kamerafahrt zum TV beginnt;
Dauer = Kamerafahrt-Dauer. Das TV-Licht und die Lavalampe NICHT in `lights`
aufnehmen — die bleiben an und tragen die Stimmung.

Bonus fürs Sounddesign: leises Lamellen-Klackern (ElevenLabs SFX) macht den Moment.
