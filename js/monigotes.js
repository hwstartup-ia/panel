// Monigotes propios en SVG. Sin logotipos.
// - Claude: criatura pixel color coral, cuerpo ancho y bajito con los ojos en
//   el mismo bloque, bracitos a los lados y cuatro patitas (estilo pegatina).
// - Gemini/Antigravity: criatura hermana en el mismo lenguaje pixel, en forma
//   de huevo, bandas de azul a violeta, dos patas y un destello pixel de antena.
// - Personas y robots de GitHub Actions: sin cambios.
// Todo el SVG sale de constantes del catálogo, nunca de texto de GitHub.

let gradientes = 0;

const PIEL = "#f1c9a5";

function cuerpo(familia, ag, id) {
  switch (familia) {
    case "claude":
      return `
        <rect class="tronco" x="30" y="54" width="40" height="40" rx="14" fill="#d97757"/>
        <rect x="38" y="62" width="24" height="24" rx="10" fill="#e9a184"/>
        <rect class="cabeza" x="29" y="12" width="42" height="40" rx="16" fill="#f6e7d8"/>
        <circle cx="37" cy="40" r="3" fill="#f0b39a"/><circle cx="63" cy="40" r="3" fill="#f0b39a"/>`;
    case "gemini":
      return `
        <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#4c7dff"/><stop offset="1" stop-color="#a15cff"/></linearGradient></defs>
        <rect class="tronco" x="31" y="54" width="38" height="40" rx="19" fill="url(#${id})"/>
        <line x1="50" y1="13" x2="50" y2="4" stroke="#9fb4ff" stroke-width="2.5"/>
        <circle class="antena" cx="50" cy="4" r="3.5" fill="#7fe7ff"/>
        <circle class="cabeza" cx="50" cy="32" r="20" fill="#e6ecff"/>`;
    case "actions":
      return `
        <rect class="tronco" x="30" y="56" width="40" height="36" rx="6" fill="#7d8aa0"/>
        <rect x="40" y="64" width="20" height="8" rx="2" fill="#5d687c"/>
        <line x1="50" y1="14" x2="50" y2="6" stroke="#aab4c4" stroke-width="2.5"/>
        <circle cx="50" cy="5" r="3" fill="#9be8c5"/>
        <rect class="cabeza" x="30" y="14" width="40" height="36" rx="8" fill="#c9d1dd"/>
        <rect x="35" y="25" width="30" height="13" rx="6" fill="#2b3444"/>`;
    default: {
      const m = ag.monigote || {};
      const pelo = m.pelo === "gorra"
        ? `<path d="M30 26 q20 -20 40 0 z" fill="#2c5d8f"/><rect x="48" y="22" width="26" height="5" rx="2.5" fill="#2c5d8f"/>`
        : `<path d="M31 30 q2 -20 19 -19 q17 -1 19 19 q-6 -9 -19 -9 q-13 0 -19 9z" fill="#3a2a22"/>`;
      return `
        <path class="tronco" d="M30 60 q0 -6 8 -6 h24 q8 0 8 6 v34 h-40z" fill="${m.camiseta || "#2f9e7a"}"/>
        <text x="50" y="82" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffffcc" font-family="system-ui">${m.inicial || ""}</text>
        <circle class="cabeza" cx="50" cy="33" r="19" fill="${PIEL}"/>
        ${pelo}`;
    }
  }
}

function ojos(familia, estado) {
  if (familia === "actions") {
    if (estado === "durmiendo" || estado === "sin-activar") return `<line x1="40" y1="31.5" x2="46" y2="31.5" stroke="#9be8c5" stroke-width="2"/><line x1="54" y1="31.5" x2="60" y2="31.5" stroke="#9be8c5" stroke-width="2"/>`;
    return `<circle class="ojo" cx="43" cy="31.5" r="2.6" fill="#9be8c5"/><circle class="ojo" cx="57" cy="31.5" r="2.6" fill="#9be8c5"/>`;
  }
  const y = familia === "claude" ? 31 : 32;
  if (estado === "durmiendo") return `<path d="M38 ${y} q4 3 8 0 M54 ${y} q4 3 8 0" stroke="#2b2b33" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  if (estado === "sin-activar") return `<path d="M38 ${y} h8 M54 ${y} h8" stroke="#2b2b33" stroke-width="2" stroke-linecap="round"/>`;
  const boca = estado === "error" || estado === "sin-senal"
    ? `<path d="M45 ${y + 11} q5 -3 10 0" stroke="#2b2b33" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<path d="M45 ${y + 9} q5 4 10 0" stroke="#2b2b33" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  return `<circle class="ojo" cx="42" cy="${y}" r="2.8" fill="#2b2b33"/><circle class="ojo" cx="58" cy="${y}" r="2.8" fill="#2b2b33"/>${boca}`;
}

const ACCESORIOS = {
  portapapeles: `<g class="mano-d"><rect x="72" y="70" width="16" height="20" rx="2" fill="#a0764f"/><rect x="74" y="73" width="12" height="15" fill="#fff"/><path d="M76 77 h8 M76 81 h8 M76 85 h5" stroke="#999" stroke-width="1.2"/></g>`,
  casco: `<path d="M27 22 q23 -22 46 0 v4 h-46z" fill="#f2c230"/><rect x="24" y="24" width="52" height="5" rx="2.5" fill="#e0ae1c"/><rect x="47" y="8" width="6" height="14" rx="2" fill="#e0ae1c"/>`,
  lupa: `<g class="mano-d"><circle cx="82" cy="74" r="8" fill="#bfe3ff88" stroke="#5a4a3a" stroke-width="3"/><line x1="77" y1="81" x2="72" y2="90" stroke="#5a4a3a" stroke-width="4" stroke-linecap="round"/></g>`,
  gafas: `<g fill="none" stroke="#2b2b33" stroke-width="2"><rect x="35" y="26" width="13" height="10" rx="3"/><rect x="52" y="26" width="13" height="10" rx="3"/><path d="M48 30 h4"/></g>`,
  batuta: `<line class="mano-d" x1="80" y1="84" x2="94" y2="62" stroke="#3a2a22" stroke-width="2.5" stroke-linecap="round"/><path d="M42 54 l8 4 l8 -4 v8 l-8 -4 l-8 4z" fill="#2b2b33"/>`,
  bombilla: `<g class="bombilla"><circle cx="50" cy="-2" r="7" fill="#ffe27a"/><rect x="47" y="4" width="6" height="4" fill="#bbb"/></g>`,
  monoculo: `<circle cx="58" cy="32" r="6.5" fill="none" stroke="#7fe7ff" stroke-width="2.2"/><path d="M63 37 q4 10 -2 18" stroke="#7fe7ff" stroke-width="1.2" fill="none"/>`,
  engranaje: `<g transform="translate(50 74)"><circle r="7" fill="#d9e1ff"/><circle r="3" fill="#6b5cff"/><g stroke="#d9e1ff" stroke-width="3">${[0, 45, 90, 135].map((a) => `<line x1="0" y1="-10" x2="0" y2="10" transform="rotate(${a})"/>`).join("")}</g></g>`,
  mago: `<path d="M30 18 L50 -14 L70 18 z" fill="#4b2fa0"/><rect x="26" y="15" width="48" height="6" rx="3" fill="#3a2380"/><circle cx="46" cy="4" r="1.6" fill="#ffe27a"/><circle cx="55" cy="-4" r="1.3" fill="#ffe27a"/><g class="mano-d"><line x1="80" y1="84" x2="92" y2="64" stroke="#3a2a22" stroke-width="2.5"/><circle class="varita" cx="92" cy="63" r="2.5" fill="#ffe27a"/></g>`,
  pluma: `<rect x="8" y="72" width="16" height="12" rx="1.5" fill="#7a4fbf"/><path d="M16 72 v12" stroke="#fff8" /><g class="mano-d"><path d="M80 86 q8 -14 14 -24 q-2 12 -12 24z" fill="#fff"/></g>`,
  soldador: `<rect x="31" y="14" width="38" height="7" rx="3.5" fill="#444"/><circle cx="42" cy="17.5" r="4" fill="#8fd3ff"/><circle cx="58" cy="17.5" r="4" fill="#8fd3ff"/><g class="mano-d"><rect x="76" y="76" width="5" height="14" rx="2" fill="#333"/><line x1="78.5" y1="76" x2="86" y2="64" stroke="#bbb" stroke-width="2"/><circle class="punta" cx="86" cy="64" r="1.8" fill="#ff8a3d"/></g>`,
  cartero: `<path d="M30 16 q20 -12 40 0 v4 h-40z" fill="#2f4f7f"/><rect x="26" y="18" width="48" height="4" rx="2" fill="#24406a"/><rect x="58" y="70" width="18" height="14" rx="2" fill="#c08a4a"/><path d="M58 70 l9 7 l9 -7" stroke="#8a5f2e" fill="none"/>`,
  linterna: `<path d="M30 16 q20 -12 40 0 v4 h-40z" fill="#22303f"/><rect x="45" y="11" width="10" height="6" rx="1" fill="#f2c230"/><g class="mano-d"><rect x="74" y="74" width="12" height="7" rx="2" fill="#333"/><path class="haz" d="M86 72 l12 -6 v22 l-12 -6z" fill="#ffe27a55"/></g>`,
  probeta: `<g class="mano-d"><rect x="77" y="62" width="9" height="26" rx="4.5" fill="#ffffff55" stroke="#ddd" stroke-width="1.5"/><rect x="78.5" y="74" width="6" height="12" rx="3" fill="#57d98a"/></g>`,
};

function extra(estado, n) {
  switch (estado) {
    case "durmiendo":
      return `<g class="zzz" font-family="system-ui" font-weight="700" fill="#cfe0ff"><text x="76" y="20" font-size="12">Z</text><text x="86" y="10" font-size="9">z</text></g>`;
    case "esperando":
      return `<g transform="translate(84 14)"><path d="M-6 -9 h12 l-6 9 l6 9 h-12 l6 -9z" fill="#ffd27a" stroke="#7a5a1a" stroke-width="1"/></g>`;
    case "pendientes":
      return `<g transform="translate(83 13)"><rect x="-11" y="-8" width="22" height="16" rx="2" fill="#ffd9e6"/><path d="M-11 -8 l11 9 l11 -9" stroke="#c23c6a" fill="none" stroke-width="1.5"/><circle cx="10" cy="-8" r="6.5" fill="#e5484d"/><text x="10" y="-5" font-size="9" text-anchor="middle" fill="#fff" font-family="system-ui" font-weight="700">${Number(n) || ""}</text></g>`;
    case "pausa":
      return `<g transform="translate(84 13)"><circle r="10" fill="#9aa7bd"/><rect x="-4.5" y="-5" width="3" height="10" fill="#1d2230"/><rect x="1.5" y="-5" width="3" height="10" fill="#1d2230"/></g>`;
    case "sin-senal":
      return `<g transform="translate(84 13)"><circle r="10" fill="#566079"/><text y="4.5" font-size="13" text-anchor="middle" fill="#e6e9f0" font-family="system-ui" font-weight="700">?</text></g>`;
    case "error":
      return `<g transform="translate(84 14)"><path d="M0 -11 l11 20 h-22z" fill="#e5484d"/><text y="6" font-size="12" text-anchor="middle" fill="#fff" font-family="system-ui" font-weight="800">!</text></g>`;
    case "trabajando":
      return `<g class="chispas" stroke="#ffe27a" stroke-width="2" stroke-linecap="round"><path d="M88 54 l6 -4 M90 62 l7 0 M88 70 l6 4"/></g>`;
    default:
      return "";
  }
}

// ======================================================================
// Familias pixel (Claude y Gemini)
// ======================================================================
//
// Rejilla propia: un pixel mide U = 4 unidades del viewBox. El origen de cada
// familia es O = { x, y }: la columna c empieza en x = O.x + 4c y la fila f en
// y = O.y + 4f. Claude: O = (2, -2), eje x = 50 entre las columnas 11 y 12, y
// la fila 27 acaba en y = 110 (pies). Gemini: O = (0, 2), columna 12 centrada
// en x = 50, y la fila 26 acaba en y = 110.
// Nada de transform= en los grupos animados: el CSS gira .brazo-d y .mano-d
// sobre (67, 62), .brazo-i sobre (33, 62) y balancea .cuerpo sobre (50, 110).

const U = 4;
const GROSOR = 1.4; // contorno oscuro alrededor de cada pixel

function rect(O, c, f, w, h, fill, clase = "") {
  return `<rect${clase ? ` class="${clase}"` : ""} x="${O.x + U * c}" y="${O.y + U * f}" width="${U * w}" height="${U * h}" fill="${fill}"/>`;
}

// Convierte un mapa de texto en tramos [c, f, ancho, 1, color].
// Cada carácter de la paleta es un color; el resto, hueco.
function mapa(c0, f0, filas, paleta) {
  const tramos = [];
  filas.forEach((fila, i) => {
    let j = 0;
    while (j < fila.length) {
      const ch = fila[j];
      if (!paleta[ch]) { j++; continue; }
      let k = j;
      while (k < fila.length && fila[k] === ch) k++;
      tramos.push([c0 + j, f0 + i, k - j, 1, paleta[ch]]);
      j = k;
    }
  });
  return tramos;
}

const pintar = (O, tramos) => tramos.map(([c, f, w, h, col]) => rect(O, c, f, w, h, col)).join("");

function borde(O, tramos, color, g = GROSOR) {
  return tramos.map(([c, f, w, h]) =>
    `<rect x="${O.x + U * c - g}" y="${O.y + U * f - g}" width="${U * w + 2 * g}" height="${U * h + 2 * g}" fill="${color}"/>`).join("");
}

// Pieza con su propio contorno (para lo que va en la mano o encima).
const pieza = (O, tramos, contorno) => borde(O, tramos, contorno) + pintar(O, tramos);

// Rects sueltos [c, f, w, h] de un solo color.
const pix = (lista, color) => lista.map(([c, f, w = 1, h = 1]) => [c, f, w, h, color]);

// ---------- forma de cada familia ----------

const CORAL = "#d97757";
const CORAL_CLARO = "#e99a7c";
const CORAL_OSCURO = "#b65a3d";
const BANDAS = ["#4c7dff", "#6175ff", "#766cff", "#8c64ff", "#a15cff"];

const FORMA = {
  claude: {
    O: { x: 2, y: -2 },
    espejo: 23,          // columna k <-> 23 - k
    contorno: "#2a140d",
    sombra: 36,
    // Cuerpo 18 x 12 (x 14..86, y 50..98), con brillo arriba y sombra abajo,
    // y cuatro patitas de 2 x 3 (y 98..110): dos a cada lado y hueco en medio.
    cuerpo: mapa(3, 13, [
      "LLLLLLLLLLLLLLLLLL", "AAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAA",
      "AAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAA",
      "AAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAA", "AAAAAAAAAAAAAAAAAA", "DDDDDDDDDDDDDDDDDD",
      "AA..AA......AA..AA", "AA..AA......AA..AA", "AA..AA......AA..AA",
    ], { A: CORAL, L: CORAL_CLARO, D: CORAL_OSCURO }),
    // Bracitos de 2 x 3 a cada lado (y 70..82); siguen 3 columnas por debajo
    // del cuerpo para que al girar no se despeguen.
    brazoI: pix([[1, 18, 5, 3]], CORAL),
    brazoD: pix([[18, 18, 5, 3]], CORAL),
    ojo: { c: 7, f: 15, color: "#1b1210" },
    bocas: {
      triste: [[11, 19, 2, 1], [10, 20, 1, 1], [13, 20, 1, 1]],
      sonrisa: [[10, 19, 1, 1], [11, 20, 2, 1], [13, 19, 1, 1]],
    },
    gota: [[4, 15, 1, 2]],
  },
  gemini: {
    O: { x: 0, y: 2 },
    espejo: 24,          // columna k <-> 24 - k
    contorno: "#16123a",
    sombra: 26,
    // Huevo 13 x 15 (x 24..76, y 42..102) y dos patas de 2 (y 102..110).
    cuerpo: (() => {
      const filas = [
        "....AAAAA....", "..AAAAAAAAA..", ".AAAAAAAAAAA.",
        "AAAAAAAAAAAAA", "AAAAAAAAAAAAA", "AAAAAAAAAAAAA", "AAAAAAAAAAAAA", "AAAAAAAAAAAAA",
        "AAAAAAAAAAAAA", "AAAAAAAAAAAAA", "AAAAAAAAAAAAA", "AAAAAAAAAAAAA", "AAAAAAAAAAAAA",
        "AAAAAAAAAAAAA", ".AAAAAAAAAAA.",
      ];
      const tramos = filas.flatMap((fila, i) => mapa(6, 10 + i, [fila], { A: BANDAS[Math.floor(i / 3)] }));
      return tramos.concat(mapa(6, 25, ["...AA...AA...", "...AA...AA..."], { A: "#7a48d8" }));
    })(),
    brazoI: pix([[4, 17, 5, 2]], BANDAS[2]),
    brazoD: pix([[16, 17, 5, 2]], BANDAS[2]),
    ojo: { c: 8, f: 14, color: "#f4f7ff" },
    bocas: {
      triste: [[11, 18, 3, 1], [10, 19, 1, 1], [14, 19, 1, 1]],
      sonrisa: [[10, 18, 1, 1], [11, 19, 3, 1], [14, 18, 1, 1]],
    },
    gota: [[7, 12, 1, 2]],
  },
};

// Destello pixel de cuatro puntas (guiño de Gemini), centrado en (c, f).
// Puntas azul claro y centro lavanda: dentro de la gama azul a violeta.
function destello(O, c, f) {
  const t = mapa(c - 3, f - 3, [
    "...B...",
    "...B...",
    "..BCB..",
    "BBCWCBB",
    "..BCB..",
    "...B...",
    "...B...",
  ], { B: "#a9bcff", C: "#d9c4ff", W: "#ffffff" });
  return `<g class="antena">${pieza(O, t, "#16123a")}</g>`;
}

// ---------- caras ----------

// Ojo izquierdo en columnas c..c+1 y filas f..f+2; el derecho es su espejo.
function caraPixel(F, estado, gafasPuestas) {
  const { c, f, color } = F.ojo;
  const M = F.espejo;
  const espejo = (lista) => lista.map(([x, y, w = 1, h = 1]) => [M - x - w + 1, y, w, h]);
  const ambos = (izq) => izq.concat(espejo(izq));
  let ojos;
  let boca = null;
  let extra = "";
  switch (estado) {
    case "durmiendo": // arco cerrado
      ojos = ambos([[c - 1, f + 1], [c, f + 2, 2, 1], [c + 2, f + 1]]);
      break;
    case "sin-activar": // guion
      ojos = ambos([[c, f + 1, 2, 1]]);
      break;
    case "trabajando": // > <
      ojos = ambos([[c - 1, f, 2, 1], [c, f + 1, 2, 1], [c - 1, f + 2, 2, 1]]);
      break;
    case "error": // ojos bajos, cejas tristes largas y boca hacia abajo
      ojos = ambos([[c, f + 1, 2, 2], [c - 1, f - 1, 2, 1], [c + 1, f - 2, 2, 1]]);
      boca = F.bocas.triste;
      break;
    case "sin-senal": // preocupado: cejas inclinadas, boca triste y gota de sudor
      ojos = ambos([[c, f + 1, 2, 2], [c - 1, f - 1, 2, 1], [c + 1, f - 2, 2, 1]]);
      boca = F.bocas.triste;
      extra = pintar(F.O, pix(F.gota, "#9fdcff"));
      break;
    case "esperando":
    case "pendientes": // mira hacia el icono de arriba a la derecha
      ojos = [[c + 1, f - 1, 2, 3], [M - c - 1 + 1, f - 1, 2, 3]];
      break;
    case "al-dia":
      ojos = ambos([[c, f, 2, 3]]);
      boca = F.bocas.sonrisa;
      break;
    default:
      ojos = ambos([[c, f, 2, 3]]);
  }
  if (gafasPuestas) return ""; // las gafas tapan ojos y cejas; la boca no hace falta
  return pintar(F.O, pix(ojos, color)) + (boca ? pintar(F.O, pix(boca, color)) : "") + extra;
}

// ---------- accesorios pixel ----------
// Cada uno devuelve { cabeza, mano, manoI } (mano va en .mano-d, manoI dentro de
// .brazo-i). Las coordenadas son de la rejilla de su familia.

const OSC = "#1d1418";

function gafasSol(O, f0) {
  const t = mapa(4, f0, [
    "KKKKKKKKKKKKKKKK",
    "..KWKK....KWKK..",
    "..KKWK....KKWK..",
    "...KKK....KKK...",
  ], { K: "#111116", W: "#ffffff" });
  return pieza(O, t, "#111116");
}

const ACCESORIOS_PIXEL = {
  // Triaje: portapapeles con hoja y pinza.
  portapapeles: (O) => ({
    mano: pieza(O, mapa(21, 12, [
      ".MMM.",
      "BBMBB",
      "BWWWB",
      "BLLWB",
      "BWWWB",
      "BLLLB",
      "BWWWB",
      "BBBBB",
    ], { B: "#a0764f", W: "#ffffff", L: "#5d6472", M: "#aeb6c0" }), OSC),
  }),
  // Implementador: casco de obra con su linterna. Sin herramienta en la mano,
  // para que no quede cargado.
  casco: (O) => ({
    cabeza: pieza(O, mapa(2, 8, [
      "........DDDD........",
      "......YYYDDYYY......",
      ".....YYYYDDYYYY.....",
      "....YYYYYDDYYYYY....",
      "DDDDDDDDDDDDDDDDDDDD",
    ], { Y: "#f6c935", D: "#c98d0e" }), OSC),
  }),
  // Novedad: lupa redonda con aro claro y mango.
  lupa: (O) => ({
    mano: pieza(O, mapa(21, 8, [
      "..RRR..",
      ".RGGGR.",
      "RGGGWGR",
      "RGGGGGR",
      "RGGGGGR",
      ".RGGGR.",
      "..RRR..",
      ".HH....",
      "HH.....",
      "HH.....",
    ], { R: "#e6e9ef", G: "#8fcaf5", W: "#ffffff", H: "#6b4a30" }), OSC),
  }),
  // Revisor: gafas de sol pixel. Puestas, o subidas a la cabeza cuando la cara
  // tiene que verse (durmiendo, sin activar, error, sin señal).
  gafas: (O, estado) => ({
    cabeza: GAFAS_ARRIBA.has(estado) ? gafasSol(O, 9) : gafasSol(O, 14),
  }),
  // Orquestador: pajarita roja abajo del todo, lejos de la boca, y batuta
  // blanca en diagonal.
  batuta: (O) => ({
    cabeza: pieza(O, mapa(8, 22, ["RR....RR", "RRRKKRRR", "RR....RR"], { R: "#e23b4a", K: "#7a1622" }), "#2a0a10"),
    mano: pieza(O, mapa(21, 9, [
      ".....WW",
      "....WW.",
      "...WW..",
      "..WW...",
      ".WW....",
      "HH.....",
      "HH.....",
      "HH.....",
      "HH.....",
    ], { W: "#ffffff", H: "#3a2a22" }), OSC),
  }),
  // Ideas: bombilla flotando. El contorno y el cristal apagado quedan fuera de
  // .bombilla para que la forma se lea aunque esté apagada (opacity .35).
  bombilla: (O) => {
    const filas = [
      ".YYYY.",
      "YWYYYY",
      "WYYYYY",
      "YYYYYY",
      "YYYYYY",
      ".YYYY.",
      "..OO..",
      ".GGGG.",
      "..gg..",
    ];
    // Apagada: cristal gris crema. Encendida: amarillo encima.
    const apagada = mapa(9, 3, filas, { Y: "#bdb8a6", W: "#e2dfd4", O: "#8f8a7a", G: "#c4c4ce", g: "#8a8a96" });
    const luz = mapa(9, 3, filas, { Y: "#ffe27a", W: "#fffbe6", O: "#f0a830" });
    return { cabeza: borde(O, apagada, OSC) + pintar(O, apagada) + `<g class="bombilla">${pintar(O, luz)}</g>` };
  },
  // Altium: gafas de soldar en la cabeza y soldador con punta caliente.
  soldador: (O) => {
    const filas = [
      "..TT",
      "..SS",
      ".SS.",
      ".SS.",
      "RRR.",
      "RRR.",
      "RRR.",
      "RRR.",
      ".R..",
    ];
    return {
      cabeza: pieza(O, mapa(4, 10, [
        "..KKKK....KKKK..",
        "SSKCCKSSSSKCCKSS",
        "..KKKK....KKKK..",
      ], { K: "#34343c", C: "#c4f2ff", S: "#6b4a3a" }), OSC),
      mano: borde(O, mapa(21, 9, filas, { T: 1, S: 1, R: 1 }), OSC) +
        pintar(O, mapa(21, 9, filas, { S: "#c9ced6", R: "#2f6fb3" })) +
        rect(O, 23, 9, 2, 1, "#ff7a2b", "punta"),
    };
  },

  // ----- Gemini -----
  // Revisor Neon: monóculo dorado con cadena.
  monoculo: (O) => ({
    cabeza: pieza(O, mapa(14, 13, [
      ".GGG.",
      "G..WG",
      "G...G",
      "G...G",
      ".GGG.",
      "....c",
      "....c",
      "...c.",
      "...c.",
    ], { G: "#ffd34d", W: "#ffffff", c: "#e0a92a" }), "#16123a"),
  }),
  // Jefe de sistema: engranaje grande en la mano.
  engranaje: (O) => ({
    mano: pieza(O, mapa(19, 10, [
      "G..G..G",
      ".GGGGG.",
      ".GGoGG.",
      "GGoooGG",
      ".GGoGG.",
      ".GGGGG.",
      "G..G..G",
    ], { G: "#dfe5ff", o: "#3b3470" }), "#16123a"),
  }),
  // Jefe de firmware: sombrero de mago con el destello en la punta y varita.
  mago: (O) => ({
    cabeza: pieza(O, mapa(6, 3, [
      ".......P.....",
      "......PP.....",
      "......PPP....",
      ".....PPPP....",
      ".....PYPPP...",
      "....PPPPPP...",
      "....PPPPYPP..",
      "...GGGGGGGGG.",
      "DDDDDDDDDDDDD",
    ], { P: "#3d2a8c", Y: "#ffe27a", G: "#ffcf4a", D: "#2a1c66" }), "#0f0b2a"),
    mano: `<g class="varita">${pieza(O, mapa(19, 9, [
      "....Y.",
      "...YYY",
      "....Y.",
      "...H..",
      "..H...",
      "..H...",
      ".H....",
    ], { Y: "#ffe27a", H: "#3a2a22" }), "#16123a")}</g>`,
  }),
  // Documentalista: pluma en la mano derecha y libro en la izquierda.
  pluma: (O) => ({
    mano: pieza(O, mapa(19, 8, [
      ".....W",
      "....WW",
      "...WWW",
      "...WWg",
      "..WWg.",
      "..Wg..",
      ".S....",
      ".S....",
      "N.....",
    ], { W: "#ffffff", g: "#c9d2e6", S: "#8a8fa3", N: "#1b1b2a" }), "#16123a"),
    manoI: pieza(O, mapa(0, 15, [
      "VVVVV",
      "VVYVP",
      "VVVVP",
      "VVVVP",
      "VVVVP",
      "VVVVV",
    ], { V: "#2fa37a", Y: "#ffe27a", P: "#f4f1e6" }), "#16123a"),
  }),
};

const GAFAS_ARRIBA = new Set(["durmiendo", "sin-activar", "error", "sin-senal"]);

// ---------- iconos de estado para las familias pixel ----------
// Iguales que extra(), salvo las chispas de trabajar: rayitas de esfuerzo
// naranjas con contorno, arriba a la izquierda (la mano y su accesorio ocupan
// el lado derecho). No son cruces, para no confundirse con el destello.
const RAYITAS = [
  [14, 22, 4, 10], // vertical
  [-4, 42, 10, 4], // horizontal
];

function extraPixel(estado, n) {
  if (estado === "trabajando") {
    const g = 1.4;
    const fondo = RAYITAS.map(([x, y, w, h]) => `<rect x="${x - g}" y="${y - g}" width="${w + 2 * g}" height="${h + 2 * g}" fill="#5a2a00"/>`).join("");
    const luz = RAYITAS.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ff9d2e"/>`).join("");
    return `<g class="chispas" shape-rendering="crispEdges">${fondo}${luz}</g>`;
  }
  return extra(estado, n);
}

function monigotePixel(ag, familia, estado, n) {
  const F = FORMA[familia];
  const { O, contorno } = F;
  const acc = (ACCESORIOS_PIXEL[ag.accesorio] || (() => ({})))(O, estado);
  const gafasPuestas = ag.accesorio === "gafas" && !GAFAS_ARRIBA.has(estado);
  return `<svg class="monigote fam-${familia} est-${estado}" viewBox="0 -16 100 136" role="img" aria-hidden="true" focusable="false">
    <ellipse cx="50" cy="114" rx="${F.sombra}" ry="4" fill="#0006"/>
    <g class="cuerpo" shape-rendering="crispEdges">
      <g class="brazo-i">${borde(O, F.brazoI, contorno)}</g>
      <g class="brazo-d">${borde(O, F.brazoD, contorno)}</g>
      ${borde(O, F.cuerpo, contorno)}
      <g class="brazo-i">${pintar(O, F.brazoI)}${acc.manoI || ""}</g>
      <g class="brazo-d">${pintar(O, F.brazoD)}</g>
      ${pintar(O, F.cuerpo)}
      ${caraPixel(F, estado, gafasPuestas)}
      ${familia === "gemini" && ag.accesorio !== "mago" ? destello(O, 12, 6) : ""}
      ${acc.cabeza || ""}
      ${familia === "gemini" && ag.accesorio === "mago" ? destello(O, 13, 0) : ""}
      ${acc.mano ? `<g class="mano-d">${acc.mano}</g>` : ""}
    </g>
    ${extraPixel(estado, n)}
  </svg>`;
}

export function monigote(ag, estado, n = 0) {
  const id = `g${++gradientes}`;
  const familia = ag.familia;
  if (familia === "claude" || familia === "gemini") return monigotePixel(ag, familia, estado, n);
  const manos = familia === "actions" ? "#9aa6b8" : familia === "gemini" ? "#e6ecff" : familia === "claude" ? "#f6e7d8" : PIEL;
  const brazos = familia === "actions" ? "#7d8aa0" : familia === "gemini" ? "#6f6cff" : familia === "claude" ? "#d97757" : (ag.monigote?.camiseta || "#2f9e7a");
  return `<svg class="monigote fam-${familia} est-${estado}" viewBox="0 -16 100 136" role="img" aria-hidden="true" focusable="false">
    <ellipse cx="50" cy="114" rx="22" ry="4" fill="#0006"/>
    <g class="cuerpo">
      <rect x="37" y="88" width="10" height="22" rx="5" fill="#2d3346"/>
      <rect x="53" y="88" width="10" height="22" rx="5" fill="#2d3346"/>
      <g class="brazo-i"><path d="M33 62 L20 84" stroke="${brazos}" stroke-width="8" stroke-linecap="round"/><circle cx="20" cy="85" r="4.5" fill="${manos}"/></g>
      <g class="brazo-d"><path d="M67 62 L80 84" stroke="${brazos}" stroke-width="8" stroke-linecap="round"/><circle cx="80" cy="85" r="4.5" fill="${manos}"/></g>
      ${cuerpo(familia, ag, id)}
      ${ojos(familia, estado)}
      ${ACCESORIOS[ag.accesorio] || ""}
    </g>
    ${extra(estado, n)}
  </svg>`;
}

export const FAMILIAS = {
  claude: "Claude",
  gemini: "Gemini · Antigravity",
  persona: "Persona",
  actions: "GitHub Actions",
};
