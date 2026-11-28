# Fábrica de agentes

Panel web (PWA) que muestra a los agentes de IA del proyecto como puestos de una fábrica de electrónica, con datos reales de GitHub. Solo mira: no da órdenes.

## Uso

1. Abre la página publicada.
2. Pulsa **Token** y pega un token de GitHub de grano fino, de solo lectura, con acceso al repositorio del proyecto. Los pasos salen en la propia app.
3. El token se guarda solo en tu dispositivo (`localStorage`) y solo se envía a `api.github.com`.

Sin token no se muestra ningún dato. Cada estado lleva su procedencia: observado en GitHub, deducido de sus datos o declarado en la documentación.

## Técnica

HTML, CSS y JavaScript propios, sin dependencias ni CDN. Política de contenido estricta: scripts solo propios y conexiones solo a `api.github.com`. El service worker guarda solo la app, nunca datos de GitHub.

Este repositorio es una copia de la carpeta `panel/` del repositorio del proyecto, sin las herramientas de desarrollo.
