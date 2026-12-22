import { L, A, R, ROLAR, LINHA, CACAPAS, forcaPara, podeFicar } from '../public/fisica.js';
const livre = (bs, x0, y0, x1, y1, fora) => {
  const dx = x1 - x0, dy = y1 - y0, q = dx * dx + dy * dy || 1;
  return bs.every((b) => {
    if (fora.includes(b.id)) return true;
    const t = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.y - y0) * dy) / q));
    return Math.hypot(b.x - x0 - t * dx, b.y - y0 - t * dy) > 2 * R;
  });
};
// Velocidade para rolar uma distância e ainda chegar com sobra. Ao deslizar, a bola perde 2/7 do que tinha.
const impulso = (d, chegada) => Math.sqrt(chegada * chegada + 2 * ROLAR * d) * 1.4;
function melhor(v, x, y) {
  let m = null;
  for (const b of v.bolas) if (v.alvos.includes(b.id)) for (const [cx, cy] of CACAPAS) {
    const d2 = Math.hypot(cx - b.x, cy - b.y), ux = (cx - b.x) / d2, uy = (cy - b.y) / d2;
    if (cx === L / 2 && Math.abs(uy) < 0.5) continue;
    const gx = b.x - ux * 2 * R, gy = b.y - uy * 2 * R, d1 = Math.hypot(gx - x, gy - y) || 1;
    const corte = ((gx - x) * ux + (gy - y) * uy) / d1;
    if (corte < 0.25 || gx < R || gx > L - R || gy < R || gy > A - R || !livre(v.bolas, x, y, gx, gy, [0, b.id]) || !livre(v.bolas, b.x, b.y, cx, cy, [0, b.id])) continue;
    const nota = (corte * corte) / (d1 + 300) / (d2 + 300);
    if (!m || nota > m.nota) m = { nota, x, y, angulo: Math.atan2(gy - y, gx - x), forca: forcaPara(impulso(d1, impulso(d2, 380) / corte) * 1.05) };
  }
  return m;
}
export function tacadaDoRobo(v) {
  let { x, y } = v.bolas.find((b) => b.id === 0), m = null;
  if (v.naMao && !(v.saida && v.modo !== 'brasileira')) {
    for (let i = 0; i < 60; i++) {
      const px = R + Math.random() * ((v.naMao === 'saida' ? LINHA : L - R) - R), py = R + Math.random() * (A - 2 * R);
      if (!podeFicar(v.bolas, px, py, v.naMao)) continue;
      const t = melhor(v, px, py);
      if (t && (!m || t.nota > m.nota)) m = t;
    }
  } else if (!v.saida) m = melhor(v, x, y);
  if (!m) {
    const alvos = v.bolas.filter((b) => v.alvos.includes(b.id)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const b = alvos.find((q) => livre(v.bolas, x, y, q.x, q.y, [0, q.id])) ?? alvos[0];
    m = { x, y, angulo: Math.atan2(b.y - y, b.x - x), forca: v.saida ? 1 : 0.35 + Math.random() * 0.35 };
  }
  return { tipo: 'tacar', x: m.x, y: m.y, angulo: m.angulo + (Math.random() - 0.5) * 0.016, forca: m.forca };
}
