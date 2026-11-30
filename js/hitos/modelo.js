// Modelo del modo con hitos: de lo leído a lo que se pinta. Puro.
// El panel no decide nada: enseña lo que dicen las marcas del portero y las
// decisiones, calculado con las mismas funciones del contrato.

import {
  TABLA, PERSONAS, esObjeto, validarMarca, decisionesVigentes, resolverIdea, huellaDeIdea, tiposDeEncargo,
  borradosDe, pasoDelPortero, marcasEditadas, pausaVigente, puestaDePausa, reanudarDe, esVeredicto,
  pideInventar, detalleDeBorrado, etapaDe, ErrorContrato, validarDecision, esHora, horaOIlegible, resolverHito, rondasDe,
} from "../contrato/index.js";
import { etiquetas } from "./lectura.js";
import { evaluarIdea } from "./idea.js";
import { prDeHito, prFusionadoDe } from "./prs.js";

const ET = TABLA.etiquetas;
export const NOMBRE = { senisius: "Raül", MadMasMas: "Arnau" };
export const nombre = (login) => NOMBRE[login] || login;

const TAREA = { ideas: "el inventor de ideas", novedad: "la búsqueda de parecidos", implementador: "la tarea que trabaja el paso" };

// Las marcas válidas de un encargo, ordenadas por id.
function marcasDe(comentarios, numero) {
  const out = [];
  for (const c of comentarios || []) {
    const v = validarMarca(c);
    if (v.marca && v.marca.encargo === numero) out.push({ ...v.marca, hora: c.created_at });
  }
  return out.sort((a, b) => a.id - b.id);
}

// Las marcas válidas de un encargo, para quien no tiene el modelo (acciones.js).
export const marcasDeEncargo = (comentarios, numero) => marcasDe(comentarios, numero);

// ¿Un «pedir cambios» ya atendido cuyo relanzamiento no llegó a nada? Tras el último `lanzado`
// por una decisión, un atasco sin-respuesta o disparo, sin otro `lanzado` detrás, y quedan rondas.
// Es la salida que da el aviso del portero: otro «Pedir cambios».
export function cambiosRelanzables(marcas, quedan) {
  if (!(quedan > 0)) return false;
  let k = marcas.length - 1;
  while (k >= 0 && marcas[k].marca !== "lanzado") k--;
  if (k < 0 || marcas[k].causa === 0) return false;
  // Ese `lanzado` tiene que ser el del último «pedir cambios» atendido: si después se atendió
  // otro que todavía no se ha relanzado, un atasco anterior no habla de él.
  let u = marcas.length - 1;
  while (u >= 0 && !(marcas[u].marca === "usada" && marcas[u].decision === "cambios")) u--;
  if (u < 0 || u > k || marcas[k].causa !== marcas[u].comentario) return false;
  return marcas.slice(k + 1).some((m) => m.marca === "atasco" && (m.motivo === "sin-respuesta" || m.motivo === "disparo"));
}

// Atascos que no piden nada a nadie (sección 7): solo informan.
export const ATASCOS_PASAJEROS = new Set(["decision", "borrado", "main-movido"]);

// El atasco que de verdad para el encargo: se recorren las últimas marcas hacia atrás saltando
// los atascos que solo informan; si la primera que queda es un atasco, ese es. Así un
// «borrado» escrito después no tapa un «sin-respuesta» que sigue sin resolver.
export function atascoEfectivo(marcas, ignorar = ATASCOS_PASAJEROS) {
  for (let k = marcas.length - 1; k >= 0; k--) {
    const m = marcas[k];
    if (m.marca !== "atasco") return null;
    if (!ignorar.has(m.motivo)) return m;
  }
  return null;
}

// En un paso, además, el tope diario y una fusión que GitHub rechazó siguen solos (sección 7):
// el portero lo intenta otra vez sin que nadie haga nada.
export const SIGUE_SOLO_PASO = new Set([...ATASCOS_PASAJEROS, "tope-diario", "fusion"]);

// ¿Alguien ha tocado el título o el texto del encargo de un paso? Se compara su huella de
// ahora con la de su primera marca `lanzado`, que la tomó el portero al abrirlo. null si no
// hay marca con la que comparar (no se sabe).
export function textoTocado(encargo, marcas) {
  const l = marcas.find((m) => m.marca === "lanzado");
  if (!encargo || !l) return null;
  try { return huellaDeIdea(encargo.title, encargo.body ?? null) !== l.huella; } catch (e) { if (e instanceof ErrorContrato) return true; throw e; }
}

// El atasco vigente: la última marca del encargo, si es un atasco.
const atascoVigente = (marcas) => (marcas.length && marcas[marcas.length - 1].marca === "atasco" ? marcas[marcas.length - 1] : null);

export const MOTIVOS_ATASCO = {
  decision: "un mensaje de decisión no vale",
  clase: "lo entregado toca archivos que no son de este paso",
  manifiesto: "la lista de archivos del hito falta o no cuadra",
  "encargo-editado": "alguien ha cambiado el texto del encargo del paso",
  idea: "la idea ya no está aprobada con su texto de ahora",
  veredicto: "falta la búsqueda de parecidos o ha cambiado",
  rama: "lo entregado choca con lo que ya ha entrado",
  pisado: "lo que ya ha entrado ha cambiado un archivo de este hito",
  "main-movido": "ha entrado otra cosa mientras se comprobaba: se vuelve a comprobar solo",
  comprobacion: "la comprobación del portero ha fallado",
  fusion: "GitHub no ha dejado entrar el hito",
  disparo: "no se ha podido lanzar la tarea",
  "sin-respuesta": "la tarea lanzada no ha dado señales",
  "tope-diario": "se ha llegado al tope de lanzamientos del día",
  "tope-rondas": "se han gastado las rondas de pedir cambios",
  responsable: "las dos aprobaciones nombran a personas distintas",
  borrado: "alguien ha borrado un mensaje",
  "marca-editada": "alguien ha editado una marca del portero",
  otro: "otra causa",
};

export function fraseDeMarca(m, contexto = {}) {
  switch (m.marca) {
    case "lanzado": return m.ronda > 1 ? `Se relanza ${TAREA[m.tarea]} (ronda ${m.ronda}) para atender los cambios pedidos.` : `Se lanza ${TAREA[m.tarea]}.`;
    case "listo": return m.tipo === "idea" ? "Lista para decidir: ya está la búsqueda de parecidos." : `Hito listo para ver: versión ${m.commit.slice(0, 7)}.`;
    case "usada": return `El portero atiende la decisión «${PALABRA_DECISION[m.decision]}» de ${nombre(m.autor)}.`;
    case "entro": return `El hito entra. Lo aprobó ${m.por.map(nombre).join(" y ")}.`;
    case "paso": return `Se abre el encargo ${m.paso}: ${etapaDe(m.etapa)?.titulo || m.etapa}.`;
    case "atasco": return `Atasco: ${MOTIVOS_ATASCO[m.motivo] || m.motivo}.`;
    default: return contexto.texto || "";
  }
}

export const PALABRA_DECISION = { aprobar: "aprobar", cambios: "pedir cambios", descartar: "descartar", reanudar: "reanudar" };

export const MOTIVOS_DECISION = {
  "sin-id": "el mensaje no tiene número", autor: "no lo escribió Raül ni Arnau",
  app: "lo escribió un programa o una tarea, no una persona desde su llave", editado: "se editó o se ocultó después de escribirlo",
  lineas: "no tiene las dos líneas exactas", json: "la segunda línea no está bien escrita", tipo: "no dice de qué es la decisión",
  claves: "le faltan o le sobran datos", "otro-tipo": "es de otro tipo de encargo", encargo: "nombra otro encargo",
  pr: "es de otra entrega", commit: "es de una versión anterior", manifiesto: "es de otra lista de archivos",
  huella: "es de otro texto de la idea", unico: "repite el código de otro mensaje anterior",
};
export const motivoDeDecision = (m) => MOTIVOS_DECISION[m] || (m.startsWith("campo:") ? `el dato «${m.slice(6)}» no vale` : m);
const ANTIGUAS = new Set(["pr", "commit", "manifiesto", "huella"]);

function contextoDe(issue, inst, extra = {}) {
  return {
    encargo: issue.number,
    tipos: tiposDeEncargo(issue, inst.eventos),
    borrados: borradosDe(inst.eventos, issue.number),
    comentarios: inst.comentarios.get(issue.number) || [],
    ...extra,
  };
}

// prDeHito y prFusionadoDe viven en prs.js, para que la lectura elija el PR igual que el modelo.
export { prDeHito, prFusionadoDe };

function modeloDePaso(inst, idea, etapa, numero, repo) {
  const encargo = inst.issues.find((i) => i.number === numero) || null;
  const comIdea = inst.comentarios.get(idea.number) || [];
  const comentarios = inst.comentarios.get(numero) || [];
  const v = encargo ? pasoDelPortero(encargo, comIdea) : { datos: null, motivo: "sin-encargo" };
  const marcas = marcasDe(comentarios, numero);
  const listos = marcas.filter((m) => m.marca === "listo" && m.tipo === "hito");
  const rama = `hito/${idea.number}-${etapa}`;
  const prs = inst.prs.get(rama) || [];
  const entro = marcas.find((m) => m.marca === "entro") || null;
  // Un PR de la rama ya fusionado sin marca `entro` manda sobre uno abierto, como en el portero:
  // la salida es volver a aprobar ese, y una decisión sobre el abierto no valdría (motivo pr).
  const fusionado = v.datos && !entro ? prFusionadoDe(prs, v.datos, repo) : null;
  const pr = v.datos && !fusionado ? prDeHito(prs, v.datos, repo) : null;
  const listo = listos.length ? listos[listos.length - 1] : null;
  const atasco = atascoVigente(marcas);
  let estado = "trabajando";
  if (v.motivo) estado = "no-es-paso";
  else if (entro) estado = "entro";
  // Un atasco que no pide nada (decisión que no vale, mensaje borrado, main que se movió y se
  // vuelve a comprobar solo) no cambia la etiqueta; uno de verdad sí, aunque detrás haya otro que solo informa.
  else if (atascoEfectivo(marcas, SIGUE_SOLO_PASO)) estado = "atasco";
  else if (pr && listo && listo.pr === pr.number && listo.commit === pr.head.sha) estado = "listo";
  else if (pr) estado = "comprobando";
  else if (fusionado) estado = "fusionado";
  return {
    etapa, numero, encargo, titulo: etapaDe(etapa)?.titulo || etapa, nombre: etapaDe(etapa)?.nombre || etapa,
    valido: v.motivo === null, motivo: v.motivo, datos: v.datos, comentarios, marcas, listo, entro, atasco, prs, pr, fusionado, estado,
    editadas: marcasEditadas(comentarios, numero), atascoEfectivo: atascoEfectivo(marcas, SIGUE_SOLO_PASO),
    tocado: textoTocado(encargo, marcas),
    abierto: encargo?.state === "open",
  };
}

// El encargo del que habla un aviso, si su título acaba en «en el encargo N»
// (así los titula el portero, docs/modo-hitos-atascos.md). Solo sirve para enlazar.
export function encargoDelAviso(titulo) {
  const m = /(?:^|\s)en el encargo ([1-9][0-9]{0,8})\s*$/.exec(typeof titulo === "string" ? titulo : "");
  return m ? Number(m[1]) : null;
}

function modeloDeIdea(inst, issue, repo) {
  const n = issue.number;
  const comentarios = inst.comentarios.get(n) || [];
  let huella = null;
  try { huella = huellaDeIdea(issue.title, issue.body ?? null); } catch (e) { if (!(e instanceof ErrorContrato)) throw e; }
  const ctx = contextoDe(issue, inst, { huella });
  const vigentes = decisionesVigentes(comentarios, ctx);
  const resolucion = resolverIdea(vigentes);
  const marcas = marcasDe(comentarios, n);
  const lanzadosNovedad = marcas.filter((m) => m.marca === "lanzado" && m.tarea === "novedad" && m.huella === huella);
  const listo = [...marcas].reverse().find((m) => m.marca === "listo" && m.tipo === "idea" && m.huella === huella) || null;
  const veredicto = listo ? comentarios.find((c) => c?.id === listo.comentario) || null : null;
  const veredictoValido = veredicto ? esVeredicto(veredicto) : false;
  const aprobaciones = {};
  for (const p of PERSONAS) {
    const suyas = vigentes.decisiones.filter((d) => d.tipo === "idea" && d.autor === p && d.decision === "aprobar" &&
      d.comentario > vigentes.corte && esHora(d.hora) && d.hora > vigentes.corte_hora);
    aprobaciones[p] = suyas.length ? suyas[suyas.length - 1] : null;
  }
  const pasos = Object.entries(inst.pasosDe?.(n) || {}).map(([etapa, num]) => modeloDePaso(inst, issue, etapa, num, repo))
    .sort((a, b) => a.etapa.localeCompare(b.etapa));
  let estado;
  if (huella === null) estado = "sin-huella";
  else if (resolucion.resultado === "descartar") estado = "descartada";
  else if (resolucion.resultado === "aprobar") estado = "aprobada";
  else if (resolucion.resultado === "cambios") estado = "cambios";
  else if (resolucion.resultado === "responsable") estado = "responsable";
  // Sin búsqueda todavía: si el portero ha dejado un atasco que no es solo informativo, no se dice que se trabaja.
  // Sin búsqueda todavía: con un atasco de verdad no se dice que se trabaja. El tope diario
  // no es un atasco que pida nada: sigue solo al día siguiente.
  else if (!listo) {
    const a = atascoEfectivo(marcas);
    estado = a?.motivo === "tope-diario" ? "manana" : a ? "atascada" : lanzadosNovedad.length ? "parecidos" : "esperando";
  }
  else estado = "decidir";
  return {
    numero: n, titulo: issue.title, cuerpo: issue.body ?? "", abierta: issue.state === "open", issue, huella,
    comentarios, vigentes, resolucion, estado, marcas, listo, veredicto, veredictoValido, aprobaciones, pasos,
    atasco: atascoVigente(marcas), atascoEfectivo: atascoEfectivo(marcas), editadas: marcasEditadas(comentarios, n), contexto: ctx,
    relanzable: cambiosRelanzables(marcas, rondasDe(comentarios, inst.eventos, n, "ideas").quedan),
  };
}

function historiaDe(idea) {
  const items = [];
  const poner = (hora, id, texto, tipo, encargo) => items.push({ hora: hora || "", id, texto, tipo, encargo });
  poner(idea.issue.created_at, 0, `Nace la idea: «${idea.titulo}».`, "idea", idea.numero);
  const encargos = [{ n: idea.numero, marcas: idea.marcas, vig: idea.vigentes }, ...idea.pasos.map((p) => ({ n: p.numero, marcas: p.marcas, vig: p.vigentes }))];
  for (const e of encargos) {
    for (const m of e.marcas) poner(m.hora, m.id, fraseDeMarca(m), m.marca === "atasco" ? "atasco" : "portero", e.n);
  }
  for (const d of idea.vigentes.decisiones) {
    const extra = d.decision === "aprobar" ? ` (lleva la placa ${nombre(d.responsable)})` : d.frase ? `: «${d.frase}»` : "";
    poner(d.hora, d.comentario, `${nombre(d.autor)} decide ${PALABRA_DECISION[d.decision]}${extra}.`, "persona", idea.numero);
  }
  for (const p of idea.pasos) {
    for (const d of p.vigentes?.decisiones || []) {
      poner(d.hora, d.comentario, `${nombre(d.autor)} decide ${PALABRA_DECISION[d.decision]} en ${p.titulo.toLowerCase()}${d.frase ? `: «${d.frase}»` : ""}.`, "persona", p.numero);
    }
  }
  if (idea.veredicto) poner(idea.veredicto.created_at, idea.veredicto.id, "Llega la búsqueda de parecidos.", "nube", idea.numero);
  return items.sort((a, b) => (a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : a.id - b.id));
}

export function construirModelo(inst, { repo, login = null } = {}) {
  const ideasIssues = inst.issues.filter((i) => etiquetas(i).has(ET.idea) || etiquetas(i).has("aprobada"));
  const pasosAp = new Map();
  for (const i of ideasIssues) {
    const com = inst.comentarios.get(i.number) || [];
    const ab = {};
    const ids = {};
    for (const m of marcasDe(com, i.number)) {
      if (m.marca === "paso" && (!Object.hasOwn(ids, m.etapa) || m.id < ids[m.etapa])) { ids[m.etapa] = m.id; ab[m.etapa] = m.paso; }
    }
    pasosAp.set(i.number, ab);
  }
  const conPasos = { ...inst, pasosDe: (n) => pasosAp.get(n) };
  const ideas = ideasIssues.map((i) => modeloDeIdea(conPasos, i, repo)).sort((a, b) => b.numero - a.numero);

  // Decisiones de hito de cada paso, con lo que se sabe sin abrir el hito.
  for (const idea of ideas) {
    for (const p of idea.pasos) {
      if (!p.encargo) continue;
      const e = p.pr || p.fusionado;
      const ctx = contextoDe(p.encargo, inst, {
        pr: e?.number ?? null, commit: e?.head?.sha ?? null,
        manifiesto: p.listo && e && p.listo.pr === e.number && p.listo.commit === e.head.sha ? p.listo.manifiesto : null,
      });
      p.contexto = ctx;
      p.vigentes = decisionesVigentes(p.comentarios, ctx);
      // El estado también mira las decisiones ya escritas para esta versión.
      p.manda = resolverHito(p.vigentes);
      p.hayCambios = p.vigentes.decisiones.some((d) => d.tipo === "hito" && d.decision === "cambios");
      if (p.valido && !p.entro && ["listo", "comprobando", "trabajando", "fusionado"].includes(p.estado) && idea.resolucion.resultado !== "aprobar") p.estado = "parado-idea";
      else if ((p.estado === "listo" || p.estado === "comprobando") && p.hayCambios) p.estado = "cambios";
      else if (p.estado === "listo" && p.manda?.decision === "aprobar") p.estado = "aprobado";
    }
    idea.historia = historiaDe(idea);
  }

  // Pausa (sección 9).
  const candidatos = new Set();
  for (const e of inst.eventos) if (esObjeto(e) && e.event === "labeled" && e.label?.name === ET.pausa && Number.isInteger(e.issue?.number)) candidatos.add(e.issue.number);
  for (const i of inst.issues) if (etiquetas(i).has(ET.pausa)) candidatos.add(i.number);
  for (const [n, i] of inst.prsComoEncargo || []) if (etiquetas(i).has(ET.pausa)) candidatos.add(n);
  const pausas = [...candidatos].map((n) => {
    const issue = inst.issues.find((i) => i.number === n) || inst.prsComoEncargo?.get(n) || null;
    if (!issue) return { numero: n, titulo: `Encargo ${n}`, vigente: true, puesta: null, reanudar: null, sinDatos: true };
    const com = inst.comentarios.get(n) || [];
    const vigente = pausaVigente(issue, inst.eventos, com);
    const puesta = puestaDePausa(issue, inst.eventos);
    const marcas = marcasDe(com, n);
    const volvio = vigente && marcas.some((m) => m.marca === "usada" && m.decision === "reanudar" && horaOIlegible(m.hora) > puesta);
    return { numero: n, titulo: issue.title, issue, vigente, puesta, reanudar: reanudarDe(issue, inst.eventos, com), volvio,
      contexto: contextoDe(issue, inst), abierto: issue.state === "open" };
  }).sort((a, b) => b.numero - a.numero);

  const avisos = inst.issues.filter((i) => i.state === "open" && etiquetas(i).has("te-necesito"))
    .sort((a, b) => b.number - a.number)
    .map((i) => ({ numero: i.number, titulo: i.title, cuerpo: i.body || "", creado: i.created_at, url: i.html_url,
      delPortero: i.user?.login === "github-actions[bot]" && i.user?.type === "Bot", encargo: encargoDelAviso(i.title) }));

  const peticiones = inst.issues.filter((i) => etiquetas(i).has(ET.inventar)).map((i) => ({
    numero: i.number, titulo: i.title, cuenta: pideInventar(i), abierta: i.state === "open", creado: i.created_at,
    lanzada: marcasDe(inst.comentarios.get(i.number), i.number).some((m) => m.marca === "lanzado" && m.tarea === "ideas"),
    marcas: marcasDe(inst.comentarios.get(i.number), i.number), comentarios: inst.comentarios.get(i.number) || [], url: i.html_url,
  })).map((p) => ({ ...p, atasco: atascoVigente(p.marcas), editadas: marcasEditadas(p.comentarios, p.numero) })).sort((a, b) => b.numero - a.numero);

  return { leidoEn: inst.leidoEn, login, ideas, pausas, hayPausa: pausas.some((p) => p.vigente), avisos, peticiones,
    integridad: integridadDe(inst, ideas, pausas, peticiones), inst };
}

// Lo que puede decidir ahora quien mira: ideas que piden su aprobación y pasos que se
// pueden aprobar sin ninguna decisión que ya mande. Sale de las decisiones escritas,
// no solo de las marcas del portero.
export function cosasQueTocan(m, login) {
  const out = [];
  if (!PERSONAS.includes(login)) return out;
  for (const i of m.ideas) {
    if (i.abierta && evaluarIdea({ idea: i, login, escribe: true }).aprobar) {
      out.push({ texto: i.estado === "responsable" ? `Elegir el mismo responsable en la idea ${i.numero}: «${i.titulo}»` : `Decidir la idea ${i.numero}: «${i.titulo}»`, numero: i.numero });
    }
    for (const p of i.pasos) {
      const que = pasoAprobable(m, i, p);
      if (que === "fusionado") out.push({ texto: `Mirar ${p.titulo.toLowerCase()} de «${i.titulo}»: entró sin que el portero lo apuntara`, numero: p.numero });
      else if (que && p.atascoEfectivo) out.push({ texto: `Ver ${p.titulo.toLowerCase()} de «${i.titulo}»: el portero lo tiene atascado (${MOTIVOS_ATASCO[p.atascoEfectivo.motivo] || p.atascoEfectivo.motivo})`, numero: p.numero });
      else if (que) out.push({ texto: `Ver y aprobar ${p.titulo.toLowerCase()} de «${i.titulo}»`, numero: p.numero });
    }
  }
  return out;
}

// Lo mismo que mira la pantalla del hito con lo que se sabe sin abrirlo. Un atasco no
// quita la aprobación: el portero la usa en cuanto la comprobación pasa (secciones 4 y 7),
// así que el paso sigue tocando, con su atasco a la vista.
function pasoAprobable(m, idea, p) {
  const pr = p.pr || p.fusionado;
  if (!p.valido || p.entro || !pr || m.hayPausa || idea.resolucion.resultado !== "aprobar") return false;
  if (!(p.listo && p.listo.pr === pr.number && p.listo.commit === pr.head.sha)) return false;
  if (p.manda || p.hayCambios || p.editadas.length || idea.editadas.length) return false;
  if (p.atasco?.motivo === "tope-rondas") return false;
  if (p.pr) return true;
  // Fusionado sin marca `entro`: solo se puede volver a aprobar si lo fusionó el portero
  // (sección 7). Quién lo fusionó lo trae la lectura (GET pulls/{n}); sin ese dato, no toca.
  return p.fusionado.merged_by?.login === "github-actions[bot]" && p.fusionado.merged_by?.type === "Bot" ? "fusionado" : false;
}

// El mayor número de encargo o PR que el panel ya ha leído (para no adoptar uno viejo al crear).
export function mayorNumeroLeido(m) {
  if (!m?.inst) return null;
  const n = [...(m.inst.issues || []).map((i) => i.number), ...(m.inst.prsComoEncargo?.keys?.() || [])];
  for (const l of m.inst.prs?.values?.() || []) for (const p of l) n.push(p.number);
  const enteros = n.filter(Number.isInteger);
  return enteros.length ? Math.max(...enteros) : null;
}

// Qué es el encargo N para el panel.
export function buscarEncargo(m, numero) {
  if (!m) return null;
  const idea = m.ideas.find((i) => i.numero === numero);
  if (idea) return { tipo: "idea", idea };
  for (const i of m.ideas) {
    const p = i.pasos.find((x) => x.numero === numero);
    if (p) return { tipo: "paso", idea: i, paso: p };
  }
  const pausa = m.pausas.find((p) => p.numero === numero);
  if (pausa) return { tipo: "pausa", pausa };
  const peticion = m.peticiones.find((p) => p.numero === numero);
  if (peticion) return { tipo: "peticion", peticion };
  return null;
}

function integridadDe(inst, ideas, pausas, peticiones = []) {
  const encargos = [];
  for (const i of ideas) {
    encargos.push({ n: i.numero, titulo: i.titulo, vig: i.vigentes, marcas: i.marcas, editadas: i.editadas, comentarios: i.comentarios });
    for (const p of i.pasos) encargos.push({ n: p.numero, titulo: `${p.titulo} de la idea ${i.numero}`, vig: p.vigentes, marcas: p.marcas, editadas: p.editadas, comentarios: p.comentarios });
  }
  for (const p of pausas) {
    if (!p.issue) continue;
    const com = inst.comentarios.get(p.numero) || [];
    encargos.push({ n: p.numero, titulo: p.titulo, vig: decisionesVigentes(com, p.contexto), marcas: marcasDe(com, p.numero), editadas: marcasEditadas(com, p.numero), comentarios: com });
  }
  for (const p of peticiones) encargos.push({ n: p.numero, titulo: `Petición al inventor (encargo ${p.numero})`, vig: null, marcas: p.marcas, editadas: p.editadas, comentarios: p.comentarios });
  const rechazadas = [], antiguas = [], editadasPersona = [], atascos = [], marcasEd = [];
  const vistos = new Set();
  for (const e of encargos) {
    if (vistos.has(e.n)) continue;
    vistos.add(e.n);
    for (const r of e.vig?.rechazadas || []) {
      const c = e.comentarios.find((x) => x?.id === r.comentario);
      const fila = { encargo: e.n, titulo: e.titulo, comentario: r.comentario, motivo: r.motivo, texto: motivoDeDecision(r.motivo),
        autor: c?.user?.login || "", hora: c?.created_at || "" };
      (ANTIGUAS.has(r.motivo) ? antiguas : rechazadas).push(fila);
    }
    for (const c of e.comentarios) {
      if (esObjeto(c) && PERSONAS.includes(c.user?.login) && c.user?.type === "User" && c.created_at !== c.updated_at) {
        editadasPersona.push({ encargo: e.n, titulo: e.titulo, comentario: c.id, autor: c.user.login, hora: c.updated_at });
      }
    }
    for (const id of e.editadas) marcasEd.push({ encargo: e.n, titulo: e.titulo, comentario: id });
    const a = atascoVigente(e.marcas);
    if (a) atascos.push({ encargo: e.n, titulo: e.titulo, marca: a, texto: MOTIVOS_ATASCO[a.motivo] || a.motivo });
  }
  const borrados = inst.eventos.filter((e) => esObjeto(e) && e.event === "comment_deleted").map((e) => ({
    encargo: e.issue?.number ?? null, detalle: detalleDeBorrado(e), hora: e.created_at, actor: e.actor?.login || "",
  })).sort((a, b) => (a.hora < b.hora ? 1 : -1));
  return { rechazadas, antiguas, editadasPersona, marcasEditadas: marcasEd, atascos, borrados, pausas };
}

// Lo que se guarda en el dispositivo para avisar si algo desaparece o cambia (secciones 7 y 11).
// `firmas`: las marcas y decisiones vistas ahora (lo que se guarda); `todas`: la
// firma de cada comentario leído, para comparar aunque ya no valga como marca.
export function firmasDe(modelo) {
  const firmas = {};
  const todas = {};
  const leidos = [];
  for (const [n, com] of modelo.inst.comentarios) {
    leidos.push(n);
    for (const c of com || []) {
      if (!esObjeto(c) || !Number.isInteger(c.id)) continue;
      const f = `${c.updated_at}|${(c.body || "").length}|${hashCorto(c.body || "")}`;
      todas[c.id] = f;
      const cuerpo = typeof c.body === "string" ? c.body : "";
      if (cuerpo.startsWith("<!-- portero:v1 -->") && validarMarca(c).marca) firmas[c.id] = { encargo: n, que: "marca", firma: f };
      else if (cuerpo.startsWith("<!-- decision:v1 -->")) firmas[c.id] = { encargo: n, que: "decisión", firma: f };
    }
  }
  return { firmas, todas, leidos };
}

function hashCorto(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

// Compara lo visto antes con lo de ahora. Solo mira encargos leídos en esta pasada.
export function cambiosDeMemoria(antes, ahora) {
  const out = [];
  const leidos = new Set(ahora.leidos);
  for (const [id, a] of Object.entries(antes || {})) {
    if (!leidos.has(a.encargo)) continue;
    const b = ahora.todas[id];
    if (b === undefined) out.push({ id: Number(id), encargo: a.encargo, que: a.que, cambio: "desaparecido" });
    else if (b !== a.firma) out.push({ id: Number(id), encargo: a.encargo, que: a.que, cambio: "cambiado" });
  }
  return out;
}

export { validarDecision };

