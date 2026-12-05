# The iPad version (branch `ipad/touch-room`)

This branch is the game as it runs in the iPad app, built on `main` up to `9ac6e69` plus Gabriel's
room model from `e945e11`. It does **not** include Sammy's commits after `9ac6e69` (the crane that
builds from the drawing, Level 1 on the new building blocks, the new Level 2 finale). Those and
this branch touch the same files; the list below is what to carry over into the web version.

Build and install on an iPad: `ios/build.sh <device-udid>` (see the script's header).

## How the app runs

- `index.html?app` is the app mode (`APP` in `src/App.jsx`). It opens on the 3D room with a title
  card (Imaginate, a level picker 1 to 5, Play). Play seats the camera at the TV, the set switches
  on, then the camera pushes into the screen (shot `screen` in `src/CameraRig.jsx`, framed from
  `tvScreen` that `src/Room.jsx` fills in) and the game is played full screen by touch.
- The TV picture is CSS3D and is not reliably hit-tested, so `src/game/ScreenControls.jsx` lays a
  flat touch layer exactly over it every frame. It carries the glass buttons
  (`src/game/TouchPad.jsx`, `src/game/touch.css`) and hands the finger to the game with
  `game.pointer(kind, fx, fy)`.
- `mountGame(container, { touch, startLevel })` (`src/game/index.js`): `touch` switches the hints to
  touch wording and a brush on the sign (`setTouch` in `ui/index.js`); the returned game has
  `press(code, on)`, `pointer(...)` and `view()`. `?level=N` starts at level N.
- Touch details: a slide-to-steer walk pad, hit areas larger than the buttons, no text selection
  or long-press callout, and everything is let go when the app goes to the background.

## Game changes

- **Levels 3 to 5** (`src/game/level/brokenBridge.js`, `tallWall.js`, `owlsStorm.js`), after the
  two existing ones: the owl's tests. The bot plans for them are in `level/check.js`.
- **The operated crane**: a drawing step with `crane: 'operate'` parks the crane for good, shows the
  drawing on a board, and makes planks and crates movable: tap one, the hook takes it, drag, let
  go, it falls and rests. Bridges, stairs. Without `crane: 'operate'` the old auto-lift stays.
  Pieces with `returns: true` that fall out of the world come back to where they started.
- **Drawing guides**: `guide: 'crane' | 'flower'` on a drawing step shows a dashed outline; parts
  turn gold as they are drawn over and the crane (or gift) comes at `guideCoverage` (50 %).
- **Drawn ramps** (being tested, three versions behind `pathMode`; the app's title card has a
  "Ramps" switch, the web takes `?ramps=`): a drawn line becomes a path that hangs in the air; the
  figure lands on it and walks its slope (`pathClimb` limits how steep).
  - `ability` (default): every figure has a ramp pen in paint mode (button or R), one line anywhere,
    then a cooldown (`pathCooldown`, 10 s).
  - `fields`: only in the fields a level marks with `pathArea` (the wall and the pit in level 4,
    the wall in level 5). Also kept as tag `ramp-fields-v1`.
  - `off`: no drawn paths.
- **The hut** opens by tapping its door (from close by) or by painting it, besides Up at the door.
- **Painting outside flowers** brings colour back around the brush (`daub` events).
- **Five sponsor figures** drawn in the game's style (`art/figures.js`, used when no image is
  provided): Lovabelle (Lovable), Fig (Figma), Schnatti (Superchat), Dock (Langdock) and the new
  Elle (ElevenLabs, `characters.js`).
- **Superpowers** (`power` in `characters.js`, `POWER` and `usePower` in the engine): a meter
  filled by creative acts, F or the ⚡ button to use it. Heart Bounce, Frame Drop, Bubble Sling,
  Dig Dive, Echo Stairs.
- **Faces and falls**: reaction faces (scared, oof, strain, dizzy, excited, delight) and a respawn
  pop with paint drops and dizzy stars (`art/kit.js`, `art/index.js`).
- **Art**: background layers with headroom (no crowns cut flat in the tall level), hanging branches
  pinned to the top of the frame, ferns on the ground, pits with depth, cliffs with rock layers,
  a realistic vacuum cleaner for the owl.
- **Voices**: all bubble lines voiced with ElevenLabs (`tools/voices.mjs`): one protagonist voice
  for every figure, one for the owl. The key stays in `.env`.

All of it passes `node src/game/level/check.js` (every level, every figure) and
`node src/game/engine/check.js` (157 of 157).
