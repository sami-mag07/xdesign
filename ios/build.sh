#!/bin/zsh
# Builds the web game, bundles it into the iPad app and installs it on a connected device.
#   ios/build.sh <device-udid>      (find it with: xcrun devicectl list devices)
# The app loads index.html?app from the bundle: the 3D room, the title card, the game on the TV
# with the touch controls (see docs/IPAD.md). Signing uses DEVELOPMENT_TEAM in ios/project.yml;
# set it to your own team before the first build.
set -e
cd "$(dirname "$0")/.."
npm run build
rm -rf ios/Imaginate/web
cp -R dist ios/Imaginate/web
cd ios
export DEVELOPER_DIR=${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}
command -v xcodegen >/dev/null && xcodegen generate >/dev/null
DEVICE=${1:?usage: ios/build.sh <device-udid>}
xcodebuild -project Imaginate.xcodeproj -scheme Imaginate -configuration Debug -destination "id=$DEVICE" -derivedDataPath build -allowProvisioningUpdates build | grep -E "error|BUILD"
xcrun devicectl device install app --device "$DEVICE" build/Build/Products/Debug-iphoneos/Imaginate.app
xcrun devicectl device process launch --terminate-existing --device "$DEVICE" com.malekhassan.imaginate
