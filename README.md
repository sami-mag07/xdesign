# Imaginate (xdesign)

### ▶ Play it in your browser: **https://malek1414.github.io/imaginate/**

<img src="docs/imaginate-qr.png" alt="QR code to https://malek1414.github.io/imaginate/" width="200" align="right" />

Scan to play on your phone. Laptops, iPads and phones: phones go straight into the game (turn the phone sideways), iPads and laptops get the 3D bedroom. On an iPad or iPhone: Share › Add to Home Screen to play full screen. The version before it: https://malek1414.github.io/imaginate/v1/

The owl took the colours. Paint them back: draw a crane, ramps and bridges, and play it on the TV in a 3D bedroom. Five levels and five sponsor figures with superpowers (Lovable, Figma, Superchat, Langdock, ElevenLabs). Made at the XDesign Hackathon, Berlin 2026, by team u.create.

The playable version is built from branch [`ipad/touch-room`](https://github.com/sami-mag07/xdesign/tree/ipad/touch-room) (tag `colour-energy-v2`, PR #3). How to host it yourself: [`docs/HOSTING.md`](https://github.com/sami-mag07/xdesign/blob/ipad/touch-room/docs/HOSTING.md).

---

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

The contract is one function in `src/game/index.js`: `mountGame(container)` puts the canvas into the container, starts the loop and returns `{ destroy }`. It takes optional `{ levels, character, menu }`: a list of levels to play instead of the built-in ones, a character id, and `menu: false` to skip the menu. That is how a level editor play-tests a level. `SCREEN` holds the canvas size. The emulator and the room both call it and know nothing else about the game. Input is keyboard only, the screen in the room takes no pointer events.

The character and the world are our own. Other games are a reference for pacing and mechanics, not a source for characters, art or levels.

### The story

Everything on screen is in English. The world is a meadow in a forest, by day. The villain is an owl of our own design with a vacuum cleaner without a brand.

The story runs over two levels. The full plan with open questions is in `docs/LEVEL_PLAN.md`.

| Level | Beat | What happens |
|---|---|---|
| Menu | | Dark blue screen, the title in arcade lettering, text only. Left and right pick a character, Enter starts. |
| 1 The Grey Forest | `meadow` | The meadow is full of bright flowers. The owl swoops in, a bubble, the vacuum pulls every colour out. The owl stays and watches. |
| | `sad` | The figure turns sad, the camera moves in on it, bubble "I don't know what to do...", the camera moves out. The brush and the V sign appear. |
| | `energy` | Bubble "Out of energy. Paint the flowers." V opens creative mode. The player paints the grey flowers freely, they keep the strokes. The owl grows uneasy with every flower and flies off once all are painted. |
| | `planks` | The owl comes back and throws planks across the path. The player draws a crane, the crane appears and lifts them away. |
| | `run` | A jump and run to the right with a gap crossed on movable clouds. Day turns slowly into night with the distance: sky and light shift, stars and fireflies come out. |
| | `hut` | At night a wooden hut. Up at the door, the figure walks in, the screen fades, it sleeps. Level 1 is done. |
| 2 The Owl's Tree | `morning` | Morning, the figure comes out of the hut. The world is still grey. |
| | `climb` | A jump and run upwards into a big tree, branches as platforms. The owl sits at the top. |
| | `owl` | The figure reaches the owl. Working version: the owl is grey and sad itself, the player paints it a flower as a gift, the owl softens, drops the bucket and flies off. |
| | `colour` | The figure grabs the colour. It shoots up into the sky and bursts, colour rains back over the whole world, animals dance. End of the demo. |

For the two-minute pitch Level 1 comes first. Level 2 follows once Level 1 plays from start to end.

Creative mode is a focus mode: the world dims a little, everything that can be moved or painted lights up, a cursor appears. Arrow keys or the mouse move the cursor, Space or a click grabs, drops and paints. V leaves it again. While it is open the figure stands still.

There is no trail of colour from hopping any more. Colour comes back by painting in creative mode and, at the end, from the bucket.

The crane is staged: any drawing with enough strokes inside the drawing area turns into the crane. A real model that looks at the drawing can replace that check later behind a server route.

### How the three parts fit

World units are pixels, y points down, the viewport is 640 by 486, the level is about 4200 wide. The grid for level data is 32.

The engine owns one state object and hands it to the others every frame:

```js
state = {
  time,
  level,
  night,
  beat,
  beatTime,
  finished,
  mode,
  player: { x, y, w, h, vx, vy, onGround, facing, squash, pushing, grabbing, mood, character },
  owl: { x, y, visible, mood, vacuum },
  bodies: [{ id, kind, x, y, w, h, movable, held }],
  flowers: [{ id, x, y, painted }],
  bucket: { x, y, visible },
  cursor: { x, y, visible, holding },
  energy,
  bubble: { who, text },
  sign: { x, y, key, visible },
  drawing: { active, x, y, w, h, strokes },
  camera: { x, y, zoom, shake },
  color,
  events: [{ type, x, y, r, id }],
}
```

`beat` is one of the ids in the table above or `done`, `beatTime` counts seconds inside it. `level` is 0 or 1. `night` goes from 0 by day to 1 at night and follows the figure's x between two positions the level names. `mode` is `play` or `creative`. `mood` is `happy`, `neutral`, `sad` for the figure and `smug`, `angry`, `scared` for the owl. `energy` and `color` go from 0 to 1. `bubble` is null when nobody speaks, `who` is `owl`, `player` or `hint`. Body kinds: `crate`, `plank`, `cloud`, `crane`.

`input` is `{ left, right, up, down, jump, grab, creative, action, pointer: { x, y, down } }`. `creative` is the V key, `action` is Space inside creative mode, `pointer` is in screen pixels and null without a mouse.

All `x` and `y` are top-left corners. The player is 24 by 30.

`squash` is 1 at rest, down to 0.55 when squashed, up to 1.4 when stretched. Draw the height times `squash` and the width divided by it, anchored at the feet.

`events` holds what happened in this frame, the engine empties it at the start of the next update:

| Event | Fields |
|---|---|
| `paint` | `id` of the flower, `x`, `y` |
| `drain` | `x`, `y` at the owl, `r` is the duration in seconds |
| `flood` | `x`, `y` at the bucket, the whole world turns to colour |
| `mode` | `id` is `creative` or `play` |
| `grab`, `drop` | `id`, `x`, `y` in creative mode |
| `throw` | `id` of a plank, `x`, `y` |
| `crane` | `x`, `y` when the drawing turns into the crane |
| `bubble` | `id` is who speaks |
| `hop` | `x`, `y`, `r` is 1 for a hop and 2 for a jump |
| `land` | `x`, `y`, `r` from 0.2 to 1 as impact, with `id` when a body landed |
| `push` | `id`, `x`, `y`, at most every 0.3 seconds while a body moves |
| `respawn` | `x`, `y` after a fall |

Movement, for level design, measured by `node src/game/engine/check.js`: a hop is 13 high, 3.2 a second, 126 pixels a second. A jump is 83 high (33 on a tap) and 123 wide. Pushing averages 58 and pulling 53 pixels a second. Ledges of 64 and gaps of 96 are reachable, ledges of 96 and more need a crate. A pit with a floor is at most 64 deep, a gap that must not be jumped is 160 or wider. The numbers sit in `TUNING` in the engine.

A body with `returns: true` goes back to where it started once it has rested for 2 seconds with its centre inside one of the level's `lost` rectangles, `lost: [{ x, y, w, h }]`. Resting means it stands on something, did not move and is not held. It waits as long as its start position is taken or the figure stands on it. The engine sends `return` with `id`, `x`, `y` at the start position. That keeps the stack puzzle solvable when the small crate ends up on the ground.

The level holds the world and the story as data: `width`, `height`, `spawn`, `solids`, `bodies`, `flowers`, `bucket`, `tree`, `lost` and `beats`. The texts of all bubbles live in the level.

`beats` is a list of `{ id, at, until, script, done }`. `script` is a list of steps `{ t, ... }` with `t` counted from the start of the entry. A step can set `owl { path, mood, vacuum }`, `bubble { who, text, for }`, `camera { x, y, zoom, for }`, `drain { for }`, `flood { for }`, `shake { for, strength }`, `dark { to, for }`, `throw { ids, from }`, `sign { x, y, key }`, `palette`, `bucket`, `mood`, `lock`, `creative`, `gate` and `drawing { x, y, w, h }`. What a step sets stays until it is changed, only the bubble is cleared with each new entry. Without `done` the entry ends by the clock, otherwise by `{ energy: 1 }`, `{ clear: rect }`, `{ reach: x }` or `{ bucket: true }`.

More state than listed above: `locked` while the script blocks walking, `palette.visible`, `dark` from 0 to 1, `cursor.blocked` when the held body cannot be dropped there. The owl is a box of 64 by 72, a flower of 32 by 32, the cursor is in world pixels.

The camera's `x` and `y` are the top-left corner of the visible world, which is 640 divided by `zoom` wide and 486 divided by `zoom` high. Draw with `scale(zoom)`, then `translate(-x, -y)`. `shake` is a strength in pixels, the renderer jitters by it.

In creative mode the arrow keys move the cursor at 260 pixels a second, a moving mouse takes it over. Space or a click grabs a movable body, the next press drops it, dragging works too. A drop snaps to a grid of 8 and moves to the nearest free spot, or is refused. Clouds do not fall and carry the figure from above, planks fall and block the way.

The crane: strokes are collected inside the drawing area. Once they add up to 400 pixels the engine asks `recognize(strokes)`, passed as `createEngine({ level, character, recognize })`. It may return a label or a promise of one, only `crane` calls the crane. Without it every drawing counts as a crane. The crane arrives, lifts every plank out over 2.5 seconds and leaves.

Camera: in play the view is zoomed to 1.12 and follows the figure with a soft look-ahead. A script step `camera { zoom }` without `x` and `y` keeps following, `camera { zoom: 1 }` is the overview for a puzzle, `camera { look: { x, y }, for, zoom }` pans to a spot, stays and returns by itself. No camera move is faster than 4.5 pixels a frame on screen. `camera.mode` is `follow`, `script`, `return`, `enter` or `creative`. Shake comes from the engine as `camera.shakeX` and `camera.shakeY`, already clamped inside the world: a hard landing, a plank hitting the ground, the crane setting down, the owl's vacuum, the burst. While something is painted or drawn the camera stands still. `node src/game/engine/cameraCheck.js` plays both levels and counts jumps, zoom steps, frames outside the world and frames that move while painting.

Holding Escape fast-forwards a locked scene without a goal, never a puzzle.

Painting: a flower carries `progress` from 0 to 1 and `strokes: [{ color, points }]` with points relative to its top-left corner. The brush reaches about 11 pixels, a flower counts as painted at 50 percent coverage, one stroke through the flower is enough. The renderer fills the rest once `painted` is true.

Creative mode camera: on entering, the view frames the figure and the nearest thing to paint or move, zoom at most 1.3, and then stands still. It only pans while the cursor is in the outer 15 percent of the screen. With a mouse the cursor is exactly under the pointer. V or Escape always leave at once.

The crane body has `color`, the palette colour most of the drawing was made in, and `hookX`, `hookY`. Every body has `angle` in radians. From the `crane` event the crane arrives, the hook lowers, jerks, and swings the planks out in an arc with a damped pendulum, 2.9 seconds in total.

Drawing things into the world: a script step `drawing { x, y, w, h, becomes: 'cloud', max: 3 }` turns every stroke of at least 160 pixels into a cloud the size of the stroke, in the colour it was drawn in, movable like any cloud. Beyond `max` the oldest one goes. `becomes: 'plank'` gives a falling plank.

The crane builds itself from the drawing over 1.4 seconds (`crane.build`), lowers the hook, carries the planks along an arc and lays them down as a pile at `level.plankRest`. Planks and crane stay as scenery with `background: true` and `done: true`.

The cursor carries `kind`: `grip` while holding, `hand` over something movable, `brush` over something to paint or inside a drawing area, otherwise `pointer`. A drawing step for the crane can name `rest { x, y }` for its pile, and a crane only takes planks within 240 pixels of its drawing area, so two crane spots keep their own logs.

A level can hold `buds: [{ id, x, y, branch: { x, y, w } }]`. A bud is painted like a flower, then its branch grows out and becomes a one-way platform. In an entry with `done { paintOwl: true }` the owl itself is painted, three strokes, with `owl.progress` and `owl.painted`.

More level fields: `palette`, `night { from, to }`, `door { x, y, w, h }`, `perch`, solids with `oneWay: true`. More script steps: `next`, `visible`, `hint`, `creative` as true, false or `{ zoom }`, `rise { for }`, `burst { x, y }`, and `done` also takes `{ enter: true }` and `{ gift: true }`. More events: `color`, `stroke`, `enter`, `level`, `gift`, `rise`, `burst`.

Four figures are playable: Lovabelle calls the crane with half the drawing, Fig paints twice as wide, Schnatti has a double jump (141 high, 200 wide instead of 83 and 120), Dock pushes twice as fast and is the only one who can shove planks.

Characters are listed in `src/game/characters.js`: `{ id, name, ability, tuning }`, optionally with `image`, `color` and `face { x, y, size }`. A character with `image` takes its body from a file you provide, `public/characters/<id>.svg` or `.png`, drawn unchanged. The game adds two dot eyes and a mouth at `face` and the same squash and stretch as the main figure. Without the file a plain shape in `color` stands in. The engine applies `tuning` on top of its own numbers, the renderer draws the figure by `id`.

Keys: arrows or A and D, jump on Space, Up or W, grab on Shift or X, creative mode on V. In the menu left, right and Enter.

`tv.html?look` shows the art look test instead of the game, `tv.html?testlevel` runs the engine's small test level. `tv.html?level=2` starts in the second level, `?nomenu` skips the menu, `?character=fig` picks a figure, `?still` switches the power-on animation off for screenshots.

| Module | Exports |
|---|---|
| `src/game/engine/index.js` | `createEngine({ levels, character, recognize })` returning `{ state, update(dt, input) }`, it switches levels itself |
| `src/game/level/index.js` | `levels`, a list of two levels, see below |
| `src/game/art/index.js` | `createRenderer({ level })` returning `{ draw(ctx, state) }` and `drawCharacter(ctx, id, x, y, scale, mood)` for the menu |
| `src/game/ui/index.js` | `drawHud(ctx, state)` with energy, bubbles, sign and palette, and `drawMenu(ctx, menu)` with `menu` as `{ characters, index, time }` |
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
