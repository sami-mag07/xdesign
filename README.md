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
