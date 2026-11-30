// Sección 1 del contrato: clase de una ruta, de un commit y de un PR de hito.

import { TABLA, minusculas, esObjeto, deTabla } from "./base.js";

const R = TABLA.ruta;
const CARACTERES = new Set(R.caracteres + "/");
const ESTADO = new Set(TABLA.estado);
const RAICES = new Map(TABLA.hito.map((h) => [h.raiz, new RegExp("^(?:" + h.carpeta + ")$")]));
const EXCLUIDAS = new Set(TABLA.excluidas);
const ARCH = TABLA.archivo;
const ORDEN = ["hito", "estado", "normas"];

export function examinarRuta(ruta) {
  const normas = (motivo) => ({ clase: "normas", motivo });
  if (typeof ruta !== "string") return normas("no-texto");
  if (ruta === "") return normas("vacia");
  for (const c of ruta) if (!CARACTERES.has(c)) return normas("caracter");
  if (Array.from(ruta).length > R.largo_maximo) return normas("larga");
  const segmentos = ruta.split("/");
  for (const s of segmentos) {
    if (s === "") return normas("segmento-vacio");
    if (s === "." || s === "..") return normas("puntos");
    if (s.startsWith(".") || R.reservados.includes(minusculas(s))) return normas("reservado");
    if (s.endsWith(".")) return normas("punto-final");
    if (s.startsWith("-")) return normas("guion-inicial");
    if (R.dispositivos.includes(minusculas(s.split(".")[0]))) return normas("dispositivo");
  }
  if (ESTADO.has(ruta)) return { clase: "estado", motivo: "" };
  if (segmentos.length < 3 || !RAICES.has(segmentos[0])) return normas("fuera-de-tabla");
  if (EXCLUIDAS.has(minusculas(segmentos[0] + "/" + segmentos[1]))) return normas("excluida");
  if (!RAICES.get(segmentos[0]).test(segmentos[1])) return normas("carpeta");
  return { clase: "hito", motivo: "" };
}

export const claseDeRuta = (ruta) => examinarRuta(ruta).clase;

export function masEstricta(clases) {
  if (!Array.isArray(clases) || clases.length === 0) return "normas";
  let peor = 0;
  for (const c of clases) {
    const i = ORDEN.indexOf(c);
    if (i < 0) return "normas";
    peor = Math.max(peor, i);
  }
  return ORDEN[peor];
}

export function clasePorRutas(rutas) {
  if (!Array.isArray(rutas) || rutas.length === 0) return "normas";
  return masEstricta(rutas.map(claseDeRuta));
}

export const dentroDe = (ruta, carpetas) => carpetas.some((c) => ruta.startsWith(c));

export function extension(ruta) {
  const nombre = ruta.split("/").pop();
  const i = nombre.lastIndexOf(".");
  return i < 0 ? "" : minusculas(nombre.slice(i + 1));
}

export function topeDeBytes(ruta) {
  const t = deTabla(TABLA.topes.bytes_por_extension, extension(ruta));
  return t === undefined ? TABLA.topes.bytes_otros : t;
}

export function examinarCambio(archivos, total, carpetas) {
  const fallo = (motivo) => ({ clase: "normas", motivos: [{ ruta: "", motivo }] });
  if (!Array.isArray(archivos) || archivos.length === 0) return fallo("sin-archivos");
  if (typeof total !== "number" || !Number.isInteger(total)) return fallo("sin-total");
  if (total !== archivos.length) return fallo("lista-incompleta");
  if (archivos.length > TABLA.topes.archivos) return fallo("demasiados-archivos");
  if (!Array.isArray(carpetas) || carpetas.length === 0 ||
      !carpetas.every((c) => typeof c === "string" && c.endsWith("/") && c !== "/")) return fallo("sin-carpetas");

  const motivos = [];
  const vistos = new Set();
  const nombres = new Map(); // minúsculas -> { escrito, carpeta }
  let suma = 0;

  const choca = (ruta) => {
    const seg = ruta.split("/");
    for (let i = 1; i <= seg.length; i++) {
      const p = seg.slice(0, i).join("/");
      const carpeta = i < seg.length;
      const previo = nombres.get(minusculas(p));
      if (previo && (previo.escrito !== p || previo.carpeta !== carpeta)) return true;
    }
    return false;
  };
  const apuntar = (ruta) => {
    const seg = ruta.split("/");
    for (let i = 1; i <= seg.length; i++) {
      const p = seg.slice(0, i).join("/");
      const k = minusculas(p);
      if (!nombres.has(k)) nombres.set(k, { escrito: p, carpeta: i < seg.length });
    }
  };

  for (const a of archivos) {
    const motivo = (ruta, m) => { motivos.push({ ruta, motivo: m }); };
    if (!esObjeto(a) || typeof a.filename !== "string") { motivo("", "entrada"); continue; }
    const f = a.filename;
    if (!ARCH.status.includes(a.status)) { motivo(f, "status"); continue; }
    if (vistos.has(f)) { motivo(f, "duplicada"); continue; }
    vistos.add(f);
    if (choca(f)) { apuntar(f); motivo(f, "colision-de-mayusculas"); continue; }
    apuntar(f);
    const ex = examinarRuta(f);
    if (ex.clase === "normas") { motivo(f, ex.motivo); continue; }
    if (!dentroDe(f, carpetas)) { motivo(f, "fuera-del-paso"); continue; }
    const origen = a.previous_filename ?? null;
    if (ARCH.con_origen.includes(a.status) && origen === null) { motivo(f, "sin-origen"); continue; }
    if (origen !== null) {
      const eo = examinarRuta(origen);
      if (eo.clase === "normas") { motivo(typeof origen === "string" ? origen : "", eo.motivo); continue; }
      if (!dentroDe(origen, carpetas)) { motivo(origen, "fuera-del-paso"); continue; }
    }
    if (a.status === ARCH.borrado) continue;
    if (!Object.hasOwn(a, "modo") || a.modo === null) { motivo(f, "modo-desconocido"); continue; }
    if (a.modo === ARCH.enlace) { motivo(f, "enlace"); continue; }
    if (a.modo === ARCH.submodulo) { motivo(f, "submodulo"); continue; }
    if (!ARCH.modos.includes(a.modo)) { motivo(f, "modo"); continue; }
    if (!Object.hasOwn(a, "tamano") || a.tamano === null) { motivo(f, "tamano-desconocido"); continue; }
    if (typeof a.tamano !== "number" || !Number.isInteger(a.tamano) || a.tamano < 0 || a.tamano > topeDeBytes(f)) {
      motivo(f, "tamano");
    }
  }
  // Tamaños conocidos de todo lo no borrado, tenga o no su propio motivo.
  for (const a of archivos) {
    if (esObjeto(a) && a.status !== ARCH.borrado && typeof a.tamano === "number" && Number.isInteger(a.tamano) && a.tamano >= 0) {
      suma += a.tamano;
    }
  }
  if (suma > TABLA.topes.bytes_total) motivos.push({ ruta: "", motivo: "tamano-total" });
  return { clase: motivos.length ? "normas" : "hito", motivos };
}

export const claseDeCambio = (archivos, total, carpetas) => examinarCambio(archivos, total, carpetas).clase;
