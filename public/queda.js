// A bola caindo na caçapa. É só desenho: a física do jogo já decidiu que ela caiu, e nada daqui volta para a partida.
// O caminho inteiro é calculado na hora em que ela entra, então fica igual em qualquer tela.
import { L, A, R } from './fisica.js';
const PASSO = 1 / 600, POR_QUADRO = 5; // guarda uma posição a cada 1/120 s
export const QUADRO = POR_QUADRO * PASSO * 1000; // ms
const FUNDO = 150, GRAVIDADE = 2300, PUXA = 1500; // até onde se vê, queda e quanto a beirada puxa quem chega devagar
const VOLTA = 0.52, ATRITO = 0.2, TETO = 2600; // quanto volta ao bater de frente, quanto a parede segura de raspão e a maior velocidade lá dentro

// Nas mesas com foto o buraco fica mais para fora, no fundo de um corredor de pano entre as tabelas. `vao` é a folga da bola nele.
export function buracoDe(b, foto) {
  const meio = Math.abs(b.x - L / 2) < L / 4, baixo = b.y > A / 2;
  if (foto) return meio ? { x: L / 2, y: baixo ? A + 49 : -49, r: 51, vao: 13 } : { x: b.x > L / 2 ? L + 25 : -25, y: baixo ? A + 25 : -25, r: 59, vao: 17 };
  return meio ? { x: L / 2, y: baixo ? A + 34 : -34, r: 54, vao: 32 } : { x: b.x > L / 2 ? L + 12 : -12, y: baixo ? A + 12 : -12, r: 66, vao: 40 };
}
// Mais fundo, mais longe dos olhos.
export const tamanhoEm = (z) => 1 / (1 + z / 330);

// Devolve os quadros { x, y, z } e as batidas { t (ms), v }.
export function cair(b, c) {
  let x = b.x - c.x, y = b.y - c.y, vx = b.vx || 0, vy = b.vy || 0, z = 0, vz = 0, livre = Infinity;
  const v0 = Math.hypot(vx, vy); if (v0 > TETO) { vx *= TETO / v0; vy *= TETO / v0; }
  // Quem chega torto resvala na boca da caçapa e é desviado para dentro.
  const d0 = Math.hypot(x, y) || 1e-6, ux = x / d0, uy = y / d0;
  if (d0 > c.r) {
    const entra = Math.max(200, 0.6 * Math.hypot(vx, vy), -(vx * ux + vy * uy)), maximo = (entra * c.vao) / Math.sqrt(d0 * d0 - c.vao * c.vao), lado = Math.max(-maximo, Math.min(maximo, vy * ux - vx * uy));
    vx = -entra * ux - lado * uy; vy = -entra * uy + lado * ux;
  }
  const quadros = [{ x: b.x, y: b.y, z: 0 }], batidas = [];
  for (let n = 1; n < 900 && z < FUNDO; n++) {
    let d = Math.hypot(x, y) || 1e-6;
    if (d > c.r * 0.45 && z < R) { vx -= (x / d) * PUXA * PASSO; vy -= (y / d) * PUXA * PASSO; }
    // Só cai quando o meio da bola passa da beirada; no começo ela ainda está tombando.
    if (d < c.r) vz += GRAVIDADE * Math.min(1, 0.3 + (c.r - d) / (c.r * 0.5)) * PASSO;
    x += vx * PASSO; y += vy * PASSO; z += vz * PASSO; d = Math.hypot(x, y) || 1e-6;
    // Parede de couro em volta. Quem ainda está entrando não pode voltar para a mesa.
    const cabe = c.r - R * tamanhoEm(z);
    livre = Math.max(cabe, Math.min(livre, d));
    if (d >= livre && d > cabe - 1e-6) {
      const nx = x / d, ny = y / d, fora = vx * nx + vy * ny;
      x = nx * livre; y = ny * livre;
      if (fora > 0) {
        const tx = vx - fora * nx, ty = vy - fora * ny;
        const s = Math.max(0, 1 - (ATRITO * (1 + VOLTA) * fora) / (Math.hypot(tx, ty) || 1)); // raspando de leve, quase não perde: corre pela parede
        vx = tx * s - fora * VOLTA * nx; vy = ty * s - fora * VOLTA * ny;
        const t = n * PASSO * 1000;
        if (fora > 60 && t - (batidas.at(-1)?.t ?? -99) > 25) { batidas.push({ t, v: fora }); if (batidas.length < 5) vz *= 0.7; } // o encosto segura um pouco a queda
      }
    }
    if (n % POR_QUADRO === 0) quadros.push({ x: x + c.x, y: y + c.y, z });
  }
  return { quadros, batidas, dura: (quadros.length - 1) * QUADRO };
}
