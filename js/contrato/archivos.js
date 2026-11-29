// Sección 4 del contrato: hito.json, criterios.json, CSV, curvas, BOM y la
// comprobación decisiva.

import { TABLA, esObjeto, esEntero, esHex, esLinea, esTexto, decodificar, largo, prohibidoEnLinea } from "./base.js";
import { rutaEnPaso, rutaDeManifiesto, esFecha } from "./encargos.js";
import { extension } from "./clases.js";

const PRIMERA = TABLA.etapas[0].etapa;
const MAX_JSON = TABLA.topes.bytes_de_manifiesto;

// ---------- JSON ----------

function bienFormado(v) {
  if (typeof v === "string") return v.isWellFormed();
  if (typeof v === "number") return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(bienFormado);
  if (esObjeto(v)) return Object.keys(v).every((k) => k.isWellFormed() && bienFormado(v[k]));
  return true;
}

// Bytes a valor: { valor } o { motivo: tamano | utf8 | json }.
export function leerJson(bytes) {
  if (bytes.length > MAX_JSON) return { motivo: "tamano" };
  const t = decodificar(bytes);
  if (t === null) return { motivo: "utf8" };
  let v;
  try { v = JSON.parse(t); } catch { return { motivo: "json" }; }
  if (!bienFormado(v)) return { motivo: "json" };
  return { valor: v, motivo: null };
}

const clavesSon = (o, claves) => esObjeto(o) && Object.keys(o).length === claves.length && claves.every((k) => Object.hasOwn(o, k));
const entero = (v, min, max) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const numONull = (v) => v === null || (typeof v === "number" && Number.isFinite(v));
const unidad = (v) => v === "" || esLinea(v, 16);
const NOMBRE = /^[a-z][a-z0-9_]{0,39}$/;
const limitesBien = (a, b) => numONull(a) && numONull(b) && !(a !== null && b !== null && a > b);

// ---------- hito.json ----------

const CLAVES_HITO = ["contrato", "idea", "etapa", "proyecto", "encargo", "titulo", "resumen", "comprobaciones",
  "textos", "tablas", "curvas", "figuras", "limitaciones", "archivos"];
const CLAVES_LISTA = {
  comprobaciones: ["nombre", "valor", "unidad", "minimo", "maximo", "origen_limite", "medido_por"],
  textos: ["ruta", "titulo"], tablas: ["ruta", "titulo"],
  curvas: ["ruta", "titulo", "x", "series", "etiqueta_x", "etiqueta_y", "escala_x"],
  figuras: ["ruta", "pie"],
  archivos: ["ruta", "huella", "bytes"],
};
const EXT_DE = { textos: "md", tablas: "csv", curvas: "csv", figuras: "png" };

function listaDe(v, max, cada, min = 0) {
  return Array.isArray(v) && v.length >= min && v.length <= max && v.every(cada);
}

function camposDeHito(h, paso) {
  const propia = rutaDeManifiesto(paso);
  const rutaDeLista = (r) => typeof r === "string" && r !== propia && rutaEnPaso(r, paso);
  const nombres = new Set();
  const comprobacion = (c) => {
    if (!clavesSon(c, CLAVES_LISTA.comprobaciones)) return false;
    if (typeof c.nombre !== "string" || !NOMBRE.test(c.nombre) || nombres.has(c.nombre)) return false;
    nombres.add(c.nombre);
    return numONull(c.valor) && unidad(c.unidad) && limitesBien(c.minimo, c.maximo) &&
      ["criterios", "normas", "agente"].includes(c.origen_limite) && ["ci", "agente"].includes(c.medido_por);
  };
  const texto = (lista) => (e) => clavesSon(e, CLAVES_LISTA[lista]) && rutaDeLista(e.ruta) && esLinea(e.titulo, 200);
  const curva = (e) => clavesSon(e, CLAVES_LISTA.curvas) && rutaDeLista(e.ruta) && esLinea(e.titulo, 200) &&
    esLinea(e.x, 40) && Array.isArray(e.series) && e.series.length >= 1 && e.series.length <= 8 &&
    e.series.every((s) => esLinea(s, 40)) && new Set(e.series).size === e.series.length &&
    esLinea(e.etiqueta_x, 60) && esLinea(e.etiqueta_y, 60) && (e.escala_x === "lineal" || e.escala_x === "log");
  const figura = (e) => clavesSon(e, CLAVES_LISTA.figuras) && rutaDeLista(e.ruta) && esLinea(e.pie, 200);
  const rutasVistas = new Set();
  const archivo = (e) => {
    if (!clavesSon(e, CLAVES_LISTA.archivos) || typeof e.ruta !== "string") return false;
    if (e.ruta === propia || !rutaEnPaso(e.ruta, paso) || rutasVistas.has(e.ruta)) return false;
    rutasVistas.add(e.ruta);
    if (e.huella === null && e.bytes === null) return true;
    return esHex(e.huella, 40) && entero(e.bytes, 0, 999999999);
  };
  const reglas = {
    contrato: (v) => v === 1,
    idea: (v) => v === paso.idea,
    etapa: (v) => v === paso.etapa,
    proyecto: (v) => v === paso.proyecto,
    encargo: (v) => v === paso.encargo,
    titulo: (v) => esLinea(v, 120),
    resumen: (v) => esTexto(v, 2000),
    comprobaciones: (v) => listaDe(v, 50, comprobacion),
    textos: (v) => listaDe(v, 12, texto("textos")),
    tablas: (v) => listaDe(v, 12, texto("tablas")),
    curvas: (v) => listaDe(v, 12, curva),
    figuras: (v) => listaDe(v, 12, figura),
    limitaciones: (v) => listaDe(v, 20, (s) => esLinea(s, 300)),
    archivos: (v) => listaDe(v, TABLA.topes.archivos_de_manifiesto, archivo, 1),
  };
  for (const k of CLAVES_HITO) if (!reglas[k](h[k])) return `campo:${k}`;
  return null;
}

// Rutas que nombra el PR, en su orden, y si deja contenido en cada una.
function rutasDelPr(archivos) {
  const orden = [];
  const contenido = new Map(); // ruta -> entrada con contenido, o null
  const nombrar = (r) => { if (!contenido.has(r)) { orden.push(r); contenido.set(r, null); } };
  for (const a of archivos) {
    nombrar(a.filename);
    if (a.status !== TABLA.archivo.borrado) contenido.set(a.filename, a);
    if (typeof a.previous_filename === "string") nombrar(a.previous_filename);
  }
  return { orden, contenido };
}

export function validarHito(bytes, paso, archivos, criterios) {
  const j = leerJson(bytes);
  if (j.motivo) return j.motivo;
  const h = j.valor;
  if (!clavesSon(h, CLAVES_HITO)) return "claves";
  const campo = camposDeHito(h, paso);
  if (campo) return campo;
  const enManifiesto = new Map(h.archivos.map((e) => [e.ruta, e]));
  for (const lista of ["textos", "tablas", "curvas", "figuras"]) {
    for (const e of h[lista]) {
      const m = enManifiesto.get(e.ruta);
      if (!m || m.huella === null || extension(e.ruta) !== EXT_DE[lista]) return `referencia:${e.ruta}`;
    }
  }
  const propia = rutaDeManifiesto(paso);
  if (!Array.isArray(archivos) || !archivos.every((a) => esObjeto(a) && typeof a.filename === "string")) return "sin-manifiesto";
  if (!archivos.some((a) => a.filename === propia && a.status !== TABLA.archivo.borrado)) return "sin-manifiesto";
  const { orden, contenido } = rutasDelPr(archivos);
  const delPr = orden.filter((r) => r !== propia);
  for (const r of delPr) if (!enManifiesto.has(r)) return `falta-en-manifiesto:${r}`;
  const nombradas = new Set(delPr);
  for (const e of h.archivos) if (!nombradas.has(e.ruta)) return `sobra-en-manifiesto:${e.ruta}`;
  for (const e of h.archivos) {
    const a = contenido.get(e.ruta);
    const bien = a ? e.huella !== null && typeof a.sha === "string" && e.huella === a.sha && e.bytes === a.tamano
      : e.huella === null && e.bytes === null;
    if (!bien) return `no-cuadra:${e.ruta}`;
  }
  if (paso.etapa !== PRIMERA && (criterios === null || criterios === undefined)) return "sin-criterios";
  const deEtapa = paso.etapa === PRIMERA || !esObjeto(criterios) || !Array.isArray(criterios.criterios)
    ? [] : criterios.criterios.filter((c) => esObjeto(c) && c.etapa === paso.etapa);
  const porNombre = new Map(h.comprobaciones.map((c) => [c.nombre, c]));
  for (const k of deEtapa) {
    const c = porNombre.get(k.nombre);
    if (!c || c.unidad !== k.unidad || c.minimo !== k.minimo || c.maximo !== k.maximo ||
        c.origen_limite !== "criterios" || c.medido_por !== "ci") return `criterio:${k.nombre}`;
  }
  const nombresDeEtapa = new Set(deEtapa.map((k) => k.nombre));
  for (const c of h.comprobaciones) {
    if (c.origen_limite === "criterios" && !nombresDeEtapa.has(c.nombre)) return `criterio:${c.nombre}`;
  }
  return null;
}

// ---------- criterios.json ----------

export function validarCriterios(bytes, paso) {
  const j = leerJson(bytes);
  if (j.motivo) return j.motivo;
  const c = j.valor;
  if (!clavesSon(c, ["contrato", "proyecto", "criterios"])) return "claves";
  if (c.contrato !== 1) return "campo:contrato";
  if (c.proyecto !== paso.proyecto) return "campo:proyecto";
  const etapas = TABLA.etapas.slice(1).map((e) => e.etapa);
  const vistos = new Set();
  const criterio = (k) => {
    if (!clavesSon(k, ["nombre", "etapa", "unidad", "minimo", "maximo", "origen"])) return false;
    if (typeof k.nombre !== "string" || !NOMBRE.test(k.nombre) || vistos.has(k.nombre)) return false;
    vistos.add(k.nombre);
    return etapas.includes(k.etapa) && unidad(k.unidad) && limitesBien(k.minimo, k.maximo) &&
      (k.minimo !== null || k.maximo !== null) && esLinea(k.origen, 300);
  };
  if (!listaDe(c.criterios, 50, criterio, 1)) return "campo:criterios";
  return null;
}

// ---------- CSV ----------

function partirLinea(l) {
  const campos = [];
  let i = 0;
  for (;;) {
    if (l[i] === '"') {
      let s = "";
      i++;
      for (;;) {
        if (i >= l.length) return null;
        if (l[i] === '"') {
          if (l[i + 1] === '"') { s += '"'; i += 2; continue; }
          i++;
          break;
        }
        s += l[i++];
      }
      campos.push(s);
      if (i === l.length) return campos;
      if (l[i] !== ",") return null;
      i++;
    } else {
      const fin = l.indexOf(",", i);
      const s = fin < 0 ? l.slice(i) : l.slice(i, fin);
      if (s.includes('"')) return null;
      campos.push(s);
      if (fin < 0) return campos;
      i = fin + 1;
    }
  }
}

// Bytes a { filas, motivo }. `cabecera`, si se da, es la que tiene que tener.
export function leerCsv(bytes, maximo = TABLA.topes.filas_de_csv, cabecera = null) {
  const mal = (motivo) => ({ filas: null, motivo });
  if (bytes.length > TABLA.topes.bytes_por_extension.csv) return mal("tamano");
  const t = decodificar(bytes);
  if (t === null) return mal("utf8");
  if (t === "" || !t.endsWith("\n")) return mal("salto-final");
  const lineas = t.slice(0, -1).split("\n");
  for (const l of lineas) for (const c of l) if (prohibidoEnLinea(c.codePointAt(0))) return mal("caracter");
  const filas = [];
  for (const l of lineas) {
    const f = partirLinea(l);
    if (f === null) return mal("comillas");
    filas.push(f);
  }
  const cab = filas[0];
  if (cab.some((c) => c === "") || new Set(cab).size !== cab.length) return mal("cabecera");
  if (cabecera && (cab.length !== cabecera.length || cab.some((c, i) => c !== cabecera[i]))) return mal("cabecera");
  if (filas.some((f) => f.length !== cab.length)) return mal("columnas");
  if (filas.length < 2 || filas.length - 1 > maximo) return mal("filas");
  return { filas, motivo: null };
}

export const esNumeroDeCsv = (s) =>
  typeof s === "string" && /^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/.test(s) && Number.isFinite(Number(s));

export function validarCurva(bytes, curva) {
  const r = leerCsv(bytes);
  if (r.motivo) return r.motivo;
  const cab = r.filas[0];
  for (const col of [curva.x, ...curva.series]) if (!cab.includes(col)) return `columna:${col}`;
  const ix = cab.indexOf(curva.x);
  for (let f = 1; f < r.filas.length; f++) {
    for (let c = 0; c < cab.length; c++) {
      const v = r.filas[f][c];
      if (!esNumeroDeCsv(v) || (c === ix && curva.escala_x === "log" && !(Number(v) > 0))) return `celda:${f + 1}:${cab[c]}`;
    }
  }
  return null;
}

// Una curva lista para dibujar: { x: [...], series: { nombre: [...] } }.
export function datosDeCurva(filas, curva) {
  const cab = filas[0];
  const col = (n) => filas.slice(1).map((f) => Number(f[cab.indexOf(n)]));
  return { x: col(curva.x), series: Object.fromEntries(curva.series.map((s) => [s, col(s)])) };
}

// ---------- BOM ----------

const B = TABLA.bom;
const SIN = B.sin_dato;

export function validarBom(bytes) {
  const r = leerCsv(bytes, TABLA.topes.filas_de_bom, B.columnas);
  if (r.motivo) return r.motivo;
  const vistos = new Set();
  for (let f = 1; f < r.filas.length; f++) {
    const fila = Object.fromEntries(B.columnas.map((c, i) => [c, r.filas[f][i]]));
    const mal = (col) => `celda:${f + 1}:${col}`;
    const des = fila.designador.split(" ");
    if (!des.every((d) => /^[A-Z]{1,3}[0-9]{1,4}$/.test(d))) return mal("designador");
    if (!/^[1-9][0-9]{0,3}$/.test(fila.cantidad) || Number(fila.cantidad) !== des.length) return mal("cantidad");
    if (!esLinea(fila.fabricante, 100)) return mal("fabricante");
    if (!esLinea(fila.referencia, 100)) return mal("referencia");
    if (!/^C[0-9]{1,10}$/.test(fila.jlcpcb)) return mal("jlcpcb");
    if (!B.tipos.includes(fila.tipo)) return mal("tipo");
    const sinPrecio = fila.precio === SIN;
    if (!sinPrecio && !/^(0|[1-9][0-9]{0,8})(\.[0-9]{1,6})?$/.test(fila.precio)) return mal("precio");
    if (sinPrecio ? fila.moneda !== SIN : !B.monedas.includes(fila.moneda)) return mal("moneda");
    if (fila.stock !== SIN && !/^(0|[1-9][0-9]{0,11})$/.test(fila.stock)) return mal("stock");
    if (!esFecha(fila.fecha)) return mal("fecha");
    if (fila.enlace !== B.enlace + fila.jlcpcb) return mal("enlace");
    for (const d of des) {
      if (vistos.has(d)) return mal("designador");
      vistos.add(d);
    }
  }
  return null;
}

// Filas de la BOM como objetos, para pintarlas.
export const piezasDeBom = (filas) => filas.slice(1).map((f) => Object.fromEntries(B.columnas.map((c, i) => [c, f[i]])));

// ---------- medidas y comprobación decisiva ----------

const TOL = TABLA.tolerancia_de_medida;

export function medidasIguales(a, b) {
  if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b)) return false;
  const d = Math.abs(a - b);
  return d <= TOL.absoluta || d <= TOL.relativa * Math.max(Math.abs(a), Math.abs(b));
}

export function dentroDeLimites(valor, minimo, maximo) {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return false;
  return (minimo === null || valor >= minimo) && (maximo === null || valor <= maximo);
}

export function juzgarComprobacion(resultado, pr, cabeza, main) {
  const forma = clavesSon(resultado, ["pr", "cabeza", "main", "motivos"]) && entero(resultado.pr, 1, 999999999) &&
    esHex(resultado.cabeza, 40) && esHex(resultado.main, 40) &&
    listaDe(resultado.motivos, 50, (m) => esLinea(m, 300));
  if (!forma) return { motivo: "otro", detalle: "comprobacion ilegible" };
  if (resultado.pr !== pr || resultado.cabeza !== cabeza) return { motivo: "otro", detalle: "comprobacion de otra cabeza" };
  if (resultado.main !== main) return { motivo: "main-movido", detalle: `comprobada con ${resultado.main}` };
  if (resultado.motivos.length === 0) return null;
  const m = resultado.motivos[0];
  if (m === "conflicto") return { motivo: "rama", detalle: "conflicto" };
  if (m.startsWith("pisado:") && esLinea(m.slice(7), 300)) return { motivo: "pisado", detalle: m.slice(7) };
  return { motivo: "comprobacion", detalle: m };
}

export { largo };
