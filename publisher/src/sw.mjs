import { save } from "./storage.mjs";

const CACHE = "cybersec-publisher-PUBLISHER_BUILD_VERSION";
const SHELL = ["/", "/styles.css", "/editor.js", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async (path) => {
      const response = await fetch(path, { cache: "reload", redirect: "error" });
      if (!response.ok) throw new Error("The app shell could not be cached.");
      await cache.put(path, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("cybersec-publisher-") && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function importShare(request) {
  try {
    const files = (await request.formData()).getAll("files");
    if (!files.length || files.length > 2 || files.some((file) => !(file instanceof File) || file.size > 10 * 1024 * 1024)) {
      throw new Error("Unsupported share payload.");
    }
    await save({ shared: files });
    return Response.redirect(new URL("/?shared=1", self.location.origin), 303);
  } catch {
    return Response.redirect(new URL("/?shared=error", self.location.origin), 303);
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/import" && request.method === "POST" && request.mode === "navigate") {
    event.respondWith(importShare(request));
    return;
  }
  if (request.method !== "GET" || !SHELL.includes(url.pathname)) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match("/")));
  } else {
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match(url.pathname)));
  }
});
