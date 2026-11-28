// Única puerta de lectura a GitHub. Dos modos con la misma interfaz:
//   github  el navegador llama a api.github.com con el token de solo lectura
//           de la persona, guardado solo en este dispositivo
//   local   el servidor de panel/dev/ responde en /gh/ usando el gh del PC;
//           el navegador no ve ningún token
// Las órdenes futuras (pausar, crear encargos) irán en acciones.js, no aquí.

const API = "https://api.github.com/";

export class ErrorGitHub extends Error {
  constructor(estado, ruta, mensaje) {
    super(mensaje);
    this.estado = estado;
    this.ruta = ruta;
  }
}

export function crearFuente({ modo, token }) {
  const cache = new Map(); // ruta -> { etag, datos }
  let limite = null;

  async function get(ruta, { crudo = false } = {}) {
    const clave = (crudo ? "crudo:" : "") + ruta;
    const previo = cache.get(clave);
    let url;
    const cabeceras = {};
    if (modo === "github") {
      url = API + ruta;
      cabeceras.Authorization = `Bearer ${token}`;
      cabeceras["X-GitHub-Api-Version"] = "2022-11-28";
      cabeceras.Accept = crudo ? "application/vnd.github.raw+json" : "application/vnd.github+json";
      // Una respuesta 304 no gasta cupo de la API.
      if (previo?.etag) cabeceras["If-None-Match"] = previo.etag;
    } else {
      url = "gh/" + ruta + (crudo ? (ruta.includes("?") ? "&" : "?") + "_crudo=1" : "");
    }
    let r;
    try {
      r = await fetch(url, { headers: cabeceras, cache: "no-store", credentials: "omit" });
    } catch (e) {
      throw new ErrorGitHub(0, ruta, "Sin conexión con GitHub");
    }
    const resto = r.headers.get("x-ratelimit-remaining");
    if (resto != null) limite = { resto: Number(resto), reinicio: Number(r.headers.get("x-ratelimit-reset")) * 1000 };
    if (r.status === 304 && previo) return previo.datos;
    if (!r.ok) {
      let mensaje = `GitHub respondió ${r.status}`;
      try { mensaje = (await r.json()).message || mensaje; } catch { /* sin cuerpo */ }
      throw new ErrorGitHub(r.status, ruta, mensaje);
    }
    const datos = crudo ? await r.text() : await r.json();
    const etag = r.headers.get("etag");
    if (etag) cache.set(clave, { etag, datos });
    return datos;
  }

  return { modo, get, limite: () => limite };
}

// ¿Está el panel servido por el servidor local de desarrollo?
export async function detectarModoLocal() {
  try {
    const r = await fetch("gh/_modo", { cache: "no-store" });
    if (!r.ok) return false;
    const datos = await r.json();
    return datos && datos.modo === "local";
  } catch {
    return false;
  }
}
