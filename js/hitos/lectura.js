// Lectura para el modo con hitos. Completo o nada: si falla una página, falla
// la lectura entera y el panel dice que no se sabe (sin botones de decidir).

import { REPO } from "../catalogo.js";
import { TABLA, pasosAbiertos, esObjeto, marcasValidas } from "../contrato/index.js";
import { prFusionadoDe } from "./prs.js";

const R = `repos/${REPO}`;
const DUENO = REPO.split("/")[0];
const ET = TABLA.etiquetas;

export const etiquetas = (i) => new Set((i?.labels || []).map((l) => (typeof l === "string" ? l : l?.name)));

export async function leerHitos(fuente) {
  const [todos, eventos] = await Promise.all([
    fuente.todas(`${R}/issues?state=all`),
    fuente.todas(`${R}/issues/events`),
  ]);
  const issues = todos.filter((i) => esObjeto(i) && !i.pull_request);
  // Los PR, vistos como encargos: una pausa también se puede poner en un PR (sección 9).
  const prsComoEncargo = new Map(todos.filter((i) => esObjeto(i) && i.pull_request).map((i) => [i.number, i]));
  const porNumero = new Map(issues.map((i) => [i.number, i]));

  // Qué encargos hay que leer enteros.
  const ideas = issues.filter((i) => etiquetas(i).has(ET.idea) || etiquetas(i).has("aprobada"));
  const pausas = new Set(todos.filter((i) => esObjeto(i) && etiquetas(i).has(ET.pausa)).map((i) => i.number));
  for (const e of eventos) {
    if (esObjeto(e) && e.event === "labeled" && e.label?.name === ET.pausa && Number.isInteger(e.issue?.number)) pausas.add(e.issue.number);
  }
  const peticiones = issues.filter((i) => etiquetas(i).has(ET.inventar));

  const comentarios = new Map();
  const leerComentarios = async (n) => {
    if (!comentarios.has(n)) comentarios.set(n, await fuente.todas(`${R}/issues/${n}/comments`));
    return comentarios.get(n);
  };
  await Promise.all([...ideas.map((i) => i.number), ...pausas, ...peticiones.map((i) => i.number)].map(leerComentarios));

  // Los pasos que cada idea tiene apuntados, con sus comentarios y sus PR.
  const pasos = new Map(); // número de idea -> { etapa: número }
  for (const i of ideas) pasos.set(i.number, pasosAbiertos(comentarios.get(i.number), i.number));
  const prs = new Map(); // rama -> lista de PR
  const tareas = [];
  for (const [idea, abiertos] of pasos) {
    for (const [etapa, n] of Object.entries(abiertos)) {
      tareas.push(leerComentarios(n));
      const rama = `hito/${idea}-${etapa}`;
      tareas.push(fuente.todas(`${R}/pulls?state=all&head=${DUENO}:${rama}`).then((l) => prs.set(rama, l)));
    }
  }
  await Promise.all(tareas);

  // Un paso sin marca `entro` cuyo PR ya está fusionado: la lista de PR no dice quién lo
  // fusionó, y de eso depende la salida (sección 7). Se pide ese PR entero.
  const enteros = [];
  for (const [idea, abiertos] of pasos) {
    for (const [etapa, n] of Object.entries(abiertos)) {
      const rama = `hito/${idea}-${etapa}`;
      const lista = prs.get(rama) || [];
      if (marcasValidas(comentarios.get(n) || [], { marca: "entro", encargo: n }).length) continue;
      // El mismo PR que elige el modelo (prFusionadoDe), aunque haya otro abierto de la misma rama.
      const fusionado = prFusionadoDe(lista, { rama }, REPO);
      if (fusionado) {
        enteros.push(fuente.get(`${R}/pulls/${fusionado.number}`).then((pr) => {
          prs.set(rama, lista.map((p) => (p.number === pr.number ? { ...p, merged_by: pr.merged_by ?? null } : p)));
        }));
      }
    }
  }
  await Promise.all(enteros);

  // Un paso apuntado que no está en la lista (no debería pasar) se pide aparte.
  for (const abiertos of pasos.values()) {
    for (const n of Object.values(abiertos)) {
      if (!porNumero.has(n)) porNumero.set(n, await fuente.get(`${R}/issues/${n}`));
    }
  }

  // Un encargo de pausa que no está en ninguna lista se pide aparte; si no existe, queda sin datos.
  for (const n of pausas) {
    if (porNumero.has(n) || prsComoEncargo.has(n)) continue;
    try {
      const i = await fuente.get(`${R}/issues/${n}`);
      if (esObjeto(i)) (i.pull_request ? prsComoEncargo : porNumero).set(n, i);
    } catch (e) { if (e.estado !== 404 && e.estado !== 410) throw e; }
  }

  return { leidoEn: new Date().toISOString(), issues: [...porNumero.values()], prsComoEncargo, eventos, comentarios, prs };
}

// Lo que hace falta para la pantalla de un hito, leído en el momento.
export async function leerPr(fuente, numero) {
  const pr = await fuente.get(`${R}/pulls/${numero}`);
  const archivos = await fuente.todas(`${R}/pulls/${numero}/files`);
  const arbol = await fuente.get(`${R}/git/trees/${pr.head.sha}?recursive=1`);
  return { pr, archivos, arbol };
}

// Una ruta de archivo del repo, tramo a tramo: nada de «..», «?», «#», «%» ni «\».
// Así una ruta escrita por un agente no puede llevar la llave a otra dirección de la API.
export function rutaSegura(ruta) {
  if (typeof ruta !== "string" || ruta === "" || ruta.length > 1024) return null;
  const tramos = ruta.split("/");
  if (tramos.some((t) => t === "" || t === "." || t === ".." || /[?#%\\\u0000-\u001f\u007f]/.test(t))) return null;
  return tramos.map(encodeURIComponent).join("/");
}

export function leerArchivo(fuente, ruta, ref) {
  const segura = rutaSegura(ruta);
  if (segura === null) return Promise.reject(Object.assign(new Error(`Ruta no válida: ${String(ruta).slice(0, 80)}`), { estado: 400 }));
  return fuente.archivo(`${R}/contents/${segura}`, ref);
}
export const leerCabeza = (fuente, numero) => fuente.get(`${R}/pulls/${numero}`);
export { R as RUTA_REPO };
