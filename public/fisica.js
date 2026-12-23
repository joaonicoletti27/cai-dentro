// Usado pelo servidor (que decide o resultado) e pela tela (que só anima a mesma tacada).
// Cada bola tem a velocidade (vx, vy) e o giro (rx, ry), medido na mesma unidade: quando os dois são
// iguais ela rola. Enquanto são diferentes ela desliza, e o atrito forte do pano vai igualando os dois.
export const L = 2000, A = 1000, R = 36, DT = 1 / 600, VMAX = 4800, ROLAR = 190, DESLIZAR = 1200, LINHA = 500, BOCA = 68;
export const CACAPAS = [[0, 0], [L / 2, 0], [L, 0], [0, A], [L / 2, A], [L, A]];
const CANTO = 72, FUNDO = 22, TABELA = 0.76, BATIDA = 0.96, CURVA = 1.4;
// Força de 0 a 1. A curva dá mais controle nas tacadas fracas.
const MINIMA = 130;
export const velocidade = (forca) => MINIMA + (VMAX - MINIMA) * forca ** CURVA;
export const forcaPara = (v) => Math.max(0.05, Math.min(1, (Math.max(0, v - MINIMA) / (VMAX - MINIMA)) ** (1 / CURVA)));

// ---------- força da tacada ----------
// Com o taco puxado, a força sobe e desce sozinha. CICLO é o tempo, em ms, para ir da fraca à forte e voltar.
// É o único número a mexer para deixar mais rápido ou mais lento, e vale para todo mundo, em todas as salas.
export const CICLO = 3000, FRACA = 0.05;
export function forcaEm(ms) { const k = (Math.max(0, ms) % CICLO) / CICLO; return FRACA + (1 - FRACA) * (k < 0.5 ? 2 * k : 2 - 2 * k); }
// O começo do movimento decide: mais para trás do que para o lado puxa; o resto só gira a mira.
// Mira: mexendo devagar, o taco gira só uma parte do que o dedo andou (ajuste fino); rápido, acompanha por inteiro.
// Perto da branca, onde um pixel é um ângulo enorme, o ajuste fino é menor ainda. `rapidez` em px por segundo, `longe` em px até a branca.
export const FINA = 0.22;
export function ganhoDaMira(rapidez, longe) { const k = Math.max(0, Math.min(1, (rapidez - 80) / 620)); const fino = FINA * Math.min(1, longe / 180); return fino + (1 - fino) * k * k * (3 - 2 * k); }
export const voltaCurta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const gestoDoTaco = (atras, lado) => (atras > Math.abs(lado) ? 'puxar' : 'girar');

// Efeito: ey é bater em cima (positivo, segue) ou embaixo (negativo, volta); ex abre ou fecha o ângulo na tabela.
const GIRO = 1.5, LATERAL = 0.4;
export function bater(b, { vx, vy, ex, ey }) { Object.assign(b, { vx, vy, ex, rx: vx * ey * GIRO, ry: vy * ey * GIRO }); }
function tabelaComEfeito(b, nx, ny, v) {
  if (!b.ex) return;
  b.vx += -ny * b.ex * LATERAL * v; b.vy += nx * b.ex * LATERAL * v;
  b.ex *= 0.5;
}

export const novosEventos = () => ({ primeira: null, caidas: [], locais: [], tabela: false });
export const parado = (bs) => bs.every((b) => !b.vx && !b.vy && !b.rx && !b.ry);

function caiu(b) {
  if (Math.abs(b.x - L / 2) < BOCA && (b.y < FUNDO || b.y > A - FUNDO)) return true;
  const dx = b.x < L / 2 ? b.x : L - b.x, dy = b.y < A / 2 ? b.y : A - b.y;
  return dx * dx + dy * dy < CANTO * CANTO;
}

function rolar(b) {
  const ux = b.vx - b.rx, uy = b.vy - b.ry, u = Math.sqrt(ux * ux + uy * uy);
  if (u > 1e-6) {
    const k = Math.min(1, (3.5 * DESLIZAR * DT) / u);
    b.vx -= (ux * k * 2) / 7; b.vy -= (uy * k * 2) / 7;
    if (k < 1) { b.rx += (ux * k * 5) / 7; b.ry += (uy * k * 5) / 7; return; }
  } else {
    const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy), f = v > 0 ? Math.max(0, 1 - (ROLAR * DT) / v) : 0;
    b.vx *= f; b.vy *= f;
  }
  b.rx = b.vx; b.ry = b.vy;
}
// Quina da caçapa do meio: a bola resvala nela em vez de pular para a tabela.
function quina(b, px, py) {
  const dx = b.x - px, dy = b.y - py, d2 = dx * dx + dy * dy;
  if (d2 >= R * R || d2 === 0) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny;
  b.x = px + nx * R; b.y = py + ny * R;
  if (v >= 0) return 0;
  b.vx -= (1 + TABELA) * v * nx; b.vy -= (1 + TABELA) * v * ny;
  return -v;
}

export function passo(bs, ev) {
  for (const b of bs) {
    if (b.rx === undefined) b.rx = b.ry = 0;
    if (!b.vx && !b.vy && !b.rx && !b.ry) continue;
    b.x += b.vx * DT; b.y += b.vy * DT;
    rolar(b);
  }
  for (let i = bs.length - 1; i >= 0; i--) if (caiu(bs[i])) { const [b] = bs.splice(i, 1); ev.caidas.push(b.id); ev.locais.push(b); }
  for (let i = 0; i < bs.length; i++) for (let k = i + 1; k < bs.length; k++) {
    const a = bs[i], b = bs[k];
    if (!a.vx && !a.vy && !b.vx && !b.vy) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 >= 4 * R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, sobra = (2 * R - d) / 2;
    a.x -= nx * sobra; a.y -= ny * sobra; b.x += nx * sobra; b.y += ny * sobra;
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel <= 0) continue;
    ev.sons?.push({ tipo: 'bola', v: rel, x: a.x, y: a.y }); // só a tela pede os sons
    const imp = (rel * (1 + BATIDA)) / 2;
    a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
    if (ev.primeira === null && (a.id === 0 || b.id === 0)) ev.primeira = a.id === 0 ? b.id : a.id;
  }
  for (const b of bs) {
    let bateu = 0; // velocidade da batida na tabela
    if (b.x < R) { b.x = R; if (b.vx < 0) { const v = -b.vx; b.vx *= -TABELA; b.rx *= -0.4; tabelaComEfeito(b, -1, 0, v); bateu = v; } }
    if (b.x > L - R) { b.x = L - R; if (b.vx > 0) { const v = b.vx; b.vx *= -TABELA; b.rx *= -0.4; tabelaComEfeito(b, 1, 0, v); bateu = v; } }
    if (Math.abs(b.x - L / 2) >= BOCA) {
      if (b.y < R) { b.y = R; if (b.vy < 0) { const v = -b.vy; b.vy *= -TABELA; b.ry *= -0.4; tabelaComEfeito(b, 0, -1, v); bateu = v; } }
      if (b.y > A - R) { b.y = A - R; if (b.vy > 0) { const v = b.vy; b.vy *= -TABELA; b.ry *= -0.4; tabelaComEfeito(b, 0, 1, v); bateu = v; } }
    }
    else for (const px of [L / 2 - BOCA, L / 2 + BOCA]) for (const py of [0, A]) bateu = quina(b, px, py) || bateu;
    if (bateu) ev.sons?.push({ tipo: 'tabela', v: bateu, x: b.x, y: b.y });
    if (bateu && ev.primeira !== null) ev.tabela = true;
  }
}

export function podeFicar(bs, x, y, zona) {
  return x >= R && x <= (zona === 'saida' ? LINHA : L - R) && y >= R && y <= A - R && !caiu({ x, y }) &&
    bs.every((b) => b.id === 0 || (b.x - x) ** 2 + (b.y - y) ** 2 > 4 * R * R);
}
// Primeira coisa que a branca encontra na direção (dx, dy), para a linha de mira.
export function mirar(bs, x, y, dx, dy) {
  let d = Infinity, bola = null;
  for (const b of bs) {
    if (b.id === 0) continue;
    const px = b.x - x, py = b.y - y, t = px * dx + py * dy, h = 4 * R * R - (px * px + py * py - t * t);
    if (t > 0 && h > 0 && t - Math.sqrt(h) < d) { d = t - Math.sqrt(h); bola = b; }
  }
  const tx = dx > 0 ? (L - R - x) / dx : dx < 0 ? (R - x) / dx : Infinity, ty = dy > 0 ? (A - R - y) / dy : dy < 0 ? (R - y) / dy : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  return t < d ? { d: t, bola: null } : { d: Math.max(0, d), bola };
}
