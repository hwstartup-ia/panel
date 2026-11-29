// Lee de GitHub todo lo que necesita estado.js. Solo lecturas (GET).

import { REPO } from "./catalogo.js";
import { esPR, etiquetasDe } from "./estado.js";

export const TITULO_LATIDOS = "Latidos de los PC"; // ver docs/panel-contrato.md
const R = `repos/${REPO}`;

export async function leerInstantanea(fuente) {
  const avisos = [];
  const pedir = async (nombre, ruta, opciones, transformar = (x) => x) => {
    try {
      return transformar(await fuente.get(ruta, opciones));
    } catch (e) {
      avisos.push({ nombre, estado: e.estado, mensaje: e.message });
      return null;
    }
  };

  const [issuesAbiertas, prsAbiertos, prsRecientes, eventos, comentarios, ejecuciones, flujos, estadoMd, cerradas] =
    await Promise.all([
      pedir("issues", `${R}/issues?state=open&per_page=100`),
      pedir("PR abiertos", `${R}/pulls?state=open&per_page=50`),
      pedir("PR recientes", `${R}/pulls?state=all&sort=updated&direction=desc&per_page=30`),
      pedir("eventos", `${R}/issues/events?per_page=60`),
      pedir("comentarios", `${R}/issues/comments?sort=updated&direction=desc&per_page=60`),
      pedir("ejecuciones de Actions", `${R}/actions/runs?per_page=30`, undefined, (d) => d.workflow_runs),
      pedir("workflows", `${R}/actions/workflows`, undefined, (d) => d.workflows),
      pedir("docs/ESTADO.md de claude/estado", `${R}/contents/docs/ESTADO.md?ref=claude/estado`, { crudo: true }),
      pedir("issues cerradas", `${R}/issues?state=closed&per_page=100`),
    ]);

  if (issuesAbiertas == null && prsAbiertos == null) {
    const primero = avisos[0] || {};
    const e = new Error(primero.mensaje || "No se puede leer GitHub");
    e.estado = primero.estado;
    throw e;
  }

  // Segunda vuelta: lo que depende de la primera.
  const abiertos = prsAbiertos || [];
  const revisiones = {};
  const comentariosDe = {};
  const interesan = new Set();
  for (const p of abiertos) {
    const rama = p.head?.ref || "";
    if (/^(claude\/|salidas\/)/.test(rama) || etiquetasDe(p).has("neon")) interesan.add(p.number);
  }
  for (const i of issuesAbiertas || []) if (!esPR(i) && etiquetasDe(i).has("idea")) interesan.add(i.number);

  const todas = [...(issuesAbiertas || []), ...(cerradas || [])];
  const issueLatidos = todas.find((i) => !esPR(i) && i.title === TITULO_LATIDOS);

  await Promise.all([
    ...abiertos.map((p) => pedir(`revisiones del PR ${p.number}`, `${R}/pulls/${p.number}/reviews?per_page=100`).then((d) => { revisiones[p.number] = d || []; })),
    ...[...interesan].slice(0, 10).map((n) => pedir(`comentarios de #${n}`, `${R}/issues/${n}/comments?per_page=100`).then((d) => { comentariosDe[n] = d || []; })),
  ]);
  const latidos = issueLatidos
    ? await pedir("latidos", `${R}/issues/${issueLatidos.number}/comments?per_page=100`)
    : null;

  return {
    leidoEn: new Date().toISOString(),
    issuesAbiertas: issuesAbiertas || [],
    prsAbiertos: abiertos,
    prsRecientes: prsRecientes || [],
    eventos: eventos || [],
    comentarios: comentarios || [],
    ejecuciones: ejecuciones || [],
    flujos: flujos || [],
    estadoMd,
    revisiones,
    comentariosDe,
    latidosIssue: issueLatidos?.number || null,
    latidos: latidos || [],
    avisos,
  };
}
