import { randomInt } from 'node:crypto';
import { L, A, R, DT, LINHA, bater, velocidade, novosEventos, parado, passo, podeFicar } from '../public/fisica.js';

export const SINUCAS = { bola8: 'Bola 8', bola9: 'Bola 9', brasileira: 'Sinuca brasileira' };
const MARCAS = { 1: [1350, 500], 2: [500, 650], 3: [500, 350], 4: [500, 500], 5: [1000, 500], 6: [1500, 500], 7: [1820, 500] };
const grupo = (id) => (id < 8 ? 'lisas' : id > 8 ? 'listradas' : null);
const misturar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function arrumar(modo) {
  const bola = (id, x, y) => ({ id, x, y, vx: 0, vy: 0 });
  const branca = bola(0, 350, modo === 'brasileira' ? 250 : 500);
  if (modo === 'brasileira') return [branca, ...Object.entries(MARCAS).map(([id, [x, y]]) => bola(+id, x, y))];
  let ids, filas;
  if (modo === 'bola8') {
    ids = misturar([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]);
    ids.splice(4, 0, 8);
    if (grupo(ids[10]) === grupo(ids[14])) {
      const k = ids.findIndex((id, i) => i !== 10 && i !== 14 && id !== 8 && grupo(id) !== grupo(ids[10]));
      [ids[k], ids[14]] = [ids[14], ids[k]];
    }
    filas = [1, 2, 3, 4, 5];
  } else {
    ids = [1, ...misturar([2, 3, 4, 5, 6, 7, 8])];
    ids.splice(4, 0, 9);
    filas = [1, 2, 3, 2, 1];
  }
  const bs = [branca];
  let n = 0;
  filas.forEach((q, f) => { for (let i = 0; i < q; i++) bs.push(bola(ids[n++], 1500 + f * (R * Math.sqrt(3) + 0.6), A / 2 + (i - (q - 1) / 2) * (2 * R + 0.6))); });
  return bs;
}

export class PartidaSinuca {
  constructor(modo, { primeiro = randomInt(2) } = {}) {
    if (!Object.hasOwn(SINUCAS, modo)) throw new Error('Modalidade inválida');
    Object.assign(this, { modo, seq: 1, fase: 'jogar', vez: primeiro, vencedor: null, motivo: null, pontos: [0, 0], grupos: [null, null], saida: true, naMao: 'saida', ultima: null, tacada: null, mortas: [[], []], canaleta: [], atrasos: [0, 0] });
    this.bolas = arrumar(modo);
  }
  tem(id) { return this.bolas.some((b) => b.id === id); }
  restantes(j) { return this.bolas.filter((b) => b.id && grupo(b.id) && grupo(b.id) === this.grupos[j]).length; }

  // Bolas que o jogador j pode acertar primeiro.
  alvos(j) {
    const ids = this.bolas.map((b) => b.id).filter(Boolean);
    if (this.modo !== 'bola8') return ids.length ? [Math.min(...ids)] : [];
    if (this.saida) return ids;
    if (!this.grupos[j]) return ids.filter((id) => id !== 8);
    return this.restantes(j) ? ids.filter((id) => grupo(id) === this.grupos[j]) : [8];
  }

  agir(j, { tipo, angulo, forca, x, y, ex = 0, ey = 0 }) {
    if (this.fase !== 'jogar' || this.vez !== j) throw new Error('Não é a sua vez');
    if (tipo !== 'tacar' || !Number.isFinite(angulo) || Math.abs(angulo) > 10 || !Number.isFinite(forca) || forca < 0.03 || forca > 1 || !Number.isFinite(ex) || !Number.isFinite(ey) || ex * ex + ey * ey > 1.001) throw new Error('Tacada inválida');
    const branca = this.bolas.find((b) => b.id === 0);
    if (this.naMao) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !podeFicar(this.bolas, x, y, this.naMao)) throw new Error('A branca não pode ficar aí');
      branca.x = x; branca.y = y;
    }
    const permitidas = this.alvos(j);
    const v = velocidade(forca), vx = Math.cos(angulo) * v, vy = Math.sin(angulo) * v;
    const bs = this.bolas.map((b) => ({ ...b })), ev = novosEventos();
    bater(bs.find((b) => b.id === 0), { vx, vy, ex, ey });
    let n = 0;
    while (!parado(bs) && n < 12000) { passo(bs, ev); n++; }
    for (const b of bs) { b.vx = b.vy = 0; delete b.ex; delete b.rx; delete b.ry; }
    // Sobra para o taco avançar no começo e a última bola sumir na caçapa.
    this.duracao = n * DT * 1000 + 700;
    this.tacada = { vx, vy, ex, ey, forca, por: j };
    this.resultado = { j, bs, ev, permitidas };
    this.atrasos[j] = 0;
    this.fase = 'tacada';
    this.vez = null;
    this.seq++;
  }

  avancar() {
    if (this.fase !== 'tacada') return;
    const { j, bs, ev, permitidas } = this.resultado;
    this.bolas = bs;
    this.tacada = null;
    this.resultado = null;
    this.julgar(j, ev, permitidas);
    this.saida = false;
    this.seq++;
  }

  repor(id, [x, y]) {
    for (let d = 0; d < L; d += 8) for (const px of [x + d, x - d]) {
      if (podeFicar(this.bolas, px, y) && !this.bolas.some((b) => b.id === 0 && (b.x - px) ** 2 + (b.y - y) ** 2 <= 4 * R * R)) { this.bolas.push({ id, x: px, y, vx: 0, vy: 0 }); return; }
    }
  }
  reporBranca() {
    if (this.tem(0)) return;
    const zona = this.modo === 'brasileira' ? 'saida' : undefined;
    for (let y = 250; ; y = y >= A - 2 * R ? 2 * R : y + 20) for (let x = 350; x > R; x -= 40) if (podeFicar(this.bolas, x, y, zona)) { this.bolas.unshift({ id: 0, x, y, vx: 0, vy: 0 }); return; }
  }

  julgar(j, ev, permitidas) {
    const caidas = ev.caidas.filter(Boolean), branca = ev.caidas.includes(0), brasileira = this.modo === 'brasileira';
    let falta = branca ? 'a branca caiu' : ev.primeira === null ? 'não acertou nenhuma bola' : !permitidas.includes(ev.primeira) ? 'acertou a bola errada' : null;
    if (!falta && !brasileira && !caidas.length && !ev.tabela) falta = 'nenhuma bola tocou a tabela';
    this.ultima = { por: j, falta, caidas };
    if (!falta) this.mortas[j].push(...caidas);
    this.canaleta = [...this.canaleta.filter((id) => !caidas.includes(id)), ...caidas];
    let continua = false;

    if (this.modo === 'bola8') {
      if (caidas.includes(8)) {
        if (this.saida) this.repor(8, MARCAS[6]);
        else return falta || permitidas[0] !== 8 ? this.encerrar(1 - j, 'perdeu8') : this.encerrar(j, 'matou8');
      }
      const outras = caidas.filter((id) => id !== 8);
      if (!falta && outras.length) {
        if (!this.saida && !this.grupos[j]) { this.grupos[j] = grupo(outras[0]); this.grupos[1 - j] = this.grupos[j] === 'lisas' ? 'listradas' : 'lisas'; }
        continua = !this.grupos[j] || outras.some((id) => grupo(id) === this.grupos[j]);
      }
    } else if (this.modo === 'bola9') {
      if (caidas.includes(9)) {
        if (!falta) return this.encerrar(j, 'matou9');
        this.repor(9, MARCAS[6]);
      }
      continua = !falta && caidas.length > 0;
    } else {
      if (falta) this.pontos[1 - j] += 7;
      else for (const id of caidas) this.pontos[j] += id;
      for (const id of [...caidas].sort((a, b) => b - a)) if (falta || !permitidas.includes(id)) this.repor(id, MARCAS[id]);
      continua = !falta && caidas.length > 0;
      if (!this.bolas.some((b) => b.id)) {
        if (this.pontos[0] !== this.pontos[1]) return this.encerrar(this.pontos[0] > this.pontos[1] ? 0 : 1, 'pontos');
        this.repor(7, MARCAS[7]);
      }
    }
    this.passar(j, falta, continua, branca);
  }

  passar(j, falta, continua, branca) {
    this.reporBranca();
    this.naMao = !falta ? null : this.modo !== 'brasileira' ? 'livre' : branca || (this.saida && this.naMao) ? 'saida' : null;
    this.vez = continua ? j : 1 - j;
    this.fase = 'jogar';
  }

  // Acabou o tempo: vale como falta. Na terceira seguida, perde a partida.
  estourar(j) {
    if (this.fase !== 'jogar' || this.vez !== j) return;
    this.ultima = { por: j, falta: 'o tempo acabou', caidas: [] };
    if (++this.atrasos[j] >= 3) return this.encerrar(1 - j, 'tempo');
    if (this.modo === 'brasileira') this.pontos[1 - j] += 7;
    const antes = this.naMao;
    this.passar(j, 'tempo', false, false);
    if (this.saida) this.naMao = 'saida';
    else if (antes && !this.naMao) this.naMao = antes;
    this.seq++;
  }

  encerrar(v, motivo) {
    if (this.fase === 'fim') return;
    this.reporBranca();
    Object.assign(this, { vencedor: v, motivo, fase: 'fim', vez: null, tacada: null });
    this.seq++;
  }

  visao(j) {
    const o = 1 - j, lado = (x) => (x == null ? null : x === j ? 'eu' : 'ele');
    return {
      jogo: 'sinuca', modo: this.modo, seq: this.seq, fase: this.fase, minhaVez: this.vez === j, quemJoga: lado(this.vez),
      pontos: [this.pontos[j], this.pontos[o]], grupos: [this.grupos[j], this.grupos[o]], restantes: [this.restantes(j), this.restantes(o)], mortas: [this.mortas[j], this.mortas[o]],
      canaleta: this.canaleta.filter((id) => !this.tem(id)),
      bolas: this.bolas.map(({ id, x, y }) => ({ id, x, y })), tacada: this.tacada && { ...this.tacada, por: lado(this.tacada.por) }, naMao: this.naMao,
      alvos: this.vez === null ? [] : this.alvos(this.vez), saida: this.saida,
      ultima: this.ultima && { ...this.ultima, por: lado(this.ultima.por) },
      vencedor: lado(this.vencedor), motivo: this.motivo,
    };
  }
}
