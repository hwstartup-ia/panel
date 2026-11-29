// Piezas comunes del contrato de hitos (docs/hitos.md). Todo puro y síncrono:
// sin red, sin DOM. Lo usan el panel y sus pruebas con los vectores.
//
// La tabla es la copia idéntica de scripts/clases.json que lleva el panel
// (panel/clases.json). En el navegador se pide al propio origen; en Node, del disco.

async function cargarTabla() {
  const url = new URL("../../clases.json", import.meta.url);
  if (url.protocol === "file:") {
    const { readFileSync } = await import("node:fs");
    return JSON.parse(readFileSync(url, "utf8"));
  }
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error("No se puede leer clases.json");
  return r.json();
}

export const TABLA = await cargarTabla();

// Equivale al ValueError de la implementación en Python.
export class ErrorContrato extends Error {}

export const PERSONAS = TABLA.personas; // ["senisius", "MadMasMas"]
export const BOT = "github-actions[bot]";
export const MAX_ID = 9007199254740991;
export const HORA_ILEGIBLE = "9999-12-31T23:59:59Z";

export const tiene = (o, k) => o !== null && typeof o === "object" && Object.hasOwn(o, k);
export const esObjeto = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
export const esEntero = (n, min, max) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
export const esHex = (s, n) => typeof s === "string" && s.length === n && /^[0-9a-f]+$/.test(s);
export const esHora = (s) => typeof s === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/.test(s);
export const horaOIlegible = (s) => (esHora(s) ? s : HORA_ILEGIBLE);
export const largo = (s) => Array.from(s).length;
export const enLista = (lista, v) => lista.includes(v);

// Solo de la A a la Z (sección 1).
export function minusculas(s) {
  return s.replace(/[A-Z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 32));
}

// ---------- una línea (sección 6) ----------

const BLANCOS = new Set([
  0x20, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008,
  0x2009, 0x200a, 0x200b, 0x200c, 0x200d, 0x202f, 0x205f, 0x2060, 0x3000, 0xfeff,
]);

export function prohibidoEnLinea(cp) {
  return cp <= 0x1f || (cp >= 0x7f && cp <= 0x9f) || cp === 0x2028 || cp === 0x2029 ||
    (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069);
}

export function esLinea(valor, maximo) {
  if (typeof valor !== "string" || !valor.isWellFormed()) return false;
  const cps = Array.from(valor, (c) => c.codePointAt(0));
  if (cps.length < 1 || cps.length > maximo) return false;
  if (cps[0] === 0x20 || cps[cps.length - 1] === 0x20) return false;
  let algo = false;
  for (const cp of cps) {
    if (prohibidoEnLinea(cp)) return false;
    if (!BLANCOS.has(cp)) algo = true;
  }
  return algo;
}

// Varias líneas separadas por \n: la primera y la última cumplen esLinea;
// las de dentro también, o van vacías. El largo cuenta el texto entero.
export function esTexto(valor, maximo) {
  if (typeof valor !== "string" || !valor.isWellFormed()) return false;
  const n = largo(valor);
  if (n < 1 || n > maximo) return false;
  const lineas = valor.split("\n");
  return lineas.every((l, i) => {
    if (l === "" && i > 0 && i < lineas.length - 1) return true;
    return esLinea(l, maximo);
  });
}

// ---------- cuerpos de comentario ----------

// Al leer se admiten \r\n en lugar de \n y un único salto al final.
export function lineasDeCuerpo(cuerpo) {
  let t = cuerpo.replace(/\r\n/g, "\n");
  if (t.endsWith("\n")) t = t.slice(0, -1);
  return t.split("\n");
}

// ---------- objeto en forma canónica (sección 6) ----------
// Devuelve la lista de pares [clave, valor] tal como vienen (con repetidas),
// o null si la línea no está en forma canónica.

export function leerObjeto(linea) {
  if (typeof linea !== "string" || !linea.isWellFormed()) return null;
  let i = 0;
  const n = linea.length;
  const cadena = () => {
    if (linea[i] !== '"') return null;
    i++;
    let s = "";
    while (i < n) {
      const c = linea[i];
      const cc = c.charCodeAt(0);
      if (c === '"') { i++; return s; }
      if (c === "\\") {
        const d = linea[i + 1];
        if (d !== '"' && d !== "\\") return null;
        s += d;
        i += 2;
        continue;
      }
      if (cc <= 0x1f || cc === 0x7f) return null;
      s += c;
      i++;
    }
    return null;
  };
  const valor = () => {
    const c = linea[i];
    if (c === '"') return cadena();
    if (c === "[") {
      i++;
      const lista = [];
      if (linea[i] === "]") { i++; return lista; }
      for (;;) {
        const s = cadena();
        if (s === null) return null;
        lista.push(s);
        if (linea[i] === ",") { i++; continue; }
        if (linea[i] === "]") { i++; return lista; }
        return null;
      }
    }
    const m = /^(0|[1-9][0-9]{0,15})/.exec(linea.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  if (linea[0] !== "{") return null;
  i = 1;
  const pares = [];
  // Un objeto vacío no es forma canónica: no hay tabla sin claves.
  if (linea[i] === "}") return null;
  for (;;) {
    const k = cadena();
    if (k === null || linea[i] !== ":") return null;
    i++;
    const v = valor();
    if (v === null) return null;
    pares.push([k, v]);
    if (linea[i] === ",") { i++; continue; }
    if (linea[i] === "}") { i++; break; }
    return null;
  }
  return i === n ? pares : null;
}

export function escribirObjeto(pares) {
  const cad = (s) => '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  const val = (v) => (typeof v === "number" ? String(v) : Array.isArray(v) ? "[" + v.map(cad).join(",") + "]" : cad(v));
  return "{" + pares.map(([k, v]) => cad(k) + ":" + val(v)).join(",") + "}";
}

// Comprueba que las claves son exactamente `claves`, en orden y sin repetir.
export function clavesExactas(pares, claves) {
  return pares.length === claves.length && pares.every(([k], i) => k === claves[i]);
}

// ---------- bytes ----------

const CODIFICADOR = new TextEncoder();
export const utf8 = (s) => CODIFICADOR.encode(s);

// Bytes a texto: UTF-8 válido y sin BOM. null si no.
export function decodificar(bytes) {
  try {
    const t = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (t.startsWith("﻿")) return null;
    return t;
  } catch {
    return null;
  }
}

// ---------- SHA-1 y SHA-256 síncronos ----------

const hex = (palabras) => palabras.map((w) => (w >>> 0).toString(16).padStart(8, "0")).join("");

function rellenar(bytes) {
  const largoBits = bytes.length * 8;
  const total = Math.ceil((bytes.length + 9) / 64) * 64;
  const m = new Uint8Array(total);
  m.set(bytes);
  m[bytes.length] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor(largoBits / 0x100000000));
  dv.setUint32(total - 4, largoBits >>> 0);
  return dv;
}

export function sha1(bytes) {
  const dv = rellenar(bytes);
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Array(80);
  for (let o = 0; o < dv.byteLength; o += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 80; t++) { const x = w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16]; w[t] = (x << 1) | (x >>> 31); }
    let [a, b, c, d, e] = h;
    for (let t = 0; t < 80; t++) {
      let f, k;
      if (t < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (t < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (t < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const tmp = (((a << 5) | (a >>> 27)) + f + e + k + w[t]) | 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = tmp;
    }
    h = [(h[0] + a) | 0, (h[1] + b) | 0, (h[2] + c) | 0, (h[3] + d) | 0, (h[4] + e) | 0];
  }
  return hex(h);
}

const K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

export function sha256(bytes) {
  const dv = rellenar(bytes);
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Array(64);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < dv.byteLength; o += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rot(w[t - 15], 7) ^ rot(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rot(w[t - 2], 17) ^ rot(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let t = 0; t < 64; t++) {
      const S1 = rot(e, 6) ^ rot(e, 11) ^ rot(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K256[t] + w[t]) | 0;
      const S0 = rot(a, 2) ^ rot(a, 13) ^ rot(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h = h.map((x, i) => (x + [a, b, c, d, e, f, g, hh][i]) | 0);
  }
  return hex(h);
}

// Una tabla del contrato consultada sin que «constructor» o «__proto__» parezcan estar.
export const deTabla = (tabla, nombre) => (typeof nombre === "string" && Object.hasOwn(tabla, nombre) ? tabla[nombre] : undefined);
