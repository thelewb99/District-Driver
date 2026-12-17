#!/bin/sh
# Render copies the HTML, icons, manifest and service worker into dist.
# Stage the remaining runtime assets alongside them before each release.
set -eu
cd "$(dirname "$0")"
mkdir -p dist/models
cp meet.js carpark.js crowd.js sport.js british.js coachwork.js inspection.js models.js software.js sculpt.js studio.js three.js THREE-LICENSE.txt r33-district.glb dist/
cp models/*.glb dist/models/
# Isolated test route, including its own module URLs to avoid stale career caches.
mkdir -p dist/meet/models
cp dist/*.js THREE-LICENSE.txt r33-district.glb icon-192.png icon.svg manifest.webmanifest dist/meet/
cp models/*.glb dist/meet/models/
cp meet-test.html dist/meet/index.html
cp review/comparison.jpg dist/meet/comparison.jpg
