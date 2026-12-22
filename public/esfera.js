// Bolas desenhadas como esferas: cada uma guarda sua orientação, e número e listra giram junto.
import { R } from './fisica.js';
const T = 48, CIRC = 0.5; // resolução do número e tamanho do círculo branco
const numeros = new Map();
function numero(id) {
  if (!numeros.has(id)) {
    const c = document.createElement('canvas'); c.width = c.height = T;
    const q = c.getContext('2d', { willReadFrequently: true });
    q.font = `800 ${id > 9 ? 31 : 37}px "Segoe UI",Arial`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(id, T / 2, T / 2 + 2);
    const d = q.getImageData(0, 0, T, T).data;
    numeros.set(id, Uint8Array.from({ length: T * T }, (_, i) => d[i * 4 + 3]));
  }
  return numeros.get(id);
}
// Luz e contorno só dependem do tamanho, então ficam prontos.
const formas = new Map();
function forma(d) {
  if (!formas.has(d)) {
    if (formas.size > 6) formas.clear();
    const ps = [], r = d / 2;
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
      const nx = (x + 0.5 - r) / r, ny = (y + 0.5 - r) / r, q = nx * nx + ny * ny, borda = (1 - Math.sqrt(q)) * r + 0.5;
      if (borda <= 0) continue;
      const nz = Math.sqrt(Math.max(0, 1 - q)), luz = -0.42 * nx - 0.5 * ny + 0.76 * nz;
      ps.push({ i: (y * d + x) * 4, nx, ny, nz, luz: 0.4 + 0.66 * Math.max(0, luz), brilho: 200 * Math.max(0, luz) ** 42, a: Math.min(1, borda) * 255 });
    }
    formas.set(d, ps);
  }
  return formas.get(d);
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const CREME = [251, 247, 236], LARANJA = [226, 82, 0];

// m leva da bola para a mesa. Em pé na tela, a mesa está girada, e o número começa virado para quem olha.
export const criarEsfera = (vertical) => ({ m: vertical ? [0, -1, 0, 1, 0, 0, 0, 0, 1] : [1, 0, 0, 0, 1, 0, 0, 0, 1], cv: null, chave: '' });
export function rolarEsfera(e, dx, dy) {
  const d = Math.sqrt(dx * dx + dy * dy);
  if (!d) return;
  const ux = -dy / d, uy = dx / d, c = Math.cos(d / R), s = Math.sin(d / R), m = e.m;
  for (let k = 0; k < 9; k += 3) {
    const x = m[k], y = m[k + 1], z = m[k + 2], p = (ux * x + uy * y) * (1 - c);
    m[k] = x * c + uy * z * s + ux * p; m[k + 1] = y * c - ux * z * s + uy * p; m[k + 2] = z * c + (ux * y - uy * x) * s;
  }
  e.chave = '';
}
export function pintarEsfera(g, e, id, { cor, lista }, x, y, escala, vertical) {
  const d = Math.max(6, Math.round(2 * R * escala)), chave = `${d}${vertical}${id}`;
  if (e.chave !== chave) {
    e.chave = chave;
    if (e.cv?.width !== d) { e.cv = document.createElement('canvas'); e.cv.width = e.cv.height = d; e.img = e.cv.getContext('2d').createImageData(d, d); }
    const px = e.img.data, m = e.m, base = rgb(cor), num = id ? numero(id) : null;
    for (const p of forma(d)) {
      const nx = vertical ? p.ny : p.nx, ny = vertical ? -p.nx : p.ny, nz = p.nz;
      const a = m[0] * nx + m[1] * ny + m[2] * nz, b = m[3] * nx + m[4] * ny + m[5] * nz, c = m[6] * nx + m[7] * ny + m[8] * nz;
      let f = lista && Math.abs(b) > 0.56 ? CREME : base;
      if (!id) { if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) > 0.982) f = LARANJA; } // pintas, para ver o giro da branca
      else if (a * a + b * b < CIRC * CIRC) {
        const t = num[(((b / CIRC + 1) / 2) * T | 0) * T + (((c > 0 ? a : -a) / CIRC + 1) / 2 * T | 0)] / 255;
        f = [CREME[0] * (1 - t) + 23 * t, CREME[1] * (1 - t) + 18 * t, CREME[2] * (1 - t) + 15 * t];
      }
      px[p.i] = f[0] * p.luz + p.brilho; px[p.i + 1] = f[1] * p.luz + p.brilho; px[p.i + 2] = f[2] * p.luz + p.brilho; px[p.i + 3] = p.a;
    }
    e.cv.getContext('2d').putImageData(e.img, 0, 0);
  }
  g.save(); g.translate(x, y); if (vertical) g.rotate(-Math.PI / 2);
  g.drawImage(e.cv, -R, -R, 2 * R, 2 * R); g.restore();
}
