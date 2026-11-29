// Qué botones se ofrecen en la pantalla de una idea, y con qué notas. Puro: la pantalla
// solo pinta. Los avisos del portero mandan pulsar «Aprobar» (o volver a aprobar),
// «Pedir cambios» y «Descartar»: esos nombres son fijos.

import { PERSONAS, analizarDecision } from "../contrato/index.js";

const NOMBRES = { senisius: "Raül", MadMasMas: "Arnau" };
const nombre = (l) => NOMBRES[l] || l;

// El paso abierto: el último apuntado que no ha entrado.
export function pasoAbiertoDe(i) {
  const abiertos = (i.pasos || []).filter((p) => p.valido && !p.entro && p.datos);
  return abiertos.length ? abiertos[abiertos.length - 1] : null;
}

// Con qué responsable se abrió ese paso: el de las aprobaciones que el portero usó (marcas
// `usada`) justo antes de apuntarlo. Solo vale un comentario intacto (sin editar) cuyo autor y
// `unico` son los de la marca; si no queda ninguno así, no se sabe (null): un comentario
// editado no dice lo que el portero leyó.
export function responsableConQueSeAbrio(i, paso) {
  const apunte = (i.marcas || []).find((m) => m.marca === "paso" && m.paso === paso.numero);
  if (!apunte) return null;
  const usadas = (i.marcas || []).filter((m) => m.marca === "usada" && m.decision === "aprobar" && m.id < apunte.id);
  if (!usadas.length) return null;
  // Las dos aprobaciones que abrieron el paso son las últimas `usada` antes del apunte.
  const ultimas = usadas.slice(-2);
  const nombres = new Set();
  for (const u of ultimas) {
    const c = (i.comentarios || []).find((x) => x?.id === u.comentario);
    if (!c || c.created_at !== c.updated_at || c.user?.login !== u.autor) return null;
    const d = analizarDecision(c.body).datos;
    if (!d || d.tipo !== "idea" || d.unico !== u.unico || typeof d.responsable !== "string" || !d.responsable) return null;
    nombres.add(d.responsable);
  }
  return nombres.size === 1 ? [...nombres][0] : null;
}

export function evaluarIdea({ idea: i, login, escribe }) {
  // Con un paso abierto, el responsable es el que lleva ese paso: aprobar con otro lo para
  // (atasco encargo-editado) y el aviso manda volver a aprobar con el del paso.
  const pasoAbierto = pasoAbiertoDe(i);
  // Con qué responsable se abrió (aprobaciones usadas intactas) y si el texto del paso se ha
  // tocado (su huella frente a la de su primera marca `lanzado`, como hace el portero).
  const original = pasoAbierto ? responsableConQueSeAbrio(i, pasoAbierto) : null;
  const tocado = pasoAbierto?.tocado === true;
  // El nombre del texto del paso solo se cree si se ha comprobado que está intacto (tocado
  // === false). Sin marca `lanzado` con la que comparar (null) no se sabe: se usa el de las
  // aprobaciones con que se abrió, que también puede no saberse.
  const responsableDelPaso = !pasoAbierto ? null : pasoAbierto.tocado === false ? pasoAbierto.datos.responsable || null : original;
  const r = { aprobar: false, otraVez: false, cambios: false, descartar: false, notas: [], responsableDelPaso };
  const abierta = i.abierta && i.estado !== "descartada" && i.huella !== null;
  if (!abierta) {
    if (i.abierta && i.huella === null) r.notas.push("El texto de la idea no se puede leer como idea: no se puede decidir sobre él.");
    return r;
  }
  // Sin la etiqueta `idea` el portero no la trata como idea: ninguna decisión valdría (otro-tipo).
  if (Array.isArray(i.contexto?.tipos) && !i.contexto.tipos.includes("idea")) {
    r.notas.push("A esta idea le falta en GitHub la «etiqueta idea»: el portero no la trata como idea y ninguna decisión valdría. La salida es volver a ponérsela, como dice su aviso; no hace falta aprobar otra vez.");
    return r;
  }
  if (!escribe || !PERSONAS.includes(login)) return r;
  const mia = i.aprobaciones[login] || null;
  const otra = PERSONAS.find((p) => p !== login);
  const deLaOtra = otra ? i.aprobaciones[otra] || null : null;
  const conPaso = i.pasos.length > 0;
  const parecidosBien = Boolean(i.listo && i.veredictoValido);
  const topeRondas = i.atasco?.motivo === "tope-rondas";
  // Un «pedir cambios» de este texto: con él ninguna aprobación cuenta (sección 6, resolver_idea).
  const conCambios = i.resolucion?.resultado === "cambios";
  // Sin atender (sin marca `usada`): el portero usaría ese y no uno nuevo.
  const sinAtender = conCambios && (i.resolucion.usar || []).length > 0;
  // Marca del portero editada: la salida es borrarla, y ese borrado anula lo aprobado antes (secciones 6 y 7).
  const editada = (i.editadas || []).length > 0;
  // El texto del paso abierto cambiado a mano: el aviso manda devolverle su texto, no aprobar con el nombre cambiado.
  const pasoEditado = tocado || Boolean(pasoAbierto && original && original !== pasoAbierto.datos.responsable);

  if (!parecidosBien) {
    r.notas.push(i.listo ? "La búsqueda de parecidos de este texto se ha editado o ya no está: hace falta otra. No se ofrece aprobar."
      : "Todavía no hay búsqueda de parecidos para este texto: no se ofrece aprobar.");
  } else if (conCambios) {
    r.notas.push("Hay un «pedir cambios» de este texto: aprobarlo no cuenta hasta que el texto cambie. No se ofrece aprobar.");
  } else if (editada) {
    r.notas.push("Hay una marca del portero editada en esta idea: hasta que una persona la borre no se mueve nada, y ese borrado anula lo aprobado antes. No se ofrece aprobar.");
  } else if (pasoEditado) {
    r.notas.push(`El texto del encargo ${pasoAbierto.numero} (el paso abierto) se ha cambiado a mano${original ? `; se abrió para ${nombre(original)}` : ""}. El aviso del portero dice el texto exacto que hay que devolverle; hasta entonces no se ofrece aprobar.`);
  } else if (responsableDelPaso && mia && mia.responsable === responsableDelPaso) {
    // Ya está bien por su parte: lo que falta es de la otra persona.
    if (!deLaOtra || deLaOtra.responsable !== responsableDelPaso) {
      r.notas.push(`Ya aprobaste con ${nombre(responsableDelPaso)}, que lleva el paso abierto. Falta que ${nombre(otra)} apruebe con ese mismo nombre.`);
    }
  } else if (!mia || i.estado === "responsable" || (responsableDelPaso && mia.responsable !== responsableDelPaso)) {
    r.aprobar = true;
    r.otraVez = Boolean(mia);
    if (responsableDelPaso) {
      const laOtraBien = deLaOtra && deLaOtra.responsable === responsableDelPaso;
      if (mia) r.notas.push(`Ya la aprobaste, con otro responsable. El paso abierto lo lleva ${nombre(responsableDelPaso)}: con otro nombre el paso se para. ${laOtraBien ? `Aprueba otra vez con ${nombre(responsableDelPaso)}; ${nombre(otra)} ya lo ha hecho.` : `Aprobad los dos con ${nombre(responsableDelPaso)}.`}`);
      else r.notas.push(`El paso abierto lo lleva ${nombre(responsableDelPaso)}: elige ese nombre para que el paso siga.`);
    } else if (pasoAbierto) {
      // No se sabe quién lleva el paso: se ofrece aprobar, sin nombre marcado ni avisos con nombre.
      r.notas.push("No se puede comprobar quién lleva el paso abierto: elegid el mismo responsable que tenía.");
    } else if (mia) {
      r.notas.push("Ya la aprobaste: «Aprobar» la aprueba otra vez, con el mismo responsable que la otra persona.");
    } else if (deLaOtra) {
      r.notas.push(`${nombre(otra)} ha elegido que lleve la placa ${nombre(deLaOtra.responsable)}. Para que valga, elige lo mismo.`);
    }
  }
  if (conPaso || i.estado === "aprobada") r.notas.push("Pedir cambios no se ofrece en una idea ya aprobada.");
  else if (topeRondas) r.notas.push("Se han gastado las rondas de cambios de esta idea: no se ofrece otro «Pedir cambios». La salida está en el aviso de tope de rondas.");
  else if (sinAtender) r.notas.push("Ya hay un «pedir cambios» sin atender: otro no se usaría. Si se han gastado las rondas, la salida está en el aviso de tope de rondas.");
  else if (conCambios && !i.relanzable && i.vigentes?.decisiones?.some((d) => d.tipo === "idea" && d.decision === "cambios" && d.autor === login)) {
    r.notas.push("Ya pediste cambios en este texto: se espera a que el inventor lo reescriba. Otra petición igual gastaría otra ronda.");
  } else r.cambios = true;
  r.descartar = true;
  return r;
}
// Qué se dice de la búsqueda de parecidos cuando todavía no hay ninguna válida.
export function textoDeParecidos(i) {
  if (i.estado === "manana") return "Hoy se ha llegado al tope de búsquedas de parecidos: el portero la vuelve a lanzar sola a partir de las 00:00 UTC.";
  if (i.estado === "atascada") return "La búsqueda de parecidos está parada: el portero ha dejado un atasco (arriba). Mira el aviso de este encargo, si lo hay, o la Integridad.";
  if (i.estado === "parecidos") return "La tarea de la nube está buscando parecidos para este texto.";
  return "Todavía no hay búsqueda de parecidos para este texto.";
}
