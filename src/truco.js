import { randomInt } from 'node:crypto';
import { PONTOS_DA_PARTIDA } from './config.js';

export const FORCA = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
const NAIPES = ['ouros', 'espadas', 'copas', 'paus']; // do mais fraco ao mais forte
const FIXAS = ['7ouros', 'Aespadas', '7copas', '4paus'];
const NOMES = [null, 'Truco', 'Seis', 'Nove', 'Doze'];
export const MODOS = {
  paulista: { valores: [1, 3, 6, 9, 12], fechada: true },
  mineiro: { valores: [2, 4, 8, 10, 12], fechada: false },
};

export function embaralhar() {
  const b = FORCA.flatMap((v) => NAIPES.map((n) => ({ v, n })));
  for (let i = b.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export function forca(carta, modo, vira) {
  if (modo === 'mineiro') {
    const i = FIXAS.indexOf(carta.v + carta.n);
    if (i >= 0) return 100 + i;
  } else if (carta.v === FORCA[(FORCA.indexOf(vira.v) + 1) % FORCA.length]) {
    return 100 + NAIPES.indexOf(carta.n);
  }
  return FORCA.indexOf(carta.v);
}

// rodadas: 0 ou 1 = vencedor, -1 = empate. undefined = mão continua; -1 = ninguém pontua.
export function vencedorDaMao(r) {
  if (r.length < 2) return undefined;
  if (r[0] === -1) {
    const v = r.find((x) => x !== -1);
    return v ?? (r.length === 3 ? -1 : undefined);
  }
  if (r[1] === -1 || r[1] === r[0]) return r[0];
  if (r.length < 3) return undefined;
  return r[2] === -1 ? r[0] : r[2];
}

export class Partida {
  constructor(modo, { baralho = embaralhar, primeiro = randomInt(2) } = {}) {
    if (!Object.hasOwn(MODOS, modo)) throw new Error('Modalidade inválida');
    this.modo = modo;
    this.regra = MODOS[modo];
    this.meta = PONTOS_DA_PARTIDA[modo];
    this.baralho = baralho;
    this.primeiro = primeiro;
    this.pontos = [0, 0];
    this.seq = 0;
    this.vencedor = null;
    this.mao = 0;
    this.novaMao();
  }

  novaMao() {
    this.mao++;
    const b = this.baralho();
    this.maos = [b.slice(0, 3), b.slice(3, 6)];
    this.vira = this.modo === 'paulista' ? b[6] : null;
    this.mesa = [null, null];
    this.rodadas = [];
    this.nivel = 0;
    this.pedido = null;
    this.ultimoPedido = null;
    this.resumo = null;
    this.lider = this.primeiro;
    this.vez = this.lider;
    const quase = this.pontos.map((p) => p === this.meta - 1);
    this.especial = quase[0] || quase[1];
    this.fechada = quase[0] && quase[1] && this.regra.fechada;
    this.fase = 'jogar';
    if (quase[0] !== quase[1]) {
      this.fase = 'decidir';
      this.vez = quase[0] ? 0 : 1;
    }
    this.seq++;
  }

  get valor() { return this.regra.valores[this.nivel]; }
  get nomeAumento() { return NOMES[(this.pedido?.nivel ?? this.nivel) + 1] ?? null; }

  podeAumentar(j) {
    if (this.especial || this.vez !== j) return false;
    if (this.fase === 'responder') return this.pedido.nivel < 4;
    return this.fase === 'jogar' && this.nivel < 4 && this.ultimoPedido !== j;
  }

  agir(j, acao) {
    if (this.vez !== j || !['jogar', 'responder', 'decidir'].includes(this.fase)) throw new Error('Não é a sua vez');
    const { tipo } = acao;
    if (tipo === 'aumentar') {
      if (!this.podeAumentar(j)) throw new Error('Você não pode aumentar agora');
      if (this.fase === 'responder') this.nivel = this.pedido.nivel;
      else this.retorno = j;
      this.pedido = { por: j, nivel: this.nivel + 1 };
      this.ultimoPedido = j;
      this.fase = 'responder';
      this.vez = 1 - j;
    } else if (tipo === 'aceitar' && this.fase === 'responder') {
      this.nivel = this.pedido.nivel;
      this.pedido = null;
      this.fase = 'jogar';
      this.vez = this.retorno;
    } else if (tipo === 'aceitar' && this.fase === 'decidir') {
      this.nivel = 1;
      this.fase = 'jogar';
      this.vez = this.lider;
    } else if (tipo === 'correr') {
      this.fimDaMao(1 - j, 'correu');
    } else if (tipo === 'carta' && this.fase === 'jogar') {
      const i = acao.indice;
      if (!Number.isInteger(i) || i < 0 || i >= this.maos[j].length) throw new Error('Carta inválida');
      this.mesa[j] = this.maos[j].splice(i, 1)[0];
      if (this.mesa[1 - j]) this.fimDaRodada();
      else this.vez = 1 - j;
    } else throw new Error('Jogada inválida');
    this.seq++;
  }

  fimDaRodada() {
    const [a, b] = this.mesa.map((c) => forca(c, this.modo, this.vira));
    const v = a === b ? -1 : a > b ? 0 : 1;
    this.rodadas.push(v);
    if (v !== -1) this.lider = v;
    this.fase = 'rodada';
    this.vez = null;
  }

  fimDaMao(v, motivo) {
    const valor = v === -1 ? 0 : this.valor;
    if (v !== -1) this.pontos[v] += valor;
    this.resumo = { vencedor: v, valor, motivo };
    this.pedido = null;
    this.vez = null;
    this.fase = 'mao';
    if (v !== -1 && this.pontos[v] >= this.meta) this.encerrar(v, 'pontos');
  }

  avancar() {
    if (this.fase === 'rodada') {
      const v = vencedorDaMao(this.rodadas);
      if (v !== undefined) this.fimDaMao(v, 'cartas');
      else {
        this.mesa = [null, null];
        this.vez = this.lider;
        this.fase = 'jogar';
      }
      this.seq++;
    } else if (this.fase === 'mao') {
      this.primeiro = 1 - this.primeiro;
      this.novaMao();
    }
  }

  encerrar(v, motivo) {
    if (this.fase === 'fim') return;
    this.vencedor = v;
    this.motivo = motivo;
    this.fase = 'fim';
    this.vez = null;
    this.pedido = null;
    this.seq++;
  }

  // Só o que o jogador j pode saber. As cartas do outro nunca saem daqui.
  visao(j) {
    const o = 1 - j;
    const lado = (x) => (x === -1 || x == null ? x : x === j ? 'eu' : 'ele');
    return {
      modo: this.modo, meta: this.meta, seq: this.seq, mao: this.mao, fase: this.fase, minhaVez: this.vez === j,
      pontos: [this.pontos[j], this.pontos[o]],
      cartas: this.maos[j].map((c) => (this.fechada ? null : c)),
      cartasDele: this.maos[o].length,
      vira: this.vira, mesa: [this.mesa[j], this.mesa[o]],
      rodadas: this.rodadas.map(lado), valor: this.valor,
      especial: this.especial, fechada: this.fechada,
      aumento: this.podeAumentar(j) ? this.nomeAumento : null,
      valorAumento: this.podeAumentar(j) ? this.regra.valores[(this.pedido?.nivel ?? this.nivel) + 1] : null,
      pedido: this.pedido && {
        por: lado(this.pedido.por), nome: NOMES[this.pedido.nivel],
        valor: this.regra.valores[this.pedido.nivel],
      },
      valorEspecial: this.regra.valores[1],
      resumo: this.resumo && { ...this.resumo, vencedor: lado(this.resumo.vencedor) },
      vencedor: lado(this.vencedor), motivo: this.motivo ?? null,
    };
  }
}
