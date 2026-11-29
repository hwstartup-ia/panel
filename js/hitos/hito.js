// Pantalla de hito: lee la entrega abierta de un paso y decide si se puede
// ofrecer Aprobar. La lectura es asíncrona; la evaluación es pura.

import {
  TABLA, PERSONAS, examinarCambio, validarHito, leerJson, validarCriterios, leerCsv, validarBom, validarCurva,
  datosDeCurva, piezasDeBom, huellaDeBlob, rutaDeManifiesto, carpetasDePaso, decodificar, dentroDeLimites,
  medidasIguales, extension, rondasDe, marcasEditadas, decisionesVigentes, resolverHito, rutaEnPaso,
} from "../contrato/index.js";
import { leerPr, leerArchivo } from "./lectura.js";
import { marcasDeEncargo, cambiosRelanzables } from "./modelo.js";

const PRIMERA = TABLA.etapas[0].etapa;

// Los motivos de validar_hito en palabras de la persona (el código va entre paréntesis por si hay que buscarlo).
// Los códigos son los que devuelve validarHito (sección 4); lo de detrás de «:» es una ruta o un nombre.
export function motivoDeHito(m) {
  const t = String(m);
  const i = t.indexOf(":");
  const base = i < 0 ? t : t.slice(0, i);
  const dato = i < 0 ? "" : t.slice(i + 1);
  const texto = {
    tamano: "es demasiado grande", utf8: "no es texto UTF-8 válido", json: "no es un JSON bien escrito",
    claves: "le faltan o le sobran datos", campo: `el dato «${dato}» no vale`,
    referencia: `pinta un archivo que no está en su lista o no es del tipo que toca (${dato})`,
    "sin-manifiesto": "la propia lista no está entre los archivos de la entrega",
    "falta-en-manifiesto": `la entrega cambia un archivo que la lista no nombra (${dato})`,
    "sobra-en-manifiesto": `la lista nombra un archivo que la entrega no cambia (${dato})`,
    "no-cuadra": `un archivo no es el que dice la lista (${dato})`,
    "sin-criterios": "falta en main la lista de criterios aprobada en el planteamiento",
    criterio: `una medida no sigue los criterios aprobados (${dato})`,
  }[base];
  return texto || `no cumple el formato (${t})`;
}
const BOT = "github-actions[bot]";
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const LISTAS = ["textos", "tablas", "curvas", "figuras"];

// Lee todo lo que la pantalla necesita. Los archivos que faltan quedan en null.
// Los archivos que se pintan solo se piden si la lista del hito vale entera y cada
// ruta es de las carpetas del paso: una lista escrita por un agente no decide qué se pide.
export async function leerHito(fuente, paso) {
  const { pr, archivos, arbol } = await leerPr(fuente, (paso.pr || paso.fusionado).number);
  const cabeza = pr.head.sha;
  const quizas = async (ruta, ref) => {
    try { return await leerArchivo(fuente, ruta, ref); } catch (e) { if (e.estado === 404) return null; throw e; }
  };
  const manifiesto = await quizas(rutaDeManifiesto(paso.datos), cabeza);
  const criterios = paso.etapa === PRIMERA ? null : await quizas(`hw/${paso.datos.proyecto}/criterios.json`, "main");
  const pintados = {};
  if (manifiesto) {
    const crit = criterios && !validarCriterios(criterios.bytes, paso.datos) ? leerJson(criterios.bytes).valor : null;
    const motivo = validarHito(manifiesto.bytes, { ...paso.datos, encargo: paso.numero }, conArbol(archivos, arbol), crit);
    const j = motivo ? null : leerJson(manifiesto.bytes).valor;
    if (j) {
      const rutas = new Set();
      for (const l of LISTAS) for (const e of j[l]) if (rutaEnPaso(e.ruta, paso.datos)) rutas.add(e.ruta);
      for (const r of rutas) pintados[r] = await quizas(r, cabeza);
    }
  }
  return { pr, archivos, arbol, manifiesto, criterios, pintados, leidoEn: new Date().toISOString() };
}

// Añade a cada archivo del PR el modo y el tamaño del árbol de la cabeza.
function conArbol(archivos, arbol) {
  const t = new Map((arbol?.tree || []).filter((x) => x.type === "blob" || x.type === "commit").map((x) => [x.path, x]));
  return archivos.map((a) => {
    if (a.status === TABLA.archivo.borrado) return { ...a };
    const n = t.get(a.filename);
    return n ? { ...a, modo: n.mode, tamano: typeof n.size === "number" ? n.size : null } : { ...a };
  });
}

function pieza(lista, e, leido, huella) {
  const base = { lista, ruta: e.ruta, titulo: e.titulo || e.pie || e.ruta, ok: false, problema: null };
  if (!leido) return { ...base, problema: "No se ha podido leer el archivo." };
  if (leido.sha !== huella) return { ...base, problema: "El archivo no es el que dice la lista del hito." };
  if (huellaDeBlob(leido.bytes) !== leido.sha) return { ...base, problema: "Los bytes no dan la huella que dice GitHub." };
  if (leido.bytes.length > TABLA.topes.bytes_por_extension[extension(e.ruta)]) return { ...base, problema: "Es demasiado grande para pintarlo." };
  if (lista === "textos") {
    const t = decodificar(leido.bytes);
    return t === null ? { ...base, problema: "No es texto UTF-8 válido." } : { ...base, tipo: "texto", ok: true, texto: t };
  }
  if (lista === "figuras") {
    const es = PNG.every((b, i) => leido.bytes[i] === b);
    return es ? { ...base, tipo: "figura", ok: true, bytes: leido.bytes } : { ...base, problema: "No es una imagen PNG." };
  }
  if (lista === "curvas") {
    const motivo = validarCurva(leido.bytes, e);
    if (motivo) return { ...base, problema: `La curva no se puede dibujar (${motivo}).` };
    return { ...base, tipo: "curva", ok: true, curva: e, datos: datosDeCurva(leerCsv(leido.bytes).filas, e) };
  }
  const esBom = /^hw\/[^/]+\/bom\.csv$/.test(e.ruta);
  if (esBom) {
    const motivo = validarBom(leido.bytes);
    if (motivo) return { ...base, problema: `La lista de piezas no cumple el formato (${motivo}).` };
    return { ...base, tipo: "bom", ok: true, piezas: piezasDeBom(leerCsv(leido.bytes, TABLA.topes.filas_de_bom).filas) };
  }
  const r = leerCsv(leido.bytes);
  if (r.motivo) return { ...base, problema: `La tabla no se puede leer (${r.motivo}).` };
  return { ...base, tipo: "tabla", ok: true, filas: r.filas };
}

// ¿Se puede ofrecer Aprobar? Devuelve todo lo que se pinta y la lista de bloqueos.
export function evaluarHito({ modelo, idea, paso, lectura, login, escribe }) {
  const bloqueos = [];
  const { pr } = lectura;
  const datos = paso.datos;
  const cabeza = pr.head.sha;
  const pasoConEncargo = { ...datos, encargo: paso.numero };

  // Una entrega ya fusionada sin marca `entro` (sección 7): solo si la fusionó el portero
  // se puede volver a aprobar, con el PR ya fusionado, para que escriba las marcas que faltan.
  const fusionado = pr.state === "closed" && typeof pr.merged_at === "string" && pr.merged_at !== "";
  const deLaRama = pr.base?.ref === "main" && pr.head?.ref === datos.rama && pr.head?.repo?.full_name === pr.base?.repo?.full_name;
  const porElPortero = pr.merged_by?.login === BOT && pr.merged_by?.type === "Bot";
  if (fusionado) {
    if (!deLaRama) bloqueos.push("La entrega no es la de este paso.");
    else if (!porElPortero) bloqueos.push("Esta entrega la dejó entrar otra cuenta, por fuera del portero: este paso se queda parado y el siguiente no se abre.");
  } else if (!(pr.state === "open" && !pr.draft && deLaRama)) bloqueos.push("La entrega no está abierta como la de este paso.");
  // La lectura tiene que ser de la misma situación que el modelo: abierta o ya fusionada.
  const desfasada = Boolean(!paso.pr && paso.fusionado) !== fusionado ||
    (paso.pr || paso.fusionado)?.number !== pr.number;
  if (desfasada) bloqueos.push("Lo leído de la entrega no es de ahora: vuelve a mirarla.");
  if (lectura.arbol?.truncated) bloqueos.push("GitHub no ha dado la lista entera de archivos.");

  const archivos = conArbol(lectura.archivos, lectura.arbol);
  const clase = examinarCambio(archivos, pr.changed_files, carpetasDePaso(datos));
  if (clase.clase !== "hito") bloqueos.push("Toca archivos que no son de este paso, o archivos que no pueden entrar solos.");

  let hito = null, motivoHito = "sin-manifiesto", criterios = null;
  const man = lectura.manifiesto;
  if (lectura.criterios) {
    const motivo = validarCriterios(lectura.criterios.bytes, datos);
    if (!motivo) criterios = leerJson(lectura.criterios.bytes).valor;
  }
  if (man) {
    if (huellaDeBlob(man.bytes) !== man.sha) bloqueos.push("La lista del hito no da la huella que dice GitHub.");
    motivoHito = validarHito(man.bytes, pasoConEncargo, archivos, criterios);
    const j = leerJson(man.bytes);
    if (j.valor && typeof j.valor === "object" && !Array.isArray(j.valor)) hito = j.valor;
  }
  if (motivoHito) bloqueos.push(man ? `La lista del hito no vale: ${motivoDeHito(motivoHito)}.` : "Falta la lista del hito (hito.json).");

  const piezas = [];
  const pintadas = new Set();
  if (hito && !motivoHito) {
    const huellas = new Map(hito.archivos.map((a) => [a.ruta, a.huella]));
    for (const l of LISTAS) {
      for (const e of hito[l]) {
        const p = pieza(l, e, lectura.pintados[e.ruta], huellas.get(e.ruta));
        pintadas.add(e.ruta);
        piezas.push(p);
        if (!p.ok) bloqueos.push(`${p.titulo}: ${p.problema}`);
      }
    }
  }
  const noPintables = hito && !motivoHito
    ? hito.archivos.filter((a) => !pintadas.has(a.ruta)).map((a) => ({ ...a, borrado: a.huella === null })) : [];

  // Comprobaciones con su límite: si sale de criterios.json, el de main.
  const criteriosDe = new Map((criterios?.criterios || []).map((c) => [c.nombre, c]));
  const comprobaciones = (hito && !motivoHito ? hito.comprobaciones : []).map((c) => {
    const k = c.origen_limite === "criterios" ? criteriosDe.get(c.nombre) : null;
    const minimo = k ? k.minimo : c.minimo, maximo = k ? k.maximo : c.maximo;
    let veredicto;
    if (c.valor === null) veredicto = "sin-dato";
    else if (minimo === null && maximo === null) veredicto = "sin-limite";
    else veredicto = dentroDeLimites(c.valor, minimo, maximo) ? "dentro" : "fuera";
    return { ...c, minimo, maximo, veredicto, limiteDeMain: Boolean(k) };
  });

  // La marca «listo» más reciente tiene que nombrar esta cabeza y este manifiesto.
  const listo = paso.listo;
  const listoOk = Boolean(listo && man && listo.pr === pr.number && listo.commit === cabeza && listo.manifiesto === man.sha);
  if (!listoOk) bloqueos.push("El portero todavía no ha dado esta versión por lista para ver.");
  if (modelo.hayPausa) bloqueos.push("Está todo parado: con la pausa el portero no hace entrar nada.");
  if (paso.editadas.length || idea.editadas.length || marcasEditadas(paso.comentarios, paso.numero).length) {
    bloqueos.push("Hay una marca del portero editada: hasta que una persona la borre no se mueve nada.");
  }
  if (idea.resolucion.resultado !== "aprobar") bloqueos.push("La idea ya no está aprobada con su texto de ahora.");
  if (paso.entro) bloqueos.push("Este hito ya ha entrado.");
  if (!paso.valido) bloqueos.push("Este encargo no es un paso apuntado por el portero.");

  const persona = PERSONAS.includes(login);
  const puedeEscribir = escribe && persona;
  const contexto = {
    ...paso.contexto, pr: pr.number, commit: cabeza, manifiesto: man ? man.sha : null,
  };
  const rondas = rondasDe(paso.comentarios, modelo.inst.eventos, paso.numero, "implementador");
  // Lo que ya está decidido para esta versión: el panel no ofrece algo que no cambiaría nada.
  const vigentes = decisionesVigentes(paso.comentarios, contexto);
  const manda = resolverHito(vigentes);
  const hayCambios = vigentes.decisiones.some((d) => d.tipo === "hito" && d.decision === "cambios");
  // Con las rondas gastadas, el aviso «tope-rondas» trae la salida: no se ofrece otro pedir cambios.
  const topeRondas = paso.atasco?.motivo === "tope-rondas";
  if (topeRondas) bloqueos.push("Se han gastado las rondas de cambios y la última petición no se ha lanzado: aprobar esta versión no sirve. La salida está en el aviso de tope de rondas de este encargo.");
  else if (hayCambios) bloqueos.push("Ya se han pedido cambios en esta versión: hace falta una versión nueva.");
  const yaAprobada = manda && manda.decision === "aprobar";
  // El «pedir cambios» ya atendido cuyo relanzamiento no llegó a nada (sin-respuesta o disparo):
  // con rondas libres, la salida del aviso es pedir cambios otra vez (si no hay otro sin atender).
  const relanzable = cambiosRelanzables(marcasDeEncargo(paso.comentarios, paso.numero), rondas.quedan) &&
    !vigentes.decisiones.some((d) => d.tipo === "hito" && d.decision === "cambios" && !d.usada);
  return {
    pr, cabeza, manifiesto: man?.sha || null, hito, motivoHito, clase, archivos, piezas, noPintables, comprobaciones,
    criterios, listo, listoOk, bloqueos, contexto, rondas, vigentes, manda, yaAprobada, hayCambios, topeRondas, fusionado, porElPortero,
    puedeAprobar: puedeEscribir && bloqueos.length === 0 && !yaAprobada,
    puedePedirCambios: puedeEscribir && Boolean(man) && paso.valido && !paso.entro && !fusionado && !desfasada && !topeRondas &&
      (!hayCambios || relanzable),
    sinLlave: !puedeEscribir,
  };
}

export { medidasIguales };
