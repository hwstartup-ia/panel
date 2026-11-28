// Lógica pura: de una instantánea de datos de GitHub al estado de cada casa.
// Sin red ni DOM, para poder probarla con node --test.
//
// Cada estado lleva su procedencia:
//   observado  lo dice GitHub tal cual (una etiqueta, una ejecución, un latido)
//   deducido   sale de combinar datos de GitHub con las reglas de los scripts
//   declarado  lo dicen los documentos del repo; no hay señal en GitHub

import { AGENTES, AREA_A_AGENTE, ETIQUETA_A_AGENTE, PERSONAS, POR_ID, REPO } from "./catalogo.js";

export const LATIDO_VIEJO_MIN = 25; // el contrato pide un latido cada 10 min como mínimo
export const AVISO_RECIENTE_MIN = 60;

// ---------- utilidades ----------

export const etiquetasDe = (x) => new Set((x?.labels || []).map((l) => (typeof l === "string" ? l : l.name)));
export const esPR = (issue) => Boolean(issue?.pull_request);
export const numeroDeUrl = (url) => Number(String(url || "").match(/\/(\d+)$/)?.[1] || 0);
const minutos = (desde, ahora) => (ahora - new Date(desde).getTime()) / 60000;
const masReciente = (lista, campo = "created_at") =>
  lista.reduce((a, b) => (!a || new Date(b[campo]) > new Date(a[campo]) ? b : a), null);
const login = (u) => (u && u.login) || "";
// En los eventos assigned/unassigned, "actor" es la persona asignada; quien lo hizo va en "assigner".
export const autorEvento = (e) => ((e.event === "assigned" || e.event === "unassigned") && e.assigner ? e.assigner : e.actor);
const urlIssue = (n) => `https://github.com/${REPO}/issues/${n}`;

export function haceTexto(fecha, ahora) {
  if (!fecha) return "sin fecha";
  const m = Math.round(minutos(fecha, ahora));
  if (m < 1) return "hace menos de 1 min";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}

// Ramas -> agente que las crea (docs/tareas y scripts).
export function agenteDeRama(rama, titulo = "") {
  if (!rama) return null;
  if (rama === "claude/estado") return "orquestador";
  if (rama.startsWith("claude/ideas-")) return "ideas";
  if (/^claude\/\d+-/.test(rama)) return "implementador";
  if (rama.startsWith("agy/")) {
    const m = String(titulo).match(/^\[(jefe-sistema|jefe-firmware|documentalista)\]/);
    return m ? m[1] : "jefe-sistema"; // el script pone el agente en el título
  }
  return null;
}

// Login de quien actúa -> casa. Las tareas de Claude actúan con la cuenta de su dueño.
export function casaDeActor(usuario, contexto = {}) {
  const l = login(usuario);
  if (PERSONAS[l]) return PERSONAS[l].agente;
  if (l === "github-actions[bot]") {
    if (/fuera de las normas/i.test(contexto.titulo || "")) return "vigilar-main";
    return null;
  }
  return null;
}

// ---------- ESTADO.md ----------

export function pendientesDeEstadoMd(texto) {
  const salida = {};
  if (!texto) return salida;
  let actual = null;
  for (const linea of texto.split(/\r?\n/)) {
    const titulo = linea.match(/^##\s+Pendiente\s+(?:de|del)\s+(.+)$/i);
    if (titulo) {
      const t = titulo[1];
      actual = /ra[üu]l/i.test(t) ? "senisius" : /socio|arnau|madmasmas/i.test(t) ? "MadMasMas" : null;
      if (actual) salida[actual] = [];
      continue;
    }
    if (/^##\s/.test(linea)) { actual = null; continue; }
    const item = linea.match(/^\s*(?:\d+\.|[-*])\s+(.+)$/);
    if (actual && item) {
      salida[actual].push(item[1].replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*`]/g, ""));
    }
  }
  return salida;
}

// ---------- latidos (ver docs/panel-contrato.md) ----------

export function leerLatido(comentario) {
  const cuerpo = comentario?.body || "";
  if (!cuerpo.includes("<!-- latido:v1")) return null;
  const bloque = cuerpo.match(/```json\s*([\s\S]*?)```/);
  if (!bloque) return null;
  let datos;
  try { datos = JSON.parse(bloque[1]); } catch { return null; }
  if (!datos || datos.contrato !== 1 || typeof datos.vigilante !== "string") return null;
  // Solo vale el latido escrito por la cuenta del propio PC.
  if (!datos.pc || datos.pc.toLowerCase() !== login(comentario.user).toLowerCase()) return null;
  return { ...datos, url: comentario.html_url, escrito: comentario.updated_at || comentario.created_at };
}

const ESTADO_LATIDO = {
  "sin-trabajo": "durmiendo",
  trabajando: "trabajando",
  esperando: "esperando",
  pausado: "pausa",
  bloqueado: "error",
  error: "error",
};

// ---------- cálculo principal ----------

export function calcular(inst, ahoraMs = Date.now()) {
  const ahora = ahoraMs;
  const abiertas = (inst.issuesAbiertas || []).filter((i) => !esPR(i));
  const prsAbiertos = inst.prsAbiertos || [];
  const prsRecientes = inst.prsRecientes || [];
  const comentarios = inst.comentarios || [];
  const ejecuciones = inst.ejecuciones || [];
  const latidos = (inst.latidos || []).map(leerLatido).filter(Boolean);
  const res = {};

  const pausaGeneral = abiertas.filter((i) => etiquetasDe(i).has("pausa"));
  const pausaEda = abiertas.filter((i) => etiquetasDe(i).has("pausa-eda"));
  const issueRef = (i) => ({ numero: i.number, titulo: i.title, url: i.html_url || urlIssue(i.number) });

  const nuevo = (id) => ({ id, estado: null, procedencia: null, titular: "", lineas: [], encargos: [], ultimaSenal: null });
  const linea = (r, texto, procedencia, enlace) => r.lineas.push({ texto, procedencia, enlace });
  const fijar = (r, estado, procedencia, titular) => Object.assign(r, { estado, procedencia, titular });
  const senal = (r, fecha) => { if (fecha && (!r.ultimaSenal || new Date(fecha) > new Date(r.ultimaSenal))) r.ultimaSenal = fecha; };

  const prsDeAgente = (id) => prsRecientes.filter((p) => agenteDeRama(p.head?.ref, p.title) === id);

  // ---------- personas ----------
  for (const [usuario, { agente }] of Object.entries(PERSONAS)) {
    const r = nuevo(agente);
    const teNecesito = abiertas.filter((i) => etiquetasDe(i).has("te-necesito") && (i.assignees || []).some((a) => login(a) === usuario));
    const revisar = prsAbiertos.filter((p) => (p.requested_reviewers || []).some((u) => login(u) === usuario));
    const suyos = prsAbiertos.filter((p) => login(p.user) === usuario && !p.draft);
    const aprobado = (p) => (inst.revisiones?.[p.number] || []).some((v) => v.state === "APPROVED" && login(v.user) !== usuario);
    const esperaOtros = suyos.filter((p) => !aprobado(p));

    for (const i of teNecesito) {
      r.encargos.push({ ...issueRef(i), tipo: "te-necesito" });
      linea(r, `Te necesitan en la issue #${i.number}: ${i.title}`, "observado", i.html_url);
    }
    for (const p of revisar) {
      r.encargos.push({ numero: p.number, titulo: p.title, url: p.html_url, tipo: "revisar" });
      linea(r, `Revisar y aprobar el PR #${p.number}: ${p.title}`, "observado", p.html_url);
    }
    for (const p of esperaOtros) {
      const quien = (p.requested_reviewers || []).map((u) => PERSONAS[login(u)]?.nombre || login(u)).join(", ") || "otra persona";
      linea(r, `Su PR #${p.number} espera la aprobación de ${quien}`, "observado", p.html_url);
    }
    const n = teNecesito.length + revisar.length;
    if (n) fijar(r, "pendientes", "observado", `${n} ${n === 1 ? "cosa le espera" : "cosas le esperan"}`);
    else if (esperaOtros.length) fijar(r, "esperando", "observado", `Espera revisión de ${esperaOtros.length} PR`);
    else fijar(r, "al-dia", "observado", "Nada pendiente en GitHub");

    const declarados = pendientesDeEstadoMd(inst.estadoMd)[usuario] || [];
    for (const t of declarados) linea(r, `Según docs/ESTADO.md de main: ${t}`, "declarado", `https://github.com/${REPO}/blob/main/docs/ESTADO.md`);
    if (inst.estadoMd != null && !declarados.length) linea(r, "docs/ESTADO.md de main no le apunta nada", "declarado");

    // Último movimiento propio (puede ser una tarea suya en la nube).
    const suyosEventos = (inst.eventos || []).filter((e) => login(autorEvento(e)) === usuario);
    const ult = masReciente(suyosEventos);
    if (ult) {
      senal(r, ult.created_at);
      linea(r, `Último movimiento en GitHub ${haceTexto(ult.created_at, ahora)} (${ult.event} en #${ult.issue?.number})`, "observado");
    }
    res[agente] = r;
  }

  // ---------- Claude en la nube ----------
  const avisos = ejecuciones.filter((e) => e.name === "Avisar a Claude");
  const etiquetados = (inst.eventos || []).filter((e) => e.event === "labeled");

  const nube = (id, { cola = [], trazas = [], extra }) => {
    const ag = POR_ID[id];
    const r = nuevo(id);
    for (const t of trazas) { senal(r, t.fecha); linea(r, t.texto, t.procedencia || "observado", t.enlace); }
    for (const c of cola) r.encargos.push(c);
    if (cola.length) linea(r, `En cola: ${cola.map((c) => "#" + c.numero).join(", ")}`, "deducido");
    if (extra) extra(r);
    if (!r.estado) {
      if (trazas.length) {
        fijar(r, cola.length ? "esperando" : "durmiendo", "deducido",
          cola.length ? `${cola.length} en cola sin empezar` : `Última señal ${haceTexto(r.ultimaSenal, ahora)}`);
      } else {
        fijar(r, "sin-activar", "declarado", "Tarea sin crear");
        linea(r, `${ag.activacion.texto} (${ag.activacion.fuente}, ${fechaCorta(ag.activacion.fecha)})`, "declarado");
      }
    }
    linea(r, `Rastro que deja: ${ag.rastro}`, "declarado");
    res[id] = r;
  };

  // implementador
  {
    const prs = prsDeAgente("implementador");
    const conPR = new Set(prs.map((p) => Number(p.head.ref.match(/^claude\/(\d+)-/)?.[1])));
    const cola = abiertas.filter((i) => etiquetasDe(i).has("claude") && !conPR.has(i.number)).map((i) => ({ ...issueRef(i), tipo: "cola" }));
    const trazas = prs.map((p) => ({ fecha: p.created_at, texto: `${p.state === "open" ? "PR abierto" : p.merged_at ? "PR fusionado" : "PR cerrado"} #${p.number}: ${p.title}`, enlace: p.html_url }));
    nube("implementador", {
      cola, trazas,
      extra: (r) => avisado(r, "claude", cola),
    });
  }
  function avisado(r, etiqueta, cola) {
    // Avisar a Claude ejecutado hace poco para una issue que sigue sin resultado.
    for (const c of cola) {
      const ev = etiquetados.find((e) => e.label?.name === etiqueta && e.issue?.number === c.numero);
      if (!ev) continue;
      const run = avisos.find((a) => Math.abs(new Date(a.created_at) - new Date(ev.created_at)) < 120000);
      if (run && run.conclusion === "success" && minutos(run.created_at, ahora) < AVISO_RECIENTE_MIN) {
        senal(r, run.created_at);
        fijar(r, "trabajando", "deducido", `Avisado para #${c.numero} ${haceTexto(run.created_at, ahora)}`);
        linea(r, "Avisar a Claude terminó bien y aún no hay resultado: probablemente trabajando. Si faltaban los secretos, el workflow también termina bien.", "deducido", run.html_url);
      }
    }
  }

  // novedad
  {
    const marca = /^\s*##\s*Búsqueda de parecidos/i;
    const hechos = comentarios.filter((c) => marca.test(c.body || ""));
    const ideasAbiertas = abiertas.filter((i) => etiquetasDe(i).has("idea"));
    const conBusqueda = new Set(hechos.map((c) => numeroDeUrl(c.issue_url)));
    for (const [n, lista] of Object.entries(inst.comentariosDe || {})) if (lista.some((c) => marca.test(c.body || ""))) conBusqueda.add(Number(n));
    const cola = ideasAbiertas.filter((i) => !conBusqueda.has(i.number)).map((i) => ({ ...issueRef(i), tipo: "cola" }));
    const trazas = hechos.map((c) => ({ fecha: c.created_at, texto: `Búsqueda de parecidos en #${numeroDeUrl(c.issue_url)}`, enlace: c.html_url }));
    nube("novedad", { cola, trazas, extra: (r) => avisado(r, "idea", cola) });
  }

  // revisor (cuenta de Arnau): no se puede atribuir, solo se ve lo que le tocaría
  {
    const toca = prsAbiertos.filter((p) => /^(claude\/|agy\/|salidas\/)/.test(p.head?.ref || "") && p.head.ref !== "claude/estado");
    nube("revisor", {
      cola: toca.map((p) => ({ numero: p.number, titulo: p.title, url: p.html_url, tipo: "cola" })),
      trazas: [],
      extra: (r) => linea(r, "Sus comentarios salen con la cuenta de Arnau: no se pueden distinguir de los suyos.", "declarado"),
    });
  }

  // orquestador e ideas
  for (const id of ["orquestador", "ideas"]) {
    const prs = prsDeAgente(id);
    nube(id, {
      trazas: prs.map((p) => ({ fecha: p.updated_at, texto: `PR ${p.head.ref} #${p.number} (${p.state === "open" ? "abierto" : "cerrado"}), actualizado ${haceTexto(p.updated_at, ahora)}`, enlace: p.html_url })),
      extra: (r) => linea(r, `Se lanza: ${POR_ID[id].disparo}`, "declarado"),
    });
  }

  // triaje
  nube("triaje", {
    trazas: [],
    extra: (r) => linea(r, "Sus etiquetas y comentarios salen con la cuenta de Raül, sin marca: hoy no se pueden atribuir.", "declarado"),
  });

  // ---------- en los PC ----------
  // Mientras trabaja, el vigilante no vuelve a escribir hasta terminar: el
  // latido vale hasta su límite de tiempo más un margen.
  const vivo = (l) => minutos(l.escrito, ahora) <= Math.max(LATIDO_VIEJO_MIN,
    l.estado === "trabajando" ? (Number(l.limite_min) || 0) + 10 : 0);
  const pc = (id, { cola = [], trazas = [], pausa = [], extra }) => {
    const ag = POR_ID[id];
    const r = nuevo(id);
    for (const t of trazas) { senal(r, t.fecha); linea(r, t.texto, "observado", t.enlace); }
    for (const c of cola) r.encargos.push(c);
    if (cola.length) linea(r, `En cola: ${cola.map((c) => "#" + c.numero).join(", ")}`, "deducido");
    else linea(r, "Cola vacía según las reglas de su script", "deducido");

    const suyos = latidos.filter((l) => l.vigilante === ag.vigilante && (!ag.pc || l.pc.toLowerCase() === ag.pc.toLowerCase()));
    const fresco = suyos.filter(vivo);
    if (ag.area) {
      // Trabajador: un mismo latido sirve a los tres papeles; trabaja el del encargo.
      const enMarcha = latidos.find((l) => l.vigilante === ag.vigilante && l.estado === "trabajando" && l.papel === ag.area && vivo(l));
      if (enMarcha) {
        senal(r, enMarcha.escrito);
        fijar(r, "trabajando", "observado", enMarcha.encargo ? `Con #${enMarcha.encargo.numero}` : "Trabajando");
        linea(r, `Latido del PC de ${PERSONAS[enMarcha.pc]?.nombre || enMarcha.pc}: ${enMarcha.motivo || "trabajando"}`, "observado", enMarcha.url);
      }
    }
    if (!r.estado && fresco.length) {
      const l = masReciente(fresco, "escrito");
      senal(r, l.escrito);
      let estado = ESTADO_LATIDO[l.estado] || "error";
      if (ag.area && estado === "trabajando") estado = "durmiendo"; // trabaja otro papel
      fijar(r, estado, "observado", l.encargo && estado === "trabajando" ? `Con #${l.encargo.numero}` : textoLatido(l));
      linea(r, `Latido ${haceTexto(l.escrito, ahora)} desde el PC de ${PERSONAS[l.pc]?.nombre || l.pc}: ${l.motivo || l.estado}`, "observado", l.url);
      if (l.version) linea(r, `Versión: ${Object.entries(l.version).map(([k, v]) => `${k} ${v}`).join(", ")}`, "observado");
    }
    const activo = ag.activacion.estado === "activo" || suyos.length > 0 || trazas.length > 0;
    if (!r.estado && activo && pausa.length) {
      fijar(r, "pausa", "observado", `Pausado por la issue #${pausa[0].number}`);
      r.encargos.push({ ...issueRef(pausa[0]), tipo: "pausa" });
    }
    if (!r.estado && suyos.length) {
      const l = masReciente(suyos, "escrito");
      senal(r, l.escrito);
      fijar(r, "sin-senal", "observado", `Último latido ${haceTexto(l.escrito, ahora)}`);
      linea(r, `Más de ${LATIDO_VIEJO_MIN} minutos sin latido: PC apagado, sesión cerrada o tarea parada.`, "deducido", l.url);
    }
    if (!r.estado && activo) {
      fijar(r, "sin-senal", trazas.length ? "deducido" : "declarado", "Encendido, pero no publica latido");
      if (ag.activacion.estado === "activo") linea(r, `${ag.activacion.texto} (${ag.activacion.fuente}, ${fechaCorta(ag.activacion.fecha)})`, "declarado");
      linea(r, inst.latidosIssue ? "No hay latido suyo en la issue de latidos." : "Los vigilantes aún no publican latido (docs/panel-contrato.md).", "observado");
    }
    if (!r.estado) {
      fijar(r, "sin-activar", "declarado", "Escrito, sin activar");
      linea(r, `${ag.activacion.texto} (${ag.activacion.fuente}, ${fechaCorta(ag.activacion.fecha)})`, "declarado");
    }
    if (pausa.length && r.estado !== "pausa") linea(r, `Hay una issue de pausa abierta: #${pausa[0].number}`, "observado", pausa[0].html_url);
    if (extra) extra(r);
    linea(r, `Se lanza: ${ag.disparo}. Corre en: ${ag.donde}.`, "declarado");
    res[id] = r;
  };

  // revisor Neon: misma regla que pendientes() de scripts/revision_neon.py
  {
    const marcaNeon = (sha) => `<!-- revision-neon:${sha} -->`;
    const hechas = comentarios.filter((c) => (c.body || "").includes("<!-- revision-neon:"));
    const cola = prsAbiertos.filter((p) => {
      if (p.head?.repo && p.head.repo.full_name !== REPO) return false;
      const rama = p.head?.ref || "";
      const auto = /^(claude\/|salidas\/)/.test(rama) && rama !== "claude/estado";
      if (!auto && !etiquetasDe(p).has("neon")) return false;
      const lista = (inst.comentariosDe?.[p.number] || []).concat(hechas.filter((c) => numeroDeUrl(c.issue_url) === p.number));
      return !lista.some((c) => (c.body || "").includes(marcaNeon(p.head.sha)));
    }).map((p) => ({ numero: p.number, titulo: p.title, url: p.html_url, tipo: "cola" }));
    pc("neon", {
      cola,
      trazas: hechas.map((c) => ({ fecha: c.created_at, texto: `Revisó el PR #${numeroDeUrl(c.issue_url)}`, enlace: c.html_url })),
      extra: (r) => {
        const fuera = prsAbiertos.filter((p) => !/^(claude\/|salidas\/)/.test(p.head?.ref || "") && !etiquetasDe(p).has("neon"));
        if (fuera.length) linea(r, `No le tocan: ${fuera.map((p) => `#${p.number} (${p.head.ref})`).join(", ")}. Solo revisa claude/, salidas/ o la etiqueta neon.`, "deducido");
      },
    });
  }

  // trabajador de Antigravity: un papel por etiqueta de área
  for (const [area, id] of Object.entries(AREA_A_AGENTE)) {
    const cola = abiertas.filter((i) => {
      const e = etiquetasDe(i);
      const areas = Object.keys(AREA_A_AGENTE).filter((a) => e.has(a));
      return e.has("antigravity") && !e.has("te-necesito") && !e.has("en-revision") && areas.length === 1 && areas[0] === area;
    }).map((i) => ({ ...issueRef(i), tipo: "cola" }));
    const prs = prsDeAgente(id);
    pc(id, {
      cola, pausa: pausaGeneral,
      trazas: prs.map((p) => ({ fecha: p.created_at, texto: `${p.state === "open" ? "PR abierto" : p.merged_at ? "PR fusionado" : "PR cerrado"} #${p.number}: ${p.title}`, enlace: p.html_url })),
    });
  }

  // Altium
  {
    const marca = /^\s*##\s*Trabajo en Altium/i;
    const hechos = comentarios.filter((c) => marca.test(c.body || ""));
    const cola = abiertas.filter((i) => etiquetasDe(i).has("eda") && !etiquetasDe(i).has("te-necesito")).map((i) => ({ ...issueRef(i), tipo: "cola" }));
    pc("altium", {
      cola, pausa: pausaEda,
      trazas: hechos.map((c) => ({ fecha: c.created_at, texto: `Trabajó en Altium para #${numeroDeUrl(c.issue_url)} (sin guardar)`, enlace: c.html_url })),
    });
  }

  // ---------- GitHub Actions ----------
  for (const ag of AGENTES.filter((a) => a.planta === "actions")) {
    const r = nuevo(ag.id);
    const runs = ejecuciones.filter((e) => e.name === ag.flujo);
    const enMarcha = runs.filter((e) => e.status === "queued" || e.status === "in_progress");
    const ultima = masReciente(runs);
    const conocido = (inst.flujos || []).some((f) => f.name === ag.flujo);
    if (enMarcha.length) {
      fijar(r, "trabajando", "observado", `${enMarcha.length} en marcha`);
      for (const e of enMarcha) linea(r, `En marcha: ${e.display_title || e.head_branch}`, "observado", e.html_url);
    } else if (ultima) {
      fijar(r, "durmiendo", "observado", `Última ${haceTexto(ultima.created_at, ahora)}`);
    } else if (conocido) {
      fijar(r, "durmiendo", "observado", "Sin ejecuciones recientes");
    } else {
      fijar(r, "sin-activar", "observado", "Nunca se ha ejecutado");
      linea(r, "GitHub no conoce este workflow: no está en main o nunca se ha disparado.", "observado");
      linea(r, `${ag.activacion.texto} (${ag.activacion.fuente}, ${fechaCorta(ag.activacion.fecha)})`, "declarado");
    }
    if (ultima) {
      senal(r, ultima.created_at);
      for (const e of runs.slice(0, 4)) {
        linea(r, `${resultadoRun(ag.id, e)}: ${e.display_title || ""} (${e.head_branch}, ${haceTexto(e.created_at, ahora)})`, "observado", e.html_url);
      }
    }
    linea(r, `Se lanza: ${ag.disparo}.`, "declarado");
    res[ag.id] = r;
  }

  return { agentes: res, pases: pases(inst, ahora), leidoEn: inst.leidoEn };
}

function resultadoRun(id, e) {
  if (e.status !== "completed") return "En marcha";
  if (id === "vigilar-main" && e.conclusion === "failure") return "Encontró un cambio fuera de normas";
  return { success: "Bien", failure: "Falló", cancelled: "Cancelada", skipped: "Saltada" }[e.conclusion] || e.conclusion || "Terminada";
}

function textoLatido(l) {
  return { "sin-trabajo": "Sin trabajo", esperando: "Esperando", pausado: "En pausa", bloqueado: "Bloqueado", error: "Con error", trabajando: "Trabajando" }[l.estado] || l.estado;
}

export function fechaCorta(iso) {
  const [a, m, d] = String(iso).split("-");
  return d && m && a ? `${Number(d)}/${Number(m)}/${a}` : iso;
}

// ---------- paso de tareas ----------
// Cada pase sale de un evento real de GitHub; nunca se inventa uno.

export function pases(inst, ahora) {
  const lista = [];
  const add = (p) => lista.push({ procedencia: "observado", ...p });
  const personaDe = (u) => PERSONAS[login(u)]?.agente || null;

  for (const e of inst.eventos || []) {
    const n = e.issue?.number;
    const titulo = e.issue?.title || "";
    const url = e.issue?.html_url || urlIssue(n);
    const de = casaDeActor(autorEvento(e), { titulo });
    const base = { cuando: e.created_at, numero: n, url, de, deNombre: login(autorEvento(e)) };
    if (e.event === "labeled") {
      const l = e.label?.name;
      if (ETIQUETA_A_AGENTE[l]) add({ ...base, a: ETIQUETA_A_AGENTE[l], texto: `puso «${l}» en #${n}` });
      else if (l === "antigravity") {
        const area = Object.keys(AREA_A_AGENTE).find((a) => etiquetasDe(e.issue).has(a));
        add({ ...base, a: area ? AREA_A_AGENTE[area] : null, texto: `puso «antigravity» en #${n}` });
      } else if (l === "te-necesito") {
        const destinos = (e.issue?.assignees || []).map(personaDe).filter(Boolean);
        add({ ...base, a: destinos[0] || null, texto: `pide a una persona en #${n}`, deducidoDestino: !destinos.length });
      } else if (l === "pausa" || l === "pausa-eda") {
        add({ ...base, a: l === "pausa" ? "jefe-sistema" : "altium", texto: `pausó con «${l}» (#${n})` });
      } else if (l === "en-revision") {
        add({ ...base, a: null, texto: `pasó #${n} a revisión` });
      }
    } else if (e.event === "assigned" && e.assignee) {
      add({ ...base, a: personaDe(e.assignee), texto: `asignó #${n} a ${login(e.assignee)}` });
    } else if (e.event === "review_requested" && e.requested_reviewer) {
      add({ ...base, a: personaDe(e.requested_reviewer), texto: `pidió revisar el PR #${n}` });
    } else if (e.event === "merged") {
      add({ ...base, a: "vigilar-main", texto: `fusionó el PR #${n} en main` });
    }
  }
  for (const p of inst.prsRecientes || []) {
    const agente = agenteDeRama(p.head?.ref, p.title);
    const de = agente || personaDe(p.user);
    add({ cuando: p.created_at, numero: p.number, url: p.html_url, de, deNombre: login(p.user), a: "ci", texto: `abrió el PR #${p.number}`, procedencia: agente ? "deducido" : "observado" });
  }
  for (const c of inst.comentarios || []) {
    const n = numeroDeUrl(c.issue_url);
    if ((c.body || "").includes("<!-- revision-neon:")) add({ cuando: c.created_at, numero: n, url: c.html_url, de: "neon", deNombre: login(c.user), a: null, texto: `comentó la revisión del PR #${n}` });
    if (/^\s*##\s*Búsqueda de parecidos/i.test(c.body || "")) add({ cuando: c.created_at, numero: n, url: c.html_url, de: "novedad", deNombre: login(c.user), a: null, texto: `comentó parecidos en #${n}`, procedencia: "deducido" });
    if (/^\s*##\s*Trabajo en Altium/i.test(c.body || "")) add({ cuando: c.created_at, numero: n, url: c.html_url, de: "altium", deNombre: login(c.user), a: null, texto: `dejó trabajo sin guardar en #${n}` });
  }
  lista.sort((a, b) => new Date(b.cuando) - new Date(a.cuando));
  // Un mismo hecho puede salir dos veces (evento y PR): se quita el duplicado exacto.
  const vistos = new Set();
  return lista.filter((p) => {
    const k = `${p.cuando}|${p.de}|${p.a}|${p.texto}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}
