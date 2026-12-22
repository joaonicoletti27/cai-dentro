import { forca } from './truco.js';
// O robô decide usando a mesma visão limitada de um jogador comum.
export function jogadaDoRobo(v) {
  if (v.fechada) return { tipo: 'carta', indice: 0 };
  const f = v.cartas.map((c) => forca(c, v.modo, v.vira));
  const nota = f.reduce((s, x) => s + (x >= 100 ? 4 : x >= 8 ? 2 : x === 7 ? 1 : 0), 0) + (v.rodadas[0] === 'eu' ? 2 : 0);
  if (v.fase === 'decidir') return { tipo: nota >= 3 ? 'aceitar' : 'correr' };
  if (v.fase === 'responder') {
    if (v.aumento && nota >= 8) return { tipo: 'aumentar' };
    return { tipo: nota + Math.random() * 2 >= 3 ? 'aceitar' : 'correr' };
  }
  if (v.aumento && (nota >= 6 || Math.random() < 0.06)) return { tipo: 'aumentar' };
  const ordem = f.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
  if (v.mesa[1]) {
    const alvo = forca(v.mesa[1], v.modo, v.vira);
    return { tipo: 'carta', indice: (ordem.find(([x]) => x > alvo) ?? ordem[0])[1] };
  }
  return { tipo: 'carta', indice: ordem.at(-1)[1] };
}
