// Interfaz del panel. Todo texto que viene de GitHub entra con textContent,
// nunca como HTML: el token vive en este mismo origen.

import { AGENTES, NOMBRES_ESTADO, PLANTAS, POR_ID, PROCEDENCIA } from "./catalogo.js";
import { calcular, haceTexto } from "./estado.js";
import { crearFuente, detectarModoLocal } from "./fuente.js";
import { leerInstantanea } from "./lectura.js";
import { FAMILIAS, monigote } from "./monigotes.js";
import { ANTENA_DER, ANTENA_IZQ, BALIZA_TEJADO, MAQUINAS, pasivosDer, pasivosIzq, picto, puestoDe, ROTULO, ZONAS } from "./decorado.js";
import { pulsoPorPista } from "./pistas.js";
// El modo con hitos se carga aparte: si falla (por ejemplo, sin clases.json), la fábrica sigue.
let hitos = null;
const configurarHitos = (x) => hitos?.configurarHitos(x);
const leerTodoHitos = () => hitos?.leerTodoHitos();
const pintarHitos = () => hitos?.pintarHitos();

const INTERVALO = 60_000;
const CLAVE_TOKEN = "panel.token";
const $ = (id) => document.getElementById(id);

const app = {
  fuente: null,
  modoLocal: false,
  resultado: null,
  ultimaLectura: null,
  ultimoIntento: null,
  error: null,
  seleccion: new Set(),
  varios: false,
  cargando: false,
  pasesVistos: null,
  temporizador: null,
  temporizadorPase: null,
};

// ---------- utilidades de DOM ----------

function el(etiqueta, atributos = {}, ...hijos) {
  const n = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const h of hijos.flat()) if (h != null && h !== false) n.append(h instanceof Node ? h : String(h));
  return n;
}

const enlaceSeguro = (url) => (typeof url === "string" && url.startsWith("https://github.com/") ? url : null);

function enlace(texto, url) {
  const u = enlaceSeguro(url);
  return u ? el("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, texto) : el("span", {}, texto);
}

const hora = (iso) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Madrid" });
const fechaHora = (iso) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
const proc = (p) => el("span", { class: `proc proc-${p}`, title: PROCEDENCIA[p] || p, "aria-label": PROCEDENCIA[p] || p });

// ---------- edificio ----------

// Designadores de serigrafía: U1, U2... en el orden del catálogo; el LED de
// estado de cada componente es D1, D2...
const REF = Object.fromEntries(AGENTES.map((a, i) => [a.id, i + 1]));
const ref = (id) => `U${REF[id]}`;

// LED de cada componente: PWR (hay señal), RUN (trabajando) y ERR (error).
const led = (nombre) => el("span", { class: `led led-${nombre.toLowerCase()}` }, el("i", {}), nombre);

// Pantalla de estado: el texto del estado en su color, aparte de la procedencia.
const pantalla = (estado, texto) => el("span", { class: `pantalla est-${estado}` }, texto);

function construirCubierta(edificio) {
  const rotulo = el("div", { class: "rotulo-matriz", role: "img", "aria-label": "Fábrica de agentes" });
  rotulo.innerHTML = ROTULO; // SVG de constantes
  const baliza = el("div", { class: "baliza-tejado", "aria-hidden": "true" });
  baliza.innerHTML = BALIZA_TEJADO; // SVG de constantes
  edificio.prepend(el("div", { class: "cubierta" },
    el("div", { class: "dientes", "aria-hidden": "true" }),
    baliza,
    el("div", { class: "letrero" }, rotulo)));
}

function construirEdificio() {
  const edificio = $("edificio");
  construirCubierta(edificio);
  edificio.querySelector(".antena-izq").innerHTML = ANTENA_IZQ; // SVG de constantes
  edificio.querySelector(".antena-der").innerHTML = ANTENA_DER;
  PLANTAS.forEach((planta, i) => {
    const agentes = AGENTES.filter((a) => a.planta === planta.id);
    const casas = el("div", { class: "casas" });
    for (const ag of agentes) {
      const puesto = puestoDe(ag.id);
      const casa = el("button", { type: "button", class: `casa fam-${ag.familia}`, "data-id": ag.id, "data-estado": "cargando", "aria-pressed": "false" },
        el("span", { class: "serigrafia", "aria-hidden": "true" }, ref(ag.id)),
        el("span", { class: "leds", "aria-hidden": "true" }, led("PWR"), led("RUN"), led("ERR")),
        el("div", { class: "ventana est-cargando" }, el("div", { class: "equipo", "aria-hidden": "true" }), el("div", { class: "figura" })),
        el("div", { class: "rotulo" },
          el("span", { class: "nombre" }, ag.nombre),
          el("span", { class: "tipo" }, el("span", { class: "tipo-icono", "aria-hidden": "true" }), el("span", {}, puesto.tipo, el("span", { class: "tipo-fam" }, ` · ${FAMILIAS[ag.familia]}`))),
          el("span", { class: "chip" }, pantalla("cargando", "Leyendo…")),
          el("span", { class: "titular" }, ""),
        ),
        el("span", { class: "tramo", "aria-hidden": "true" }, el("span", { class: "bandeja" })));
      casa.querySelector(".equipo").innerHTML = picto(puesto.picto, "picto-grande"); // SVG de constantes
      casa.querySelector(".tipo-icono").innerHTML = picto(puesto.picto); // SVG de constantes
      casa.querySelector(".figura").innerHTML = monigote(ag, "sin-activar"); // SVG de constantes
      casa.addEventListener("click", (e) => elegir(ag.id, e.ctrlKey || e.metaKey || e.shiftKey));
      casas.append(casa);
    }
    const rango = agentes.length > 1 ? `${ref(agentes[0].id)}-${ref(agentes[agentes.length - 1].id)}` : ref(agentes[0].id);
    const maquina = el("div", { class: "maquina", "aria-hidden": "true" });
    maquina.innerHTML = MAQUINAS[planta.id] || ""; // SVG de constantes
    if (i > 0) edificio.append(el("div", { class: "bus", "aria-hidden": "true" }, el("span", {}, `BUS ${i}`)));
    const pasivos = [];
    if (agentes.length <= 2) {
      const izq = el("div", { class: "pasivos pasivos-izq", "aria-hidden": "true" });
      const der = el("div", { class: "pasivos pasivos-der", "aria-hidden": "true" });
      izq.innerHTML = pasivosIzq((i + 1) * 10); // SVG de constantes
      der.innerHTML = pasivosDer((i + 1) * 10);
      pasivos.push(izq, der);
    }
    edificio.append(el("section", { class: `planta planta-${planta.id}`, "data-planta": planta.id, "aria-label": planta.nombre },
      ...pasivos,
      el("header", { class: "bloque-cab" },
        el("div", { class: "bloque-txt" },
          el("span", { class: "bloque-ref", "aria-hidden": "true" }, `${rango} · ${ZONAS[planta.id] || ""}`),
          el("h2", {}, planta.nombre),
          el("p", { class: "bloque-nota" }, planta.nota)),
        maquina),
      casas));
  });
  edificio.append(el("div", { class: "portal" },
    el("span", { class: "portal-txt" }, el("b", { "aria-hidden": "true" }, "J1"), " Entrada · GitHub"),
    el("span", { class: "dedos", "aria-hidden": "true" })));
}

// Sin datos todavía (o sin token) el componente sale neutro: ni «sin activar»
// ni «sin señal», que serían estados que nadie ha calculado.
const textoSinDatos = () => (app.error ? "Sin datos" : app.fuente ? "Leyendo…" : "Sin datos");

// Bandeja de la cinta: una placa por encargo real (encargos.length), con «+N».
function pintarBandeja(casa, n) {
  const bandeja = casa.querySelector(".bandeja");
  if (Number(bandeja.dataset.n || 0) === n) return;
  bandeja.dataset.n = String(n);
  const placas = Array.from({ length: Math.min(n, 3) }, () => el("i", { class: "placa-mini" }));
  bandeja.replaceChildren(...placas, n > 3 ? el("b", {}, `+${n - 3}`) : "");
}

function pintarCasas() {
  const r = app.resultado;
  for (const casa of document.querySelectorAll(".casa")) {
    const id = casa.dataset.id;
    const ag = POR_ID[id];
    const datos = r?.agentes[id];
    const estado = datos?.estado || "cargando";
    const ventana = casa.querySelector(".ventana");
    const clave = `${estado}|${datos?.encargos?.length || 0}`;
    if (ventana.dataset.clave !== clave) {
      ventana.className = `ventana est-${estado}`;
      casa.dataset.estado = estado;
      ventana.dataset.clave = clave;
      const n = estado === "pendientes" ? datos.encargos.length : 0;
      casa.querySelector(".figura").innerHTML = monigote(ag, estado === "cargando" ? "sin-activar" : estado, n); // SVG de constantes
    }
    const encargos = datos?.encargos?.length || 0;
    pintarBandeja(casa, encargos);
    const chip = casa.querySelector(".chip");
    chip.replaceChildren(pantalla(estado, datos ? NOMBRES_ESTADO[estado] : textoSinDatos()), datos ? proc(datos.procedencia) : "");
    casa.querySelector(".titular").textContent = datos ? datos.titular : app.error ? "No se puede leer GitHub" : app.fuente ? "Leyendo GitHub…" : "Sin llave: no hay datos";
    const enCinta = encargos ? `. ${encargos} ${encargos === 1 ? "encargo" : "encargos"} en la cinta` : "";
    casa.setAttribute("aria-label", `${ag.nombre}, ${puestoDe(id).tipo}: ${datos ? NOMBRES_ESTADO[estado] + ". " + datos.titular + enCinta : "sin datos"}`);
    casa.setAttribute("aria-pressed", app.seleccion.has(id) ? "true" : "false");
  }
  // La baliza de una nave solo se enciende si algún agente suyo está en error;
  // la del tejado, si hay alguno en toda la fábrica.
  for (const planta of document.querySelectorAll(".planta")) {
    const estados = AGENTES.filter((a) => a.planta === planta.dataset.planta).map((a) => r?.agentes[a.id]?.estado);
    planta.toggleAttribute("data-error", estados.includes("error"));
  }
  $("edificio").classList.toggle("hay-error", Object.values(r?.agentes || {}).some((d) => d.estado === "error"));
}

function pintarResumen() {
  const r = app.resultado;
  if (!r) { $("resumen").replaceChildren(); return; }
  const cuenta = {};
  for (const d of Object.values(r.agentes)) cuenta[d.estado] = (cuenta[d.estado] || 0) + 1;
  const orden = ["trabajando", "error", "pendientes", "esperando", "durmiendo", "pausa", "al-dia", "sin-senal", "sin-activar"];
  $("resumen").replaceChildren(...orden.filter((e) => cuenta[e]).map((e) =>
    el("li", { class: `cuenta est-${e}` }, el("span", { class: `led-mini est-${e}`, "aria-hidden": "true" }),
      el("b", {}, String(cuenta[e])), el("span", {}, NOMBRES_ESTADO[e].toLowerCase()))));
}

// ---------- detalle ----------

function elegir(id, sumar) {
  if (app.varios || sumar) {
    if (app.seleccion.has(id)) app.seleccion.delete(id);
    else app.seleccion.add(id);
  } else {
    app.seleccion = app.seleccion.size === 1 && app.seleccion.has(id) ? new Set() : new Set([id]);
  }
  pintarCasas();
  pintarDetalle();
  // En el móvil y la tableta el detalle es una hoja inferior: el foco va a ella.
  // En escritorio el panel está siempre reservado y la placa no se mueve.
  if (app.seleccion.size && window.matchMedia("(max-width: 1099px)").matches) $("detalle").focus({ preventScroll: true });
}

function fichaAgente(id) {
  const ag = POR_ID[id];
  const d = app.resultado?.agentes[id];
  const estado = d?.estado || "cargando";
  const cabecera = el("header", { class: "ficha-cabecera" },
    el("div", { class: `mini ventana est-${estado}`, "data-estado": estado }),
    el("div", {},
      el("p", { class: "ficha-ref" }, `${ref(id)} · ${ZONAS[ag.planta] || ""}`),
      el("h3", {}, ag.nombre),
      el("p", { class: "familia" }, `${puestoDe(id).tipo} · ${FAMILIAS[ag.familia]}`, ag.modelo ? ` · ${ag.modelo}` : ""),
      el("p", { class: "chip" }, pantalla(estado, d ? NOMBRES_ESTADO[estado] : textoSinDatos()), d ? proc(d.procedencia) : "",
        d ? el("span", { class: "nota" }, PROCEDENCIA[d.procedencia] || "") : ""),
      d?.ultimaSenal ? el("p", { class: "nota senal" }, `Última señal ${haceTexto(d.ultimaSenal, Date.now())}`) : ""));
  cabecera.querySelector(".mini").innerHTML = monigote(ag, estado === "cargando" ? "sin-activar" : estado, d?.encargos?.length || 0); // SVG de constantes

  const partes = [cabecera];
  if (d) {
    partes.push(el("p", { class: "ahora" }, el("b", {}, "Ahora: "), d.titular));
    if (d.encargos.length) {
      partes.push(el("h4", {}, ag.familia === "persona" ? "Le esperan" : "Encargos"),
        el("ul", { class: "encargos" }, d.encargos.map((c) => el("li", {}, enlace(`#${c.numero} ${c.titulo}`, c.url)))));
    }
    partes.push(el("h4", {}, "Señales"),
      el("ul", { class: "lineas" }, d.lineas.map((l) => el("li", {}, proc(l.procedencia), " ", l.enlace ? enlace(l.texto, l.enlace) : l.texto))));
    const mios = (app.resultado.pases || []).filter((p) => p.de === id || p.a === id).slice(0, 6);
    if (mios.length) partes.push(el("h4", {}, "Pases recientes"), el("ul", { class: "lineas" }, mios.map(lineaPase)));
  }
  const ficha = [["Papel", ag.papel], ["Se lanza", ag.disparo], ["Dónde", ag.donde], ["Cuenta", ag.cuenta]].filter(([, v]) => v);
  partes.push(el("h4", {}, "Ficha"), el("dl", { class: "ficha" }, ficha.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])));
  return el("article", { class: "ficha-agente" }, partes);
}

function pintarDetalle() {
  const aside = $("detalle");
  aside.classList.toggle("abierto", app.seleccion.size > 0);
  document.querySelector("main").classList.toggle("con-detalle", app.seleccion.size > 0);
  if (!app.seleccion.size) {
    aside.replaceChildren(el("div", { class: "detalle-barra" }, el("span", {}, "Hoja de datos")),
      el("p", { class: "vacio" }, "Pulsa un componente de la placa para ver qué hace. Con «Elegir varios» puedes ver varios a la vez."),
      el("ul", { class: "vacio-leds" },
        el("li", {}, el("span", { class: "led led-pwr enc" }, el("i", {}), "PWR"), " hay señal suya en GitHub."),
        el("li", {}, el("span", { class: "led led-run enc" }, el("i", {}), "RUN"), " está trabajando ahora."),
        el("li", {}, el("span", { class: "led led-err enc" }, el("i", {}), "ERR"), " tiene un error."),
        el("li", {}, el("span", { class: "bandeja muestra" }, el("i", { class: "placa-mini" }), el("i", { class: "placa-mini" })), " encargos suyos en la cinta.")));
    return;
  }
  const cerrar = el("button", { type: "button", class: "boton cerrar" }, "Cerrar");
  cerrar.addEventListener("click", () => { app.seleccion.clear(); pintarCasas(); pintarDetalle(); });
  aside.replaceChildren(el("div", { class: "detalle-barra" }, el("span", {}, app.seleccion.size === 1 ? "Qué está haciendo" : `${app.seleccion.size} agentes`), cerrar),
    ...[...app.seleccion].map(fichaAgente));
}

// ---------- pases ----------

function nombreCasa(id, alternativa) {
  return (id && POR_ID[id]?.nombre) || alternativa || "alguien";
}

function lineaPase(p) {
  return el("li", { class: "pase" },
    proc(p.procedencia), " ",
    el("time", { datetime: p.cuando }, fechaHora(p.cuando)), " ",
    el("b", {}, nombreCasa(p.de, p.deNombre)), p.a ? [" → ", el("b", {}, nombreCasa(p.a))] : "", ": ",
    enlace(p.texto, p.url));
}

function pintarPases() {
  const lista = (app.resultado?.pases || []).slice(0, 20);
  $("pases").replaceChildren(...(lista.length ? lista.map(lineaPase) : [el("li", { class: "nota" }, "Todavía no hay pases que mostrar.")]));
}

function animarPasesNuevos() {
  const lista = app.resultado?.pases || [];
  if (app.pasesVistos == null) { app.pasesVistos = lista[0]?.cuando || ""; return; } // al abrir no se anima nada
  const nuevos = lista.filter((p) => p.cuando > app.pasesVistos).reverse();
  if (lista[0]) app.pasesVistos = lista[0].cuando;
  nuevos.slice(-5).forEach((p, i) => setTimeout(() => volarSobre(p.de, p.a), i * 1100));
}

function volarSobre(de, a) {
  const origen = document.querySelector(`.casa[data-id="${de}"]`);
  const destino = document.querySelector(`.casa[data-id="${a}"]`);
  for (const c of [origen, destino]) if (c) { c.classList.remove("destello"); void c.offsetWidth; c.classList.add("destello"); }
  if (!origen || !destino || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pulsoPorPista($("edificio"), origen, destino);
  // Mientras viaja un pase real, la antena del tejado emite.
  const edificio = $("edificio");
  edificio.classList.add("hay-pase");
  clearTimeout(app.temporizadorPase);
  app.temporizadorPase = setTimeout(() => edificio.classList.remove("hay-pase"), 2200);
}

// ---------- frescura y avisos ----------

function pintarFrescura() {
  const luz = $("luz");
  const texto = $("frescura-texto");
  if (!app.fuente) { luz.className = "luz roja"; texto.textContent = "Sin llave: no hay datos"; return; }
  if (!app.ultimaLectura) { luz.className = "luz"; texto.textContent = app.error ? `Error: ${app.error}` : "Leyendo GitHub…"; return; }
  const edad = Date.now() - new Date(app.ultimaLectura).getTime();
  luz.className = `luz ${app.error ? "roja" : edad > 3 * INTERVALO ? "ambar" : "verde"}${app.cargando ? " leyendo" : ""}`;
  const siguiente = app.ultimoIntento ? Math.max(0, Math.round((app.ultimoIntento + INTERVALO - Date.now()) / 1000)) : 0;
  texto.textContent = `Datos de GitHub de las ${hora(app.ultimaLectura)} (${haceTexto(app.ultimaLectura, Date.now())})`
    + (app.cargando ? " · leyendo…" : ` · próxima en ${siguiente} s`)
    + (app.modoLocal === "local" ? " · modo local" : app.modoLocal === "falso" ? " · GitHub de mentira" : "");
}

function pintarAviso(texto) {
  const aviso = $("aviso");
  aviso.hidden = !texto;
  aviso.textContent = texto || "";
}

// ---------- ciclo de lectura ----------

async function leer() {
  if (!app.fuente || app.cargando) return;
  app.cargando = true;
  app.ultimoIntento = Date.now();
  pintarFrescura();
  const lecturaHitos = leerTodoHitos();
  try {
    const inst = await leerInstantanea(app.fuente);
    app.resultado = calcular(inst, Date.now());
    app.ultimaLectura = inst.leidoEn;
    app.error = null;
    const parciales = inst.avisos.map((a) => `${a.nombre}${a.estado ? ` (${a.estado})` : ""}`);
    pintarAviso(parciales.length ? `No se ha podido leer: ${parciales.join(", ")}. Lo que depende de eso puede salir como «sin señal».` : "");
    pintarCasas();
    pintarResumen();
    pintarPases();
    if (app.seleccion.size) pintarDetalle();
    animarPasesNuevos();
  } catch (e) {
    app.error = e.estado === 401 ? "llave no válida o caducada"
      : e.estado === 403 || e.estado === 404 ? "la llave no ve el repositorio o le faltan permisos"
      : e.message || "no se puede leer GitHub";
    pintarAviso(`No se puede leer GitHub: ${app.error}.${app.ultimaLectura ? ` Lo que ves es de las ${hora(app.ultimaLectura)}.` : ""}`);
    if (!app.resultado) pintarCasas();
    if (e.estado === 401 && !app.modoLocal) abrirAjustes();
  } finally {
    await lecturaHitos;
    app.cargando = false;
    pintarFrescura();
  }
}

function programar() {
  clearInterval(app.temporizador);
  app.temporizador = setInterval(() => { if (!document.hidden) leer(); }, INTERVALO);
}

// ---------- token ----------

function leerToken() {
  try { return localStorage.getItem(CLAVE_TOKEN); } catch { return null; }
}

function abrirAjustes() {
  const d = $("ajustes");
  $("ajustes-local").hidden = !app.modoLocal;
  $("ajustes-token").hidden = app.modoLocal;
  $("btn-guardar").hidden = app.modoLocal;
  $("btn-olvidar").hidden = app.modoLocal;
  $("token").value = "";
  $("token-estado").textContent = leerToken() ? "Hay una llave guardada en este dispositivo. Si pegas otra, la sustituye." : "No hay llave guardada.";
  if (typeof d.showModal === "function") d.showModal();
}

function usarToken(token) {
  app.fuente = token ? crearFuente({ modo: "github", token }) : null;
  configurarHitos({ fuente: app.fuente, modo: "github" });
  app.ultimaLectura = null;
  app.resultado = null;
  app.pasesVistos = null;
  pintarCasas();
  pintarFrescura();
  if (app.fuente) leer();
}

function prepararAjustes() {
  $("btn-ajustes").addEventListener("click", abrirAjustes);
  $("form-ajustes").addEventListener("submit", (e) => {
    if (e.submitter?.value !== "guardar") return;
    const t = $("token").value.trim();
    $("token").value = "";
    if (!t) return;
    try { localStorage.setItem(CLAVE_TOKEN, t); } catch { pintarAviso("Este navegador no deja guardar la llave."); }
    usarToken(t);
  });
  $("btn-olvidar").addEventListener("click", () => {
    try { localStorage.removeItem(CLAVE_TOKEN); } catch { /* nada que borrar */ }
    $("ajustes").close();
    usarToken(null);
  });
}

// ---------- arranque ----------

async function arrancar() {
  construirEdificio();
  pintarDetalle();
  prepararAjustes();
  $("btn-actualizar").addEventListener("click", () => leer());
  $("btn-varios").addEventListener("click", (e) => {
    app.varios = !app.varios;
    e.currentTarget.setAttribute("aria-pressed", String(app.varios));
    if (!app.varios && app.seleccion.size > 1) app.seleccion = new Set([...app.seleccion].slice(-1));
    pintarCasas();
    pintarDetalle();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && app.ultimoIntento && Date.now() - app.ultimoIntento > 30_000) leer();
  });
  setInterval(pintarFrescura, 1000);
  window.addEventListener("hashchange", () => { pintarHitos(); window.scrollTo(0, 0); });

  try {
    hitos = await import("./hitos/pantallas.js");
  } catch {
    pintarAviso("No se ha podido cargar el modo con hitos: falta clases.json o un archivo del panel. La fábrica sigue funcionando.");
  }
  app.modoLocal = await detectarModoLocal();
  if (app.modoLocal) {
    app.fuente = crearFuente({ modo: app.modoLocal });
    $("btn-ajustes").textContent = app.modoLocal === "falso" ? "De mentira" : "Modo local";
  } else {
    const t = leerToken();
    if (t) app.fuente = crearFuente({ modo: "github", token: t });
    else abrirAjustes();
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  configurarHitos({ fuente: app.fuente, modo: app.modoLocal || "github" });
  pintarHitos();
  pintarCasas();
  pintarFrescura();
  await leer();
  programar();
}

arrancar();
