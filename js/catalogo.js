// Catálogo de agentes del proyecto. Sale de AGENTS.md, CLAUDE.md, docs/tareas/,
// docs/trabajador-antigravity.md, docs/vigilante-altium.md,
// docs/revision-antigravity.md y los scripts de scripts/ (27/11/2026).
//
// "activacion" es lo DECLARADO por las personas en esos documentos. La app lo
// usa solo cuando no hay ninguna señal observada en GitHub, y siempre lo
// marca como "declarado" con su fuente y fecha.

export const REPO = "hwstartup-ia/hardware";

export const PERSONAS = {
  senisius: { nombre: "Raül", agente: "raul" },
  MadMasMas: { nombre: "Arnau", agente: "socio" },
};

// Plantas del edificio, de arriba abajo.
export const PLANTAS = [
  { id: "personas", nombre: "Personas", nota: "Aprueban, fusionan, guardan en Altium y fabrican" },
  { id: "nube", nombre: "Claude en la nube", nota: "Tareas programadas de Claude" },
  { id: "pc", nombre: "En los PC", nota: "Vigilantes cada 2 minutos" },
  { id: "actions", nombre: "GitHub Actions", nota: "Workflows del repo" },
];

const DECLARADO_TAREAS = {
  fuente: "docs/tareas/README.md",
  fecha: "2026-11-27",
  texto: "Ninguna tarea en la nube está creada todavía.",
};

export const AGENTES = [
  // ---------- personas ----------
  {
    id: "raul", planta: "personas", familia: "persona", nombre: "Raül",
    login: "senisius", monigote: { pelo: "corto", camiseta: "#2f9e7a", inicial: "R" },
    papel: "Persona. Aprueba los PR de Arnau y de sus tareas, guarda en Altium.",
    donde: "Móvil y PC",
  },
  {
    id: "socio", planta: "personas", familia: "persona", nombre: "Arnau",
    login: "MadMasMas", monigote: { pelo: "gorra", camiseta: "#3b82c4", inicial: "A" },
    papel: "Persona. Aprueba los PR de las tareas de Raül y de su PC.",
    donde: "Su PC",
  },

  // ---------- Claude en la nube ----------
  {
    id: "triaje", planta: "nube", familia: "claude", nombre: "Triaje",
    accesorio: "portapapeles", modelo: "Haiku", cuenta: "Raül",
    papel: "Clasifica cada issue nueva: área, te-necesito y un comentario.",
    disparo: "Al abrirse una issue", donde: "Nube de Claude",
    activacion: { estado: "sin-activar", ...DECLARADO_TAREAS },
    rastro: "Comenta y etiqueta con la cuenta de Raül, sin marca propia: hoy no se puede distinguir de Raül.",
  },
  {
    id: "implementador", planta: "nube", familia: "claude", nombre: "Implementador",
    accesorio: "casco", modelo: "Opus, high", cuenta: "Raül",
    papel: "Convierte una issue con la etiqueta claude en un PR.",
    disparo: "Etiqueta claude (vía el workflow Avisar a Claude)", donde: "Nube de Claude",
    activacion: { estado: "sin-activar", ...DECLARADO_TAREAS },
    rastro: "Ramas claude/<número>-<tema> y sus PR.",
  },
  {
    id: "novedad", planta: "nube", familia: "claude", nombre: "Novedad",
    accesorio: "lupa", modelo: "Opus, high", cuenta: "Raül",
    papel: "Busca si una idea ya existe y lo comenta en la issue.",
    disparo: "Etiqueta idea (vía el workflow Avisar a Claude)", donde: "Nube de Claude",
    activacion: { estado: "sin-activar", ...DECLARADO_TAREAS },
    rastro: "Comentarios que empiezan por «## Búsqueda de parecidos».",
  },
  {
    id: "revisor", planta: "nube", familia: "claude", nombre: "Revisor",
    accesorio: "gafas", modelo: "Sonnet, high", cuenta: "Arnau",
    papel: "Comenta los PR de claude/, agy/ y salidas/. No aprueba.",
    disparo: "Al abrirse un PR", donde: "Nube de Claude (cuenta de Arnau)",
    activacion: { estado: "sin-activar", ...DECLARADO_TAREAS },
    rastro: "Comenta con la cuenta de Arnau, sin marca propia: hoy no se puede distinguir de Arnau.",
  },
  {
    id: "orquestador", planta: "nube", familia: "claude", nombre: "Orquestador",
    accesorio: "batuta", modelo: "Opus, high", cuenta: "Raül",
    papel: "Pasada nocturna: estado, pendientes de cada persona e issues te-necesito.",
    disparo: "Cada día a las 03:07 (Madrid)", donde: "Nube de Claude",
    activacion: { estado: "sin-activar", ...DECLARADO_TAREAS },
    rastro: "La rama claude/estado y su PR.",
  },
  {
    id: "ideas", planta: "nube", familia: "claude", nombre: "Ideas",
    accesorio: "bombilla", modelo: "Opus, high", cuenta: "Raül",
    papel: "Propone hasta 3 ideas de producto cada lunes.",
    disparo: "Lunes a las 08:07 (Madrid)", donde: "Nube de Claude",
    activacion: { estado: "sin-activar", ...DECLARADO_TAREAS },
    rastro: "La rama claude/ideas-<fecha> y su PR.",
  },

  // ---------- en los PC ----------
  {
    id: "neon", planta: "pc", familia: "gemini", nombre: "Revisor Neon",
    accesorio: "monoculo", modelo: "Neon high (xhigh con rf o sim/)", cuenta: "Raül",
    vigilante: "revision-neon", pc: "senisius",
    papel: "Segunda opinión en los PR de claude/ y salidas/, o con la etiqueta neon.",
    disparo: "Mira GitHub cada 2 minutos", donde: "PC de Raül",
    activacion: {
      estado: "activo", fuente: "docs/SETUP.md (fase 7)", fecha: "2026-11-27",
      texto: "La tarea «Revision Neon» corre cada 2 minutos en el PC de Raül.",
    },
    rastro: "Comentarios con la marca <!-- revision-neon:<commit> -->.",
  },
  {
    id: "jefe-sistema", planta: "pc", familia: "gemini", nombre: "Jefe de sistema",
    accesorio: "engranaje", modelo: "Neon high", cuenta: "Raül",
    vigilante: "trabajador-agy", area: "sistema", pc: "senisius",
    papel: "Trabajador de Antigravity: issues antigravity + sistema. Escribe en docs/.",
    disparo: "Etiqueta antigravity + sistema, cada 2 minutos", donde: "PC de Raül",
    activacion: {
      estado: "sin-activar", fuente: "docs/trabajador-antigravity.md", fecha: "2026-11-27",
      texto: "Escrito y con tests; sin probar con agy y sin activar.",
    },
    rastro: "Ramas agy/<número>-<tema> y PR titulados «[jefe-sistema] …».",
  },
  {
    id: "jefe-firmware", planta: "pc", familia: "gemini", nombre: "Jefe de firmware",
    accesorio: "mago", modelo: "Neon high", cuenta: "Arnau",
    vigilante: "trabajador-agy", area: "fw", pc: "MadMasMas",
    papel: "Trabajador de Antigravity: issues antigravity + fw. Escribe en fw/.",
    disparo: "Etiqueta antigravity + fw, cada 2 minutos", donde: "PC de Arnau",
    activacion: {
      estado: "sin-activar", fuente: "docs/trabajador-antigravity.md", fecha: "2026-11-27",
      texto: "Escrito y con tests; sin probar con agy y sin activar.",
    },
    rastro: "Ramas agy/<número>-<tema> y PR titulados «[jefe-firmware] …».",
  },
  {
    id: "documentalista", planta: "pc", familia: "gemini", nombre: "Documentalista",
    accesorio: "pluma", modelo: "Hydrogen medium", cuenta: "Raül",
    vigilante: "trabajador-agy", area: "docs", pc: "senisius",
    papel: "Trabajador de Antigravity: issues antigravity + docs. Escribe en docs/ y README.md.",
    disparo: "Etiqueta antigravity + docs, cada 2 minutos", donde: "PC de Raül",
    activacion: {
      estado: "sin-activar", fuente: "docs/trabajador-antigravity.md", fecha: "2026-11-27",
      texto: "Escrito y con tests; sin probar con agy y sin activar.",
    },
    rastro: "Ramas agy/<número>-<tema> y PR titulados «[documentalista] …».",
  },
  {
    id: "altium", planta: "pc", familia: "claude", nombre: "Altium",
    accesorio: "soldador", modelo: "Sonnet, medium", cuenta: "La de cada PC",
    vigilante: "vigilante-altium",
    papel: "Trabaja en Altium con issues eda cuando Altium está cerrado. Nunca guarda.",
    disparo: "Etiqueta eda asignada a la persona del PC, cada 2 minutos", donde: "PC de cada persona",
    activacion: {
      estado: "sin-activar", fuente: "docs/vigilante-altium.md", fecha: "2026-11-27",
      texto: "Construido, sin probar con Altium y sin activar.",
    },
    rastro: "Comentarios «## Trabajo en Altium, sin guardar» y la etiqueta te-necesito.",
  },

  // ---------- GitHub Actions ----------
  {
    id: "avisar-claude", planta: "actions", familia: "actions", nombre: "Avisar a Claude",
    accesorio: "cartero", flujo: "Avisar a Claude",
    papel: "Lanza implementador o novedad al poner claude o idea.",
    disparo: "Etiqueta claude o idea", donde: "GitHub Actions",
    activacion: {
      estado: "sin-activar", fuente: "docs/SETUP.md (fase 6)", fecha: "2026-11-27",
      texto: "Workflow escrito, sin probar y sin secretos.",
    },
    rastro: "Ejecuciones del workflow «Avisar a Claude».",
  },
  {
    id: "vigilar-main", planta: "actions", familia: "actions", nombre: "Vigilar main",
    accesorio: "linterna", flujo: "Vigilar main", login: "github-actions[bot]",
    papel: "Abre una issue te-necesito si main cambia sin PR o sin aprobación.",
    disparo: "Cada subida a main", donde: "GitHub Actions",
    activacion: { estado: "activo", fuente: "docs/SETUP.md (fase 1)", fecha: "2026-11-27", texto: "Ejecutado en GitHub." },
    rastro: "Ejecuciones de «Vigilar main» e issues «Cambios en main fuera de las normas».",
  },
  {
    id: "ci", planta: "actions", familia: "actions", nombre: "CI",
    accesorio: "probeta", flujo: "CI",
    papel: "Tests de los scripts, simulaciones y firmware en cada PR.",
    disparo: "Cada PR", donde: "GitHub Actions",
    activacion: { estado: "activo", fuente: "docs/SETUP.md (fase 4)", fecha: "2026-11-27", texto: "En verde en el PR 3." },
    rastro: "Ejecuciones del workflow «CI».",
  },
];

export const POR_ID = Object.fromEntries(AGENTES.map((a) => [a.id, a]));

// Etiqueta que lanza trabajo -> agente que lo recoge.
export const ETIQUETA_A_AGENTE = {
  claude: "implementador",
  idea: "novedad",
  eda: "altium",
  neon: "neon",
};

export const AREA_A_AGENTE = { sistema: "jefe-sistema", fw: "jefe-firmware", docs: "documentalista" };

export const NOMBRES_ESTADO = {
  trabajando: "Trabajando",
  esperando: "Esperando",
  pendientes: "Le esperan",
  durmiendo: "Durmiendo",
  "al-dia": "Al día",
  pausa: "En pausa",
  "sin-activar": "Sin activar",
  "sin-senal": "Sin señal",
  error: "Con error",
};

export const PROCEDENCIA = {
  observado: "Observado en GitHub",
  deducido: "Deducido de datos de GitHub",
  declarado: "Declarado en la documentación",
};
