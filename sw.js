// Grazia Babys — vitrine com suporte offline.
// O painel administrativo continua exigindo internet.
const CACHE = "grazia-babys-offline-v39";
const CORE = [
  "./",
  "./index.html",
  "./assets/style.css",
  "./assets/fairy-effects.css",
  "./manifest.webmanifest",
  "./catalogo.json",
  "./videos/destaque.mp4",
  "./Logo%20Grazia%20Babys%20em%20Feltro%20Pastel%20(1).png",
  "./Grazia%20Babys_%20Pequenos%20Encantos.png",
  "./Gemini_Generated_Image_hs4alzhs4alzhs4a.jpeg",
  "./Gemini_Generated_Image_hs4alzhs4alzhs4a%20(1).jpeg",
  "./Gemini_Generated_Image_hs4alzhs4alzhs4a%20(3).jpeg",
  "./Gemini_Generated_Image_hs4alzhs4alzhs4a%20(4).jpeg",
  "./Gemini_Generated_Image_hs4alzhs4alzhs4a%20(5).jpeg"
];

function localImagePath(value) {
  if (!value || typeof value !== "string") return null;
  if (/^https?:\/\//i.test(value)) {
    try {
      const u = new URL(value);
      return u.origin === self.location.origin ? u.href : null;
    } catch { return null; }
  }
  let path = value;
  if (path.startsWith("uploads/produtos_novos/")) {
    path = "imagens/produtos/" + path.split("/").pop();
  } else if (path.startsWith("uploads/capas/")) {
    path = "Gemini_Generated_Image_hs4alzhs4alzhs4a.jpeg";
  }
  return "./" + path.replace(/^\.\//, "").split("/").map(encodeURIComponent).join("/");
}

async function cacheOne(cache, path) {
  if (!path) return;
  try {
    const request = new Request(new URL(path, self.registration.scope).href, {credentials:"same-origin"});
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response);
  } catch (_) {
    // Uma foto indisponível não deve impedir a instalação offline.
  }
}

async function precacheCatalogImages(cache) {
  try {
    const response = await fetch(new URL("./catalogo.json", self.registration.scope), {cache:"no-store"});
    if (!response.ok) return;
    const data = await response.clone().json();
    await cache.put(new URL("./catalogo.json", self.registration.scope).href, response);
    const paths = new Set();
    for (const product of (Array.isArray(data.produtos) ? data.produtos : [])) {
      paths.add(localImagePath(product.imagem_principal));
      for (const image of (Array.isArray(product.imagens) ? product.imagens : [])) {
        paths.add(localImagePath(image));
      }
    }
    await Promise.all([...paths].filter(Boolean).map(path => cacheOne(cache, path)));
  } catch (_) {
    // O catálogo será atualizado na próxima abertura com internet.
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(CORE.map(path => cacheOne(cache, path)));
    await precacheCatalogImages(cache);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("grazia-babys-") && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Deixa o navegador tratar vídeos e requisições HTTP Range diretamente.
  if (url.pathname.toLowerCase().endsWith(".mp4") || request.headers.has("range")) return;
  // O painel e seus scripts nunca recebem fallback da vitrine.
  if (/(?:^|\/)admin(?:\.html|\.js|\.css)?$/.test(url.pathname) || url.pathname.endsWith(".js")) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE);
        const copy = response.clone();
        await cache.put(request, copy);
        if (url.pathname.endsWith("/catalogo.json") || url.pathname === "/catalogo.json") {
          await cache.put(new URL("./catalogo.json", self.registration.scope).href, response.clone());
        }
      }
      return response;
    } catch (_) {
      const cached = await caches.match(request, {ignoreSearch:true});
      if (cached) return cached;
      if (request.mode === "navigate") {
        return (await caches.match(new URL("./index.html", self.registration.scope).href)) ||
               new Response("A vitrine Grazia Babys ainda não foi salva para uso offline. Abra o site com internet primeiro.", {
                 status:503, headers:{"Content-Type":"text/plain; charset=utf-8"}
               });
      }
      return Response.error();
    }
  })());
});
