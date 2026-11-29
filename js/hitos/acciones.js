// Lo que el panel escribe en GitHub. Cada escritura es una sola llamada que ya
// entiende el portero (docs/hitos.md): crear un encargo o escribir un comentario
// de decisión. Antes de escribir una decisión se comprueba con las mismas
// funciones del contrato y, después, se relee lo que GitHub ha guardado.

import { REPO } from "../catalogo.js";
import {
  TABLA, PERSONAS, MAX_ID, construirDecision, validarDecision, huellaDeIdea, normalizarTitulo, ErrorContrato,
  pideInventar, esLinea, decisionesVigentes, esHora, rondasDe,
} from "../contrato/index.js";
import { etiquetas } from "./lectura.js";
import { motivoDeDecision, nombre, marcasDeEncargo, cambiosRelanzables } from "./modelo.js";
import { nadaEscrito } from "./vista.js";

const R = `repos/${REPO}`;
const ET = TABLA.etiquetas;

export function nuevoUnico() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

const ahora = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

// La decisión tal como la leería el portero si GitHub la guardase ahora.
export function prevalidar(cuerpo, contexto, login) {
  const ids = (contexto.comentarios || []).map((c) => (Number.isInteger(c?.id) ? c.id : 0));
  const id = Math.min(MAX_ID, Math.max(0, ...ids) + 1);
  const hora = ahora();
  const comentario = {
    id, issue_url: `https://api.github.com/${R}/issues/${contexto.encargo}`, user: { login, type: "User" },
    created_at: hora, updated_at: hora, performed_via_github_app: null, body: cuerpo,
  };
  return validarDecision(comentario, { ...contexto, comentarios: [...(contexto.comentarios || []), comentario] });
}

// ¿Ya hay escrita, de esta persona y para esta versión o este texto, la misma decisión?
// Una petición de cambios repetida gastaría otra ronda; una aprobación anulada por un
// corte (sección 6) no cuenta como escrita.
export function decisionRepetida(comentarios, contexto, datos, login, eventos = []) {
  if (datos.tipo !== "hito" && datos.tipo !== "idea") return null;
  const v = decisionesVigentes(comentarios, contexto);
  let igual;
  if (datos.decision === "aprobar") {
    // Solo cuenta la última aprobación de esa persona que sigue valiendo (sección 6):
    // volver a un responsable elegido antes es una salida válida.
    const suyas = v.decisiones.filter((d) => d.autor === login && d.tipo === datos.tipo && d.decision === "aprobar" &&
      d.comentario > v.corte && esHora(d.hora) && d.hora > v.corte_hora).sort((a, b) => a.comentario - b.comentario);
    const ultima = suyas[suyas.length - 1];
    igual = ultima && (datos.tipo !== "idea" || ultima.responsable === datos.responsable) ? ultima : null;
  } else if (datos.decision === "cambios") {
    const cambios = v.decisiones.filter((d) => d.tipo === datos.tipo && d.decision === "cambios");
    const tarea = datos.tipo === "hito" ? "implementador" : "ideas";
    const relanzar = cambiosRelanzables(marcasDeEncargo(comentarios, contexto.encargo), rondasDe(comentarios, eventos, contexto.encargo, tarea).quedan);
    if (relanzar) {
      // El relanzamiento no llegó a nada: vale otro, salvo que ya haya uno sin atender.
      igual = cambios.find((d) => !d.usada);
    } else {
      // De otra persona: en un hito, cualquiera de esta versión; en una idea, uno sin atender
      // (si ya está atendido, que la otra persona pida otro es diseño: docs/hitos.md lo admite).
      const deOtra = cambios.find((d) => d.autor !== login && (datos.tipo === "hito" || !d.usada));
      if (deOtra) return `${nombre(deOtra.autor)} ya ha pedido cambios en ${datos.tipo === "hito" ? "esta versión" : "este texto"}: no se escribe otro (gastaría otra ronda).`;
      // De la misma persona, atendido o no: repetirlo gastaría otra ronda por lo mismo.
      igual = cambios.find((d) => d.autor === login);
    }
  } else {
    igual = v.decisiones.find((d) => d.autor === login && d.tipo === datos.tipo && d.decision === datos.decision);
  }
  if (!igual) return null;
  return datos.decision === "cambios" ? `Ya habías pedido cambios en ${datos.tipo === "hito" ? "esta versión" : "este texto"}: no se escribe otra vez (gastaría otra ronda).`
    : datos.decision === "aprobar" ? "Ya está escrita tu aprobación de esta versión: no se escribe otra vez."
      : "Ya está escrita esa decisión: no se escribe otra vez.";
}

// Escribe una decisión. `datos` sin `unico`: lo pone aquí. Devuelve { comentario, motivo }.
export async function escribirDecision(fuente, { datos, contexto, login, unico = nuevoUnico(), eventos = [] }) {
  if (!PERSONAS.includes(login)) return { comentario: null, motivo: "Solo Raül o Arnau pueden decidir, cada uno con su llave." };
  // Los mensajes del encargo, leídos justo ahora: lo de la pantalla puede ser de antes
  // (otra pulsación, otro dispositivo). Una decisión que ya está escrita no se repite.
  const frescos = await fuente.todas(`${R}/issues/${contexto.encargo}/comments`);
  contexto = { ...contexto, comentarios: frescos };
  const repetida = decisionRepetida(frescos, contexto, datos, login, eventos);
  if (repetida) return { comentario: null, motivo: repetida };
  const cuerpo = construirDecision({ ...datos, unico });
  const previa = prevalidar(cuerpo, contexto, login);
  if (previa.motivo) return { comentario: null, motivo: `No se escribe: el portero no la daría por buena, porque ${motivoDeDecision(previa.motivo)}.` };
  const comentario = await fuente.post(`${R}/issues/${contexto.encargo}/comments`, { body: cuerpo });
  const despues = validarDecision(comentario, { ...contexto, comentarios: [...(contexto.comentarios || []), comentario] });
  return { comentario, cuerpo, motivo: despues.motivo ? `GitHub la ha guardado, pero no vale: ${motivoDeDecision(despues.motivo)}.` : null };
}

// ---------- ideas ----------

export const SECCIONES_IDEA = [
  { id: "problema", titulo: "Problema y para quién" },
  { id: "solucion", titulo: "Solución propuesta" },
  { id: "coste", titulo: "BOM y coste de prototipo aproximados" },
  { id: "parecidos", titulo: "Productos parecidos que conozcas" },
];

// El cuerpo con los títulos de la plantilla idea.yml; las secciones vacías no van.
export function cuerpoDeIdea(secciones) {
  return SECCIONES_IDEA.map((s) => [s.titulo, (secciones[s.id] || "").replace(/\r\n/g, "\n").trim()])
    .filter(([, t]) => t !== "").map(([titulo, t]) => `### ${titulo}\n\n${t}`).join("\n\n");
}

export function comprobarIdea(titulo, cuerpo) {
  try {
    const t = normalizarTitulo(titulo);
    if (t === "") return "Falta el título.";
    if (Array.from(t).length > 200) return "El título es demasiado largo (200 caracteres como mucho).";
    if (cuerpo.trim() === "") return "Escribe al menos el problema o la solución.";
    huellaDeIdea(titulo, cuerpo);
    return null;
  } catch (e) {
    if (e instanceof ErrorContrato) return "El texto tiene caracteres que no se pueden guardar.";
    throw e;
  }
}

// Si se pierde la respuesta (sin red, 5xx), GitHub puede haberlo creado igualmente. Solo se da
// por creado un encargo que sea, sin duda, el de este intento: número mayor que el último que
// había justo antes, creado por la cuenta de la llave, abierto y con el mismo título y texto.
// Si no se puede saber, se dice que no se sabe.
async function crearEncargo(fuente, { title, body, labels, login, conocido = null }) {
  const recientes = async (n) => {
    const l = await fuente.get(`${R}/issues?state=all&sort=created&direction=desc&per_page=${n}`);
    return Array.isArray(l) ? l : [];
  };
  // El número de justo antes: solo si llega una lista con un número entero. Una respuesta vacía
  // o rara es «no se sabe» (null), no «no había ninguno». Y nunca por debajo de lo ya leído.
  let ultimo = null;
  try {
    const n = (await recientes(1)).map((i) => i?.number).filter(Number.isInteger);
    if (n.length) ultimo = Math.max(...n, Number.isInteger(conocido) ? conocido : 0);
  } catch { ultimo = null; }
  let creado;
  try {
    creado = await fuente.post(`${R}/issues`, { title, body, labels });
  } catch (e) {
    if (nadaEscrito(e)) throw e;
    let candidatos = [];
    if (ultimo !== null && PERSONAS.includes(login)) {
      try { candidatos = await recientes(20); } catch { candidatos = []; }
    }
    // Recién creado: sin comentarios todavía (una pausa reanudada tiene al menos el «reanudar»).
    creado = candidatos.find((i) => !i.pull_request && Number.isInteger(i.number) && i.number > ultimo && i.state === "open" &&
      i.comments === 0 && i.user?.login === login && i.user?.type === "User" && i.title === title && (i.body ?? "") === (body ?? "")) || null;
    if (!creado) throw Object.assign(new Error("No se sabe si se ha creado"), { estado: e.estado, sinRed: e.sinRed, dudoso: true });
  }
  // Se relee: GitHub no pone una etiqueta que no existe en el repo. Si la relectura
  // falla, el encargo ya existe: se dice así, para que nadie lo cree otra vez.
  let leido = null;
  try { leido = await fuente.get(`${R}/issues/${creado.number}`); } catch { leido = null; }
  return { creado, leido, conEtiquetas: leido ? labels.every((l) => etiquetas(leido).has(l)) : null };
}

const SIN_RELEER = (n) => `Creado el encargo ${n}, pero no se ha podido comprobar cómo lo ha guardado GitHub. No lo crees otra vez: mira la lista en un momento.`;

export async function crearIdea(fuente, { titulo, secciones, login, conocido }) {
  const body = cuerpoDeIdea(secciones);
  const problema = comprobarIdea(titulo, body);
  if (problema) return { numero: null, problema };
  const r = await crearEncargo(fuente, { title: titulo.trim(), body, labels: [ET.idea], login, conocido });
  if (r.conEtiquetas === null) return { numero: r.creado.number, problema: SIN_RELEER(r.creado.number) };
  return { numero: r.creado.number, problema: r.conEtiquetas ? null : "La idea se ha creado sin la marca de idea en GitHub: el portero no la verá como idea." };
}

export const TITULO_INVENTOR = "Que proponga el inventor";

export async function pedirAlInventor(fuente, { texto, login, conocido }) {
  const r = await crearEncargo(fuente, { title: TITULO_INVENTOR, body: (texto || "").trim(), labels: [ET.inventar], login, conocido });
  if (r.conEtiquetas === null) return { numero: r.creado.number, problema: SIN_RELEER(r.creado.number) };
  if (!r.conEtiquetas) return { numero: r.creado.number, problema: "La petición se ha creado sin su marca en GitHub: el portero no la verá." };
  if (!pideInventar(r.leido)) return { numero: r.creado.number, problema: "GitHub no lo marca como creado por una persona sin app: no lanzará al inventor." };
  return { numero: r.creado.number, problema: null };
}

export const TITULO_PAUSA = "Parar todo";

export async function pararTodo(fuente, { motivo, login, conocido }) {
  const m = (motivo || "").trim();
  const body = m ? `### Por qué se para\n\n${m}` : "";
  const r = await crearEncargo(fuente, { title: TITULO_PAUSA, body, labels: [ET.pausa], login, conocido });
  if (r.conEtiquetas === null) return { numero: r.creado.number, problema: SIN_RELEER(r.creado.number) };
  return {
    numero: r.creado.number,
    problema: r.conEtiquetas ? null : "El encargo se ha creado, pero GitHub no le ha puesto la marca de pausa (no existe en el repo): no hay pausa.",
  };
}

export const fraseValida = (f) => esLinea(f, 500);
// El teclado del móvil deja un espacio al final al aceptar una sugerencia. El contrato
// pide la frase sin espacios en los extremos: se quitan aquí (solo U+0020) antes de validar.
export const recortarFrase = (f) => String(f ?? "").replace(/^ +| +$/g, "");
