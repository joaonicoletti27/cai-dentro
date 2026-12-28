import { RECEITAS, criarSom } from './sintese.js';
// O navegador só deixa tocar depois do primeiro clique ou tecla. Antes disso, os sons são descartados, não acumulados.
const lido = localStorage.getItem('caidentro:volume');
let volume = lido === null || !(+lido >= 0 && +lido <= 100) ? 70 : +lido, mudo = localStorage.getItem('caidentro:mudo') === '1';
let ctx = null, saida = null, vozes = 0;
const prontos = new Map(), ouvintes = [];
export const historico = []; // últimos sons tocados, para conferir nos testes

const buffer = (nome) => {
  let b = prontos.get(nome);
  if (!b) { const s = criarSom(nome, ctx.sampleRate); b = ctx.createBuffer(1, s.length, ctx.sampleRate); b.copyToChannel(s, 0); prontos.set(nome, b); }
  return b;
};
const ganho = () => (mudo ? 0 : (volume / 100) ** 1.7);
function acordar() {
  if (!ctx) {
    if (!window.AudioContext) return;
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const teto = ctx.createDynamicsCompressor(); teto.threshold.value = -9; teto.ratio.value = 8; teto.attack.value = 0.002; teto.release.value = 0.12;
    saida = ctx.createGain(); saida.gain.value = ganho(); saida.connect(teto); teto.connect(ctx.destination);
    // Deixa tudo calculado antes de precisar, um som por vez para não travar a tela.
    const nomes = Object.keys(RECEITAS), proximo = () => { const n = nomes.shift(); if (n) { buffer(n); setTimeout(proximo, 15); } };
    setTimeout(proximo, 60);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, acordar, { capture: true, passive: true });

// forca: 0 a 1. atraso em ms, para casar com a animação. lado: -1 esquerda a 1 direita. abafar: som fraco também é menos agudo.
export function tocar(nome, { forca = 1, atraso = 0, lado = 0, abafar = false } = {}) {
  if (!ctx || ctx.state !== 'running' || mudo || !volume || vozes >= 28) return;
  const f = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), t = ctx.currentTime + Math.max(0, atraso) / 1000;
  f.buffer = buffer(nome); g.gain.value = Math.max(0, Math.min(1, forca)); p.pan.value = Math.max(-1, Math.min(1, lado));
  if (abafar) { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 1500 + 15000 * forca; f.playbackRate.value = 0.97 + Math.random() * 0.06; f.connect(q); q.connect(g); } else f.connect(g);
  g.connect(p); p.connect(saida); vozes++;
  f.onended = () => { vozes--; p.disconnect(); };
  f.start(t);
  historico.push({ nome, forca: +forca.toFixed(3), quando: performance.now() + Math.max(0, atraso) }); if (historico.length > 300) historico.shift();
}
function mudou() {
  localStorage.setItem('caidentro:volume', volume); localStorage.setItem('caidentro:mudo', mudo ? '1' : '0');
  if (saida) saida.gain.setTargetAtTime(ganho(), ctx.currentTime, 0.015);
  ouvintes.forEach((o) => o());
}
export const som = {
  get volume() { return volume; }, get mudo() { return mudo || !volume; },
  porVolume(v) { volume = Math.max(0, Math.min(100, Math.round(v))); mudo = false; mudou(); },
  alternar() { if (this.mudo) { mudo = false; if (!volume) volume = 70; } else mudo = true; mudou(); },
  aoMudar(f) { ouvintes.push(f); f(); },
};
// A música usa a mesma saída de áudio, mas tem volume e botão próprios.
export const saidaDeAudio = () => (ctx?.state === 'running' ? ctx : null);
