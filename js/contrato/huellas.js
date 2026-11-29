// Sección 5 (huellas) y sección 2 (nombre de proyecto) del contrato.

import { ErrorContrato, minusculas, utf8, sha1, sha256 } from "./base.js";

// Pasos 2 a 4 de la normalización: NFC, saltos y blancos del final de cada línea.
function lineasNormalizadas(texto) {
  return texto.normalize("NFC").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").map((l) => l.replace(/[ \t]+$/, ""));
}

function comprobarTexto(texto, que) {
  if (typeof texto !== "string") throw new ErrorContrato(`${que}: no es un texto`);
  if (!texto.isWellFormed()) throw new ErrorContrato(`${que}: sustituto suelto`);
}

export function normalizarTitulo(titulo) {
  comprobarTexto(titulo, "título");
  return lineasNormalizadas(titulo).join(" ").replace(/^[ \t]+|[ \t]+$/g, "");
}

export function normalizarCuerpo(cuerpo) {
  if (cuerpo === null) cuerpo = "";
  comprobarTexto(cuerpo, "cuerpo");
  const l = lineasNormalizadas(cuerpo);
  let a = 0, b = l.length;
  while (a < b && l[a] === "") a++;
  while (b > a && l[b - 1] === "") b--;
  return l.slice(a, b).join("\n");
}

export function textoDeIdea(titulo, cuerpo) {
  const t = normalizarTitulo(titulo);
  if (t === "") throw new ErrorContrato("título vacío");
  return `encargo:v1\n${t}\n${normalizarCuerpo(cuerpo)}`;
}

export const huellaDeIdea = (titulo, cuerpo) => sha256(utf8(textoDeIdea(titulo, cuerpo)));

export function huellaDeBlob(bytes) {
  const cabecera = utf8(`blob ${bytes.length}\0`);
  const todo = new Uint8Array(cabecera.length + bytes.length);
  todo.set(cabecera);
  todo.set(bytes, cabecera.length);
  return sha1(todo);
}

export function ideaMd(titulo, cuerpo) {
  const t = normalizarTitulo(titulo);
  if (t === "") throw new ErrorContrato("título vacío");
  return `# ${t}\n\n${normalizarCuerpo(cuerpo)}\n`;
}

export const blobDeIdeaMd = (titulo, cuerpo) => huellaDeBlob(utf8(ideaMd(titulo, cuerpo)));

// Lee un idea.md con manga ancha y da la huella de la idea, o null.
export function huellaDeIdeaMd(contenido) {
  if (typeof contenido !== "string" || !contenido.isWellFormed()) return null;
  const l = contenido.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  if (l.length < 2 || !l[0].startsWith("# ") || l[1].replace(/[ \t]+$/, "") !== "") return null;
  try {
    return huellaDeIdea(l[0].slice(2), l.slice(2).join("\n"));
  } catch (e) {
    if (e instanceof ErrorContrato) return null;
    throw e;
  }
}

export function nombreDeProyecto(numero, titulo) {
  let t = normalizarTitulo(titulo).normalize("NFKD").replace(/[^\x00-\x7f]/g, "");
  t = minusculas(t).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/^-+|-+$/g, "");
  return `${numero}-${t || "idea"}`;
}

export const textoDelDisparo = (numero) => `Encargo ${numero}`;
