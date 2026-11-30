# Fábrica de agentes

Panel web (PWA) que muestra a los agentes de IA del proyecto como puestos de una fábrica de electrónica, con datos reales de GitHub. Tiene dos partes:

- **La fábrica**, que solo mira: qué hace cada agente y qué hay pendiente.
- **El modo con hitos**, desde el que las personas del proyecto deciden: aprobar o pedir cambios en una idea o en un paso, descartar una idea, crear una idea, pedir ideas al inventor, parar todo y reanudar.

## Uso

1. Abre la página publicada.
2. Pulsa **Llave** y pega una llave de GitHub de grano fino con acceso solo al repositorio del proyecto. Los pasos salen en la propia app.
3. La llave necesita **Actions**, **Contents** y **Pull requests** en solo lectura. Con **Issues** en solo lectura, el panel solo mira: los botones de decidir se ven igual, pero GitHub rechaza la escritura y el panel lo dice. Con **Issues** en lectura y escritura, además deja decidir: quien tenga esa llave puede decidir en tu nombre.
4. La llave se guarda solo en tu dispositivo (`localStorage`) y solo se envía a `api.github.com`. No la pegues en un chat ni en un encargo.

Sin llave no se muestra ningún dato de GitHub. Cada estado lleva su procedencia: observado en GitHub, deducido de sus datos o declarado en la documentación.

## Técnica

HTML, CSS y JavaScript propios, sin dependencias ni CDN. Política de contenido estricta: scripts solo propios y conexiones solo al propio sitio y a `api.github.com`. El service worker guarda solo la app, nunca datos de GitHub.

Este repositorio es una copia de la carpeta `panel/` del repositorio del proyecto, sin las herramientas de desarrollo ni los tests. No se edita aquí: cada versión entra con un PR que aprueba la otra persona.
