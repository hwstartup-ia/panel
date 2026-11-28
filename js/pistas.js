// Pulso de señal por una pista de cobre entre dos componentes de la placa.
// Solo lo llama app.js cuando llega un pase real nuevo (volarSobre).
// Dibuja una pista en ángulos de 45° (como un enrutado de PCB), la enciende y
// hace viajar un pulso de luz de origen a destino. Después se borra sola.

const NS = "http://www.w3.org/2000/svg";
const DURACION = 1300;

function nodo(etiqueta, atributos) {
  const n = document.createElementNS(NS, etiqueta);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, String(v));
  return n;
}

// Puntos de la ruta, de patilla a patilla. Sale por el lateral del origen al
// pasillo de al lado, baja (o sube) al canal entre filas, busca un carril
// vertical que no pise ningún componente, llega al canal de encima de la fila
// de destino y entra por el lateral del destino.
//   a, b: rectángulos de origen y destino; obstaculos: los de todos los
//   componentes; ancho: el de la placa (sus márgenes siempre están libres).
export function ruta(a, b, obstaculos = [], ancho = 0) {
  const PATILLA = 8; // las patillas sobresalen 8 px del cuerpo
  const PASILLO = 12; // distancia del cuerpo al centro del pasillo
  const cx1 = a.left + a.width / 2;
  const cx2 = b.left + b.width / 2;
  const derecha = cx2 >= cx1 - 1;
  const y1 = a.top + a.height * 0.36;
  const y2 = b.top + b.height * 0.36;
  const sale = derecha ? a.left + a.width + PATILLA : a.left - PATILLA;
  const gx1 = derecha ? a.left + a.width + PASILLO : a.left - PASILLO;
  const iguales = Math.abs(cx2 - cx1) < 1;
  const entraPorIzq = derecha && !iguales;
  const entra = entraPorIzq ? b.left - PATILLA : b.left + b.width + PATILLA;
  const gx2 = entraPorIzq ? b.left - PASILLO : b.left + b.width + PASILLO;
  const canal = b.top - 25; // por encima de la serigrafía de la fila de destino
  const mismaFila = Math.abs(a.top - b.top) < 4;
  let p;
  if (mismaFila && entraPorIzq && b.left - (a.left + a.width) < 70) {
    p = [[sale, y1], [entra, y2]]; // vecinos: pista recta
  } else if (mismaFila) {
    p = [[sale, y1], [gx1, y1], [gx1, canal], [gx2, canal], [gx2, y2], [entra, y2]];
  } else {
    const baja = b.top > a.top;
    const salida = baja ? a.top + a.height + 14 : a.top - 25; // canal junto a la fila de origen
    const ya = Math.min(salida, canal);
    const yb = Math.max(salida, canal);
    const libre = (x) => obstaculos.every((o) => o.bottom < ya || o.top > yb || x < o.left - PATILLA - 2 || x > o.left + o.width + PATILLA + 2);
    const candidatos = [gx1, gx2, ...obstaculos.flatMap((o) => [o.left - PASILLO, o.left + o.width + PASILLO])];
    if (ancho) candidatos.push(8, ancho - 8);
    const objetivo = (gx1 + gx2) / 2;
    const coste = (x) => Math.abs(x - objetivo) + Math.abs(x - gx1) * 0.5;
    const dentro = (x) => !ancho || (x >= 7 && x <= ancho - 7); // que la pista no quede pegada al canto
    const carril = candidatos.filter((x) => dentro(x) && libre(x)).sort((m, n) => coste(m) - coste(n))[0] ?? gx1;
    p = [[sale, y1], [gx1, y1], [gx1, salida], [carril, salida], [carril, canal], [gx2, canal], [gx2, y2], [entra, y2]];
  }
  return p.filter((q, i) => i === 0 || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.5);
}

// Convierte la ruta en un trazado con esquinas achaflanadas a 45°.
export function trazado(p, chaflan = 9) {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1];
    const [x, y] = p[i];
    const [x2, y2] = p[i + 1];
    const l1 = Math.hypot(x - x0, y - y0);
    const l2 = Math.hypot(x2 - x, y2 - y);
    const c = Math.min(chaflan, l1 / 2, l2 / 2);
    const ax = x - ((x - x0) / l1) * c, ay = y - ((y - y0) / l1) * c;
    const bx = x + ((x2 - x) / l2) * c, by = y + ((y2 - y) / l2) * c;
    d += ` L${ax.toFixed(1)} ${ay.toFixed(1)} L${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const u = p[p.length - 1];
  return d + ` L${u[0].toFixed(1)} ${u[1].toFixed(1)}`;
}

export function pulsoPorPista(placa, origen, destino) {
  const base = placa.getBoundingClientRect();
  const rel = (r) => ({ left: r.left - base.left, top: r.top - base.top, width: r.width, height: r.height, bottom: r.bottom - base.top });
  // Obstáculos: los componentes y las cabeceras de cada nave, con su máquina.
  const obstaculos = [...placa.querySelectorAll(".casa, .bloque-cab")].map((c) => rel(c.getBoundingClientRect()));
  const puntos = ruta(rel(origen.getBoundingClientRect()), rel(destino.getBoundingClientRect()), obstaculos, base.width);
  const d = trazado(puntos);

  const svg = nodo("svg", { class: "pista-pase", width: base.width, height: base.height, viewBox: `0 0 ${base.width} ${base.height}`, "aria-hidden": "true" });
  const cobre = nodo("path", { class: "pista-cobre", d });
  const brillo = nodo("path", { class: "pista-luz pista-brillo", d });
  const luz = nodo("path", { class: "pista-luz", d });
  const [ini, fin] = [puntos[0], puntos[puntos.length - 1]];
  const pad1 = nodo("circle", { class: "pista-pad", cx: ini[0], cy: ini[1], r: 4.5 });
  const pad2 = nodo("circle", { class: "pista-pad", cx: fin[0], cy: fin[1], r: 4.5 });
  const pulso = nodo("g", { class: "pista-pulso" });
  pulso.append(nodo("circle", { r: 9, class: "pista-halo" }), nodo("circle", { r: 4 }));
  const mov = nodo("animateMotion", { dur: `${DURACION}ms`, fill: "freeze", begin: "indefinite", path: d, calcMode: "spline", keyTimes: "0;1", keySplines: ".45 0 .3 1" });
  pulso.append(mov);
  svg.append(cobre, brillo, luz, pad1, pad2, pulso);
  placa.append(svg);

  const largo = luz.getTotalLength();
  luz.style.setProperty("--largo", `${largo}`);
  for (const n of [cobre, brillo]) n.style.setProperty("--largo", `${largo}`);
  if (typeof mov.beginElement === "function") mov.beginElement();
  svg.classList.add("activa");
  setTimeout(() => svg.classList.add("apagando"), DURACION + 150);
  setTimeout(() => svg.remove(), DURACION + 900);
}
