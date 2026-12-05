# Level plan: two levels, from Sammy's voice note (5 Dec, about 13:40)

This file turns Sammy's latest voice note into a plan the agents can build from. It extends the story in the README (`## The game on the TV`) and keeps its contract: `mountGame`, the `state` object, world units in pixels, grid 32, the folder owners. Where this file and the README disagree, this file is newer.

## What changes compared with the README

The README tells one level of six beats (meadow, sad, energy, planks, clouds, colour) that ends with the paint bucket at the tree. The voice note splits the story into **two levels**:

- **Level 1** keeps meadow, sad, energy and planks, then adds a long run to the right in which **day turns into night**, and ends at a **wooden hut** where the figure goes to sleep.
- **Level 2** starts the next morning at the hut, goes **up a tree** to the owl, and ends with the colour coming back as a big burst in the sky.

Unchanged: the owl drains the colour, flowers are painted freely in creative mode, the planks are cleared by drawing a crane, the crane is staged for the demo (any drawing with enough strokes becomes the crane), and a real model that reads the drawing comes later.

New and essential for later: **generating objects** for the jump and run and its obstacles in creative mode (draw or pick something, it becomes a body in the level). It is what makes the game about creativity in the later levels. Not needed for the demo, but the level format should leave room for it (see "Later" below).

## Level 1: The Grey Forest

| Beat | What happens | Notes for the engine and art |
|---|---|---|
| `meadow` | Bright meadow. The owl swoops in with the vacuum, bubble, every colour is pulled out. The owl leaves. | as in the README |
| `sad` | The figure is sad, camera in and out, bubble "I don't know what to do...", the brush and the V sign appear. | as in the README |
| `energy` | Bubble "Out of energy. Paint the flowers." V opens creative mode, painting the grey flowers fills the energy. The flowers keep the player's colours. | as in the README; the painted flower should keep the player's strokes, not a preset colour |
| `planks` | The owl comes back and throws planks (the voice note says logs) across the forest path. In creative mode the player draws a crane, the crane appears and lifts them away. | as in the README; the voice note only asks for the crane, dragging the planks aside is optional |
| `run` | **New.** A jump and run to the right, a few hundred pixels longer than needed, so the change from **day to night** is slow and visible: sky, light and colours shift with the player's x, stars and fireflies come out. | the README's `clouds` gap can sit in this stretch. Needs a day/night value in `state` (0 day, 1 night) driven by x between two level x positions, and a night look in the art |
| `hut` | **New.** At night a wooden hut. The figure walks in (Up at the door), the screen fades, it sleeps (Zzz). **Level 1 is done.** | a door zone in the level, an `enter` event, a `sleep` beat with a fade, then the level switch |

## Level 2: The Owl's Tree

| Beat | What happens | Notes for the engine and art |
|---|---|---|
| `morning` | **New.** Morning. The figure comes out of the hut. The world is still grey. | spawn at the hut door, morning sky |
| `climb` | **New.** Jump and run **upwards** into a big tree: branches as platforms, because the owl sits at the top. | the camera follows y as well as x; one-way platforms for the branches |
| `owl` | **New, open.** The figure reaches the owl and does something with it, then the owl flies away and leaves the colour (the bucket). What the figure does is **not decided yet**. Proposal: the owl is sad because it is grey itself, the player paints it a flower in creative mode as a gift, the owl softens, drops the bucket and flies off. That keeps it a creative act and gives the owl a reason. | needs a decision from Sammy |
| `colour` | The player grabs the colour. It **shoots up into the sky like a live event** (the voice note compares it to a Fortnite event) and **explodes**: colour rains back over the whole world, animals dance. **End of the demo.** | as the README's `colour` beat, plus the rise into the sky and a burst |

## Who builds what

| Part | Who | Where |
|---|---|---|
| The real game: engine support for the new beats (`run` with day/night, `hut` and the level switch, `climb` with vertical camera, `owl` activity, colour burst) | Sammy's agents, by the README's folder owners | `src/game/engine/`, `src/game/art/`, `src/game/level/`, `src/game/ui/`, `src/game/sound/` |
| Level data for Level 1 and Level 2 in the README's level format, with all bubble texts | Sammy's level agent | `src/game/level/` |
| A playable preview of both levels to test story, pacing and the paint and crane moments before the engine has them | Malek's side | branch `sammy-levels`, its own folder, does not touch `src/game/` |
| The 3D side: Blitz, a character for the bedroom drawn from the Superchat logo, and a five-level bedroom story (below) | Malek's side | branch `blitz-story` |
| Feedback from play tests on the preview, fed back into this file | Malek | this file |

Open questions for Sammy:

1. What does the figure do with the owl in Level 2? (proposal above)
2. Does Level 2 keep the README's character choice, or does the figure stay the same across both levels?
3. Should Blitz (the Superchat bolt, see below) be a fourth character in `characters.js`, for example with a short dash as its ability? Superchat is a partner, so it would fit the partner theme.

## Later: generated objects

The voice note calls generating objects for the jump and run and its obstacles essential for the creativity later in the game. A shape the level format could take:

```js
// a level can ask the player for an object instead of placing one
prompts: [{ id: 'bridge', at: { x, y, w, h }, ask: 'Draw something to cross the gap', becomes: ['plank', 'cloud', 'crane'] }]
```

The drawing is checked (for now: enough strokes in the area, like the crane), and becomes a body of one of the allowed kinds with the drawing as its picture. A model that reads the drawing and picks the kind can replace the check behind a server route later.

## For comparison: the bedroom story (branch `blitz-story`)

Malek's side also built a story in the 3D bedroom, played with Blitz, a character made from the Superchat logo (three stacked chat-bubble tiles that read as a lightning bolt, with two eyes). Five levels, one new kind of challenge each, each about one thing the show wants kids to take away:

| # | Level | Challenge | Takeaway |
|---|---|---|---|
| 1 | Sparks of Wonder | explore and collect question sparks, some on furniture | your questions matter |
| 2 | Feelings Need Friends | find three toy friends and pick the kindest words | naming a feeling makes it smaller |
| 3 | Two Sides | stand on two spots to hear two sides, then decide | people see things differently |
| 4 | Calm the Storm | breathe in time with a circle to calm a news storm | slow breaths calm big feelings |
| 5 | Build Your Own Way | stack blocks under a star that is too high | there is more than one way up, then the kid asks their own question |

How the two fit together:

| | Sammy's two levels (TV game) | Bedroom story (3D room) |
|---|---|---|
| Where | 2D jump and run on the TV | the bedroom around the TV |
| Core verb | paint and draw (creative mode) | move, talk, choose, breathe, build |
| Villain | the owl that drains colour | a storm of scary news |
| Creativity | free painting, drawing a crane, later generated objects | choices, perspective, building |
| Feelings | the figure is sad without colour, the owl gets a reason | named feelings, breathing |

They don't compete: the TV game can be what the kid plays on the TV inside the room, and the room's story can lead into it.
