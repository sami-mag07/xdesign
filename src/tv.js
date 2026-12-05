import './styles.css'
import { mountGame, SCREEN } from './game/index.js'

const set = document.querySelector('.tv-set')
const glass = document.getElementById('glass')
const picture = document.getElementById('picture')

if (new URLSearchParams(window.location.search).has('still')) document.querySelector('.tv-feed').classList.remove('on')

const fit = () => {
  const scale = Math.min((window.innerWidth - 40) / (SCREEN.width + 68), (window.innerHeight - 60) / (SCREEN.height + 96))
  set.style.transform = `scale(${Math.max(0.3, scale)})`
}
window.addEventListener('resize', fit)
fit()

document.getElementById('crt').addEventListener('change', (e) => {
  glass.style.display = e.target.checked ? '' : 'none'
  picture.style.filter = e.target.checked ? '' : 'none'
})

let game = mountGame(picture)
if (import.meta.hot) {
  import.meta.hot.accept('./game/index.js', (next) => {
    game.destroy()
    game = next.mountGame(picture)
  })
}
