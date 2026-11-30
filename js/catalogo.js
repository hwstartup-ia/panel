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
  { id: "personas", nombre: "Personas", nota: "Aprueban, dejan entrar, guardan en Altium y fabrican" },
  { id: "nube", nombre: "Claude en la nube", nota: "Tareas programadas de Claude" },
  { id: "pc", nombre: "En los PC", nota: "Vigilantes cada 2 minutos" },
  { id: "actions", nombre: "GitHub Actions", nota: "Automatismos del repositorio" },
];

// Estado de las tareas en claude.ai, según el orquestador el 29/11/2026 (no se ve desde GitHub).
const TAREAS = { fuente: "estado comunicado por el orquestador", fecha: "2026-11-29" };
const SIN_CREAR = { estado: "sin-activar", ...TAREAS, texto: "Sin crear todavía." };
const CREADA_API = { estado: "creada", ...TAREAS, texto: "Creada, con disparador API; el horario que tiene es de relleno." };
const CREADA_DIARIA = { estado: "creada", ...TAREAS, texto: "Creada, diaria." };

export const AGENTES = [
  // ---------- personas ----------
  {
    id: "raul", planta: "personas", familia: "persona", nombre: "Raül",
    login: "senisius", monigote: { pelo: "corto", camiseta: "#2f9e7a", inicial: "R" },
    papel: "Persona. Aprueba los cambios de Arnau y de sus tareas, guarda en Altium.",
    donde: "Móvil y PC",
  },
  {
    id: "socio", planta: "personas", familia: "persona", nombre: "Arnau",
    login: "MadMasMas", monigote: { pelo: "gorra", camiseta: "#3b82c4", inicial: "A" },
    papel: "Persona. Aprueba los cambios de las tareas de Raül y de su PC.",
    donde: "Su PC",
  },

  // ---------- Claude en la nube ----------
  {
    id: "triaje", planta: "nube", familia: "claude", nombre: "Triaje",
    accesorio: "portapapeles", modelo: "Haiku", cuenta: "Raül",
    papel: "Clasifica cada encargo nuevo: área, aviso «te necesito» y un comentario.",
    disparo: "Al abrirse un encargo", donde: "Nube de Claude",
    activacion: SIN_CREAR,
    rastro: "Comenta y marca encargos con la cuenta de Raül, sin firma propia: hoy no se puede distinguir de Raül.",
  },
  {
    id: "implementador", planta: "nube", familia: "claude", nombre: "Implementador",
    accesorio: "casco", modelo: "Opus, high", cuenta: "Raül",
    papel: "Trabaja cada paso de una idea aprobada y lo entrega como hito.",
    disparo: "El portero, al abrir un paso o al pedir cambios", donde: "Nube de Claude",
    activacion: CREADA_API,
    rastro: "Trabajos hito/<idea>-<etapa> y sus entregas.",
  },
  {
    id: "novedad", planta: "nube", familia: "claude", nombre: "Novedad",
    accesorio: "lupa", modelo: "Opus, high", cuenta: "Raül",
    papel: "Busca si una idea ya existe y lo comenta en el encargo.",
    disparo: "El portero, una vez por cada texto de idea", donde: "Nube de Claude",
    activacion: CREADA_API,
    rastro: "Comentarios que empiezan por «## Búsqueda de parecidos».",
  },
  {
    id: "revisor", planta: "nube", familia: "claude", nombre: "Revisor",
    accesorio: "gafas", modelo: "Sonnet, high", cuenta: "Arnau",
    papel: "Comenta los cambios de claude/, agy/ y salidas/. No aprueba.",
    disparo: "Al abrirse un cambio", donde: "Nube de Claude (cuenta de Arnau)",
    activacion: SIN_CREAR,
    rastro: "Comenta con la cuenta de Arnau, sin marca propia: hoy no se puede distinguir de Arnau.",
  },
  {
    id: "orquestador", planta: "nube", familia: "claude", nombre: "Orquestador",
    accesorio: "batuta", modelo: "Opus, high", cuenta: "Raül",
    papel: "Pasada nocturna: estado, pendientes de cada persona y avisos «te necesito».",
    disparo: "Cada día (tarea programada en claude.ai)", donde: "Nube de Claude",
    activacion: CREADA_DIARIA,
    rastro: "claude/estado.",
  },
  {
    id: "ideas", planta: "nube", familia: "claude", nombre: "Ideas",
    accesorio: "bombilla", modelo: "Opus, high", cuenta: "Raül",
    papel: "Propone hasta 3 ideas de producto cuando se le pide.",
    disparo: "El portero, con «Que proponga el inventor» (el semanal está sin poner)", donde: "Nube de Claude",
    activacion: CREADA_API,
    rastro: "Los encargos de idea que abre, hasta tres por petición al inventor.",
  },

  // ---------- en los PC ----------
  {
    id: "neon", planta: "pc", familia: "gemini", nombre: "Revisor Neon",
    accesorio: "monoculo", modelo: "Neon high (xhigh con rf o sim/)", cuenta: "Raül",
    vigilante: "revision-neon", pc: "senisius",
    papel: "Segunda opinión en los cambios de claude/ y salidas/, o en lo marcado neon.",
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
    papel: "Trabajador de Antigravity: encargos de Antigravity y sistema. Escribe en docs/.",
    disparo: "Marca antigravity + sistema, cada 2 minutos", donde: "PC de Raül",
    activacion: {
      estado: "sin-activar", fuente: "docs/trabajador-antigravity.md", fecha: "2026-11-27",
      texto: "Escrito y con tests; sin probar con agy y sin activar.",
    },
    rastro: "Trabajos agy/<número>-<tema> y cambios titulados «[jefe-sistema] …».",
  },
  {
    id: "jefe-firmware", planta: "pc", familia: "gemini", nombre: "Jefe de firmware",
    accesorio: "mago", modelo: "Neon high", cuenta: "Arnau",
    vigilante: "trabajador-agy", area: "fw", pc: "MadMasMas",
    papel: "Trabajador de Antigravity: encargos de Antigravity y firmware. Escribe en fw/.",
    disparo: "Marca antigravity + fw, cada 2 minutos", donde: "PC de Arnau",
    activacion: {
      estado: "sin-activar", fuente: "docs/trabajador-antigravity.md", fecha: "2026-11-27",
      texto: "Escrito y con tests; sin probar con agy y sin activar.",
    },
    rastro: "Trabajos agy/<número>-<tema> y cambios titulados «[jefe-firmware] …».",
  },
  {
    id: "documentalista", planta: "pc", familia: "gemini", nombre: "Documentalista",
    accesorio: "pluma", modelo: "Hydrogen medium", cuenta: "Raül",
    vigilante: "trabajador-agy", area: "docs", pc: "senisius",
    papel: "Trabajador de Antigravity: encargos de Antigravity y documentación. Escribe en docs/ y README.md.",
    disparo: "Marca antigravity + docs, cada 2 minutos", donde: "PC de Raül",
    activacion: {
      estado: "sin-activar", fuente: "docs/trabajador-antigravity.md", fecha: "2026-11-27",
      texto: "Escrito y con tests; sin probar con agy y sin activar.",
    },
    rastro: "Trabajos agy/<número>-<tema> y cambios titulados «[documentalista] …».",
  },
  {
    id: "altium", planta: "pc", familia: "claude", nombre: "Altium",
    accesorio: "soldador", modelo: "Sonnet, medium", cuenta: "La de cada PC",
    vigilante: "vigilante-altium",
    papel: "Trabaja en Altium con encargos de Altium cuando Altium está cerrado. Nunca guarda.",
    disparo: "Marca eda asignada a la persona del PC, cada 2 minutos", donde: "PC de cada persona",
    activacion: {
      estado: "sin-activar", fuente: "docs/vigilante-altium.md", fecha: "2026-11-27",
      texto: "Construido, sin probar con Altium y sin activar.",
    },
    rastro: "Comentarios «## Trabajo en Altium, sin guardar» y avisos «te necesito».",
  },

  // ---------- GitHub Actions ----------
  {
    id: "vigilar-main", planta: "actions", familia: "actions", nombre: "Vigilar main",
    accesorio: "linterna", flujo: "Vigilar main", login: "github-actions[bot]",
    papel: "Abre un aviso «te necesito» si main cambia sin pasar por un cambio aprobado.",
    disparo: "Cada subida a main", donde: "GitHub Actions",
    activacion: { estado: "activo", fuente: "docs/SETUP.md (fase 1)", fecha: "2026-11-27", texto: "Ejecutado en GitHub." },
    rastro: "Ejecuciones de «Vigilar main» y avisos «Cambios en main fuera de las normas».",
  },
  {
    id: "ci", planta: "actions", familia: "actions", nombre: "CI",
    accesorio: "probeta", flujo: "CI",
    papel: "Tests de los scripts, simulaciones y firmware en cada cambio.",
    disparo: "Cada cambio", donde: "GitHub Actions",
    activacion: { estado: "activo", fuente: "docs/SETUP.md (fase 4)", fecha: "2026-11-27", texto: "En verde en el cambio 3." },
    rastro: "Ejecuciones de «CI».",
  },
];

export const POR_ID = Object.fromEntries(AGENTES.map((a) => [a.id, a]));

// Etiqueta que lanza trabajo -> agente que lo recoge.
export const ETIQUETA_A_AGENTE = {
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
