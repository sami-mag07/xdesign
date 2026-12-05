import { mkdir, readFile, writeFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const out = path.join(root, 'public', 'voices', 'game')

async function env() {
  const text = await readFile(path.join(root, '.env'), 'utf8').catch(() => '')
  const values = { ...process.env }
  for (const line of text.split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m && m[2]) values[m[1]] = m[2].trim()
  }
  return values
}

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)

async function lines() {
  const { levels } = await import(path.join(root, 'src/game/level/index.js'))
  const found = new Map()
  for (const level of levels) {
    for (const beat of level.beats ?? []) {
      for (const step of beat.script ?? []) {
        for (const b of [step.bubble, step.idle?.bubble]) {
          if (!b || !b.text || b.who === 'hint' || /^z+$/i.test(b.text)) continue
          found.set(`${b.who}:${b.text}`, { who: b.who, text: b.text, file: `${b.who}-${slug(b.text)}.mp3` })
        }
      }
    }
  }
  return [...found.values()]
}

const WHO = {
  owl: { key: 'ELEVENLABS_API_KEY_OWL', voice: 'ELEVENLABS_VOICE_OWL' },
  player: { key: 'ELEVENLABS_API_KEY_FIGURE', voice: 'ELEVENLABS_VOICE_FIGURE' },
}

const vars = await env()
const dry = process.argv.includes('--dry')
const force = process.argv.includes('--force')
const all = await lines()
await mkdir(out, { recursive: true })
const manifest = {}

for (const line of all) {
  const who = WHO[line.who]
  const key = vars[who.key] || vars.ELEVENLABS_API_KEY_OWL
  const voice = vars[who.voice]
  const target = path.join(out, line.file)
  const exists = await access(target).then(() => true, () => false)
  if (exists) manifest[`${line.who}:${line.text}`] = `/voices/game/${line.file}`
  if (dry || (exists && !force)) {
    console.log(`${exists ? 'have' : 'todo'}  ${line.who}: ${line.text}`)
    continue
  }
  if (!key || !voice) {
    console.log(`skip  ${line.who}: ${line.text} (set ${who.key} and ${who.voice} in .env)`)
    continue
  }
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text: line.text, model_id: 'eleven_multilingual_v2' }),
  })
  if (!res.ok) {
    console.log(`fail  ${line.who}: ${line.text} (${res.status} ${(await res.text()).slice(0, 160)})`)
    continue
  }
  await writeFile(target, Buffer.from(await res.arrayBuffer()))
  manifest[`${line.who}:${line.text}`] = `/voices/game/${line.file}`
  console.log(`made  ${line.who}: ${line.text}`)
}

await writeFile(path.join(root, 'src/game/sound/voices.json'), JSON.stringify(manifest, null, 2) + '\n')
