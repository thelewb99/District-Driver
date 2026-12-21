#!/bin/sh
# Keep the checked-in site identical to the files published by Render.
set -eu
cd "$(dirname "$0")"
for dest in dist dist/meet; do
  mkdir -p "$dest/models/cards" "$dest/fonts"
  mkdir -p "$dest/audio"
  cp audio/*.mp3 audio/*.js "$dest/audio/"
  cp fonts/* "$dest/fonts/"
  cp friends.js friends.css theme.css "$dest/"
  cp headers.js exhaust.js listen.js roster.js showroom.js engine.js vq35-dsp.js fleet-dsp.js fleet-profiles.js eu-profiles.js jp-profiles.js us-profiles.js start.js staging.js recorded.js recordings.html preview-texture.js carlisten.js soundtrack.js battle.js crew_story.js meet.js carpark.js crowd.js sport.js british.js coachwork.js inspection.js \
    fleet.js real-kits.js fitted-aero.js cabin.js models.js software.js sculpt.js aero.js studio.js three.js THREE-LICENSE.txt r33-district.glb \
    custom.js physics.js career.js fuel.js settings.js settings.css menu.js menu.css "$dest/"
  cp models/*.glb "$dest/models/"
  cp models/cards/*.webp "$dest/models/cards/"
done
cp progression.js courier.js workshop-news.js tutorial.js tutorial.css notifications.js notifications.css race-fit.js drag.js drag.css roster.js guide.js collection.js city.js city.css service.js service.css crew_story.js crew_story.css business.js business.css phone.js phone.css engineering.js engineering.css dyno.js dyno.css modes.js street-audio.js race-view.js street-route.js street-cars.js street-scene.js modes.css world.js world.css dist/
cp index.html sw.js dist/
cp icon-192.png icon.svg manifest.webmanifest dist/meet/
cp meet-test.html dist/meet/index.html
cp review/comparison.jpg dist/meet/comparison.jpg
