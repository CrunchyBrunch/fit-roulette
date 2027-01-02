const CACHE_NAME = "fit-roulette-v2.3.2";
const ASSET_VERSION = "2.3.2";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./context-engine.js",
  "./smart-closet.js",
  "./insights.js",
  "./manual-slots.js",
  "./replay.js",
  "./history.js",
  "./garments.js",
  "./stylist.js",
  "./signals.js",
  "./art.js",
  "./learn-worker.js",
  "./app.js",
  "./manifest.json",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/favicon-32.png"
];

// Opening the app asks the network first, so a release shows at once. When the
// network is slow, fails or returns an error, the installed page opens instead.
// That page is written only by install, together with the files it needs.
const SHELL_PATHS = ["./", "./index.html"].map((page) => new URL(page, self.location.href).pathname);
const PATIENCE_MS = 2500;

async function openApp(request) {
  const online = fetch(request);
  // A redirect is a real answer: the app may have moved to another address.
  const usable = online.then(async (response) => {
    if (!response.ok) return response.type === "opaqueredirect" ? response : null;
    await response.clone().arrayBuffer(); // Half a page is not an answer.
    return response;
  }).catch(() => null);
  const waited = new Promise((resolve) => { setTimeout(resolve, PATIENCE_MS, null); });
  return await Promise.race([usable, waited]) || await caches.match("./index.html", { cacheName: CACHE_NAME }) || online;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(APP_ASSETS.map((asset) => {
        const canonicalUrl = new URL(asset, self.location.href);
        const updateUrl = new URL(canonicalUrl);
        updateUrl.searchParams.set("v", ASSET_VERSION);
        return fetch(updateUrl, { cache: "reload" }).then(async (response) => {
          if (!response.ok) throw new Error(`Could not cache ${asset}: ${response.status}`);
          // Browsers refuse to open the app from a redirected copy, so keep a plain one.
          if (response.redirected) response = new Response(await response.blob(), { headers: response.headers });
          // A host can serve the last release's page for a while. Try again later.
          if (SHELL_PATHS.includes(canonicalUrl.pathname) && !(await response.clone().text()).includes(`app.js?v=${ASSET_VERSION}"`)) throw new Error(`${asset} is from another release.`);
          return Promise.all([
            cache.put(canonicalUrl, response.clone()),
            cache.put(updateUrl, response)
          ]);
        });
      })))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("fit-roulette-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin
    || url.searchParams.has("latitude") || url.searchParams.has("longitude")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(SHELL_PATHS.includes(url.pathname) ? openApp(request) : fetch(request).catch(() => caches.match("./index.html")));
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
