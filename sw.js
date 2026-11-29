// Service worker: solo guarda la propia app para que abra sin red.
// Nunca guarda datos de GitHub (ni api.github.com ni /gh/ del servidor local).
// Primero la red y, si no hay, la copia: así no se queda con código viejo.

const VERSION = "panel-v9";
const APP = [
  "./", "index.html", "estilos.css", "manifest.webmanifest",
  "js/app.js", "js/catalogo.js", "js/estado.js", "js/fuente.js", "js/lectura.js",
  "js/monigotes.js", "js/acciones.js", "js/decorado.js", "js/pistas.js", "clases.json",
  "js/contrato/index.js", "js/contrato/base.js", "js/contrato/clases.js", "js/contrato/huellas.js",
  "js/contrato/comentarios.js", "js/contrato/encargos.js", "js/contrato/archivos.js",
  "js/hitos/lectura.js", "js/hitos/modelo.js", "js/hitos/hito.js", "js/hitos/acciones.js",
  "js/hitos/pantallas.js", "js/hitos/curvas.js", "js/hitos/idea.js", "js/hitos/vista.js", "js/hitos/prs.js",
  "iconos/icono.svg", "iconos/icono-192.png", "iconos/icono-512.png", "iconos/icono-512-maskable.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.includes("/gh/")) return; // datos: siempre a la red
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copia = r.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copia));
        }
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))),
  );
});
