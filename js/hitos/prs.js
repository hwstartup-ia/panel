// Qué PR es el de un paso. Lo usan la lectura y el modelo, para que elijan igual.

// El PR de hito de un paso: abierto, no borrador, base main, desde su rama, del mismo repo.
export function prDeHito(prs, datos, repo) {
  return (prs || []).find((p) => p.state === "open" && !p.draft && p.base?.ref === "main" &&
    p.head?.ref === datos.rama && p.head?.repo?.full_name === repo) || null;
}

// El PR de la rama del paso que ya está fusionado en main (sección 7, marca `entro`):
// si el portero fusionó y no llegó a escribir sus marcas, la salida es volver a aprobar.
// La lista de PR no trae `merged_by`: quién fusionó lo mira la pantalla del hito.
export function prFusionadoDe(prs, datos, repo) {
  const l = (prs || []).filter((p) => p.state === "closed" && typeof p.merged_at === "string" && p.merged_at && p.base?.ref === "main" &&
    p.head?.ref === datos.rama && p.head?.repo?.full_name === repo);
  return l.sort((a, b) => (a.merged_at < b.merged_at ? 1 : a.merged_at > b.merged_at ? -1 : 0))[0] || null;
}
