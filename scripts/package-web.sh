#!/bin/zsh
# Builds the hostable web app in two versions into web-release/ plus imaginate-web.zip.
#   scripts/package-web.sh                 v2 = tag colour-energy-v2, v1 = branch web/v1
#   V2=<ref> V1=<ref> scripts/package-web.sh
# Each version is built from its own git ref in a temporary worktree, so the working tree is left
# alone. Upload the contents of web-release/ to any static web server (see docs/HOSTING.md).
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
V2=${V2:-colour-energy-v2}
V1=${V1:-web/v1}
OUT="$ROOT/web-release"
TMP=$(mktemp -d)
trap 'cd "$ROOT"; for d in "$TMP"/*(N/); do git worktree remove --force "$d" 2>/dev/null; done; rm -rf "$TMP"' EXIT
rm -rf "$OUT" "$ROOT/imaginate-web.zip"
mkdir -p "$OUT"
cd "$ROOT"
git fetch -q --tags origin 2>/dev/null || true
for pair in "v2:$V2" "v1:$V1"; do
  name=${pair%%:*}
  ref=${pair#*:}
  echo "building $name from $ref"
  git worktree add -q --detach "$TMP/$name" "$ref"
  (
    cd "$TMP/$name"
    if [[ -d "$ROOT/node_modules" ]]; then ln -s "$ROOT/node_modules" node_modules; else npm ci --silent; fi
    npm run build --silent >/dev/null
    cp -R dist "$OUT/$name"
  )
done
cat > "$OUT/index.html" <<'HTML'
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>Imaginate</title>
    <link rel="icon" href="v2/favicon.svg" type="image/svg+xml" />
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #1b1826;
        color: #fff4dc; font: 600 18px/1.4 system-ui, sans-serif; }
      main { text-align: center; padding: 24px; }
      h1 { font-size: 44px; margin: 0 0 8px; color: #f6b93b; }
      p { opacity: 0.75; margin: 0 0 28px; }
      a { display: block; margin: 12px auto; max-width: 420px; padding: 18px 22px; border-radius: 18px;
        border: 1px solid rgba(255, 248, 232, 0.3); color: inherit; text-decoration: none; }
      a:hover, a:focus { background: rgba(255, 248, 232, 0.08); }
      small { display: block; opacity: 0.6; font-weight: 500; font-size: 14px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Imaginate</h1>
      <p>The owl took the colours. Paint them back.</p>
      <a href="v2/">Play the newest version<small>colour is energy, best moments, the outro</small></a>
      <a href="v1/">Play the version before<small>ramp pen and superpowers, no colour energy</small></a>
    </main>
  </body>
</html>
HTML
cd "$OUT" && zip -qr "$ROOT/imaginate-web.zip" . && cd "$ROOT"
echo "done: $OUT and imaginate-web.zip ($(du -sh imaginate-web.zip | cut -f1))"
