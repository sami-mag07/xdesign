# xdesign

A 90s kid's bedroom in the browser, built with React and three.js. Press Play and the camera walks past the posters, sits down at the CRT and the show starts on the TV.

The five posters on the wall and the small box next to the TV are placeholders. Put your own images on them.

## Run it

```sh
npm install
npm run dev
```

Open `http://localhost:5173/` for the bedroom. `http://localhost:5173/?debug` shows the TV remote panel with channels, the show rundown and a button that highlights the posters.

## Swap a poster

The poster images live inside the room model, `public/models/retro_bedroom.glb`. The script writes a new image into the model. It needs Python with Pillow.

```sh
python3 tools/room_posters.py Poster1=my-image.jpg
python3 tools/room_posters.py Poster2=a.png Poster3=b.png
```

Images are cropped to the poster format of 880 by 1184 pixels, so portrait images at a ratio of about 3 to 4 work best.

| Name | Where |
|---|---|
| `Poster1` | left wall, the large one in the middle |
| `Poster2` | left wall, in the corner |
| `Poster3` | back wall, first from the left |
| `Poster4` | back wall, second from the left |
| `Poster5` | back wall, third from the left |
| `PosterDragonBig`, `PosterDragonSmall`, `PosterHeroes`, `PosterRocket`, `PosterSpaces` | the decoration posters |

`Poster1` to `Poster5` are the ones that light up when the show starts. The order is set in `HIGHLIGHT_POSTERS` in `src/Room.jsx`.

Running the script without arguments puts the numbered placeholders back on `Poster1` to `Poster5`.

## Put your own video on the TV

1. Drop an mp4 into `public/news/`.
2. Add an entry to `src/labs/news.json` with `video` set to `/news/<file>.mp4`, plus `question`, `topic`, `mood`, `accent`, `intro`, `outro` and the captions in `chapters`, each with `start` in seconds and `text`.
3. Set `narrated` to `true` if the sound should come from the video.

The presenter's lines before and after the video are mp3 files in `public/voices/olive/`, mapped in `src/labs/olive-voice.json`.

## The game on the TV

The TV can run a game instead of the show. The game draws on a canvas of 640 by 486 pixels, the size of the tube.

- `http://localhost:5173/tv.html` is the TV emulator: only the screen, with the same scanlines and glass as in the room, and a switch to turn the CRT look off. It reloads the game when a file under `src/game/` changes.
- `http://localhost:5173/?channel=game` shows the same game on the TV in the room. With `?debug` the Game channel is key 5.

The contract is one function in `src/game/index.js`: `mountGame(container)` puts the canvas into the container, starts the loop and returns `{ destroy }`. `SCREEN` holds the canvas size. The emulator and the room both call it and know nothing else about the game. Input is keyboard only, the screen in the room takes no pointer events.

The character and the world are our own. Other games are a reference for pacing and mechanics, not a source for characters, art or levels.

### The level

One level, two minutes, because the pitch is two minutes long.

1. Intro, about 10 seconds: the world is in colour, a villain pulls the colour out of it, everything turns grey.
2. Play, about 100 seconds: the figure hops through the grey world and paints it again. Where it hops, colour comes back in a trail. Three paint pots sit behind small push puzzles, each one floods its part of the world with colour.
3. End, about 10 seconds: the third pot brings the whole world back, the villain leaves.

The feel is a calm puzzle platformer: hop, push and pull objects to build a way, no enemies to fight, no timer on screen, no way to die. Falling puts the figure back on the last safe ground.

### How the three parts fit

World units are pixels, y points down, the viewport is 640 by 486, the level is about 4200 wide. The grid for level data is 32.

The engine owns one state object and hands it to the others every frame:

```js
state = {
  time,
  phase,
  phaseTime,
  finished,
  player: { x, y, w, h, vx, vy, onGround, facing, squash, pushing, grabbing },
  bodies: [{ id, kind, x, y, w, h }],
  pots: [{ id, x, y, done }],
  villain: { x, y, visible },
  camera: { x, y },
  color,
  events: [{ type, x, y, r, id }],
}
```

All `x` and `y` are top-left corners. The player is 24 by 30, a pot is a 32 by 32 touch box.

`phase` is `intro`, `play` or `end`. The end phase starts when every pot is done, `finished` turns true after its 10 seconds, the figure can keep hopping in it. `color` goes from 0 to 1 and is the share of the world that is painted.

`squash` is 1 at rest, down to 0.55 when squashed, up to 1.4 when stretched. Draw the height times `squash` and the width divided by it, anchored at the feet.

`events` holds what happened in this frame, the engine empties it at the start of the next update:

| Event | Fields |
|---|---|
| `paint` | `x`, `y` at the feet, `r` |
| `pot` | `id`, `x`, `y`, `r` |
| `hop` | `x`, `y`, `r` is 1 for a hop and 2 for a jump |
| `land` | `x`, `y`, `r` from 0.2 to 1 as impact, with `id` when a body landed |
| `push` | `id`, `x`, `y`, at most every 0.3 seconds while a body moves |
| `drain` | `x`, `y` at the villain, `r` is the duration in seconds |
| `respawn` | `x`, `y` after a fall |

Movement, for level design, measured by `node src/game/engine/check.js`: a hop is 13 high, 3.2 a second, 126 pixels a second. A jump is 83 high (33 on a tap) and 123 wide. Pushing averages 58 and pulling 53 pixels a second. Ledges of 64 and gaps of 96 are reachable, ledges of 96 and more need a crate. A pit with a floor is at most 64 deep, a gap that must not be jumped is 160 or wider. The numbers sit in `TUNING` in the engine.

A body with `returns: true` goes back to where it started once it has rested for 2 seconds with its centre inside one of the level's `lost` rectangles, `lost: [{ x, y, w, h }]`. Resting means it stands on something, did not move and is not held. It waits as long as its start position is taken or the figure stands on it. The engine sends `return` with `id`, `x`, `y` at the start position. That keeps the stack puzzle solvable when the small crate ends up on the ground.

The level's `intro` is `{ duration, villainPath: [{ t, x, y }], drainAt, drainDuration, cameraPath }`, an optional `outro` is `{ duration, villainPath }`. Bodies take an optional `mass` and `pushable`. The engine does not read `zones`, they are for the renderer.

Keys: arrows or A and D, jump on Space, Up or W, grab on Shift or X.

`tv.html?look` shows the art look test instead of the game, `tv.html?testlevel` runs the engine's small test level.

| Module | Exports |
|---|---|
| `src/game/engine/index.js` | `createEngine({ level })` returning `{ state, update(dt, input) }`, `input` is `{ left, right, jump, grab }` |
| `src/game/level/index.js` | `level` with `width`, `height`, `spawn`, `solids`, `bodies`, `pots`, `zones`, `intro` |
| `src/game/art/index.js` | `createRenderer({ level })` returning `{ draw(ctx, state) }`, it keeps the paint mask itself and fills it from the `paint` and `pot` events |
| `src/game/ui/index.js` | `drawHud(ctx, state)` |
| `src/game/sound/index.js` | `createSound()` returning `{ handle(events), setMuted(muted) }` |

Folders, one owner each:

| Folder | Owner | What goes in |
|---|---|---|
| `src/game/engine/` | engine | loop, input, physics, collisions, camera, level format |
| `src/game/art/` | art | character, world, backgrounds, animation, everything that is drawn |
| `src/game/level/`, `src/game/ui/`, `src/game/sound/` | level | the level layout and its puzzles, HUD, sound |
| `src/game/index.js`, `tv.html`, `src/tv.js`, `src/App.jsx` | orchestrator | the contract, the emulator, the room |

## Where things are

| File | What it does |
|---|---|
| `src/App.jsx` | the page, the Play flow, the poster highlight timing |
| `src/Room.jsx` | loads the model, the TV screen, the poster glow |
| `src/CameraRig.jsx` | the camera shots |
| `src/labs/show.jsx` | the show that runs on the TV |
| `src/crtMaterial.js` | the CRT look of the screen |

## Credits

The room, the app and the show come from [Little Big Questions](https://github.com/victordiaz/little-big-questions) by Victor Diaz and team. This repo is a trimmed copy of its `room-viewer` folder. The sponsor and team posters and the mini PC were replaced with placeholders, the experiment pages and the news pipeline were left out. The original repo has no license file, so ask the authors before you reuse their work beyond trying it out.
