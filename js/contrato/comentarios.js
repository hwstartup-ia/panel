// Secciones 6 y 7 del contrato: decisiones de las personas y marcas del portero.

import {
  TABLA, ErrorContrato, PERSONAS, BOT, MAX_ID, tiene, esObjeto, esEntero, esHex, esHora, horaOIlegible,
  esLinea, lineasDeCuerpo, leerObjeto, escribirObjeto, clavesExactas,
} from "./base.js";

export const MARCA_DECISION = "<!-- decision:v1 -->";
export const MARCA_PORTERO = "<!-- portero:v1 -->";

const enc = (v) => esEntero(v, 1, 999999999);
const hex40 = (v) => esHex(v, 40);
const hex64 = (v) => esHex(v, 64);
const hex32 = (v) => esHex(v, 32);
const persona = (v) => PERSONAS.includes(v);
const idValido = (v) => esEntero(v, 1, MAX_ID);
const TAREAS = Object.keys(TABLA.topes.disparos_al_dia); // ideas, novedad, implementador
const ETAPAS = TABLA.etapas.map((e) => e.etapa);

// ---------- decisiones ----------

const CLAVES_DECISION = {
  hito: ["tipo", "encargo", "pr", "commit", "manifiesto", "decision", "frase", "unico"],
  idea: ["tipo", "encargo", "huella", "decision", "responsable", "frase", "unico"],
  pausa: ["tipo", "encargo", "decision", "unico"],
};
const DECISIONES = { hito: ["aprobar", "cambios"], idea: ["aprobar", "cambios", "descartar"], pausa: ["reanudar"] };

function campoDeDecision(nombre, v, d) {
  switch (nombre) {
    case "encargo": case "pr": return enc(v);
    case "commit": case "manifiesto": return hex40(v);
    case "huella": return hex64(v);
    case "unico": return hex32(v);
    case "decision": return DECISIONES[d.tipo].includes(v);
    case "responsable": return d.decision === "aprobar" ? persona(v) : v === "";
    case "frase": return d.decision === "aprobar" ? v === "" : esLinea(v, 500);
    default: return false;
  }
}

// Comprobaciones 6 a 10 sobre el cuerpo: lo que hace analizar_decision.
export function analizarDecision(cuerpo) {
  if (typeof cuerpo !== "string") return { motivo: "sin-marca", datos: null };
  const l = lineasDeCuerpo(cuerpo);
  if (l[0] !== MARCA_DECISION) return { motivo: "sin-marca", datos: null };
  if (l.length !== 2) return { motivo: "lineas", datos: null };
  const pares = leerObjeto(l[1]);
  if (pares === null) return { motivo: "json", datos: null };
  // `tipo` tiene que ser un texto: Object.hasOwn convertiría una lista ["idea"] en "idea".
  if (pares.length === 0 || pares[0][0] !== "tipo" || typeof pares[0][1] !== "string" || !Object.hasOwn(CLAVES_DECISION, pares[0][1])) {
    return { motivo: "tipo", datos: null };
  }
  const tipo = pares[0][1];
  if (!clavesExactas(pares, CLAVES_DECISION[tipo])) return { motivo: "claves", datos: null };
  const d = Object.fromEntries(pares);
  for (const [k, v] of pares.slice(1)) if (!campoDeDecision(k, v, d)) return { motivo: `campo:${k}`, datos: null };
  return { motivo: null, datos: d };
}

export function construirDecision(datos) {
  const claves = CLAVES_DECISION[datos.tipo];
  return MARCA_DECISION + "\n" + escribirObjeto(claves.map((k) => [k, datos[k]]));
}

const deUnaPersona = (c) => esObjeto(c.user) && persona(c.user.login) && c.user.type === "User";
const sinApp = (c) => Object.hasOwn(c, "performed_via_github_app") && c.performed_via_github_app === null;
const sinEditar = (c) => typeof c.created_at === "string" && typeof c.updated_at === "string" && c.created_at === c.updated_at;
const terminaEn = (url, n) => typeof url === "string" && url.endsWith(`/issues/${n}`);

// Comprobaciones 1 a 10 (bien escrita) y la decisión leída.
function bienEscrita(c) {
  if (!esObjeto(c) || typeof c.body !== "string" || lineasDeCuerpo(c.body)[0] !== MARCA_DECISION) return { motivo: "sin-marca" };
  if (!idValido(c.id)) return { motivo: "sin-id" };
  if (!deUnaPersona(c)) return { motivo: "autor" };
  if (!sinApp(c)) return { motivo: "app" };
  if (!sinEditar(c)) return { motivo: "editado" };
  const a = analizarDecision(c.body);
  return a.motivo ? { motivo: a.motivo } : { motivo: null, datos: a.datos };
}

const OBLIGATORIAS = ["encargo", "tipos", "comentarios", "borrados"];

export function validarDecision(comentario, contexto) {
  if (!esObjeto(contexto) || !OBLIGATORIAS.every((k) => Object.hasOwn(contexto, k))) {
    throw new ErrorContrato("contexto incompleto");
  }
  const b = bienEscrita(comentario);
  if (b.motivo) return { decision: null, motivo: b.motivo };
  const d = b.datos;
  const mal = (motivo) => ({ decision: null, motivo });
  const tipos = Array.isArray(contexto.tipos) ? contexto.tipos : [];
  if (!tipos.includes(d.tipo)) return mal("otro-tipo");
  if (d.encargo !== contexto.encargo || !terminaEn(comentario.issue_url, d.encargo)) return mal("encargo");
  if (d.tipo === "hito") {
    for (const k of ["pr", "commit", "manifiesto"]) {
      if (contexto[k] === null || contexto[k] === undefined || d[k] !== contexto[k]) return mal(k);
    }
  }
  if (d.tipo === "idea" && (contexto.huella === null || contexto.huella === undefined || d.huella !== contexto.huella)) {
    return mal("huella");
  }
  const otros = Array.isArray(contexto.comentarios) ? contexto.comentarios : [];
  for (const o of otros) {
    if (!esObjeto(o) || !idValido(o.id) || o.id >= comentario.id) continue;
    const bo = bienEscrita(o);
    if (!bo.motivo && bo.datos.unico === d.unico) return mal("unico");
  }
  return { decision: { ...d, autor: comentario.user.login, comentario: comentario.id }, motivo: null };
}

// ---------- marcas del portero ----------

const CLAVES_MARCA = {
  lanzado: ["marca", "encargo", "tarea", "ronda", "causa", "huella"],
  "listo:hito": ["marca", "tipo", "encargo", "pr", "commit", "manifiesto"],
  "listo:idea": ["marca", "tipo", "encargo", "huella", "comentario"],
  usada: ["marca", "encargo", "comentario", "autor", "decision", "unico"],
  entro: ["marca", "encargo", "pr", "commit", "fusion", "por"],
  paso: ["marca", "encargo", "etapa", "paso"],
  atasco: ["marca", "encargo", "motivo", "detalle", "comentario", "commit"],
};

export const MOTIVOS_DE_ATASCO = [
  "decision", "clase", "manifiesto", "encargo-editado", "idea", "veredicto", "rama", "pisado", "main-movido",
  "comprobacion", "fusion", "disparo", "sin-respuesta", "tope-diario", "tope-rondas", "responsable", "borrado",
  "marca-editada", "otro",
];

const claveDeMarca = (d) => (d.marca === "listo" ? `listo:${d.tipo}` : d.marca);

function campoDeMarca(nombre, v, d) {
  const m = d.marca;
  switch (nombre) {
    case "encargo": case "pr": case "paso": return enc(v);
    case "tarea": return TAREAS.includes(v);
    case "ronda": return esEntero(v, 1, 99);
    case "causa": return esEntero(v, 0, MAX_ID);
    case "huella": return hex64(v);
    case "tipo": return v === "hito" || v === "idea";
    case "commit": return m === "atasco" ? v === "" || hex40(v) : hex40(v);
    case "manifiesto": case "fusion": return hex40(v);
    case "comentario": return m === "atasco" ? esEntero(v, 0, MAX_ID) : idValido(v);
    case "autor": return persona(v);
    case "decision": return ["aprobar", "cambios", "descartar", "reanudar"].includes(v);
    case "unico": return hex32(v);
    case "por": return Array.isArray(v) && (v.length === 1 ? persona(v[0]) : v.length === 2 && v[0] === PERSONAS[0] && v[1] === PERSONAS[1]);
    case "etapa": return ETAPAS.includes(v);
    case "motivo": return MOTIVOS_DE_ATASCO.includes(v);
    case "detalle": return esLinea(v, 300);
    default: return false;
  }
}

export function fraseDeMarca(d) {
  switch (claveDeMarca(d)) {
    case "lanzado": return `Lanzado: ${d.tarea}, ronda ${d.ronda}.`;
    case "listo:hito": return `Listo para ver: ${TABLA.panel}#encargo=${d.encargo}`;
    case "listo:idea": return `Lista para decidir: ${TABLA.panel}#encargo=${d.encargo}`;
    case "usada": return `Decisión usada: ${d.decision} de ${d.autor}.`;
    case "entro": return `Entró en main. Aprobado por ${d.por.join(" y ")}.`;
    case "paso": return `Abierto el encargo ${d.paso}: ${TABLA.etapas.find((e) => e.etapa === d.etapa).titulo}.`;
    case "atasco": return `Atasco (${d.motivo}): ${d.detalle}`;
    default: return "";
  }
}

export function construirMarca(datos) {
  const claves = CLAVES_MARCA[claveDeMarca(datos)];
  return MARCA_PORTERO + "\n" + escribirObjeto(claves.map((k) => [k, datos[k]])) + "\n" + fraseDeMarca(datos);
}

// Comprobaciones 6 a 10 sobre el cuerpo.
export function analizarMarca(cuerpo) {
  if (typeof cuerpo !== "string") return { motivo: "sin-marca", datos: null };
  const l = lineasDeCuerpo(cuerpo);
  if (l[0] !== MARCA_PORTERO) return { motivo: "sin-marca", datos: null };
  if (l.length !== 3) return { motivo: "lineas", datos: null };
  const pares = leerObjeto(l[1]);
  if (pares === null) return { motivo: "json", datos: null };
  const marca = pares[0]?.[0] === "marca" ? pares[0][1] : null;
  const conocida = ["lanzado", "listo", "usada", "entro", "paso", "atasco"].includes(marca);
  if (!conocida || (marca === "listo" && !(pares[1]?.[0] === "tipo" && (pares[1][1] === "hito" || pares[1][1] === "idea")))) {
    return { motivo: "marca", datos: null };
  }
  const d0 = { marca, tipo: marca === "listo" ? pares[1][1] : undefined };
  if (!clavesExactas(pares, CLAVES_MARCA[claveDeMarca(d0)])) return { motivo: "claves", datos: null };
  const d = Object.fromEntries(pares);
  for (const [k, v] of pares.slice(1)) if (!campoDeMarca(k, v, d)) return { motivo: `campo:${k}`, datos: null };
  if (l[2] !== fraseDeMarca(d)) return { motivo: "texto", datos: null };
  return { motivo: null, datos: d };
}

export const delBot = (c) => esObjeto(c) && esObjeto(c.user) && c.user.login === BOT && c.user.type === "Bot";

export function validarMarca(c) {
  const mal = (motivo) => ({ marca: null, motivo });
  if (!esObjeto(c) || typeof c.body !== "string" || lineasDeCuerpo(c.body)[0] !== MARCA_PORTERO) return mal("sin-marca");
  if (!idValido(c.id)) return mal("sin-id");
  if (!delBot(c)) return mal("autor");
  if (!(esObjeto(c.performed_via_github_app) && c.performed_via_github_app.slug === "github-actions")) return mal("app");
  if (!sinEditar(c)) return mal("editado");
  const a = analizarMarca(c.body);
  if (a.motivo) return mal(a.motivo);
  if (!terminaEn(c.issue_url, a.datos.encargo)) return mal("encargo");
  return { marca: { ...a.datos, id: c.id }, motivo: null };
}

// Las marcas válidas de una lista de comentarios, opcionalmente de un tipo y un encargo.
export function marcasValidas(comentarios, { marca, encargo } = {}) {
  const out = [];
  for (const c of comentarios) {
    const v = validarMarca(c);
    if (!v.marca) continue;
    if (marca && v.marca.marca !== marca) continue;
    if (encargo !== undefined && v.marca.encargo !== encargo) continue;
    out.push({ ...v.marca, hora: c.created_at });
  }
  return out;
}

// ---------- decisiones vigentes ----------

export function decisionesVigentes(comentarios, contexto) {
  if (!esObjeto(contexto) || !["encargo", "tipos", "borrados"].every((k) => Object.hasOwn(contexto, k)) ||
      !Array.isArray(contexto.borrados)) {
    throw new ErrorContrato("contexto incompleto");
  }
  if (!Array.isArray(comentarios)) throw new ErrorContrato("comentarios no es una lista");
  const lista = comentarios.filter(esObjeto);
  const ctx = { ...contexto, comentarios: lista };
  const decisiones = [];
  const rechazadas = [];
  let corte = 0;
  const horas = [];
  for (const b of contexto.borrados) horas.push(horaOIlegible(b));
  for (const c of lista) {
    if (idValido(c.id) && deUnaPersona(c) && sinApp(c) && !sinEditar(c)) {
      corte = Math.max(corte, c.id);
      horas.push(horaOIlegible(c.updated_at));
    }
    const v = validarDecision(c, ctx);
    if (v.decision) decisiones.push({ ...v.decision, hora: c.created_at });
    else if (v.motivo !== "sin-marca") rechazadas.push({ comentario: idValido(c.id) ? c.id : 0, motivo: v.motivo });
  }
  const usadas = marcasValidas(lista, { marca: "usada", encargo: contexto.encargo });
  for (const d of decisiones) {
    d.usada = usadas.some((u) => u.comentario === d.comentario && u.autor === d.autor && u.decision === d.decision &&
      u.unico === d.unico && u.id > d.comentario);
  }
  decisiones.sort((a, b) => a.comentario - b.comentario);
  rechazadas.sort((a, b) => a.comentario - b.comentario);
  const descartada = usadas.some((u) => u.decision === "descartar");
  const corte_hora = horas.length ? horas.reduce((a, b) => (b > a ? b : a)) : "";
  return { decisiones, rechazadas, corte, corte_hora, descartada };
}

function comprobarVigentes(v) {
  if (!esObjeto(v) || !Object.hasOwn(v, "corte_hora") || typeof v.corte_hora !== "string") {
    throw new ErrorContrato("vigentes sin corte_hora");
  }
}

const cuentaTrasCortes = (d, v) => d.comentario > v.corte && esHora(d.hora) && d.hora > v.corte_hora;
const menorId = (lista) => lista.reduce((a, b) => (b.comentario < a.comentario ? b : a));

export function resolverHito(v) {
  comprobarVigentes(v);
  const ds = (v.decisiones || []).filter((d) => d.tipo === "hito");
  const cambios = ds.filter((d) => d.decision === "cambios");
  if (cambios.length) {
    const sin = cambios.filter((d) => !d.usada);
    return sin.length ? menorId(sin) : null;
  }
  const ap = ds.filter((d) => d.decision === "aprobar" && !d.usada && cuentaTrasCortes(d, v));
  return ap.length ? menorId(ap) : null;
}

export function resolverIdea(v) {
  comprobarVigentes(v);
  const res = (resultado, usar = [], responsable = "", faltan = []) => ({ resultado, usar, responsable, faltan });
  if (v.descartada === true) return res("descartar");
  const ds = (v.decisiones || []).filter((d) => d.tipo === "idea");
  const desc = ds.filter((d) => d.decision === "descartar");
  if (desc.length) return res("descartar", [menorId(desc)]);
  const cambios = ds.filter((d) => d.decision === "cambios");
  if (cambios.length) {
    const sin = cambios.filter((d) => !d.usada);
    return res("cambios", sin.length ? [menorId(sin)] : []);
  }
  const ultima = {};
  for (const d of ds) {
    if (d.decision !== "aprobar" || !cuentaTrasCortes(d, v)) continue;
    if (!ultima[d.autor] || d.comentario > ultima[d.autor].comentario) ultima[d.autor] = d;
  }
  const faltan = PERSONAS.filter((p) => !ultima[p]);
  if (faltan.length) return res("falta", [], "", faltan);
  const [a, b] = PERSONAS.map((p) => ultima[p]);
  if (a.responsable !== b.responsable) return res("responsable");
  return res("aprobar", [a, b].filter((d) => !d.usada), a.responsable);
}

// ---------- lanzamientos y veredicto ----------

export function yaLanzado(comentarios, encargo, tarea, causa, huella) {
  return marcasValidas(Array.isArray(comentarios) ? comentarios : [], { marca: "lanzado", encargo })
    .some((m) => m.tarea === tarea && m.causa === causa && (huella === null || huella === undefined || m.huella === huella));
}

export function esVeredicto(c) {
  return esObjeto(c) && idValido(c.id) && esObjeto(c.user) && c.user.login === TABLA.nube.cuenta && c.user.type === "User" &&
    esObjeto(c.performed_via_github_app) && c.performed_via_github_app.slug === TABLA.nube.app && sinEditar(c) &&
    typeof c.body === "string" && c.body.startsWith(TABLA.veredicto);
}

export function veredictoDeParecidos(comentarios, lanzado) {
  let mejor = null;
  for (const c of Array.isArray(comentarios) ? comentarios : []) {
    if (!esVeredicto(c) || !(c.id > lanzado)) continue;
    if (mejor === null || c.id < mejor) mejor = c.id;
  }
  return mejor;
}

export { tiene };
