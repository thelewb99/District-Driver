#!/bin/sh
# Render copies the HTML, icons, manifest and service worker into dist.
# Stage the remaining runtime assets alongside them before each release.
set -eu
cd "$(dirname "$0")"
mkdir -p dist/models
cp coachwork.js inspection.js models.js software.js studio.js three.js THREE-LICENSE.txt r33-district.glb dist/
cp models/*.glb dist/models/
