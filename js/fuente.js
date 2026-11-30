// Única puerta a GitHub. Tres modos con la misma interfaz:
//   github  el navegador llama a api.github.com con la llave de la persona,
//           guardada solo en este dispositivo. Es el único modo que escribe en
//           el GitHub de verdad.
//   local   el servidor de panel/dev/servidor.py responde en /gh/ con el gh
//           del PC. Solo lee: el panel no ofrece decidir en este modo.
//   falso   el GitHub de mentira de panel/dev/falso.mjs (o el de las pruebas):
//           lee y escribe en memoria. Nada sale del PC.

const API = "https://api.github.com/";

export class ErrorGitHub extends Error {
  constructor(estado, ruta, mensaje) {
    super(mensaje);
    this.estado = estado;
    this.ruta = ruta;
  }
}

export function crearFuente({ modo, token, fetch: pedirA = (...a) => fetch(...a) }) {
  const cache = new Map(); // ruta -> { etag, datos }
  let limite = null;

  function destino(ruta, crudo) {
    if (modo === "github") return API + ruta;
    return "gh/" + ruta + (crudo ? (ruta.includes("?") ? "&" : "?") + "_crudo=1" : "");
  }

  function cabecerasBase(crudo) {
    const h = {};
    if (modo === "github") {
      h.Authorization = `Bearer ${token}`;
      h["X-GitHub-Api-Version"] = "2022-11-28";
      h.Accept = crudo ? "application/vnd.github.raw+json" : "application/vnd.github+json";
    }
    return h;
  }

  async function llamar(metodo, ruta, { crudo = false, cuerpo } = {}) {
    const clave = (crudo ? "crudo:" : "") + ruta;
    const previo = metodo === "GET" ? cache.get(clave) : null;
    const cabeceras = cabecerasBase(crudo);
    // Una respuesta 304 no gasta cupo de la API.
    if (previo?.etag && modo === "github") cabeceras["If-None-Match"] = previo.etag;
    if (cuerpo !== undefined) cabeceras["Content-Type"] = "application/json";
    let r;
    try {
      r = await pedirA(destino(ruta, crudo), {
        method: metodo, headers: cabeceras, cache: "no-store", credentials: "omit",
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      });
    } catch {
      throw Object.assign(new ErrorGitHub(0, ruta, "Sin conexión con GitHub"), { sinRed: true });
    }
    const resto = r.headers.get("x-ratelimit-remaining");
    if (resto != null) limite = { resto: Number(resto), reinicio: Number(r.headers.get("x-ratelimit-reset")) * 1000 };
    if (r.status === 304 && previo) return previo.datos;
    if (!r.ok) {
      let mensaje = `GitHub respondió ${r.status}`;
      try { mensaje = (await r.json()).message || mensaje; } catch { /* sin cuerpo */ }
      const error = new ErrorGitHub(r.status, ruta, mensaje);
      // El límite de la API llega como 403 o 429: no es falta de permiso.
      const espera = Number(r.headers.get("retry-after"));
      if ((r.status === 403 || r.status === 429) && (resto === "0" || espera > 0 || /rate limit/i.test(mensaje))) {
        error.hasta = espera > 0 ? Date.now() + espera * 1000 : limite?.reinicio || Date.now() + 60000;
      }
      throw error;
    }
    // Un 2xx con el cuerpo cortado, vacío o sin JSON: GitHub ha hecho lo pedido, pero no se
    // sabe qué ha devuelto. Se marca para que nadie diga «no se ha escrito nada».
    let datos;
    try { datos = crudo ? await r.text() : await r.json(); } catch {
      throw Object.assign(new ErrorGitHub(r.status, ruta, "GitHub ha respondido, pero la respuesta no se puede leer"), { sinCuerpo: true });
    }
    const etag = r.headers.get("etag");
    if (etag && metodo === "GET") cache.set(clave, { etag, datos });
    return datos;
  }

  const get = (ruta, opciones) => llamar("GET", ruta, opciones);

  // Todas las páginas de una lista. Si falla una, falla todo: una lista a
  // medias no puede pasar por entera (sin pausa, sin borrados...).
  async function todas(ruta, { maxPaginas = 50 } = {}) {
    const sep = ruta.includes("?") ? "&" : "?";
    const base = /[?&]per_page=/.test(ruta) ? ruta : `${ruta}${sep}per_page=100`;
    const porPagina = Number(/[?&]per_page=(\d+)/.exec(base)[1]);
    const out = [];
    for (let p = 1; p <= maxPaginas; p++) {
      const pagina = await get(`${base}&page=${p}`);
      if (!Array.isArray(pagina)) throw new ErrorGitHub(0, ruta, "La respuesta no es una lista");
      out.push(...pagina);
      if (pagina.length < porPagina) return out;
    }
    throw new ErrorGitHub(0, ruta, `Más de ${maxPaginas} páginas: no se lee a medias`);
  }

  // Los bytes exactos de un archivo en un commit, con la huella que da GitHub.
  // Salen del JSON de contents (base64), que no pasa por ninguna conversión de texto.
  async function archivo(ruta, ref) {
    const d = await get(`${ruta}?ref=${encodeURIComponent(ref)}`);
    if (!d || d.type !== "file" || d.encoding !== "base64" || typeof d.content !== "string" || typeof d.sha !== "string") {
      throw new ErrorGitHub(0, ruta, "GitHub no ha dado el contenido del archivo");
    }
    const bin = atob(d.content.replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { sha: d.sha, bytes };
  }

  const escribe = modo === "github" || modo === "falso";
  async function post(ruta, cuerpo) {
    if (!escribe) throw new ErrorGitHub(0, ruta, "En modo local el panel solo mira: no escribe en GitHub.");
    return llamar("POST", ruta, { cuerpo });
  }

  return { modo, escribe, get, todas, archivo, post, limite: () => limite };
}

// ¿Está el panel servido por un servidor de desarrollo? null, "local" o "falso".
export async function detectarModoLocal() {
  try {
    const r = await fetch("gh/_modo", { cache: "no-store" });
    if (!r.ok) return null;
    const datos = await r.json();
    return datos && (datos.modo === "local" || datos.modo === "falso") ? datos.modo : null;
  } catch {
    return null;
  }
}
