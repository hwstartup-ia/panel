// Decorado de la fábrica: SVG propios, todo constantes (nada sale de GitHub).
// Las máquinas de cada nave son decorado quieto: no se mueven nunca. Lo único
// que se enciende sale de un estado real: la baliza de una nave, solo con algún
// agente suyo en "error" (data-error); el equipo de cada componente, solo con
// ese componente "trabajando"; las ondas de la antena, solo durante un pase.
// Sin cifras ni fechas que parezcan datos.

// Cada planta del catálogo es una zona de la fábrica.
export const ZONAS = {
  personas: "Oficina técnica",
  nube: "Sala de servidores",
  pc: "Línea de montaje SMT",
  actions: "Control de calidad",
};

const SVG = (vb, cuerpo) => `<svg viewBox="${vb}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;

const baliza = (x, y) => `
  <g class="baliza"><rect x="${x - 4}" y="${y + 6}" width="8" height="3" fill="#3a3f48"/>
  <path class="baliza-luz" d="M${x - 3.5} ${y + 6} v-4 a3.5 3.5 0 0 1 7 0 v4z" fill="#5a1d22"/></g>`;

// Oficina técnica: mesa con monitor de diseño de PCB, estación de soldadura y lupa.
const OFICINA = SVG("0 0 210 64", `
  <rect x="4" y="56" width="202" height="4" rx="1" fill="#3b2f25"/>
  <rect x="10" y="60" width="4" height="4" fill="#2a211a"/><rect x="196" y="60" width="4" height="4" fill="#2a211a"/>
  <rect x="18" y="8" width="70" height="42" rx="3" fill="#1a1d22" stroke="#4a505a" stroke-width="1.5"/>
  <rect x="22" y="12" width="62" height="34" fill="#0d3b24"/>
  <path d="M26 20 h14 l6 6 h12 M26 38 h10 l8 -8 h20 M60 16 v10 l6 6 h14 M44 42 h26" stroke="#d9a441" stroke-width="1.4" fill="none"/>
  <circle cx="58" cy="26" r="1.8" fill="#f0c060"/><circle cx="64" cy="30" r="1.8" fill="#f0c060"/><circle cx="70" cy="42" r="1.8" fill="#f0c060"/>
  <rect x="30" y="28" width="10" height="7" fill="#15171b" stroke="#e8efe3" stroke-width=".6"/>
  <rect x="50" y="34" width="5" height="3" fill="#cfd5da"/>
  <rect x="47" y="50" width="12" height="6" fill="#2b2f36"/>
  <rect x="104" y="38" width="34" height="18" rx="2" fill="#2b5d9a"/>
  <rect x="108" y="42" width="16" height="8" rx="1" fill="#0c1a2c"/>
  <circle cx="131" cy="46" r="3.2" fill="#e8efe3"/>
  <path d="M140 42 q8 -18 22 -22" stroke="#20252c" stroke-width="2.5" fill="none"/>
  <path d="M138 44 l4 -3" stroke="#555c66" stroke-width="2"/>
  <rect x="158" y="14" width="18" height="5" rx="2" transform="rotate(-25 167 16)" fill="#e0a43a"/>
  <path d="M176 10 l10 -5" stroke="#b8bec6" stroke-width="2"/>
  <path d="M178 56 v-30 l14 -12" stroke="#7a828c" stroke-width="2.5" fill="none"/>
  <circle cx="194" cy="12" r="8" fill="#bfe3ff33" stroke="#8a929c" stroke-width="2.5"/>
  ${baliza(150, 40)}
`);

// Sala de servidores: tres armarios con bandejas y luces de disco.
function armario(x) {
  let bandejas = "";
  for (let i = 0; i < 6; i++) {
    const y = 9 + i * 8;
    bandejas += `<rect x="${x + 4}" y="${y}" width="28" height="6" rx="1" fill="#22262e"/>
      <rect x="${x + 7}" y="${y + 2.5}" width="12" height="1" fill="#3c424d"/>
      <circle class="lr lr${(i + x) % 3}" cx="${x + 24}" cy="${y + 3}" r="1.3" fill="#1f5a3a"/>
      <circle class="lr lr${(i + x + 1) % 3}" cx="${x + 28}" cy="${y + 3}" r="1.3" fill="#1f5a3a"/>`;
  }
  return `<rect x="${x}" y="4" width="36" height="56" rx="2" fill="#15181d" stroke="#454c57" stroke-width="1.5"/>${bandejas}
    <rect x="${x + 4}" y="58" width="6" height="3" fill="#0b0d10"/><rect x="${x + 26}" y="58" width="6" height="3" fill="#0b0d10"/>`;
}
const SERVIDORES = SVG("0 0 190 64", `
  <path d="M4 52 h20 l8 -8 h10 M4 58 h44" stroke="#d9a441" stroke-width="1.4" fill="none" opacity=".7"/>
  ${armario(48)}${armario(92)}${armario(136)}
  <path d="M84 14 q4 4 8 0 M84 30 q4 4 8 0 M128 22 q4 4 8 0" stroke="#d97757" stroke-width="1.5" fill="none"/>
  ${baliza(180, 0)}
`);

// Línea SMT: bobinas, pick-and-place con su cabezal, horno de reflujo con zonas y cinta.
function bobina(cx, cy) {
  return `<circle cx="${cx}" cy="${cy}" r="12" fill="#1c2027" stroke="#8a96a8" stroke-width="1.5"/>
    <circle cx="${cx}" cy="${cy}" r="8.5" fill="none" stroke="#2f343d" stroke-width="4"/>
    <circle cx="${cx}" cy="${cy}" r="3" fill="#cfd5da"/>
    <path d="M${cx} ${cy - 11} v6 M${cx - 9.5} ${cy + 5.5} l5 -3 M${cx + 9.5} ${cy + 5.5} l-5 -3" stroke="#8a96a8" stroke-width="1.2"/>`;
}
const SMT = SVG("0 0 270 64", `
  ${bobina(16, 20)}${bobina(16, 46)}
  <path d="M28 20 h14 M28 46 h14" stroke="#c9b27a" stroke-width="2"/>
  <rect x="40" y="6" width="74" height="50" rx="3" fill="#cfd5dc" stroke="#8a929c" stroke-width="1"/>
  <rect x="46" y="12" width="62" height="36" rx="2" fill="#0f1318"/>
  <rect x="48" y="16" width="58" height="3" fill="#59616c"/>
  <g class="cabezal"><rect x="58" y="14" width="12" height="9" rx="1" fill="#e0a43a"/>
    <rect x="62" y="23" width="4" height="9" fill="#b8bec6"/><rect x="63" y="32" width="2" height="4" fill="#e8efe3"/></g>
  <rect x="50" y="42" width="54" height="5" fill="#0d3b24"/>
  <rect x="58" y="43" width="4" height="3" fill="#15171b"/><rect x="72" y="43" width="6" height="3" fill="#15171b"/>
  <circle cx="104" cy="9" r="1.6" class="lp" fill="#1f5a3a"/>
  <rect x="122" y="18" width="128" height="38" rx="3" fill="#2a2e36" stroke="#4a505a" stroke-width="1"/>
  <rect x="126" y="22" width="120" height="6" rx="1" fill="#16191e"/>
  <g class="zonas">
    <rect x="128" y="30" width="27" height="12" fill="#ffd36b"/>
    <rect x="157" y="30" width="27" height="12" fill="#ffab45"/>
    <rect x="186" y="30" width="27" height="12" fill="#ff7a3a"/>
    <rect x="215" y="30" width="27" height="12" fill="#e5484d"/>
  </g>
  <path d="M141 30 v12 M170 30 v12 M199 30 v12 M228 30 v12" stroke="#16191e" stroke-width="1"/>
  <rect x="128" y="45" width="114" height="2" fill="#16191e"/>
  <rect x="34" y="57" width="230" height="4" rx="2" fill="#1b1e24"/>
  <path class="cinta" d="M36 59 H262" stroke="#5b636e" stroke-width="2" stroke-dasharray="3 5" fill="none"/>
  ${[40, 70, 100, 130, 160, 190, 220, 250].map((x) => `<circle cx="${x}" cy="62" r="2" fill="#3c424d"/>`).join("")}
  ${baliza(262, 2)}
`);

// Control de calidad: inspección óptica (AOI) con cámara y osciloscopio.
const CALIDAD = SVG("0 0 230 64", `
  <rect x="6" y="14" width="74" height="44" rx="3" fill="#cfd5dc" stroke="#8a929c" stroke-width="1"/>
  <rect x="12" y="22" width="62" height="28" rx="2" fill="#0f1318"/>
  <rect x="34" y="4" width="18" height="16" rx="2" fill="#2b2f36"/>
  <circle cx="43" cy="12" r="5" fill="#0b1626" stroke="#6aa8ff" stroke-width="1.5"/>
  <circle class="flash" cx="43" cy="12" r="2" fill="#1d3550"/>
  <path class="haz" d="M38 22 L30 44 H56 L48 22z" fill="#6aa8ff" opacity="0"/>
  <rect x="18" y="44" width="50" height="4" fill="#0d3b24"/>
  <rect x="96" y="10" width="112" height="48" rx="4" fill="#23272e" stroke="#4a505a" stroke-width="1"/>
  <rect x="101" y="15" width="74" height="38" rx="2" fill="#03140b"/>
  <path d="M101 24.5 h74 M101 34 h74 M101 43.5 h74 M119.5 15 v38 M138 15 v38 M156.5 15 v38" stroke="#0f3a22" stroke-width=".8"/>
  <path class="traza-plana" d="M101 34 H175" stroke="#4ff08f" stroke-width="1.6" fill="none"/>
  <path class="traza-onda" d="M101 34 h8 l4 -12 l6 24 l6 -24 l6 24 l6 -24 l6 24 l6 -24 l6 24 l4 -12 h16" stroke="#4ff08f" stroke-width="1.6" fill="none" opacity="0"/>
  ${[0, 1, 2].map((i) => `<circle cx="${186 + (i % 2) * 12}" cy="${22 + i * 10}" r="3.5" fill="#3c424d" stroke="#8a929c" stroke-width="1"/>`).join("")}
  <rect x="182" y="48" width="20" height="4" rx="1" fill="#3c424d"/>
  <path d="M208 46 q14 0 16 12" stroke="#e5c04a" stroke-width="1.6" fill="none"/>
  ${baliza(70, 4)}
`);

export const MAQUINAS = { personas: OFICINA, nube: SERVIDORES, pc: SMT, actions: CALIDAD };

// Tejado: antena de PCB en meandro y blindaje de RF a la izquierda; conector SMA
// con antena de látigo a la derecha. Todo quieto.
export const ANTENA_IZQ = SVG("0 0 150 70", `
  <rect x="4" y="22" width="60" height="44" rx="2" fill="#0a2f1c" stroke="#e8efe3" stroke-width="1" stroke-dasharray="3 3"/>
  <path d="M10 60 V30 h8 v26 h8 V30 h8 v26 h8 V30 h8 v26 h8 V30" stroke="#e0b553" stroke-width="2.4" fill="none" stroke-linejoin="miter"/>
  <text x="34" y="18" font-size="9" fill="#e8efe3" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">ANT1</text>
  <rect x="78" y="26" width="62" height="40" rx="2" fill="#a9b0b8" stroke="#d6dbe0" stroke-width="1"/>
  <rect x="78" y="26" width="62" height="40" rx="2" fill="url(#latas)"/>
  <defs><pattern id="latas" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.1" fill="#6b737c"/></pattern></defs>
  <path d="M78 30 h62" stroke="#ffffff66" stroke-width="1"/>
  <text x="109" y="18" font-size="9" fill="#e8efe3" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">RF1</text>
`);

export const ANTENA_DER = SVG("0 0 150 70", `
  <path class="ondas" d="M96 30 a14 14 0 0 1 0 -20 M90 34 a22 22 0 0 1 0 -28 M110 30 a14 14 0 0 0 0 -20 M116 34 a22 22 0 0 0 0 -28" stroke="#fff2b8" stroke-width="1.6" fill="none"/>
  <rect x="101" y="2" width="4" height="40" rx="2" fill="#1a1c20"/>
  <rect x="100" y="14" width="6" height="2" fill="#3a3f48"/><rect x="100" y="26" width="6" height="2" fill="#3a3f48"/>
  <circle cx="103" cy="3" r="3" fill="#2a2d33"/>
  <rect x="96" y="40" width="14" height="8" fill="#e0b553"/>
  <path d="M94 48 h18 l2 4 l-2 4 h-18 l-2 -4z" fill="#f0c060" stroke="#a57f33" stroke-width="1"/>
  <rect x="96" y="56" width="14" height="10" fill="#d9a441"/>
  <rect x="16" y="34" width="42" height="28" rx="3" fill="#15171b" stroke="#454c57"/>
  <circle cx="22" cy="40" r="1.6" fill="#3a3f48"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${19 + i * 6.4}" y="62" width="3" height="5" fill="#d9a441"/><rect x="${19 + i * 6.4}" y="29" width="3" height="5" fill="#d9a441"/>`).join("")}
  <text x="37" y="51" font-size="7" fill="#9aa2a0" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">RX/TX</text>
  <path d="M58 48 h30" stroke="#e0b553" stroke-width="2"/>
  <text x="37" y="24" font-size="9" fill="#e8efe3" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">RF2</text>
  <text x="126" y="58" font-size="9" fill="#e8efe3" font-family="ui-monospace, Consolas, monospace">J2</text>
`);

// Icono de chip para la cabecera.
export const CHIP_ICONO = SVG("0 0 32 32", `
  <rect x="7" y="7" width="18" height="18" rx="2" fill="#17191d" stroke="#e0b553" stroke-width="1.2"/>
  ${[10, 14.5, 19].map((v) => `<rect x="${v}" y="2" width="2.5" height="5" fill="#e0b553"/><rect x="${v}" y="25" width="2.5" height="5" fill="#e0b553"/><rect x="2" y="${v}" width="5" height="2.5" fill="#e0b553"/><rect x="25" y="${v}" width="5" height="2.5" fill="#e0b553"/>`).join("")}
  <circle cx="11" cy="11" r="1.5" fill="#57d98a"/>
`);

// Pasivos de relleno (resistencias, condensadores, un cristal) con su serigrafía.
// Solo adornan los huecos laterales de las naves con pocos componentes.
const r = (x, y, ref, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})">
  <rect x="-9" y="-4" width="18" height="8" rx="1" fill="#141518"/><rect x="-11" y="-4" width="4" height="8" fill="#c9ced4"/><rect x="7" y="-4" width="4" height="8" fill="#c9ced4"/>
  <text x="0" y="-8" font-size="8" fill="#eef3ea" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">${ref}</text></g>`;
const c = (x, y, ref, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})">
  <rect x="-8" y="-4.5" width="16" height="9" rx="1" fill="#b08a5a"/><rect x="-10" y="-4.5" width="4" height="9" fill="#d5d9de"/><rect x="6" y="-4.5" width="4" height="9" fill="#d5d9de"/>
  <text x="0" y="-8" font-size="8" fill="#eef3ea" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">${ref}</text></g>`;
// n: número base de las referencias, distinto en cada nave para no repetirlas.
export const pasivosIzq = (n) => SVG("0 0 150 96", `
  <path d="M10 70 H40 L52 58 H110 M10 82 H140" stroke="#2a8a55" stroke-width="2" fill="none"/>
  ${r(30, 30, `R${n + 1}`)}${r(70, 30, `R${n + 2}`)}${c(110, 30, `C${n + 1}`)}
  ${c(30, 66, `C${n + 2}`, 90)}
  <g transform="translate(92 74)"><rect x="-18" y="-8" width="36" height="16" rx="8" fill="#c9ced4" stroke="#8a929c"/><rect x="-14" y="-4" width="28" height="8" rx="4" fill="#e8ecef"/>
  <text x="0" y="-12" font-size="8" fill="#eef3ea" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">Y${n / 10}</text></g>
`);
export const pasivosDer = (n) => SVG("0 0 150 96", `
  <path d="M140 70 H110 L98 58 H40 M140 82 H10" stroke="#2a8a55" stroke-width="2" fill="none"/>
  ${c(40, 30, `C${n + 3}`)}${r(80, 30, `R${n + 3}`)}${r(120, 30, `R${n + 4}`)}
  ${r(120, 66, `R${n + 5}`, 90)}
  <g transform="translate(58 72)"><rect x="-16" y="-12" width="32" height="24" rx="2" fill="#17191d" stroke="#454c57"/>
  ${[-8, 0, 8].map((v) => `<rect x="${v - 1.5}" y="-16" width="3" height="4" fill="#d9a441"/><rect x="${v - 1.5}" y="12" width="3" height="4" fill="#d9a441"/>`).join("")}
  <circle cx="-10" cy="-6" r="1.5" fill="#3a3f48"/>
  <text x="0" y="-20" font-size="8" fill="#eef3ea" font-family="ui-monospace, Consolas, monospace" text-anchor="middle">Q${n / 10}</text></g>
`);

// ---------- puestos de la fábrica ----------

// Qué máquina es cada agente (solo presentación; el papel real está en el
// catálogo). Un agente que no esté aquí sale como "Puesto".
export const PUESTOS = {
  raul: { tipo: "Mesa de ingeniería", picto: "mesa" },
  socio: { tipo: "Mesa de ingeniería", picto: "mesa" },
  triaje: { tipo: "Clasificadora", picto: "clasificar" },
  implementador: { tipo: "Pick and place", picto: "pickplace" },
  novedad: { tipo: "Comparador óptico", picto: "lupa" },
  revisor: { tipo: "Inspección AOI", picto: "aoi" },
  orquestador: { tipo: "Control de línea", picto: "control" },
  ideas: { tipo: "Prototipos I+D", picto: "idea" },
  neon: { tipo: "Rayos X", picto: "rayosx" },
  "jefe-sistema": { tipo: "Horno de reflujo", picto: "horno" },
  "jefe-firmware": { tipo: "Grabador de firmware", picto: "grabador" },
  documentalista: { tipo: "Serigrafía", picto: "serigrafia" },
  altium: { tipo: "Diseño de PCB", picto: "cad" },
  "avisar-claude": { tipo: "Despacho", picto: "despacho" },
  "vigilar-main": { tipo: "Vigilancia", picto: "camara" },
  ci: { tipo: "Banco de pruebas", picto: "osciloscopio" },
};
export const puestoDe = (id) => PUESTOS[id] || { tipo: "Puesto", picto: "chip" };

// Pictogramas de serigrafía, 24 x 24, de trazo.
const PICTOS = {
  mesa: `<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4M6 12l3-3 3 2 4-4 2 2"/>`,
  clasificar: `<path d="M3 5h18l-7 7v6l-4 2v-8z"/>`,
  pickplace: `<path d="M3 4h18M8 4v4h8V4M12 8v6"/><path d="M10 14h4l-1 2h-2z"/><rect x="6" y="18" width="12" height="3" rx=".5"/>`,
  lupa: `<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L21 21M7 10h6M10 7v6"/>`,
  aoi: `<rect x="7" y="3" width="10" height="7" rx="1"/><circle cx="12" cy="6.5" r="1.8"/><path d="M9 10l-4 7M15 10l4 7M3 20h18"/>`,
  control: `<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/><path d="M3 20h18"/>`,
  idea: `<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>`,
  rayosx: `<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 8l8 8M16 8l-8 8"/>`,
  horno: `<rect x="2" y="7" width="20" height="10" rx="1.5"/><path d="M7 7v10M12 7v10M17 7v10M2 20h20M5 4c1 1 1 2 0 3M12 4c1 1 1 2 0 3M19 4c1 1 1 2 0 3"/>`,
  grabador: `<rect x="6" y="10" width="12" height="10" rx="1"/><path d="M9 10V8M12 10V8M15 10V8M9 20v2M12 20v2M15 20v2M12 2v5M9.5 4.5L12 7l2.5-2.5"/>`,
  serigrafia: `<path d="M3 6h18v5H3zM6 11v4h12v-4M8 19h8"/><path d="M9 15l-1 4M15 15l1 4"/>`,
  cad: `<path d="M3 18h6l4-4h5"/><circle cx="20" cy="14" r="2"/><path d="M14 3l4 4-8 8H6v-4z"/>`,
  despacho: `<rect x="3" y="9" width="10" height="10" rx="1"/><path d="M13 14h8M17 10l4 4-4 4M6 9V6h10"/>`,
  camara: `<path d="M3 7l12-3 2 6-12 3z"/><path d="M8 12l1 5H4M17 7l4-1v5l-4 1"/>`,
  osciloscopio: `<rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="M5 12c2-6 4-6 5 0s3 6 5 0 3-5 4-3M8 21h8"/>`,
  chip: `<rect x="6" y="6" width="12" height="12" rx="1"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>`,
};
export const picto = (nombre, clase = "picto") => `<svg class="${clase}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PICTOS[nombre] || PICTOS.chip}</svg>`;

// ---------- cubierta de la nave ----------

// Rótulo de matriz de LED de 5 x 7 (solo las letras que hacen falta). Todos los
// LED encendidos van en un único trazado y los apagados en un patrón: pocos nodos.
const LETRAS = {
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  G: [".####", "#....", "#....", "#..##", "#...#", "#...#", ".###."],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};
const TILDE = ["...#.", "..#.."];

function matriz(texto) {
  const letras = [...texto.normalize("NFD")].reduce((acc, ch) => {
    if (ch === "́") acc[acc.length - 1].tilde = true;
    else acc.push({ ch, tilde: false });
    return acc;
  }, []);
  const cols = letras.length * 6 - 1;
  const W = cols + 4;
  const H = 13;
  let d = "";
  letras.forEach(({ ch, tilde }, i) => {
    const filas = (tilde ? TILDE : ["", ""]).concat(LETRAS[ch] || LETRAS[" "]);
    filas.forEach((fila, y) => [...fila].forEach((p, x) => { if (p === "#") d += `M${(2 + i * 6 + x + 0.12).toFixed(2)} ${(y + 0.12).toFixed(2)}h.76v.76h-.76z`; }));
  });
  return SVG(`0 0 ${W} ${H}`, `
    <defs><pattern id="led-apagado" width="1" height="1" patternUnits="userSpaceOnUse"><rect x=".12" y=".12" width=".76" height=".76" fill="#3a2410"/></pattern></defs>
    <rect width="${W}" height="${H}" rx=".6" fill="#120a06"/><rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#1c120b"/>
    <rect x="2" y="2" width="${cols}" height="9" fill="url(#led-apagado)"/>
    <path class="matriz-luz" d="${d}" fill="#ffb428" transform="translate(0 2)"/>
    <rect width="${W}" height=".5" fill="#8a929c"/><rect y="${H - 0.5}" width="${W}" height=".5" fill="#3c424d"/>`);
}
export const ROTULO = matriz("FÁBRICA DE AGENTES");

// Baliza del tejado: solo se enciende si algún agente está en error.
export const BALIZA_TEJADO = SVG("0 0 24 40", `
  <rect x="10" y="18" width="4" height="22" fill="#3a3f48"/>
  <rect x="5" y="16" width="14" height="4" rx="1" fill="#2a2e36"/>
  <path class="baliza-luz" d="M6 16 v-7 a6 6 0 0 1 12 0 v7z" fill="#5a1d22"/>
  <path d="M8 10 a4 4 0 0 1 4 -4" stroke="#ffffff40" stroke-width="1.2" fill="none"/>`);
