// Órdenes futuras ("mandar"). NO están activas: hoy el panel solo mira y el
// token que se pide es de solo lectura.
//
// Cuando las personas lo aprueben, cada orden será una llamada a GitHub que
// ya entienden los scripts y las tareas, sin servicios nuevos:
//
//   pausar-trabajador   crear issue con la etiqueta pausa      (scripts/trabajador_agy.py)
//   reanudar-trabajador cerrar esa issue
//   pausar-altium       crear issue con la etiqueta pausa-eda  (scripts/vigilante_altium.py)
//   reanudar-altium     cerrar esa issue
//   encargo-claude      crear issue con la plantilla claude.yml
//   encargo-agy         crear issue con antigravity + sistema|fw|docs
//   pedir-neon          poner la etiqueta neon en un PR
//
// Las etiquetas que lanzan trabajo en un PC solo las pone una persona
// (AGENTS.md): estas órdenes las daría la persona desde su propio token, con
// permiso de escritura, y pidiendo confirmación en pantalla.

export const ACCIONES = {
  "pausar-trabajador": { texto: "Pausar el trabajador de Antigravity", llamada: "POST repos/{repo}/issues (labels: pausa)" },
  "reanudar-trabajador": { texto: "Reanudar el trabajador de Antigravity", llamada: "PATCH repos/{repo}/issues/{n} (state: closed)" },
  "pausar-altium": { texto: "Pausar Altium", llamada: "POST repos/{repo}/issues (labels: pausa-eda)" },
  "reanudar-altium": { texto: "Reanudar Altium", llamada: "PATCH repos/{repo}/issues/{n} (state: closed)" },
  "encargo-claude": { texto: "Encargo para Claude", llamada: "POST repos/{repo}/issues (labels: claude)" },
  "encargo-agy": { texto: "Encargo para Antigravity", llamada: "POST repos/{repo}/issues (labels: antigravity + área)" },
  "pedir-neon": { texto: "Pedir revisión Neon", llamada: "POST repos/{repo}/issues/{n}/labels (neon)" },
};

export function ejecutar() {
  throw new Error("Solo mirar: las órdenes aún no están activadas.");
}
