// Secciones 3, 8, 9 y 10 del contrato: encargos de paso, pausa, peticiones de
// ideas, borrados, marcas editadas y topes.

import {
  TABLA, ErrorContrato, PERSONAS, BOT, MAX_ID, esObjeto, esEntero, esHex, esHora, horaOIlegible,
  lineasDeCuerpo, leerObjeto, escribirObjeto, clavesExactas,
} from "./base.js";
import { claseDeRuta, dentroDe } from "./clases.js";
import { validarDecision, marcasValidas } from "./comentarios.js";

export const MARCA_PASO = "<!-- paso:v1 -->";
const CLAVES_PASO = ["idea", "etapa", "proyecto", "huella", "responsable", "rama", "desde"];
const ETAPA = new Map(TABLA.etapas.map((e) => [e.etapa, e]));
const PRIMERA = TABLA.etapas[0].etapa;
const TAREAS = Object.keys(TABLA.topes.disparos_al_dia);
const enc = (v) => esEntero(v, 1, 999999999);

export const etapaDe = (nombre) => (typeof nombre === "string" && ETAPA.has(nombre) ? ETAPA.get(nombre) : null);

export function carpetasDePaso(d) {
  return etapaDe(d.etapa).carpetas.map((c) => c.replace("{proyecto}", d.proyecto).replace("{idea}", String(d.idea)));
}

export const rutaEnPaso = (ruta, d) => claseDeRuta(ruta) === "hito" && dentroDe(ruta, carpetasDePaso(d));
export const rutaDeManifiesto = (d) => `salidas/${d.idea}-${d.etapa}/hito.json`;
export const tituloDePaso = (d) => `${etapaDe(d.etapa).titulo} (idea ${d.idea})`;

export function fraseDePaso(d) {
  const [c1, c2] = carpetasDePaso(d);
  return `${etapaDe(d.etapa).nombre} de la idea ${d.idea}. Rama ${d.rama}. Carpetas: ${c1} y ${c2}. Contrato: docs/hitos.md.`;
}

export function construirPaso(d) {
  return {
    titulo: tituloDePaso(d),
    cuerpo: MARCA_PASO + "\n" + escribirObjeto(CLAVES_PASO.map((k) => [k, d[k]])) + "\n" + fraseDePaso(d),
  };
}

function campoDePaso(k, v, d) {
  switch (k) {
    case "idea": return enc(v);
    case "etapa": return etapaDe(v) !== null;
    case "proyecto": return typeof v === "string" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(v) && v.startsWith(`${d.idea}-`);
    case "huella": return esHex(v, 64);
    case "responsable": return PERSONAS.includes(v);
    case "rama": return v === `hito/${d.idea}-${d.etapa}`;
    case "desde": return d.etapa === PRIMERA ? v === "" : esHex(v, 40);
    default: return false;
  }
}

// Lee título y cuerpo sin mirar el autor.
export function analizarPaso(titulo, cuerpo) {
  const mal = (motivo) => ({ datos: null, motivo });
  if (typeof cuerpo !== "string") return mal("sin-marca");
  const l = lineasDeCuerpo(cuerpo);
  if (l[0] !== MARCA_PASO) return mal("sin-marca");
  if (l.length !== 3) return mal("lineas");
  const pares = leerObjeto(l[1]);
  if (pares === null) return mal("json");
  if (!clavesExactas(pares, CLAVES_PASO)) return mal("claves");
  const d = Object.fromEntries(pares);
  for (const [k, v] of pares) if (!campoDePaso(k, v, d)) return mal(`campo:${k}`);
  if (l[2] !== fraseDePaso(d)) return mal("texto");
  if (titulo !== tituloDePaso(d)) return mal("titulo");
  return { datos: d, motivo: null };
}

const delBot = (x) => esObjeto(x) && esObjeto(x.user) && x.user.login === BOT && x.user.type === "Bot";

export function validarPaso(encargo) {
  if (!esObjeto(encargo) || typeof encargo.body !== "string" || lineasDeCuerpo(encargo.body)[0] !== MARCA_PASO) {
    return { datos: null, motivo: "sin-marca" };
  }
  if (!delBot(encargo)) return { datos: null, motivo: "autor" };
  return analizarPaso(encargo.title, encargo.body);
}

export function pasoIntacto(encargo, esperado) {
  if (validarPaso(encargo).motivo !== null) return false;
  // Lo esperado tiene que ser un paso bien formado, con sus claves y ninguna más.
  if (!esObjeto(esperado) || Object.keys(esperado).length !== CLAVES_PASO.length ||
      !CLAVES_PASO.every((k) => Object.hasOwn(esperado, k) && campoDePaso(k, esperado[k], esperado))) return false;
  const e = construirPaso(esperado);
  if (encargo.title !== e.titulo) return false;
  const a = lineasDeCuerpo(encargo.body), b = e.cuerpo.split("\n");
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

export function pasosAbiertos(comentarios, idea) {
  if (!Array.isArray(comentarios) || typeof idea !== "number" || !Number.isInteger(idea)) {
    throw new ErrorContrato("pasos_abiertos: argumentos");
  }
  const abiertos = {};
  const ids = {};
  for (const m of marcasValidas(comentarios, { marca: "paso", encargo: idea })) {
    if (!Object.hasOwn(ids, m.etapa) || m.id < ids[m.etapa]) { ids[m.etapa] = m.id; abiertos[m.etapa] = m.paso; }
  }
  return abiertos;
}

export function pasoDelPortero(encargo, comentarios) {
  if (!Array.isArray(comentarios)) throw new ErrorContrato("paso_del_portero: comentarios");
  const v = validarPaso(encargo);
  if (v.motivo) return v;
  if (!enc(encargo.number)) return { datos: null, motivo: "numero" };
  const abiertos = pasosAbiertos(comentarios, v.datos.idea);
  if (!Object.hasOwn(abiertos, v.datos.etapa) || abiertos[v.datos.etapa] !== encargo.number) {
    return { datos: null, motivo: "constancia" };
  }
  return v;
}

// ---------- tipos y pausa ----------

const nombresDeEtiquetas = (encargo) =>
  (Array.isArray(encargo?.labels) ? encargo.labels : []).map((l) => (typeof l === "string" ? l : l?.name));
const numeroDeEvento = (e) => (esObjeto(e.issue) ? e.issue.number : undefined);

export function puestaDePausa(encargo, eventos) {
  let puesta = null;
  for (const e of Array.isArray(eventos) ? eventos : []) {
    if (!esObjeto(e) || e.event !== "labeled" || !esObjeto(e.label) || e.label.name !== TABLA.etiquetas.pausa) continue;
    if (numeroDeEvento(e) !== encargo.number) continue;
    const h = horaOIlegible(e.created_at);
    if (puesta === null || h > puesta) puesta = h;
  }
  if (puesta !== null) return puesta;
  if (nombresDeEtiquetas(encargo).includes(TABLA.etiquetas.pausa)) return horaOIlegible(encargo.created_at);
  return null;
}

export function tiposDeEncargo(encargo, eventos) {
  const tipos = [];
  if (validarPaso(encargo).motivo === null) tipos.push("hito");
  else if (nombresDeEtiquetas(encargo).includes(TABLA.etiquetas.idea)) tipos.push("idea");
  if (puestaDePausa(encargo, eventos) !== null) tipos.push("pausa");
  return tipos;
}

// El reanudar válido que levanta la pausa, o null.
export function reanudarDe(encargo, eventos, comentarios) {
  const puesta = puestaDePausa(encargo, eventos);
  if (puesta === null) return null;
  const lista = (Array.isArray(comentarios) ? comentarios : []).filter(esObjeto);
  const ctx = { encargo: encargo.number, tipos: ["pausa"], comentarios: lista, borrados: [] };
  for (const c of lista) {
    const v = validarDecision(c, ctx);
    if (v.decision && v.decision.decision === "reanudar" && esHora(c.created_at) && c.created_at > puesta) return v.decision;
  }
  return null;
}

export function pausaVigente(encargo, eventos, comentarios) {
  if (puestaDePausa(encargo, eventos) === null) return false;
  return reanudarDe(encargo, eventos, comentarios) === null;
}

// ---------- peticiones de ideas ----------

export function encargoDePersona(encargo) {
  return esObjeto(encargo) && esObjeto(encargo.user) && PERSONAS.includes(encargo.user.login) && encargo.user.type === "User" &&
    Object.hasOwn(encargo, "performed_via_github_app") && encargo.performed_via_github_app === null;
}

export function pideInventar(encargo) {
  const e = nombresDeEtiquetas(encargo);
  return e.includes(TABLA.etiquetas.inventar) && !e.includes(TABLA.etiquetas.idea) && encargoDePersona(encargo);
}

// ---------- borrados ----------

const esBorrado = (e) => esObjeto(e) && e.event === "comment_deleted";
const delEncargo = (e, n) => { const k = numeroDeEvento(e); return !(typeof k === "number" && Number.isInteger(k)) || k === n; };

export function borradosDe(eventos, encargo) {
  if (!Array.isArray(eventos) || typeof encargo !== "number" || !Number.isInteger(encargo)) throw new ErrorContrato("borrados_de");
  return eventos.filter((e) => esBorrado(e) && delEncargo(e, encargo)).map((e) => (Object.hasOwn(e, "created_at") ? e.created_at : null));
}

export function detalleDeBorrado(e) {
  const id = esObjeto(e) && esEntero(e.id, 1, MAX_ID) ? e.id : 0;
  const hora = esObjeto(e) && esHora(e.created_at) ? e.created_at : "sin dato";
  const login = esObjeto(e) && esObjeto(e.actor) && typeof e.actor.login === "string" && /^[A-Za-z0-9-]{1,39}(\[bot\])?$/.test(e.actor.login)
    ? e.actor.login : "sin dato";
  return `evento ${id}: comentario borrado el ${hora} por ${login}`;
}

const detallesDeAtasco = (comentarios, encargo, motivo) =>
  new Set(marcasValidas(comentarios, { marca: "atasco", encargo }).filter((m) => m.motivo === motivo).map((m) => m.detalle));

export function borradosSinAvisar(eventos, comentarios, encargo) {
  borradosDe(eventos, encargo);
  if (!Array.isArray(comentarios)) throw new ErrorContrato("borrados_sin_avisar");
  const avisados = detallesDeAtasco(comentarios, encargo, "borrado");
  const faltan = [];
  for (const e of eventos) {
    if (!esBorrado(e) || !delEncargo(e, encargo)) continue;
    const d = detalleDeBorrado(e);
    if (!avisados.has(d) && !faltan.includes(d)) faltan.push(d);
  }
  return faltan;
}

// ---------- marcas editadas ----------

const editadaDelBot = (c) => esObjeto(c) && esObjeto(c.user) && c.user.login === BOT && c.user.type === "Bot" &&
  (typeof c.created_at !== "string" || c.created_at !== c.updated_at);

function deEseEncargo(c, encargo) {
  const m = typeof c.issue_url === "string" ? /\/issues\/([0-9]+)$/.exec(c.issue_url) : null;
  return m === null || m[1] === String(encargo);
}

export function marcasEditadas(comentarios, encargo) {
  if (!Array.isArray(comentarios) || typeof encargo !== "number" || !Number.isInteger(encargo)) throw new ErrorContrato("marcas_editadas");
  const ids = [];
  for (const c of comentarios) {
    if (!editadaDelBot(c) || !deEseEncargo(c, encargo)) continue;
    const id = esEntero(c.id, 1, MAX_ID) ? c.id : 0;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

export const detalleDeMarcaEditada = (id) => `comentario ${esEntero(id, 1, MAX_ID) ? id : 0}: marca del portero editada u ocultada`;

export function marcasEditadasSinAvisar(comentarios, encargo) {
  const ids = marcasEditadas(comentarios, encargo);
  const avisados = detallesDeAtasco(comentarios, encargo, "marca-editada");
  return ids.filter((id) => !avisados.has(detalleDeMarcaEditada(id)));
}

// ---------- topes ----------

export function esFecha(s) {
  if (typeof s !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return false;
  const [a, m, d] = s.split("-").map(Number);
  if (a < 2000 || a > 2999 || m < 1 || m > 12 || d < 1) return false;
  const dias = [31, a % 4 === 0 && (a % 100 !== 0 || a % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d <= dias[m - 1];
}

function comprobarTopes(comentarios, eventos, tarea) {
  if (!Array.isArray(comentarios) || !Array.isArray(eventos) || !TAREAS.includes(tarea)) throw new ErrorContrato("topes: argumentos");
}

const delDia = (hora, dia) => !esHora(hora) || hora.startsWith(dia + "T");

export function disparosDelDia(comentarios, eventos, tarea, dia) {
  comprobarTopes(comentarios, eventos, tarea);
  if (!esFecha(dia)) throw new ErrorContrato("disparos_del_dia: día");
  const lista = comentarios.filter(esObjeto);
  let n = marcasValidas(lista, { marca: "lanzado" }).filter((m) => m.tarea === tarea && delDia(m.hora, dia)).length;
  n += eventos.filter((e) => esBorrado(e) && delDia(e.created_at, dia)).length;
  n += lista.filter((c) => editadaDelBot(c) && delDia(c.updated_at, dia)).length;
  return n;
}

export function rondasDe(comentarios, eventos, encargo, tarea) {
  comprobarTopes(comentarios, eventos, tarea);
  if (typeof encargo !== "number" || !Number.isInteger(encargo)) throw new ErrorContrato("rondas_de: encargo");
  const lista = comentarios.filter(esObjeto);
  const marcas = marcasValidas(lista, { marca: "lanzado", encargo }).filter((m) => m.tarea === tarea);
  const extra = borradosDe(eventos, encargo).length + marcasEditadas(lista, encargo).length;
  const cambios = marcas.filter((m) => m.causa !== 0).length + extra;
  return { ronda: marcas.length + extra + 1, cambios, quedan: Math.max(0, TABLA.topes.rondas_de_cambios - cambios) };
}
