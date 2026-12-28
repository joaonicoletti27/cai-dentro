import { ELOS } from '../public/avatar.js';
// Valores em centésimos de ficha (25 = 0,25). Nunca use número quebrado para saldo.
export const SALAS = [25, 100, 200, 500, 1000, 2500, 5000, 10000, 20000, 50000, 100000, 200000];
// Uma entrada por sala, na mesma ordem de SALAS. O XP é o do vencedor.
export const NOMES_SALAS = ['Cafezinho', 'Pão na Chapa', 'Caldo de Cana', 'Boteco da Esquina', 'Churrasquinho', 'Pé Quente', 'Casa Cheia', 'Ferradura da Sorte', 'Trovoada', 'Barão', 'Rei do Pedaço', 'Lenda do Salão'];
export const XP_SALAS = [5, 10, 15, 20, 30, 45, 60, 80, 110, 150, 200, 250];
export const XP_DERROTA = 20; // % do XP da sala para quem perde
export const XP_REPETIDA = [100, 70, 45, 25, 10]; // % na 1ª, 2ª, 3ª… partida contra a mesma pessoa no dia; depois disso, zero
export const PREMIOS_RANKING = [10000, 7500, 5000]; // 1º, 2º e 3º de cada ranking, por mês
export const FAIXAS = ['Iniciante', 'Intermediária', 'Alta', 'Lendária']; // três salas em cada
// Taxa da casa, somada à entrada de cada jogador: 7%; a partir de 200 fichas, 6%; a partir de 500, 5%. Nunca menos que 0,03.
export const TAXA_MINIMA = 3, taxaPorcento = (entrada) => (entrada >= 50000 ? 5 : entrada >= 20000 ? 6 : 7);
export const SALDO_INICIAL = 500000;
export const DIA_MS = 86400000;
// O que foi gasto na loja fica fora da recarga grátis por alguns dias; sobra sempre um mínimo para jogar.
export const LOJA_DIAS = 7, RECARGA_MINIMA = 10000;
// Quantos pontos fecham a partida de truco. A mão especial é a de quem está a um ponto disso.
export const PONTOS_DA_PARTIDA = { paulista: 12, mineiro: 11 };
export const TEMPOS = { jogada: 20000, tacada: 40000, rodada: 1500, mao: 3200, queda: 60000, filaQueda: 8000, robo: 1200, duelo: 4500 };

// Nível pelo XP total: 50 XP para o nível 2, mais 100 para o 3, mais 150 para o 4…
export function nivelDe(xp) { const n = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 25)) / 2); return { n, de: 25 * n * (n - 1), ate: 25 * n * (n + 1) }; }
// A borda do avatar, de 1 (bronze) a 7 (challenger), conforme o nível.
export const eloDe = (xp) => { const { n } = nivelDe(xp); return ELOS.filter((e) => e.nivel <= n).length; };
// Nicks que se parecem contam como iguais: "Zé", "ze" e "Z.E" são o mesmo.
export const chaveNick = (nome) => nome.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') || nome;

export const taxa = (entrada) => Math.max(TAXA_MINIMA, Math.ceil((entrada * taxaPorcento(entrada)) / 100));
export const custo = (entrada) => entrada + taxa(entrada);
export const premio = (entrada) => entrada * 2;
export const xpDaPartida = (entrada, venceu, repetidas, tabela = XP_SALAS) => Math.round(((tabela[SALAS.indexOf(entrada)] ?? 0) * (venceu ? 100 : XP_DERROTA) * (XP_REPETIDA[repetidas] ?? 0)) / 10000);

// O dia e o mês do ranking viram à meia-noite de Brasília (UTC-3).
const FUSO = 3 * 3600000;
export const diaDe = (ms) => new Date(ms - FUSO).toISOString().slice(0, 10);
export const mesDe = (ms) => diaDe(ms).slice(0, 7);
export const fimDoMes = (ms) => { const d = new Date(ms - FUSO); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) + FUSO; };
export const jogoDe = (modo) => (modo === 'paulista' || modo === 'mineiro' ? 'truco' : 'sinuca');

// Quantos avatares prontos existem (public/img/av-1.webp em diante).
export const AVATARES = 6;
