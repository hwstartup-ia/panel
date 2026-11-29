// Dibuja una curva de un hito en SVG, con el código del panel (sección 4).
// Los números ya han pasado validar_curva: todos finitos, y x > 0 con escala log.

const NS = "http://www.w3.org/2000/svg";
const COLORES = ["#57d98a", "#e0b553", "#5c8dff", "#ff7dbb", "#9fe0b8", "#d97757", "#a15cff", "#eef3ea"];

function svg(etiqueta, atributos = {}, ...hijos) {
  const n = document.createElementNS(NS, etiqueta);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, String(v));
  for (const h of hijos) n.append(h);
  return n;
}

// Marcas «bonitas» entre a y b. Se cuentan por índice entero, con tope: un paso
// menor que la precisión del número no puede dejar el bucle sin avanzar.
const TOPE_MARCAS = 12;
export function marcas(a, b, n = 5) {
  if (!(Number.isFinite(a) && Number.isFinite(b))) return [];
  if (a === b) return [a];
  if (a > b) [a, b] = [b, a];
  const paso0 = (b - a) / n;
  if (!(Number.isFinite(paso0) && paso0 > 0)) return [a, b];
  const e = Math.pow(10, Math.floor(Math.log10(paso0)));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * e).find((p) => p >= paso0) || 10 * e;
  if (!(Number.isFinite(paso) && paso > 0) || a + paso === a || b - paso === b) return [a, b];
  // Tolerancia relativa: con a/paso grande, el error de redondeo de la división pasa de 1e-9
  // y se perdería la marca del borde.
  // Tolerancia del orden del redondeo de la división (no más: con q grande, más saltaría una marca entera).
  const qa = a / paso, qb = b / paso;
  const n0 = Math.ceil(qa - Math.max(1e-9, Math.abs(qa) * 16 * Number.EPSILON)), n1 = Math.floor(qb + Math.max(1e-9, Math.abs(qb) * 16 * Number.EPSILON));
  // Por encima de 2^53, k + 1 puede ser igual a k: solo se cuenta con enteros exactos.
  if (!Number.isSafeInteger(n0) || !Number.isSafeInteger(n1) || n1 - n0 + 1 > TOPE_MARCAS || n1 < n0) return [a, b];
  const out = [];
  const margen = paso * 1e-6;
  for (let i = 0; i <= n1 - n0; i++) {
    const v = Number(((n0 + i) * paso).toPrecision(12));
    if (v >= a - margen && v <= b + margen) out.push(v); // toPrecision puede redondear fuera del eje
  }
  return out;
}

export function numeroCorto(v) {
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e6 || a < 1e-3)) {
    const sufijos = [[1e9, " G"], [1e6, " M"], [1e3, " k"], [1, ""], [1e-3, " m"], [1e-6, " µ"], [1e-9, " n"], [1e-12, " p"]];
    const s = sufijos.find(([k]) => a >= k) || sufijos[sufijos.length - 1];
    return `${Number((v / s[0]).toPrecision(4))}${s[1]}`;
  }
  return String(Number(v.toPrecision(4))).replace(".", ",");
}

export function dibujarCurva({ curva, datos }) {
  const W = 640, H = 320, m = { i: 62, d: 16, a: 14, b: 46 };
  const log = curva.escala_x === "log";
  const fx = log ? Math.log10 : (v) => v;
  const xs = datos.x.map(fx);
  const ys = Object.values(datos.series).flat();
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (x0 === x1) { x0 -= 1; x1 += 1; }
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const hueco = (y1 - y0) * 0.06;
  y0 -= hueco; y1 += hueco;
  const px = (v) => m.i + ((v - x0) / (x1 - x0)) * (W - m.i - m.d);
  const py = (v) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.a - m.b);

  const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "curva", role: "img", "aria-label": `${curva.titulo}: ${curva.etiqueta_y} frente a ${curva.etiqueta_x}` });
  g.append(svg("rect", { x: m.i, y: m.a, width: W - m.i - m.d, height: H - m.a - m.b, class: "curva-fondo" }));
  const tx = log
    ? marcas(Math.floor(x0), Math.ceil(x1), Math.min(8, Math.ceil(x1) - Math.floor(x0))).filter((v) => v >= x0 && v <= x1)
    : marcas(x0, x1);
  for (const v of tx) {
    g.append(svg("line", { x1: px(v), x2: px(v), y1: m.a, y2: H - m.b, class: "curva-rejilla" }));
    const t = svg("text", { x: px(v), y: H - m.b + 16, class: "curva-num", "text-anchor": "middle" });
    t.textContent = numeroCorto(log ? Math.pow(10, v) : v);
    g.append(t);
  }
  for (const v of marcas(y0, y1)) {
    g.append(svg("line", { x1: m.i, x2: W - m.d, y1: py(v), y2: py(v), class: "curva-rejilla" }));
    const t = svg("text", { x: m.i - 6, y: py(v) + 4, class: "curva-num", "text-anchor": "end" });
    t.textContent = numeroCorto(v);
    g.append(t);
  }
  const ex = svg("text", { x: (m.i + W - m.d) / 2, y: H - 8, class: "curva-eje", "text-anchor": "middle" });
  ex.textContent = curva.etiqueta_x + (log ? " · escala log" : "");
  const ey = svg("text", { x: 14, y: (m.a + H - m.b) / 2, class: "curva-eje", "text-anchor": "middle", transform: `rotate(-90 14 ${(m.a + H - m.b) / 2})` });
  ey.textContent = curva.etiqueta_y;
  g.append(ex, ey);
  Object.entries(datos.series).forEach(([nombre, valores], k) => {
    const puntos = valores.map((v, i) => `${px(xs[i]).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
    g.append(svg("polyline", { points: puntos, class: "curva-linea", stroke: COLORES[k % COLORES.length] }));
    void nombre;
  });
  return g;
}

export const colorDeSerie = (k) => COLORES[k % COLORES.length];
