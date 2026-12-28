import { saidaDeAudio } from './som.js';
// Trilha das partidas, tocada nota por nota aqui mesmo: nenhum arquivo, nenhuma licença, e nunca repete igual.
// Teclado macio, baixo leve e uma melodia rara, bem devagar, para ficar no fundo.
const BATIDA = 60 / 66;
export const COMPASSO = 4 * BATIDA;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// Cada acorde: baixo e as notas do teclado, em números de tecla. Vizinhos dividem notas, então a troca é suave.
const ACORDES = [[38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [36, [52, 55, 59, 62]], [45, [52, 55, 60, 64]], [41, [52, 55, 57, 60]], [40, [50, 55, 59, 62]], [38, [53, 57, 60, 64]], [36, [52, 55, 57, 62]]];
const ESCALA = [64, 67, 69, 72, 74, 76, 79];
// As notas do compasso n. `azar` devolve de 0 a 1; `onde` guarda em que ponto da escala a melodia parou.
export function compasso(n, azar, onde = { i: 3 }) {
  const [baixo, teclas] = ACORDES[n % ACORDES.length], notas = [], vale = (t) => t * BATIDA + azar() * 0.018;
  teclas.forEach((k, i) => notas.push({ tipo: 'tecla', t: vale(0) + i * 0.028, f: hz(k), dura: 3.4, vol: 0.1 + azar() * 0.015 }));
  if (azar() < 0.6) teclas.slice(1).forEach((k, i) => notas.push({ tipo: 'tecla', t: vale(2.5) + i * 0.02, f: hz(k), dura: 2, vol: 0.05 + azar() * 0.012 }));
  notas.push({ tipo: 'baixo', t: vale(0), f: hz(baixo + (baixo < 38 ? 12 : 0)), dura: 2.4, vol: 0.17 });
  if (azar() < 0.5) notas.push({ tipo: 'baixo', t: vale(3), f: hz(baixo + (baixo < 38 ? 12 : 0) + (azar() < 0.5 ? 7 : 0)), dura: 1.1, vol: 0.1 });
  // A melodia respira: quatro compassos com, quatro quase sem.
  const chance = n % 8 < 4 ? 0.42 : 0.12;
  for (const t of [0.5, 1, 1.5, 2, 3, 3.5]) if (azar() < chance) {
    onde.i = Math.max(0, Math.min(ESCALA.length - 1, onde.i + Math.round((azar() - 0.5) * 3)));
    notas.push({ tipo: 'melodia', t: vale(t), f: hz(ESCALA[onde.i]), dura: 1.6, vol: 0.045 + azar() * 0.02 });
  }
  return notas;
}
// Monta o caminho do som em qualquer contexto de áudio, ao vivo ou gravado para teste.
export function montar(c, destino) {
  const entrada = c.createGain(), filtro = c.createBiquadFilter(), seco = c.createGain(), sala = c.createConvolver(), molhado = c.createGain();
  filtro.type = 'lowpass'; filtro.frequency.value = 2100; filtro.Q.value = 0.2; seco.gain.value = 0.8; molhado.gain.value = 0.5;
  const eco = c.createBuffer(2, Math.round(c.sampleRate * 1.9), c.sampleRate);
  for (const lado of [0, 1]) { const d = eco.getChannelData(lado); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
  sala.buffer = eco; entrada.connect(filtro); filtro.connect(seco); seco.connect(destino); filtro.connect(sala); sala.connect(molhado); molhado.connect(destino);
  return entrada;
}
const TIMBRE = { tecla: [[1, 1, 1], [2, 0.16, 0.5], [3, 0.05, 0.25]], baixo: [[1, 1, 1], [2, 0.12, 0.4]], melodia: [[1, 1, 1], [2.003, 0.22, 0.6]] };
export function tocarNota(c, entrada, n, t) {
  for (const [m, v, some] of TIMBRE[n.tipo]) {
    const o = c.createOscillator(), g = c.createGain(), fim = t + n.dura * some;
    o.frequency.value = n.f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(n.vol * v, t + (n.tipo === 'baixo' ? 0.03 : 0.014)); g.gain.exponentialRampToValueAtTime(0.0001, fim);
    o.connect(g); g.connect(entrada); o.onended = () => g.disconnect(); o.start(t); o.stop(fim + 0.02);
  }
}

const guardado = globalThis.localStorage?.getItem('caidentro:volume-musica') ?? null, ouvintes = [], onde = { i: 3 };
let volume = guardado !== null && +guardado > 0 && +guardado <= 100 ? +guardado : 40, ligada = globalThis.localStorage?.getItem('caidentro:musica') !== '0';
let jogando = false, relogio = 0, saida = null, entrada = null, proximo = 0, n = 0;
const quer = () => jogando && ligada && !document.hidden;
const ganho = () => (quer() ? 2.8 * (volume / 100) ** 1.5 : 0);
// Agenda sempre um pouco à frente. Ao parar, só deixa de agendar, e o volume desce sozinho.
function andar() {
  const c = saidaDeAudio(); if (!c) return;
  if (!saida) { saida = c.createGain(); saida.gain.value = 0; saida.connect(c.destination); entrada = montar(c, saida); acertar(); }
  if (proximo < c.currentTime) proximo = c.currentTime + 0.15;
  while (proximo < c.currentTime + 1.5) { for (const x of compasso(n++, Math.random, onde)) tocarNota(c, entrada, x, proximo + x.t); proximo += COMPASSO; }
}
function acertar() {
  if (saida) { const t = saida.context.currentTime; saida.gain.cancelScheduledValues(t); saida.gain.setTargetAtTime(ganho(), t, quer() ? 0.6 : 0.25); }
  if (quer() && !relogio) { relogio = setInterval(andar, 400); andar(); } else if (!quer() && relogio) { clearInterval(relogio); relogio = 0; }
}
function mudou() { localStorage.setItem('caidentro:musica', ligada ? '1' : '0'); localStorage.setItem('caidentro:volume-musica', volume); acertar(); ouvintes.forEach((o) => o()); }
export const musica = {
  get ligada() { return ligada; }, get volume() { return volume; }, get tocando() { return !!relogio && !!saida; },
  ambiente(sim) { if (sim !== jogando) { jogando = sim; acertar(); } },
  alternar() { ligada = !ligada; mudou(); },
  porVolume(v) { ligada = v > 0; if (v > 0) volume = Math.min(100, Math.round(v)); mudou(); },
  aoMudar(f) { ouvintes.push(f); f(); },
};
globalThis.document?.addEventListener('visibilitychange', acertar);
