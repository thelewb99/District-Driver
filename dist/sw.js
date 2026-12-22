const version = "revline-41-build-and-drift";
const release = "41";
const shell = [
  "./",
  "./index.html",
  "./progression.js",
  "./tutorial.js",
  "./tutorial.css",
  "./courier.js",
  "./workshop-news.js",
  "./notifications.js",
  "./notifications.css",
  "./city.js",
  "./race-fit.js",
  "./drag.js",
  "./drag.css",
  "./service.js",
  "./service.css",
  "./crew_story.js",
  "./collection.js",
  "./guide.js",
  "./roster.js",
  "./theme.css",
  "./fonts/BarlowCondensed_700Bold_Italic.woff",
  "./fonts/Inter_400Regular.woff",
  "./fonts/Inter_700Bold.woff",

  "./city.css",
  "./crew_story.css",
  "./business.js",
  "./business.css",
  "./phone.js",
  "./phone.css",
  "./engineering.js",
  "./engineering.css",
  "./dyno.js",
  "./dyno.css",
  "./modes.js",
  "./race-view.js",
  "./street-audio.js",
  "./street-route.js",
  "./street-cars.js",
  "./street-scene.js",
  "./modes.css",
  "./world.js",
  "./world.css",
  "./menu.css",
  "./settings.css",
  "./custom.js",
  "./menu.js",
  "./settings.js",
  "./career.js",
  "./fuel.js",
  "./headers.js",
  "./exhaust.js",
  "./listen.js",
  "./staging.js",
  "./start.js",
  "./recorded.js",
  "./audio/engines.js",
  "./audio/goodwood.js",
  "./recordings.html",
  "./engine.js",
  "./vq35-dsp.js",
  "./fleet-dsp.js",
  "./fleet-profiles.js",
  "./eu-profiles.js",
  "./jp-profiles.js",
  "./us-profiles.js",
  "./physics.js",
  "./studio.js",
  "./aero.js",
  "./showroom.js",
  "./sculpt.js",
  "./software.js",
  "./coachwork.js",
  "./british.js",
  "./sport.js",
  "./audio/after-hours.mp3",
  "./audio/c2.mp3",
  "./audio/applause.mp3",
  "./audio/pass.mp3",
  "./audio/skid.mp3",
  "./audio/scrub.mp3",
  "./carlisten.js",
  "./preview-texture.js",
  "./audio/takes.js",
  "./soundtrack.js",
  "./battle.js",
  "./meet.js",
  "./friends.js",
  "./friends.css",
  "./carpark.js",
  "./crowd.js",
  "./fleet.js",
  "./real-kits.js",
  "./fitted-aero.js",
  "./cabin.js",
  "./models.js",
  "./inspection.js",
  "./three.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        shell.map((url) => new Request(url, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      const current = await caches.open(version);
      for (const k of await caches.keys()) {
        if (k === version || !(k.startsWith("drag-district-") || k.startsWith("revline-"))) continue;
        // Model URLs include their own revision. Keep downloaded cars for
        // offline grids, without retaining the old app or dealership cards.
        const old = await caches.open(k);
        for (const req of await old.keys()) {
          if (!new URL(req.url).pathname.endsWith(".glb")) continue;
          try {
            if (await current.match(req)) continue;
            const asset = await old.match(req);
            if (asset?.status === 200) await current.put(req, asset);
          } catch {
            // Limited storage must not block the new worker's activation.
          }
        }
        await caches.delete(k);
      }
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const path = new URL(req.url);
  if (path.origin !== self.location.origin) return;
  // The matching release can reuse its locally cached modules offline.
  if (path.search === "?dd=410" && /\.(js|css)$/.test(path.pathname)) path.search = "";
  // The career bookmark uses the same HTML as the home screen. Keep
  // the real navigation URL intact so the app can still select the map.
  // New-release links carry a cache marker. Only the matching worker can
  // handle it; an older worker leaves the request to the network.
  const freshRelease = path.searchParams.has("fresh");
  const matchingRelease = path.searchParams.get("release") === release;
  const home = freshRelease && matchingRelease && !path.searchParams.has("career");
  if (req.mode === "navigate" && (home || /^\d+$/.test(path.searchParams.get("career") || "")) &&
      (!freshRelease || matchingRelease) &&
      path.pathname === new URL("./", self.location.href).pathname)
    path.search = "";
  const cacheOnDemand =
    /\/audio\/rev-[a-z0-9]+\.mp3$/.test(path.pathname) ||
    path.pathname.endsWith(".glb") || path.pathname.endsWith(".webp") ||
    path.href === new URL("./r33-district.glb", self.location.href).href;
  if (
    !cacheOnDemand &&
    !shell.some((url) => new URL(url, self.location.href).href === path.href)
  )
    return;
  e.respondWith(
    (async () => {
      let cache, hit;
      try {
        cache = await caches.open(version);
        hit = await cache.match(path.href);
      } catch { return fetch(req); }
      if (hit) return hit;
      const response = await fetch(req);
      if (cacheOnDemand && response.ok && response.status === 200) {
        try {
          await cache.put(req, response.clone());
        } catch (err) {
          console.warn("Car cache unavailable", err);
        }
      }
      return response;
    })(),
  );
});
