const CACHE_NAME = "movecraft-v16";
const ENGINE_CACHE_NAME = "movecraft-stockfish-v18";

const PIECE_ASSETS = [
  "assets/pieces/classic/wK.svg",
  "assets/pieces/classic/wQ.svg",
  "assets/pieces/classic/wR.svg",
  "assets/pieces/classic/wB.svg",
  "assets/pieces/classic/wN.svg",
  "assets/pieces/classic/wP.svg",
  "assets/pieces/classic/bK.svg",
  "assets/pieces/classic/bQ.svg",
  "assets/pieces/classic/bR.svg",
  "assets/pieces/classic/bB.svg",
  "assets/pieces/classic/bN.svg",
  "assets/pieces/classic/bP.svg",
  "assets/pieces/high-contrast/wK.svg",
  "assets/pieces/high-contrast/wQ.svg",
  "assets/pieces/high-contrast/wR.svg",
  "assets/pieces/high-contrast/wB.svg",
  "assets/pieces/high-contrast/wN.svg",
  "assets/pieces/high-contrast/wP.svg",
  "assets/pieces/high-contrast/bK.svg",
  "assets/pieces/high-contrast/bQ.svg",
  "assets/pieces/high-contrast/bR.svg",
  "assets/pieces/high-contrast/bB.svg",
  "assets/pieces/high-contrast/bN.svg",
  "assets/pieces/high-contrast/bP.svg"
];

const APP_ASSETS = [
  "./",
  "index.html",
  "login.html",
  "studio.css",
  "manifest.json",
  "vendor/supabase-js.min.js",
  "vendor/chess.min.js",
  "assets/icon.svg",
  "js/config.js",
  "js/config/supabase.js",
  "js/db.js",
  "js/board-tools.js",
  "js/board-appearance.js",
  "js/sound.js",
  "js/interactive-board.js",
  "js/engine.js",
  "js/offline-sync.js",
  "js/review-utils.js",
  "js/chess-brain-utils.js",
  "js/notification-utils.js",
  "js/studio.js",
  "js/studio-train.js",
  "js/studio-games.js",
  "js/studio-me.js",
  "js/auth/login.js",
  "js/auth/user-workspace.js",
  "js/auth/only-me-guard.js",
  ...PIECE_ASSETS
];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_ASSETS)));
});

self.addEventListener("activate", event => {
  const keep = new Set([CACHE_NAME, ENGINE_CACHE_NAME]);
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(key => !keep.has(key)).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first & persistent storage for Stockfish WASM so it downloads at most once and runs 100% offline.
  if (url.pathname.includes("/vendor/stockfish/")) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(ENGINE_CACHE_NAME).then(cache => cache.put(event.request, clone)).catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-first for HTML/JS/CSS so updates arrive immediately while offline still works seamlessly.
  const isCodeOrDoc =
    event.request.mode === "navigate" ||
    /\.(html|js|css|json)$/i.test(url.pathname);

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(event.request).then(cached => cached || caches.match("index.html")))
    );
    return;
  }

  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
