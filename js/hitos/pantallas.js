// Pantallas del modo con hitos: avisos, pausa, proyectos, idea, hito, nueva
// idea, inventor e integridad. Todo texto que viene de GitHub entra con
// textContent. El panel no decide nada: escribe la decisión de la persona y
// el portero la valida. Antes de escribir, enseña qué va a pasar y pide confirmar.

import { REPO } from "../catalogo.js";
import { PERSONAS, TABLA, rondasDe, huellaDeBlob } from "../contrato/index.js";
import { leerHitos, leerCabeza, leerArchivo } from "./lectura.js";
import { construirModelo, firmasDe, cambiosDeMemoria, nombre, MOTIVOS_ATASCO, cosasQueTocan, buscarEncargo, fraseDeMarca, mayorNumeroLeido } from "./modelo.js";
import { prepararLectura, pedirEntregaSiHaceFalta, sinPie, errorEnLlano, nadaEscrito } from "./vista.js";
import { leerHito, evaluarHito } from "./hito.js";
import { evaluarIdea, textoDeParecidos, pasoAbiertoDe } from "./idea.js";
import {
  escribirDecision, crearIdea, pedirAlInventor, pararTodo, SECCIONES_IDEA, cuerpoDeIdea, comprobarIdea, fraseValida, recortarFrase,
} from "./acciones.js";
import { dibujarCurva, numeroCorto } from "./curvas.js";

const $ = (id) => document.getElementById(id);
// La memoria del dispositivo va aparte por modo: lo visto en el GitHub de mentira no cuenta para el de verdad.
const claveVistos = () => `panel.vistos.${H.modo || "github"}`;
const claveAlarmas = () => `panel.alarmas.${H.modo || "github"}`;

const H = {
  fuente: null, modo: null, login: null, loginLeido: false, modelo: null, error: null, leyendo: false,
  hito: null, // { numero, cabeza, lectura, error, leyendo }
  escribiendo: false, mensaje: null, avisosAbiertos: false,
};

// ---------- utilidades de DOM ----------

function el(etiqueta, atributos = {}, ...hijos) {
  const n = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const h of hijos.flat(Infinity)) if (h != null && h !== false) n.append(h instanceof Node ? h : String(h));
  return n;
}
// Como replaceChildren, pero aplana listas y se salta lo nulo.
function poner(nodo, ...hijos) {
  nodo.replaceChildren(...hijos.flat(Infinity).filter((h) => h != null && h !== false));
  return nodo;
}
const fechaHora = (iso) => (iso ? new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "sin hora");
const corto = (sha) => (typeof sha === "string" ? sha.slice(0, 7) : "");
const enlaceGitHub = (texto, url) => (typeof url === "string" && url.startsWith("https://github.com/")
  ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, texto) : el("span", {}, texto));
const urlEncargo = (n) => `https://github.com/${REPO}/issues/${n}`;
const chip = (clase, texto) => el("span", { class: `etiqueta et-${clase}` }, texto);
const tamano = (b) => (b === null || b === undefined ? "—" : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1).replace(".", ",")} kB` : `${(b / 1048576).toFixed(2).replace(".", ",")} MB`);

// Un texto de GitHub (Markdown sencillo) pintado como texto: títulos, listas y párrafos.
function textoPlano(cuerpo) {
  const caja = el("div", { class: "texto-md" });
  const bloques = (cuerpo || "").replace(/\r\n/g, "\n").split(/\n{2,}/);
  for (const b of bloques) {
    const lineas = b.split("\n");
    if (/^#{1,6} /.test(lineas[0]) && lineas.length === 1) { caja.append(el("h4", {}, enLinea(lineas[0].replace(/^#{1,6} /, "")))); continue; }
    if (lineas.every((l) => /^\s*[-*] /.test(l))) { caja.append(el("ul", {}, lineas.map((l) => el("li", {}, enLinea(l.replace(/^\s*[-*] /, "")))))); continue; }
    if (lineas.every((l) => /^\s*\d+\. /.test(l))) { caja.append(el("ol", {}, lineas.map((l) => el("li", {}, enLinea(l.replace(/^\s*\d+\. /, "")))))); continue; }
    const p = el("p");
    lineas.forEach((l, i) => { if (i) p.append(el("br")); p.append(...enLinea(/^#{1,6} /.test(l) ? l.replace(/^#{1,6} /, "") : l)); });
    caja.append(p);
  }
  return caja;
}
// Negritas y código en línea, como texto.
function enLinea(t) {
  const out = [];
  for (const trozo of t.split(/(`[^`]+`)/)) {
    if (/^`[^`]+`$/.test(trozo)) out.push(el("code", {}, trozo.slice(1, -1)));
    else for (const [i, s] of trozo.split("**").entries()) if (s) out.push(i % 2 ? el("b", {}, s) : document.createTextNode(s));
  }
  return out;
}

// ---------- confirmar ----------

// Abre el diálogo y espera. `campos`: [{ id, tipo: "frase"|"texto"|"elegir", etiqueta, opciones, valor }].
function confirmar({ titulo, lineas = [], avisos = [], campos = [], boton = "Confirmar", peligro = false }) {
  return new Promise((resolver) => {
    const d = $("confirmar");
    const entradas = {};
    const error = el("p", { class: "nota error-campo", "aria-live": "polite" });
    const ok = el("button", { type: "submit", class: `boton ${peligro ? "peligro" : "principal"}`, value: "si" }, boton);
    const comprobar = () => {
      let motivo = null;
      for (const c of campos) {
        const v = entradas[c.id].valor();
        if (c.tipo === "frase" && !fraseValida(v)) {
          motivo = v === "" ? "Escribe una frase."
            : /[\r\n]/.test(v) ? "La frase tiene que ir en una sola línea."
              : Array.from(v).length > 500 ? "La frase es demasiado larga (500 caracteres como mucho)."
                : "La frase tiene un carácter que no se puede guardar (un tabulador o un espacio especial al principio o al final).";
        }
        if (c.tipo === "elegir" && !v) motivo = "Elige una opción.";
      }
      error.textContent = motivo || "";
      ok.disabled = Boolean(motivo);
    };
    const filas = campos.map((c) => {
      if (c.tipo === "elegir") {
        const grupo = el("fieldset", { class: "elegir" }, el("legend", {}, c.etiqueta));
        for (const o of c.opciones) {
          grupo.append(el("label", { class: "opcion" }, el("input", { type: "radio", name: c.id, value: o.valor, checked: o.valor === c.valor, onchange: comprobar }), " ", o.texto));
        }
        entradas[c.id] = { valor: () => grupo.querySelector("input:checked")?.value || "" };
        return grupo;
      }
      const campo = c.tipo === "texto"
        ? el("textarea", { id: `c-${c.id}`, rows: 3, maxlength: 2000 })
        : el("input", { id: `c-${c.id}`, type: "text", maxlength: 500, autocomplete: "off" });
      campo.value = c.valor || "";
      campo.addEventListener("input", comprobar);
      // Los espacios normales de los extremos se quitan solos (el teclado del móvil deja uno al final).
      entradas[c.id] = { valor: () => (c.tipo === "frase" ? recortarFrase(campo.value) : campo.value) };
      return el("div", {}, el("label", { for: `c-${c.id}` }, c.etiqueta), campo, c.nota ? el("p", { class: "nota" }, c.nota) : null);
    });
    const form = el("form", { method: "dialog" },
      el("h2", {}, titulo),
      lineas.length ? el("ul", { class: "que-pasa" }, lineas.map((l) => el("li", {}, l))) : null,
      avisos.map((a) => el("p", { class: "aviso-dialogo" }, a)),
      filas, error,
      el("div", { class: "acciones-dialogo" }, el("button", { type: "submit", class: "boton", value: "no" }, "Cancelar"), ok));
    poner(d, form);
    comprobar();
    const cerrar = () => {
      d.removeEventListener("close", cerrar);
      if (d.returnValue !== "si") return resolver(null);
      resolver(Object.fromEntries(Object.entries(entradas).map(([k, e]) => [k, e.valor()])));
    };
    d.returnValue = "";
    d.addEventListener("close", cerrar);
    d.showModal();
  });
}

function mostrarMensaje(texto, tipo = "bien") {
  H.mensaje = { texto, tipo };
  pintarMensaje();
}
function pintarMensaje() {
  const m = $("mensaje");
  m.hidden = !H.mensaje;
  if (!H.mensaje) return;
  m.className = `mensaje mensaje-${H.mensaje.tipo}`;
  poner(m, el("span", {}, H.mensaje.texto), el("button", { type: "button", class: "boton", onclick: () => { H.mensaje = null; pintarMensaje(); } }, "Entendido"));
}

// ---------- quién mira y si puede decidir ----------

const esPersona = () => PERSONAS.includes(H.login);
const puedeEscribir = () => Boolean(H.fuente?.escribe && esPersona() && H.modelo && !H.error && !H.escribiendo);
function porQueNoEscribe() {
  if (H.error) return "No se sabe el estado entero ahora mismo: sin datos completos no se ofrece decidir.";
  if (H.modo === "local") return "En modo local el panel solo mira. Para decidir, ábrelo con tu llave.";
  if (!H.fuente) return "Sin llave no hay datos.";
  if (!H.login) return H.loginMotivo || "No se sabe todavía de quién es la llave. Pulsa Actualizar; si sigue, vuelve a pegar la llave.";
  if (!esPersona()) return "Solo Raül o Arnau pueden decidir.";
  return null;
}

// ---------- lectura ----------

export function configurarHitos({ fuente, modo }) {
  H.fuente = fuente;
  H.modo = modo;
  H.login = null;
  H.loginLeido = false;
  H.loginMotivo = null;
  H.modelo = null;
  H.hito = null;
  $("mentira").hidden = modo !== "falso";
}

export async function leerTodoHitos() {
  if (!H.fuente) return;
  // Si ya hay una lectura en marcha, puede ser de antes de escribir: se repite al acabar.
  if (H.leyendo) { H.otraVez = true; return H.enCurso; }
  H.leyendo = true;
  H.enCurso = leerUnaVez();
  return H.enCurso;
}

async function leerUnaVez() {
  try {
    // Un fallo al preguntar de quién es la llave no cuenta como leído, y una entrega que no
    // se pudo leer se vuelve a pedir: en cada lectura.
    await prepararLectura(H, H.fuente);
    const inst = await leerHitos(H.fuente);
    H.modelo = construirModelo(inst, { repo: REPO, login: H.login });
    H.error = null;
    revisarMemoria();
  } catch (e) {
    H.error = errorEnLlano(e);
  } finally {
    H.leyendo = false;
  }
  pintarHitos();
  if (H.otraVez) {
    H.otraVez = false;
    await leerTodoHitos();
  }
}

// ---------- memoria del dispositivo ----------

function leerLocal(clave, defecto) {
  try { const v = localStorage.getItem(clave); return v ? JSON.parse(v) : defecto; } catch { return defecto; }
}
function guardarLocal(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento */ }
}
function revisarMemoria() {
  const ahora = firmasDe(H.modelo);
  const antes = leerLocal(claveVistos(), {});
  const cambios = cambiosDeMemoria(antes, ahora);
  const alarmas = leerLocal(claveAlarmas(), []);
  for (const c of cambios) if (!alarmas.some((a) => a.id === c.id && a.cambio === c.cambio)) alarmas.push({ ...c, visto: new Date().toISOString() });
  guardarLocal(claveAlarmas(), alarmas);
  // Lo que ha cambiado se queda con su nueva firma; lo desaparecido se olvida (la alarma queda).
  const nuevo = { ...antes, ...ahora.firmas };
  for (const c of cambios) if (c.cambio === "desaparecido") delete nuevo[c.id];
  guardarLocal(claveVistos(), nuevo);
}

// ---------- vistas y navegación ----------

const VISTAS = ["fabrica", "proyectos", "integridad", "encargo", "nueva"];
export function vistaActual() {
  const h = location.hash.replace(/^#/, "");
  if (/^encargo=\d{1,9}$/.test(h)) return { vista: "encargo", numero: Number(h.slice(8)) };
  if (h === "nueva-idea") return { vista: "nueva" };
  if (VISTAS.includes(h)) return { vista: h };
  return { vista: "fabrica" };
}

export function pintarHitos() {
  const { vista, numero } = vistaActual();
  for (const v of VISTAS) {
    const n = $(`vista-${v}`);
    if (n) n.hidden = v !== vista;
  }
  $("resumen").hidden = vista !== "fabrica";
  for (const a of document.querySelectorAll("#pestanas a")) {
    const actual = a.dataset.vista === vista || (vista === "encargo" && a.dataset.vista === "proyectos") || (vista === "nueva" && a.dataset.vista === "proyectos");
    if (actual) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  pintarCabecera();
  pintarMensaje();
  if (vista === "proyectos") pintarProyectos();
  if (vista === "integridad") pintarIntegridad();
  if (vista === "encargo") pintarEncargo(numero);
  if (vista === "nueva") pintarNuevaIdea();
}

function estadoDeLectura() {
  if (!H.fuente) return el("p", { class: "vacio" }, "Sin llave no hay datos. Pulsa «Llave» arriba.");
  if (H.error && !H.modelo) return el("p", { class: "aviso-campo" }, `No se puede leer GitHub entero: ${H.error}. No se sabe el estado.`);
  if (!H.modelo) return el("p", { class: "vacio" }, "Leyendo los encargos…");
  return null;
}

// ---------- cabecera: pausa y avisos ----------

function pintarCabecera() {
  const m = H.modelo;
  const pausa = $("pausa");
  const avisos = $("avisos");
  const toca = m ? cosasQueTocan(m, H.login) : [];
  const problemas = m ? m.integridad.rechazadas.length + m.integridad.marcasEditadas.length + m.integridad.atascos.length + leerLocal(claveAlarmas(), []).length : 0;
  $("cuenta-proyectos").textContent = toca.length ? String(toca.length) : "";
  $("cuenta-integridad").textContent = problemas ? String(problemas) : "";
  $("cuenta-integridad").classList.toggle("mala", problemas > 0);

  const vigentes = m ? m.pausas.filter((p) => p.vigente) : [];
  pausa.hidden = !vigentes.length;
  if (vigentes.length) {
    poner(pausa, 
      el("p", { class: "pausa-titulo" }, el("b", {}, "Está todo parado."), " El portero no lanza tareas, no abre pasos y no hace entrar hitos."),
      el("ul", {}, vigentes.map((p) => el("li", {},
        `Encargo ${p.numero} «${p.titulo}», desde ${fechaHora(p.puesta)}. `,
        p.volvio ? el("b", {}, "La pausa ha vuelto: el reanudar que la levantó ya no vale. ") : null,
        botonReanudar(p)))),
      porQueNoEscribe() ? el("p", { class: "nota" }, porQueNoEscribe()) : null);
  }

  const lista = m ? m.avisos : [];
  avisos.hidden = !lista.length;
  const { vista } = vistaActual();
  const plegados = !["proyectos", "fabrica"].includes(vista) && !H.avisosAbiertos;
  if (lista.length && plegados) {
    poner(avisos, el("p", { class: "avisos-linea" }, el("b", {}, `Te necesitamos (${lista.length}). `),
      el("button", { type: "button", class: "boton", onclick: () => { H.avisosAbiertos = true; pintarCabecera(); } }, "Ver")));
  } else if (lista.length) {
    const visibles = H.avisosAbiertos ? lista : lista.slice(0, 2);
    poner(avisos, 
      el("h2", {}, `Te necesitamos (${lista.length})`),
      visibles.map((a) => el("article", { class: "aviso-tarjeta" },
        el("h3", {}, a.titulo), textoPlano(a.cuerpo),
        el("p", { class: "nota" }, `Aviso ${a.numero}, ${fechaHora(a.creado)}${a.delPortero ? ", del portero" : ""}. `,
          a.encargo ? el("a", { href: `#encargo=${a.encargo}` }, `Ir al encargo ${a.encargo}`) : null, a.encargo ? " · " : null,
          enlaceGitHub("Abrir el aviso para responder", a.url)))),
      lista.length > 2 ? el("button", { type: "button", class: "boton", onclick: () => { H.avisosAbiertos = !H.avisosAbiertos; pintarCabecera(); } },
        H.avisosAbiertos ? "Ver menos" : `Ver los ${lista.length}`) : null);
  }
}

// Reanudar solo con los datos del encargo de pausa: sin ellos el reanudar no se puede comprobar.
function botonReanudar(p) {
  if (p.sinDatos || !p.contexto) return el("span", { class: "nota" }, "No se han podido leer los datos de este encargo de pausa: no se ofrece Reanudar. ");
  return botonDecidir("Reanudar", () => reanudar(p), "principal");
}

function botonDecidir(texto, accion, clase = "") {
  const motivo = porQueNoEscribe();
  return el("button", { type: "button", class: `boton ${clase}`, disabled: Boolean(motivo) || H.escribiendo, title: motivo || null, onclick: accion }, texto);
}

// ---------- proyectos ----------

const ESTADO_IDEA = {
  "sin-huella": ["mal", "Sin texto válido"], esperando: ["espera", "Esperando a la búsqueda"], parecidos: ["espera", "Buscando parecidos"], atascada: ["mal", "Atascada"], manana: ["espera", "Sigue mañana"],
  decidir: ["toca", "Lista para decidir"], responsable: ["mal", "Responsables distintos"], cambios: ["espera", "Cambios pedidos"],
  aprobada: ["bien", "Aprobada"], descartada: ["apagada", "Descartada"],
};
const ESTADO_PASO = {
  trabajando: ["espera", "Trabajando"], comprobando: ["espera", "Comprobando la entrega"], listo: ["toca", "Listo para ver"],
  entro: ["bien", "Entró"], fusionado: ["espera", "Entró sin apuntar"], aprobado: ["bien", "Aprobado, falta el portero"], cambios: ["espera", "Cambios pedidos"], "parado-idea": ["mal", "Parado por la idea"], atasco: ["mal", "Atascado"], "no-es-paso": ["mal", "No es un paso"],
};

function pintarProyectos() {
  const v = $("vista-proyectos");
  const espera = estadoDeLectura();
  const m = H.modelo;
  const barra = el("div", { class: "barra-acciones" },
    el("a", { class: "boton principal", href: "#nueva-idea" }, "Nueva idea"),
    botonDecidir("Que proponga el inventor", () => inventor()),
    m && !m.hayPausa ? botonDecidir("Parar todo", () => parar(), "peligro") : null);
  const motivo = porQueNoEscribe();
  if (espera) return poner(v, el("h2", { class: "titulo-vista" }, "Proyectos"), barra, espera);
  const toca = cosasQueTocan(m, H.login);
  poner(v, 
    el("h2", { class: "titulo-vista" }, "Proyectos"),
    barra,
    motivo ? el("p", { class: "nota" }, motivo) : null,
    H.error ? el("p", { class: "aviso-campo" }, `La última lectura ha fallado (${H.error}). Lo que ves es de ${fechaHora(m.leidoEn)} y no se ofrece decidir.`) : null,
    toca.length ? el("section", { class: "tarjeta te-toca" }, el("h2", {}, "Te toca"),
      el("ul", {}, toca.map((t) => el("li", {}, el("a", { href: `#encargo=${t.numero}` }, t.texto))))) : null,
    m.ideas.length ? el("div", { class: "rejilla-ideas" }, m.ideas.map(tarjetaIdea)) : el("p", { class: "vacio" }, "Todavía no hay ninguna idea. Crea una o pide al inventor que proponga."),
    m.peticiones.length ? el("section", { class: "tarjeta" }, el("h2", {}, "Peticiones al inventor"),
      el("ul", { class: "lista-simple" }, m.peticiones.map((p) => el("li", {},
        el("a", { href: `#encargo=${p.numero}` }, `Encargo ${p.numero}`), `, ${fechaHora(p.creado)}: `,
        !p.cuenta ? chip("mal", "No cuenta: no la creó una persona") : p.atasco ? chip("mal", "Atascada") : p.lanzada ? chip("bien", "Inventor lanzado") : chip("espera", "Esperando al portero"),
        p.atasco ? el("span", { class: "nota" }, ` ${MOTIVOS_ATASCO[p.atasco.motivo] || p.atasco.motivo}.`) : null)))) : null,
    el("p", { class: "nota" }, `Datos de ${fechaHora(m.leidoEn)}. Todo sale de las marcas del portero y de las decisiones escritas en cada encargo.`));
}

// El atasco que se enseña: el que de verdad para la idea; si no hay, el último que solo informa.
const atascoDeIdea = (i) => i.atascoEfectivo || i.atasco;

function tarjetaIdea(i) {
  const [clase, texto] = ESTADO_IDEA[i.estado] || ["espera", i.estado];
  const resp = i.resolucion.responsable || (i.pasos[0]?.datos?.responsable ?? "");
  return el("a", { class: `tarjeta idea idea-${clase}`, href: `#encargo=${i.numero}` },
    el("div", { class: "idea-cabeza" }, el("span", { class: "numero" }, `Idea ${i.numero}`), chip(clase, texto)),
    el("h3", {}, i.titulo),
    el("ol", { class: "camino" },
      paso("Idea", "bien"),
      paso("Parecidos", i.listo ? "bien" : i.estado === "atascada" ? "mal" : i.estado === "parecidos" || i.estado === "esperando" ? "espera" : "apagada"),
      paso("Decisión", i.estado === "aprobada" ? "bien" : i.estado === "descartada" ? "apagada" : i.listo ? "toca" : "apagada"),
      TABLA.etapas.map((e) => {
        const p = i.pasos.find((x) => x.etapa === e.etapa);
        return paso(e.titulo.replace(/^Paso \d+: /, ""), p ? ESTADO_PASO[p.estado]?.[0] || "espera" : "apagada");
      })),
    resp ? el("p", { class: "nota" }, `Lleva la placa: ${nombre(resp)}`) : null,
    atascoDeIdea(i) ? el("p", { class: "aviso-campo" }, `Atasco: ${MOTIVOS_ATASCO[atascoDeIdea(i).motivo] || atascoDeIdea(i).motivo}.`) : null);
}
const paso = (texto, clase) => el("li", { class: `cp cp-${clase}` }, el("i", {}), texto);

// ---------- pantalla de un encargo ----------

function pintarEncargo(numero) {
  const v = $("vista-encargo");
  const espera = estadoDeLectura();
  if (espera) return poner(v, el("a", { href: "#proyectos", class: "volver" }, "← Proyectos"), espera);
  const r = buscarEncargo(H.modelo, numero);
  if (!r) {
    return poner(v, el("a", { href: "#proyectos", class: "volver" }, "← Proyectos"),
      el("section", { class: "tarjeta" }, el("h2", {}, `Encargo ${numero}`),
        el("p", {}, "No es una idea ni un paso que el portero tenga apuntado."), enlaceGitHub("Abrir en GitHub", urlEncargo(numero))));
  }
  if (r.tipo === "idea") return pantallaIdea(v, r.idea);
  if (r.tipo === "paso") return pantallaPaso(v, r.idea, r.paso);
  if (r.tipo === "peticion") return poner(v, el("a", { href: "#proyectos", class: "volver" }, "← Proyectos"), tarjetaPeticion(r.peticion));
  return poner(v, el("a", { href: "#integridad", class: "volver" }, "← Integridad"), tarjetaPausa(r.pausa));
}

// ---------- pantalla de idea ----------

function pantallaIdea(v, i) {
  const [clase, texto] = ESTADO_IDEA[i.estado] || ["espera", i.estado];
  const motivo = porQueNoEscribe();
  const mia = H.login ? i.aprobaciones[H.login] : null;
  const otra = PERSONAS.find((p) => p !== H.login);
  const deLaOtra = otra ? i.aprobaciones[otra] : null;
  const abierta = i.abierta && i.estado !== "descartada" && i.huella !== null;

  const ofrece = evaluarIdea({ idea: i, login: H.login, escribe: !motivo });
  const botones = [];
  const notas = [...ofrece.notas];
  if (ofrece.aprobar) botones.push(botonDecidir("Aprobar", () => aprobarIdea(i), "principal"));
  if (ofrece.cambios) botones.push(botonDecidir("Pedir cambios", () => cambiosIdea(i)));
  if (ofrece.descartar) botones.push(botonDecidir("Descartar", () => descartarIdea(i), "peligro"));
  poner(v, 
    el("a", { href: "#proyectos", class: "volver" }, "← Proyectos"),
    el("section", { class: "tarjeta pantalla-idea" },
      el("div", { class: "idea-cabeza" }, el("span", { class: "numero" }, `Idea ${i.numero}`), chip(clase, texto)),
      el("h2", { class: "sin-chip" }, i.titulo),
      atascoDeIdea(i) ? el("p", { class: "aviso-campo" }, `Atasco: ${MOTIVOS_ATASCO[atascoDeIdea(i).motivo] || atascoDeIdea(i).motivo}. Detalle: `, el("code", {}, atascoDeIdea(i).detalle)) : null,
      el("p", { class: "nota" }, `Creada por ${nombre(i.issue.user?.login)} el ${fechaHora(i.issue.created_at)}. `, enlaceGitHub("Ver en GitHub", i.issue.html_url)),
      textoPlano(i.cuerpo),
      el("h3", {}, "Búsqueda de parecidos"),
      i.veredicto && i.veredictoValido ? el("div", { class: "veredicto" }, textoPlano(sinPie(i.veredicto.body)), el("p", { class: "nota" }, `Escrita por la tarea de la nube el ${fechaHora(i.veredicto.created_at)}.`))
        : i.listo ? el("p", { class: "aviso-campo" }, "El comentario de parecidos que el portero dio por bueno se ha editado o ha desaparecido.")
          : el("p", { class: i.estado === "atascada" ? "aviso-campo" : "vacio" }, textoDeParecidos(i)),
      el("h3", {}, "Decisiones"),
      el("ul", { class: "lista-simple" }, PERSONAS.map((p) => {
        const d = i.aprobaciones[p];
        return el("li", {}, el("b", {}, nombre(p)), ": ", d ? `aprobó el ${fechaHora(d.hora)}; lleva la placa ${nombre(d.responsable)}.` : "sin aprobar este texto.");
      })),
      i.estado === "responsable" ? el("p", { class: "aviso-campo" }, "Las dos aprobaciones nombran a personas distintas para llevar la placa. Una de las dos tiene que aprobar otra vez con el mismo nombre.") : null,
      i.estado === "cambios" ? el("p", { class: "nota" }, "Hay un «pedir cambios»: ninguna aprobación de este texto cuenta hasta que el texto cambie.") : null,
      i.estado === "descartada" ? el("p", { class: "nota" }, "Idea descartada. Es definitivo.") : null,
      avisosDe(i.numero),
      notas.map((n) => el("p", { class: "nota" }, n)),
      motivo && abierta ? el("p", { class: "nota" }, motivo) : null,
      botones.length ? el("div", { class: "barra-acciones" }, botones) : null),
    i.pasos.length ? el("section", { class: "tarjeta" }, el("h2", {}, "Pasos"),
      el("ul", { class: "lista-simple" }, i.pasos.map((p) => {
        const [c, t] = ESTADO_PASO[p.estado] || ["espera", p.estado];
        return el("li", {}, el("a", { href: `#encargo=${p.numero}` }, p.titulo), " ", chip(c, t));
      }))) : null,
    seccionHistoria(i.historia));
}

// Los avisos abiertos que hablan de este encargo: cada uno trae su salida.
function avisosDe(numero, conTarjeta = false) {
  const l = (H.modelo?.avisos || []).filter((a) => a.encargo === numero);
  if (!l.length) return null;
  const caja = el("div", { class: "avisos-del-encargo" },
    el("p", {}, el("b", {}, l.length === 1 ? "Hay un aviso abierto de este encargo:" : `Hay ${l.length} avisos abiertos de este encargo:`)),
    l.map((a) => el("details", {}, el("summary", {}, a.titulo), textoPlano(a.cuerpo),
      el("p", { class: "nota" }, `Aviso ${a.numero}${a.delPortero ? ", del portero" : ""}. `, enlaceGitHub("Abrir el aviso para responder", a.url)))));
  return conTarjeta ? el("section", { class: "tarjeta" }, caja) : caja;
}

function seccionHistoria(historia) {
  return el("section", { class: "tarjeta" }, el("h2", {}, "Historia"),
    el("ol", { class: "historia" }, historia.map((h) => el("li", { class: `h-${h.tipo}` },
      el("time", {}, fechaHora(h.hora)), el("span", {}, h.texto)))));
}

async function aprobarIdea(i) {
  const otra = PERSONAS.find((p) => p !== H.login);
  const deLaOtra = i.aprobaciones[otra];
  const delPaso = evaluarIdea({ idea: i, login: H.login, escribe: true }).responsableDelPaso;
  const r = await confirmar({
    titulo: `Aprobar la idea ${i.numero}`,
    lineas: [
      "Escribes tu aprobación de este texto, tal como lo ves ahora.",
      "Hacen falta las dos aprobaciones, con el mismo responsable.",
      "Con las dos, el portero abre el paso 1 (planteamiento) y lanza la tarea que lo hace.",
      "Si alguien cambia el texto de la idea después, tu aprobación deja de valer.",
    ],
    avisos: [
      delPaso ? `El paso abierto lo lleva ${nombre(delPaso)}: con otro responsable ese paso se para.` : null,
      deLaOtra ? `${nombre(otra)} ha elegido a ${nombre(deLaOtra.responsable)}.` : null,
    ].filter(Boolean),
    campos: [{ id: "responsable", tipo: "elegir", etiqueta: "¿Quién lleva la placa?", valor: delPaso || (pasoAbiertoDe(i) ? "" : deLaOtra?.responsable || ""),
      opciones: PERSONAS.map((p) => ({ valor: p, texto: nombre(p) })) }],
    boton: "Aprobar",
  });
  if (!r) return;
  if (delPaso && r.responsable !== delPaso) {
    const sigue = await confirmar({ titulo: "Otro responsable", lineas: [`El paso abierto lo lleva ${nombre(delPaso)} y tú eliges a ${nombre(r.responsable)}.`, "Con otro nombre el paso se para y el portero pedirá aprobar otra vez con el del paso."], boton: "Escribirla igualmente" });
    if (!sigue) return;
  } else if (!delPaso && deLaOtra && deLaOtra.responsable !== r.responsable) {
    const sigue = await confirmar({ titulo: "Responsables distintos", lineas: [`${nombre(otra)} eligió a ${nombre(deLaOtra.responsable)} y tú eliges a ${nombre(r.responsable)}.`, "Así la idea no queda aprobada: el portero dejará un atasco y una de las dos tendrá que aprobar otra vez."], boton: "Escribirla igualmente" });
    if (!sigue) return;
  }
  await decidir(i.contexto, { tipo: "idea", encargo: i.numero, huella: i.huella, decision: "aprobar", responsable: r.responsable, frase: "" },
    "Tu aprobación está escrita. El portero la leerá en su próxima pasada.");
}

async function cambiosIdea(i) {
  const rondas = rondasDe(i.comentarios, H.modelo.inst.eventos, i.numero, "ideas");
  const r = await confirmar({
    titulo: `Pedir cambios en la idea ${i.numero}`,
    lineas: ["El portero relanza al inventor de ideas para que reescriba el texto con lo que pidas.", "Al cambiar el texto, las aprobaciones de este texto dejan de valer y se repite la búsqueda de parecidos."],
    avisos: rondas.quedan > 0 ? [`Quedan ${rondas.quedan} de ${TABLA.topes.rondas_de_cambios} rondas.`] : ["No quedan rondas: el portero no relanzará y dejará un aviso."],
    campos: [{ id: "frase", tipo: "frase", etiqueta: "¿Qué hay que cambiar?" }],
    boton: "Pedir cambios",
  });
  if (!r) return;
  await decidir(i.contexto, { tipo: "idea", encargo: i.numero, huella: i.huella, decision: "cambios", responsable: "", frase: r.frase }, "Petición de cambios escrita.");
}

async function descartarIdea(i) {
  const r = await confirmar({
    titulo: `Descartar la idea ${i.numero}`,
    lineas: ["Basta con una persona.", "El portero cierra la idea. No se puede deshacer.", i.pasos.length ? "Si tiene un paso abierto, el portero lo cierra; su entrega se queda abierta." : null].filter(Boolean),
    campos: [{ id: "frase", tipo: "frase", etiqueta: "¿Por qué se descarta?" }],
    boton: "Descartar", peligro: true,
  });
  if (!r) return;
  await decidir(i.contexto, { tipo: "idea", encargo: i.numero, huella: i.huella, decision: "descartar", responsable: "", frase: r.frase }, "Descarte escrito.");
}

// ---------- pantalla de hito ----------

function pantallaPaso(v, idea, p) {
  const [c, t] = ESTADO_PASO[p.estado] || ["espera", p.estado];
  const cabecera = el("section", { class: "tarjeta" },
    el("div", { class: "idea-cabeza" }, el("span", { class: "numero" }, `Encargo ${p.numero}`), chip(c, t)),
    el("h2", { class: "sin-chip" }, `${p.titulo}`),
    el("p", { class: "nota" }, "De la idea ", el("a", { href: `#encargo=${idea.numero}` }, `${idea.numero}: «${idea.titulo}»`),
      p.datos ? `. Lleva la placa ${nombre(p.datos.responsable)}.` : "."),
    p.atasco ? el("p", { class: "aviso-campo" }, `Atasco: ${MOTIVOS_ATASCO[p.atasco.motivo] || p.atasco.motivo}. Detalle: `, el("code", {}, p.atasco.detalle)) : null,
    !p.valido ? el("p", { class: "aviso-campo" }, "Este encargo no tiene la forma de un paso que el portero dé por bueno. No se pinta como paso.") : null);
  const historia = seccionHistoria(idea.historia.filter((h) => h.encargo === p.numero));
  if (!p.valido) return poner(v, volverA(idea), cabecera);
  if (p.entro) {
    return poner(v, volverA(idea), cabecera,
      el("section", { class: "tarjeta" }, el("h2", {}, "Ya entró"), el("p", {}, `Entró la versión ${corto(p.entro.commit)}, aprobada por ${p.entro.por.map(nombre).join(" y ")}.`)), historia);
  }
  const entrega = p.pr || p.fusionado;
  if (!entrega) {
    return poner(v, volverA(idea), cabecera, avisosDe(p.numero, true),
      el("section", { class: "tarjeta" }, el("h2", {}, "Todavía no hay entrega"), el("p", { class: "nota" }, "La tarea de la nube está trabajando o no ha entregado aún. Cuando entregue y el portero lo compruebe, aquí verás lo que va a entrar.")), historia);
  }
  // Hay entrega: leer (si no está leída para esta versión) y pintar.
  const cabeza = entrega.head.sha;
  const situacion = p.pr ? "abierta" : `fusionada ${entrega.merged_at}`;
  pedirEntregaSiHaceFalta(H, { numero: p.numero, cabeza, situacion }, () => leerHito(H.fuente, p), pintarHitos);
  if (H.hito.leyendo) return poner(v, volverA(idea), cabecera, el("p", { class: "vacio" }, "Leyendo la entrega…"), historia);
  if (H.hito.error) {
    return poner(v, volverA(idea), cabecera,
      el("p", { class: "aviso-campo" }, `No se ha podido leer la entrega entera: ${H.hito.error}. No se ofrece aprobar.`),
      el("div", { class: "barra-acciones" }, el("button", { type: "button", class: "boton", onclick: () => { H.hito = null; pintarHitos(); } }, "Reintentar")), historia);
  }
  const ev = evaluarHito({ modelo: H.modelo, idea, paso: p, lectura: H.hito.lectura, login: H.login, escribe: Boolean(H.fuente?.escribe) && !H.error && !H.escribiendo });
  poner(v, volverA(idea), cabecera, ...cuerpoDeHito(ev, idea, p), historia);
}

const volverA = (idea) => el("a", { href: `#encargo=${idea.numero}`, class: "volver" }, `← Idea ${idea.numero}`);

function cuerpoDeHito(ev, idea, p) {
  const h = ev.hito;
  const partes = [];
  partes.push(el("section", { class: "tarjeta" },
    el("h2", {}, h ? h.titulo : "Entrega sin lista"),
    h ? textoPlano(h.resumen) : el("p", { class: "aviso-campo" }, "La entrega no trae una lista del hito válida."),
    el("p", { class: "nota" }, `Versión ${corto(ev.cabeza)} · lista ${corto(ev.manifiesto) || "—"} · leída ${fechaHora(H.hito.lectura.leidoEn)}`)));

  if (ev.comprobaciones.length) {
    partes.push(el("section", { class: "tarjeta" }, el("h2", {}, "Medidas"),
      el("div", { class: "tabla-caja medidas-caja" }, el("table", { class: "tabla tabla-medidas" },
        el("thead", {}, el("tr", {}, ["Medida", "Valor", "Límite", "", "Quién la mide"].map((x) => el("th", {}, x)))),
        el("tbody", {}, ev.comprobaciones.map((c) => el("tr", {},
          el("td", {}, el("code", {}, c.nombre)),
          el("td", { class: "num", "data-e": "Valor" }, c.valor === null ? "sin dato" : `${numeroCorto(c.valor)} ${c.unidad}`),
          el("td", { class: "num", "data-e": "Límite" }, limite(c)),
          el("td", {}, chip({ dentro: "bien", fuera: "mal", "sin-dato": "espera", "sin-limite": "apagada" }[c.veredicto],
            { dentro: "Dentro", fuera: "Fuera", "sin-dato": "Sin dato", "sin-limite": "Sin límite" }[c.veredicto])),
          el("td", {}, c.medido_por === "ci" ? "La repite el portero" : "La dice el agente, sin repetir",
            el("br"), el("small", {}, c.limiteDeMain ? "Límite aprobado en el planteamiento" : c.origen_limite === "normas" ? "Límite de las normas" : c.origen_limite === "agente" ? "Límite propuesto por el agente" : "")))))))));
  }
  for (const pz of ev.piezas) partes.push(pintarPieza(pz));
  if (h?.limitaciones?.length) partes.push(el("section", { class: "tarjeta" }, el("h2", {}, "Limitaciones"), el("ul", {}, h.limitaciones.map((l) => el("li", {}, l)))));
  if (h && !ev.motivoHito) {
    partes.push(el("section", { class: "tarjeta" }, el("h2", {}, ev.fusionado ? `Lo que entró (${h.archivos.length} archivos)` : `Lo que va a entrar (${h.archivos.length} archivos)`),
      el("p", { class: "nota" }, "La lista entera de lo que cambia esta entrega, además de la propia lista del hito. Tu aprobación nombra esta versión y esta lista: si cambia algo, deja de valer."),
      el("ul", { class: "archivos" }, h.archivos.map((a) => el("li", {}, el("code", {}, a.ruta), " ",
        a.huella === null ? chip("mal", "se borra") : el("small", {}, `${tamano(a.bytes)} · ${corto(a.huella)}`)))),
      ev.noPintables.filter((a) => !a.borrado).length ? el("details", {}, el("summary", {}, "Archivos que no puedes ver aquí"),
        el("ul", { class: "archivos" }, ev.noPintables.filter((a) => !a.borrado).map((a) => el("li", {}, el("code", {}, a.ruta), " ", el("small", {}, `${tamano(a.bytes)} · huella ${a.huella}`))))) : null));
  }
  // Decidir.
  const motivo = porQueNoEscribe();
  const botones = [];
  if (ev.puedeAprobar) botones.push(botonDecidir("Aprobar", () => aprobarHito(ev, idea, p), "principal"));
  if (ev.puedePedirCambios) botones.push(botonDecidir("Pedir cambios", () => cambiosHito(ev, idea, p)));
  partes.push(el("section", { class: "tarjeta decidir" }, el("h2", {}, "Decidir"),
    p.atasco ? el("p", { class: "aviso-campo" }, `Último paso del portero: atasco (${MOTIVOS_ATASCO[p.atasco.motivo] || p.atasco.motivo}).`) : null,
    avisosDe(p.numero),
    ev.fusionado && ev.porElPortero && !ev.yaAprobada ? el("p", { class: "nota" }, "Esta versión ya entró, pero el portero no llegó a apuntarlo. Si ninguna aprobación manda ya (porque se editó o se borró un mensaje), «Aprobar» la aprueba otra vez y el portero escribe lo que falta y abre el paso siguiente.") : null,
    ev.yaAprobada ? el("p", { class: ev.fusionado && !ev.porElPortero ? "nota" : "mensaje-bien caja-estado" },
      !ev.fusionado ? `${nombre(ev.manda.autor)} aprobó esta versión el ${fechaHora(ev.manda.hora)}. Falta que el portero lo compruebe y lo haga entrar.`
        : ev.porElPortero ? `${nombre(ev.manda.autor)} aprobó esta versión el ${fechaHora(ev.manda.hora)}. Ya entró: falta que el portero lo apunte y abra el paso siguiente.`
          : `${nombre(ev.manda.autor)} aprobó esta versión el ${fechaHora(ev.manda.hora)}, pero la dejó entrar otra cuenta: el portero no la apunta.`) : null,
    ev.hayCambios ? el("p", { class: "nota" }, `Cambios pedidos: ${ev.vigentes.decisiones.filter((d) => d.decision === "cambios").map((d) => `${nombre(d.autor)}, «${d.frase}»`).join("; ")}.`) : null,
    ev.bloqueos.length ? el("div", {}, el("p", {}, el("b", {}, "No se ofrece aprobar porque:")), el("ul", {}, ev.bloqueos.map((b) => el("li", {}, b))))
      : ev.yaAprobada ? null : el("p", {}, ev.fusionado ? "Todo cuadra con lo que entró."
        : p.atascoEfectivo ? "Lo que ves es lo que entraría, pero el portero tiene esta versión atascada: puede que no entre hasta que se arregle. Mira su aviso. Si choca con lo que ya ha entrado (pisado o conflicto), la salida es «Pedir cambios»."
          : "Todo cuadra: lo que ves es lo que entra. «Aprobar» aprueba esta versión."),
    motivo ? el("p", { class: "nota" }, motivo) : null,
    el("p", { class: "nota" }, `Rondas de pedir cambios: quedan ${ev.rondas.quedan} de ${TABLA.topes.rondas_de_cambios}.`),
    botones.length ? el("div", { class: "barra-acciones" }, botones) : null));
  return partes;
}

function limite(c) {
  if (c.minimo === null && c.maximo === null) return "—";
  if (c.minimo === null) return `≤ ${numeroCorto(c.maximo)} ${c.unidad}`;
  if (c.maximo === null) return `≥ ${numeroCorto(c.minimo)} ${c.unidad}`;
  return `${numeroCorto(c.minimo)} a ${numeroCorto(c.maximo)} ${c.unidad}`;
}

function pintarPieza(pz) {
  const caja = el("section", { class: "tarjeta" }, el("h2", {}, pz.titulo), el("p", { class: "nota" }, el("code", {}, pz.ruta)));
  if (!pz.ok) { caja.append(el("p", { class: "aviso-campo" }, pz.problema)); return caja; }
  if (pz.tipo === "texto") caja.append(el("div", { class: "texto-archivo" }, pz.texto));
  if (pz.tipo === "figura") {
    let bin = "";
    for (const b of pz.bytes) bin += String.fromCharCode(b);
    caja.append(el("img", { class: "figura", src: `data:image/png;base64,${btoa(bin)}`, alt: pz.titulo }));
  }
  if (pz.tipo === "curva") {
    let dibujo = null;
    try { dibujo = dibujarCurva(pz); } catch { dibujo = null; }
    if (!dibujo) caja.append(el("p", { class: "aviso-campo" }, "Esta curva no se puede dibujar aquí. Sus datos están en el archivo."));
    else caja.append(el("div", { class: "curva-caja" }, dibujo),
      el("p", { class: "leyenda-curva" }, pz.curva.series.map((s, k) => el("span", {}, el("i", { style: null, class: `serie s${k}` }), s))));
  }
  if (pz.tipo === "tabla") {
    caja.append(el("div", { class: "tabla-caja" }, el("table", { class: "tabla" },
      el("thead", {}, el("tr", {}, pz.filas[0].map((x) => el("th", {}, x)))),
      el("tbody", {}, pz.filas.slice(1, 201).map((f) => el("tr", {}, f.map((x) => el("td", {}, x))))))));
    // append() pintaría «null»: la nota solo va si hace falta.
    if (pz.filas.length > 201) caja.append(el("p", { class: "nota" }, `Se ven 200 de ${pz.filas.length - 1} filas.`));
  }
  if (pz.tipo === "bom") {
    caja.append(el("div", { class: "tabla-caja" }, el("table", { class: "tabla" },
      el("thead", {}, el("tr", {}, ["Designador", "Cant.", "Fabricante y referencia", "JLCPCB", "Tipo", "Precio", "Stock", "Leído"].map((x) => el("th", {}, x)))),
      el("tbody", {}, pz.piezas.map((x) => el("tr", {},
        el("td", {}, x.designador), el("td", { class: "num" }, x.cantidad),
        el("td", {}, x.fabricante, el("br"), el("small", {}, x.referencia)),
        el("td", {}, /^C\d{1,10}$/.test(x.jlcpcb) ? el("a", { href: `${TABLA.bom.enlace}${x.jlcpcb}`, target: "_blank", rel: "noopener noreferrer" }, x.jlcpcb) : x.jlcpcb),
        el("td", {}, chip(x.tipo === "Basic" ? "bien" : x.tipo === "Promotional Extended" ? "espera" : "apagada", x.tipo)),
        el("td", { class: "num" }, x.precio === TABLA.bom.sin_dato ? "sin dato" : `${x.precio} ${x.moneda}`),
        el("td", { class: "num" }, x.stock), el("td", {}, x.fecha)))))),
    el("p", { class: "nota" }, "El formato está comprobado; que cada pieza exista y su precio sea cierto lo mira una persona en su ficha."));
  }
  return caja;
}

async function aprobarHito(ev, idea, p) {
  const r = await confirmar({
    titulo: `Aprobar ${p.titulo.toLowerCase()}`,
    lineas: ev.fusionado ? [
      `Apruebas otra vez la versión ${corto(ev.cabeza)}, que ya entró, con estos ${ev.hito.archivos.length} archivos.`,
      "Basta con una persona.",
      "El portero escribe que entró y abre el paso siguiente, si lo hay. No entra nada nuevo.",
    ] : [
      `Apruebas la versión ${corto(ev.cabeza)} con estos ${ev.hito.archivos.length} archivos, tal como los ves.`,
      "Basta con una persona.",
      "El portero lo vuelve a comprobar todo y, si cuadra, lo hace entrar. Después abre el paso siguiente, si lo hay.",
      "Si llega una versión nueva antes, tu aprobación deja de valer.",
    ],
    boton: "Aprobar",
  });
  if (!r) return;
  if (!(await conEntregaComprobada(ev, p))) return;
  await decidir(ev.contexto, { tipo: "hito", encargo: p.numero, pr: ev.pr.number, commit: ev.cabeza, manifiesto: ev.manifiesto, decision: "aprobar", frase: "" },
    ev.fusionado ? "Tu aprobación está escrita. El portero la leerá, apuntará que entró y abrirá el paso siguiente."
      : "Tu aprobación está escrita. El portero la leerá, lo comprobará todo otra vez y, si cuadra, lo hará entrar.");
}

// Justo antes de escribir: ¿sigue siendo la misma versión, la misma lista y la misma situación
// (abierta, o fusionada por la misma cuenta)? Si no, no escribe y vuelve a leer.
async function mismaEntrega(ev, p) {
  try {
    const pr = await leerCabeza(H.fuente, ev.pr.number);
    const man = await leerArchivo(H.fuente, `salidas/${p.datos.idea}-${p.datos.etapa}/hito.json`, pr.head.sha);
    const fusionada = pr.state === "closed" && typeof pr.merged_at === "string" && pr.merged_at !== "";
    const sigue = ev.fusionado ? fusionada && pr.merged_at === ev.pr.merged_at && pr.merged_by?.login === ev.pr.merged_by?.login : pr.state === "open";
    if (pr.head.sha !== ev.cabeza || man.sha !== ev.manifiesto || huellaDeBlob(man.bytes) !== man.sha || !sigue) {
      mostrarMensaje(!sigue && fusionada ? "Esta entrega ya ha entrado mientras mirabas: no se ha escrito nada. Vuelve a mirarla."
        : "La entrega ha cambiado mientras mirabas: no se ha escrito nada. Vuelve a mirarla.", "mal");
      H.hito = null;
      leerTodoHitos();
      return false;
    }
    return true;
  } catch (e) {
    mostrarMensaje(`No se ha podido comprobar la versión antes de escribir (${errorEnLlano(e, { breve: true })}). No se ha escrito nada.`, "mal");
    return false;
  }
}

// Desde que se confirma, los botones se apagan: la comprobación previa tarda y una
// segunda pulsación escribiría otra vez (y gastaría otra ronda).
async function conEntregaComprobada(ev, p) {
  if (!puedeEscribir()) { mostrarMensaje(porQueNoEscribe() || "Ahora no se puede escribir.", "mal"); return false; }
  H.escribiendo = true;
  mostrarMensaje("Comprobando la entrega antes de escribir…", "bien");
  pintarHitos();
  let ok = false;
  try { ok = await mismaEntrega(ev, p); } finally { H.escribiendo = false; }
  if (!ok) pintarHitos();
  return ok;
}

async function cambiosHito(ev, idea, p) {
  const r = await confirmar({
    titulo: `Pedir cambios en ${p.titulo.toLowerCase()}`,
    lineas: ["El portero relanza la tarea sobre el mismo trabajo con lo que pidas.", "Una versión nueva anula cualquier aprobación de esta."],
    avisos: ev.rondas.quedan > 0 ? [`Quedan ${ev.rondas.quedan} de ${TABLA.topes.rondas_de_cambios} rondas.`] : ["No quedan rondas: el portero no relanzará y dejará un aviso para las dos personas."],
    campos: [{ id: "frase", tipo: "frase", etiqueta: "¿Qué hay que cambiar?" }],
    boton: "Pedir cambios",
  });
  if (!r) return;
  if (!(await conEntregaComprobada(ev, p))) return;
  await decidir(ev.contexto, { tipo: "hito", encargo: p.numero, pr: ev.pr.number, commit: ev.cabeza, manifiesto: ev.manifiesto, decision: "cambios", frase: r.frase },
    "Petición de cambios escrita.");
}

// ---------- escribir una decisión ----------

async function decidir(contexto, datos, exito) {
  if (!puedeEscribir()) return mostrarMensaje(porQueNoEscribe() || "Ahora no se puede escribir.", "mal");
  H.escribiendo = true;
  pintarHitos();
  try {
    const r = await escribirDecision(H.fuente, { datos, contexto, login: H.login, eventos: H.modelo?.inst?.eventos || [] });
    if (!r.comentario) mostrarMensaje(r.motivo, "mal");
    else if (r.motivo) mostrarMensaje(r.motivo, "mal");
    else mostrarMensaje(exito, "bien");
  } catch (e) {
    // Sin respuesta (sin red, 5xx) GitHub puede haberla guardado: el panel no repite la misma decisión.
    mostrarMensaje(!nadaEscrito(e) ? `${errorEnLlano(e, { escribir: true })}. No se sabe si se ha escrito: mira el encargo antes de repetirlo (el panel no escribirá la misma decisión dos veces).`
      : `${errorEnLlano(e, { escribir: true })}. No se ha escrito nada.`, "mal");
  } finally {
    H.escribiendo = false;
  }
  H.hito = null;
  await leerTodoHitos();
}

async function reanudar(p) {
  const r = await confirmar({
    titulo: `Reanudar (encargo ${p.numero})`,
    lineas: ["Escribes un «reanudar» en el encargo de pausa.", "Si no hay otra pausa puesta, el portero vuelve a lanzar, abrir pasos y hacer entrar hitos en su próxima pasada.", "Las tareas de la nube que se apagaron en claude.ai hay que encenderlas allí."],
    boton: "Reanudar",
  });
  if (!r) return;
  await decidir(p.contexto, { tipo: "pausa", encargo: p.numero, decision: "reanudar" }, "Reanudar escrito.");
}

// ---------- crear encargos ----------

async function crear(accion, exito) {
  if (!puedeEscribir()) return mostrarMensaje(porQueNoEscribe() || "Ahora no se puede escribir.", "mal");
  H.escribiendo = true;
  pintarHitos();
  let r = null;
  try {
    r = await accion();
    if (r.problema) mostrarMensaje(r.problema, "mal");
    else mostrarMensaje(exito(r), "bien");
  } catch (e) {
    mostrarMensaje(e.dudoso || !nadaEscrito(e) ? `${errorEnLlano(e, { escribir: true })}. No se sabe si se ha creado: mira la lista en un momento antes de repetirlo.`
      : `${errorEnLlano(e, { escribir: true })}. No se ha creado nada.`, "mal");
  } finally {
    H.escribiendo = false;
  }
  await leerTodoHitos();
  return r;
}

async function inventor() {
  const r = await confirmar({
    titulo: "Que proponga el inventor",
    lineas: ["Se crea un encargo de petición al inventor.", "El portero lanza la tarea de ideas, que propone hasta tres ideas nuevas.", `Como mucho ${TABLA.topes.disparos_al_dia.ideas} veces al día.`],
    campos: [{ id: "texto", tipo: "texto", etiqueta: "¿Sobre qué? (opcional)", nota: "Es un dato para la tarea, no una orden." }],
    boton: "Pedirlo",
  });
  if (!r) return;
  await crear(() => pedirAlInventor(H.fuente, { texto: r.texto, login: H.login, conocido: mayorNumeroLeido(H.modelo) }), (x) => `Petición creada (encargo ${x.numero}).`);
}

async function parar() {
  const r = await confirmar({
    titulo: "Parar todo",
    lineas: ["Se crea un encargo de pausa.", "El portero deja de lanzar tareas, de abrir pasos y de hacer entrar hitos hasta que alguien pulse Reanudar.", "Cerrar el encargo no reanuda: solo Reanudar.", "A las tareas de la nube solo se les pide: para cortarlas de verdad hay que apagarlas en claude.ai."],
    campos: [{ id: "motivo", tipo: "texto", etiqueta: "¿Por qué se para? (opcional)" }],
    boton: "Parar todo", peligro: true,
  });
  if (!r) return;
  await crear(() => pararTodo(H.fuente, { motivo: r.motivo, login: H.login, conocido: mayorNumeroLeido(H.modelo) }), (x) => `Pausa puesta (encargo ${x.numero}).`);
}

function pintarNuevaIdea() {
  const v = $("vista-nueva");
  if (v.dataset.montada === "1") return actualizarNueva();
  v.dataset.montada = "1";
  const campos = SECCIONES_IDEA.map((s) => el("div", {}, el("label", { for: `ni-${s.id}` }, s.titulo), el("textarea", { id: `ni-${s.id}`, rows: s.id === "solucion" ? 5 : 3, oninput: actualizarNueva })));
  poner(v, 
    el("a", { href: "#proyectos", class: "volver" }, "← Proyectos"),
    el("section", { class: "tarjeta formulario" },
      el("h2", {}, "Nueva idea"),
      el("p", { class: "nota" }, "Se crea un encargo de idea. El portero lanza la búsqueda de parecidos y después decidís los dos aquí."),
      el("label", { for: "ni-titulo" }, "Título"), el("input", { id: "ni-titulo", type: "text", maxlength: 200, autocomplete: "off", oninput: actualizarNueva }),
      campos,
      el("p", { class: "nota", id: "ni-estado", "aria-live": "polite" }),
      el("div", { class: "barra-acciones" }, el("button", { type: "button", class: "boton principal", id: "ni-crear", onclick: enviarIdea }, "Crear la idea"))));
  actualizarNueva();
}

function leerNueva() {
  const secciones = Object.fromEntries(SECCIONES_IDEA.map((s) => [s.id, $(`ni-${s.id}`).value]));
  return { titulo: $("ni-titulo").value, secciones };
}
function actualizarNueva() {
  const { titulo, secciones } = leerNueva();
  const problema = comprobarIdea(titulo, cuerpoDeIdea(secciones));
  const motivo = porQueNoEscribe();
  $("ni-estado").textContent = motivo || problema || "Lista para crear.";
  $("ni-crear").disabled = Boolean(motivo || problema) || H.escribiendo;
}
async function enviarIdea() {
  const { titulo, secciones } = leerNueva();
  const r = await confirmar({ titulo: "Crear la idea", lineas: [`«${titulo.trim()}»`, "El portero lanzará la búsqueda de parecidos. Cuando esté, os pedirá decidir a los dos."], boton: "Crear" });
  if (!r) return;
  const x = await crear(() => crearIdea(H.fuente, { titulo, secciones, login: H.login, conocido: mayorNumeroLeido(H.modelo) }), (y) => `Idea creada (encargo ${y.numero}).`);
  if (x?.numero) {
    $("vista-nueva").dataset.montada = "";
    location.hash = `#encargo=${x.numero}`;
  }
}

// ---------- integridad ----------

function pintarIntegridad() {
  const v = $("vista-integridad");
  const espera = estadoDeLectura();
  if (espera) return poner(v, el("h2", { class: "titulo-vista" }, "Integridad"), espera);
  const g = H.modelo.integridad;
  const alarmas = leerLocal(claveAlarmas(), []);
  const seccion = (titulo, nota, filas, vacio) => el("section", { class: "tarjeta" }, el("h2", {}, titulo), el("p", { class: "nota" }, nota),
    filas.length ? el("ul", { class: "lista-integridad" }, filas) : el("p", { class: "vacio" }, vacio));
  const enc = (n, t) => el("a", { href: `#encargo=${n}` }, t ? `${n} (${t})` : String(n));
  poner(v, 
    el("h2", { class: "titulo-vista" }, "Integridad"),
    el("p", { class: "nota" }, "Aquí se ve si algo no cuadra. Nada de esto lo arregla el panel: lo dice para que una persona mire."),
    seccion("Memoria de este dispositivo", "El panel guarda las marcas y decisiones que ya ha visto. Si una desaparece o cambia, avisa aquí: borrar un mensaje propio no deja rastro en GitHub.",
      alarmas.map((a) => el("li", {}, chip("mal", a.cambio === "desaparecido" ? "Ha desaparecido" : "Ha cambiado"), ` ${a.que === "marca" ? "Una marca del portero" : "Una decisión"} del encargo `, enc(a.encargo), `. Visto el ${fechaHora(a.visto)}.`)),
      "Nada ha desaparecido ni cambiado desde que este dispositivo lo vio."),
    alarmas.length ? el("button", { type: "button", class: "boton", onclick: () => { guardarLocal(claveAlarmas(), []); pintarHitos(); } }, "Ya lo he mirado") : null,
    seccion("Decisiones que no valen", "Mensajes con la marca de decisión que el portero no da por buenos, y por qué.",
      g.rechazadas.map((r) => el("li", {}, `Encargo `, enc(r.encargo, r.titulo), `: ${r.texto}. `, el("small", {}, `${r.autor ? nombre(r.autor) + ", " : ""}${fechaHora(r.hora)}`))),
      "Ninguna."),
    g.antiguas.length ? el("details", { class: "tarjeta" }, el("summary", {}, `De versiones o textos anteriores (${g.antiguas.length})`),
      el("p", { class: "nota" }, "Decisiones bien escritas de una versión o un texto que ya no es el de ahora. Es lo normal después de un cambio."),
      el("ul", { class: "lista-integridad" }, g.antiguas.map((r) => el("li", {}, "Encargo ", enc(r.encargo, r.titulo), `: ${r.texto}.`)))) : null,
    seccion("Mensajes borrados", "Borrar un mensaje ajeno deja este rastro, sin decir cuál era. Anula las aprobaciones de antes y gasta una ronda.",
      g.borrados.map((b) => el("li", {}, b.encargo ? ["Encargo ", enc(b.encargo), ": "] : "", `mensaje borrado por ${b.actor ? nombre(b.actor) : "sin dato"} el ${fechaHora(b.hora)}.`)), "Ninguno."),
    seccion("Mensajes de personas editados u ocultados", "Editar u ocultar un mensaje de una persona obliga a aprobar otra vez lo que estuviera aprobado en su encargo.",
      g.editadasPersona.map((x) => el("li", {}, "Encargo ", enc(x.encargo, x.titulo), `: un mensaje de ${nombre(x.autor)}, cambiado el ${fechaHora(x.hora)}.`)), "Ninguno."),
    seccion("Marcas del portero editadas", "Mientras siga ahí, el portero no hace nada más por ese encargo. La salida es que una persona borre ese mensaje en GitHub.",
      g.marcasEditadas.map((x) => el("li", {}, "Encargo ", enc(x.encargo, x.titulo), `: un mensaje del portero editado `, el("small", {}, `(referencia ${x.comentario})`), ".")), "Ninguna."),
    seccion("Atascos", "El último paso del portero en cada encargo, cuando es un atasco.",
      g.atascos.map((a) => el("li", {}, "Encargo ", enc(a.encargo, a.titulo), `: ${a.texto}. `, el("code", {}, a.marca.detalle), el("small", {}, ` ${fechaHora(a.marca.hora)}`))), "Ninguno."),
    el("section", { class: "tarjeta" }, el("h2", {}, "Pausas"),
      g.pausas.length ? el("div", {}, g.pausas.map(tarjetaPausa)) : el("p", { class: "vacio" }, "Nunca se ha parado.")));
}

function tarjetaPeticion(p) {
  return el("section", { class: "tarjeta" },
    el("div", { class: "idea-cabeza" }, el("span", { class: "numero" }, `Encargo ${p.numero}`),
      !p.cuenta ? chip("mal", "No cuenta") : p.atasco ? chip("mal", "Atascada") : p.lanzada ? chip("bien", "Inventor lanzado") : chip("espera", "Esperando al portero")),
    el("h2", { class: "sin-chip" }, "Petición al inventor"),
    el("p", { class: "nota" }, `Creada el ${fechaHora(p.creado)}. `, enlaceGitHub("Ver en GitHub", p.url || urlEncargo(p.numero))),
    !p.cuenta ? el("p", { class: "aviso-campo" }, "No la creó una persona desde su llave: el portero no la atiende.") : null,
    p.atasco ? el("p", { class: "aviso-campo" }, `Atasco: ${MOTIVOS_ATASCO[p.atasco.motivo] || p.atasco.motivo}. Detalle: `, el("code", {}, p.atasco.detalle)) : null,
    avisosDe(p.numero),
    el("ol", { class: "historia" }, p.marcas.map((m) => el("li", { class: m.marca === "atasco" ? "h-atasco" : "h-portero" }, el("time", {}, fechaHora(m.hora)), el("span", {}, fraseDeMarca(m))))));
}

function tarjetaPausa(p) {
  return el("div", { class: "pausa-fila" },
    el("p", {}, el("b", {}, `Encargo ${p.numero}: ${p.titulo}`), " ", p.vigente ? chip("mal", "Mantiene la pausa") : chip("bien", "Reanudada")),
    el("p", { class: "nota" }, `Puesta: ${fechaHora(p.puesta)}. `, p.reanudar ? `Reanudó ${nombre(p.reanudar.autor)}.` : p.vigente ? "Sin reanudar." : ""),
    p.volvio ? el("p", { class: "aviso-campo" }, "La pausa ha vuelto: el reanudar que la levantó ya no vale. Hace falta un reanudar nuevo.") : null,
    p.vigente ? botonReanudar(p) : null,
    p.vigente && porQueNoEscribe() ? el("p", { class: "nota" }, porQueNoEscribe()) : null);
}

export { H as estadoHitos };
