# Hosting the web app

The game builds to a folder of static files that any web server can host: laptops (keyboard and
mouse), iPads and phones (touch). Nothing runs on the server.

## The two packages

`scripts/package-web.sh` builds both versions into one site and a zip:

```
web-release/
  index.html     a small page to pick a version
  v2/            the newest version (tag colour-energy-v2): colour is energy, best moments and outro
  v1/            the version before it (tag ramp-pen-v1 + these hosting fixes, branch web/v1)
imaginate-web.zip
```

Upload the contents of `web-release/` (or unzip `imaginate-web.zip`) to the server. To host one
version only, upload just its folder; each one also works on its own at the server's root.

Build one version by hand instead: `npm ci && npm run build`, then upload `dist/`.

## Live

https://malek1414.github.io/imaginate/ (QR: `docs/imaginate-qr.png`). Phones open the game straight
away in landscape; iPads and laptops get the 3D room.

## What the build is made for

- **Any folder**: paths are relative (`base: './'` in `vite.config.js`, `src/asset.js` for files
  from `public/`), so it works at `https://example.org/`, `https://example.org/imaginate/` or
  `https://example.org/imaginate/v2/` alike.
- **Every device**: the start is the 3D room with the Imaginate title card for everyone. Touch
  devices get touch wording and the glass buttons on the TV picture (with a slide-to-steer walk
  pad); laptops keep the keyboard (arrows, Space, V paint, F power, R ramp pen, Enter, Escape) and
  can click the same buttons. `?app` forces the touch layout, `?classic` brings back the old start.
- **Phones**: a phone (touch, short side under 600 px) skips the 3D room, which needs more graphics
  memory than a phone browser gives, and plays the game full screen in landscape with the buttons
  under the thumbs (`src/PhonePlay.jsx`). Portrait shows "turn your phone sideways". `?play` forces
  this anywhere, `?room` forces the room. If the room fails to start, or still loads after 20 s,
  the page offers the game without it.
- **Installable**: `manifest.webmanifest` plus the Apple tags in `index.html`. On an iPad: Share,
  Add to Home Screen, and it opens full screen like an app.
- **Caching**: built JS and CSS have content hashes in their names; cache them for a year. Keep the
  pages short-lived so updates show. `public/_headers` does this on Netlify and Cloudflare Pages.

## Servers

- **Netlify / Cloudflare Pages / Vercel / GitHub Pages**: drop in the folder, no settings needed
  (`_headers` is picked up where supported).
- **nginx**:

```nginx
location / {
  try_files $uri $uri/ =404;
  gzip on;
  gzip_types text/css application/javascript application/json image/svg+xml model/gltf-binary;
}
location ~* /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
location ~* \.(html|webmanifest)$ { add_header Cache-Control "no-cache"; }
types { model/gltf-binary glb; application/manifest+json webmanifest; }
```

- **Locally**: `npx serve web-release` (or `python3 -m http.server` in the folder).

## Notes

- HTTPS is recommended (needed for "Add to Home Screen" and audio on some browsers).
- The fonts come from Google Fonts; without internet the game falls back to system fonts.
- The room model is 6 MB; the first load shows a progress bar. Gzip/brotli on the server helps.
- The voice lines are plain MP3 files in `voices/game/`; no API key is needed to play them.
- The game asks for `characters/<id>.svg|png` (images that stay local) and draws the figures
  itself when they are missing; the 404s for them in the console are expected.
