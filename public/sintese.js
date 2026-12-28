// Todos os sons do site, calculados aqui mesmo: nenhum arquivo de áudio, nenhuma licença.
// Cada receita soma toques (notas que somem), metais (notas de sopro) e ruídos (atrito, tapa, sopro).
const PI2 = Math.PI * 2;
function semente(n) { return () => (n = (n * 16807) % 2147483647) / 2147483647 * 2 - 1; }

function mesa(segundos, sr) {
  const b = new Float32Array(Math.ceil(segundos * sr)), azar = semente(9173);
  const de = (t) => Math.max(0, Math.round(t * sr));
  const m = {
    b,
    // Nota que nasce rápido e some sozinha; `ate` faz a altura escorregar.
    toque(t, f, some, vol, { ate = f, sobe = 0.0015 } = {}) {
      let fase = 0; const fim = Math.min(b.length, de(t + some * 7));
      for (let i = de(t), k = 0; i < fim; i++, k++) { const x = k / sr; fase += PI2 * (ate + (f - ate) * Math.exp(-x / (some * 0.7))) / sr; b[i] += Math.sin(fase) * vol * Math.exp(-x / some) * Math.min(1, x / sobe); }
    },
    // Sino: a nota e os parciais que não são múltiplos exatos dela.
    sino(t, f, some, vol) { [[1, 1], [2.01, 0.45], [2.98, 0.22], [4.2, 0.1]].forEach(([n, a]) => m.toque(t, f * n, some / n ** 0.7, vol * a)); },
    // Sopro: harmônicos que abrem no ataque e fecham no fim.
    metal(t, f, dura, vol, { ate = f, brilho = 1 } = {}) {
      const n0 = de(t), n = Math.min(b.length - n0, Math.round((dura + 0.12) * sr)), partes = Math.min(10, Math.floor(sr / 2.4 / f));
      let fase = 0;
      for (let k = 0; k < n; k++) {
        const x = k / sr, env = Math.min(1, x / 0.018) * (x < dura ? 1 - 0.3 * (x / dura) : 0.7 * Math.exp(-(x - dura) / 0.03)), abre = brilho * (0.55 + 0.45 * Math.exp(-x / 0.12)) * Math.min(1, x / 0.03);
        fase += (PI2 * (f + (ate - f) * Math.min(1, x / dura)) * (1 + 0.004 * Math.sin(PI2 * 5.5 * x) * Math.min(1, x / 0.3))) / sr;
        let s = 0; for (let h = 1, a = 1; h <= partes; h++, a *= 0.82 * abre) s += (Math.sin(fase * h) * a) / Math.sqrt(h);
        b[n0 + k] += s * env * vol * 0.5;
      }
    },
    // Ruído filtrado. `arco` cresce e some, como uma carta deslizando; sem ele, é um estalo que cai.
    ruido(t, dura, vol, { grave = 20000, agudo = 20, some = dura / 4, arco = false } = {}) {
      const n0 = de(t), n = Math.min(b.length - n0, Math.round(dura * sr)), kb = 1 - Math.exp((-PI2 * grave) / sr), ka = 1 - Math.exp((-PI2 * agudo) / sr);
      let l1 = 0, l2 = 0, h = 0;
      for (let k = 0; k < n; k++) { const x = k / sr; l1 += kb * (azar() - l1); l2 += kb * (l1 - l2); h += ka * (l2 - h); b[n0 + k] += (l2 - h) * vol * (arco ? Math.sin((Math.PI * k) / n) ** 2 : Math.exp(-x / some) * Math.min(1, x / 0.0006)); }
    },
  };
  return m;
}
const estalo = (m, t, v) => { m.toque(t, 2350, 0.007, 0.5 * v, { sobe: 0.0003 }); m.toque(t, 3900, 0.005, 0.38 * v, { sobe: 0.0003 }); m.toque(t, 6100, 0.003, 0.2 * v, { sobe: 0.0002 }); m.toque(t, 900, 0.009, 0.16 * v); m.ruido(t, 0.006, 0.35 * v, { agudo: 1800, some: 0.0014 }); };
const tapa = (m, t, v) => { m.toque(t, 150, 0.045, 0.85 * v, { ate: 72 }); m.ruido(t, 0.09, 1.5 * v, { grave: 3200, agudo: 350, some: 0.013 }); m.toque(t, 410, 0.014, 0.25 * v); };

// nome: [duração em segundos, volume na mistura, receita]
export const RECEITAS = {
  // sinuca
  taco: [0.16, 0.8, (m) => { m.toque(0, 760, 0.011, 0.55); m.toque(0, 1480, 0.007, 0.3); m.toque(0, 210, 0.022, 0.5, { ate: 130 }); m.ruido(0, 0.03, 0.8, { grave: 2600, agudo: 300, some: 0.005 }); }],
  bola: [0.09, 0.85, (m) => estalo(m, 0, 1)],
  tabela: [0.24, 0.7, (m) => { m.toque(0, 165, 0.034, 0.9, { ate: 92 }); m.toque(0, 330, 0.014, 0.25); m.ruido(0, 0.1, 1.6, { grave: 520, agudo: 60, some: 0.022 }); }],
  cacapa: [0.62, 0.9, (m) => { m.toque(0, 130, 0.06, 0.95, { ate: 70 }); m.ruido(0, 0.16, 2.2, { grave: 700, agudo: 70, some: 0.035 }); [[0.075, 0.42], [0.15, 0.26], [0.215, 0.17], [0.265, 0.1]].forEach(([t, v]) => { m.toque(t, 520, 0.012, v); m.toque(t, 1250, 0.007, v * 0.6); m.toque(t, 170, 0.03, v * 0.8); }); }],
  calha: [0.62, 0.42, (m) => { m.ruido(0, 0.6, 6, { grave: 260, agudo: 70, arco: true }); for (let i = 0; i < 11; i++) m.toque(0.05 + i * 0.047 - i * i * 0.0006, 420 + (i % 3) * 60, 0.008, 0.12 + 0.012 * i); }],
  // truco
  carta: [0.13, 0.5, (m) => { m.ruido(0, 0.1, 2.4, { grave: 6500, agudo: 1500, arco: true }); m.ruido(0.085, 0.02, 1, { grave: 5000, agudo: 900, some: 0.004 }); }],
  bater: [0.32, 1, (m) => tapa(m, 0, 1)],
  truco: [0.95, 1, (m) => { tapa(m, 0, 1.1); m.metal(0.05, 293.7, 0.1, 0.34); m.metal(0.05, 440, 0.1, 0.26); m.metal(0.2, 392, 0.48, 0.34); m.metal(0.2, 587.3, 0.48, 0.34); m.metal(0.2, 784, 0.48, 0.2); m.toque(0.2, 98, 0.16, 0.6); }],
  trucado: [1.05, 1, (m) => { tapa(m, 0, 1); tapa(m, 0.15, 1.1); for (const [f, v] of [[110, 0.4], [220, 0.36], [261.6, 0.3], [311.1, 0.3]]) m.metal(0.27, f, 0.6, v, { ate: f * 0.965, brilho: 1.05 }); m.toque(0.27, 65, 0.2, 0.7); }],
  aceitar: [0.75, 0.8, (m) => { tapa(m, 0, 0.6); m.sino(0.06, 523.3, 0.12, 0.4); m.sino(0.17, 784, 0.17, 0.46); }],
  correr: [0.55, 0.7, (m) => { m.ruido(0, 0.3, 1.6, { grave: 3800, agudo: 700, arco: true }); m.metal(0.06, 392, 0.3, 0.42, { ate: 165, brilho: 0.6 }); }],
  // geral
  encontrada: [1.15, 0.75, (m) => { [[0, 659.3], [0.13, 987.8], [0.4, 659.3], [0.53, 987.8]].forEach(([t, f]) => m.sino(t, f, 0.17, 0.42)); }],
  // Vitória: batucada curta, metais subindo no contratempo e um acorde final com brilho.
  vitoria: [3.6, 0.95, (m) => {
    const p = 0.115, metais = (t, notas, d, v) => notas.forEach((f) => m.metal(t, f, d, v));
    for (let i = 0; i < 16; i++) m.ruido(i * p, 0.05, i % 4 ? 0.5 : 0.95, { grave: 9000, agudo: 4000, some: 0.012 }); // chocalho
    for (const i of [0, 3, 6, 8, 11, 13]) m.toque(i * p, 820, 0.018, 0.2, { ate: 640 }); // tamborim
    for (const i of [4, 12, 16]) m.toque(i * p, 92, 0.13, 0.75, { ate: 58 }); // surdo
    metais(0, [392, 523.3], 0.1, 0.3); metais(3 * p, [440, 587.3], 0.1, 0.3); metais(6 * p, [523.3, 659.3], 0.16, 0.32);
    metais(10 * p, [587.3, 698.5], 0.08, 0.3); metais(12 * p, [659.3, 784], 0.1, 0.32); metais(14 * p, [784, 987.8], 0.1, 0.32);
    metais(16 * p, [261.6, 523.3, 659.3, 784, 1046.5], 1.15, 0.26); m.toque(16 * p, 130.8, 0.4, 0.5);
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => m.sino(17 * p + i * 0.085, f, 0.24, 0.12));
    for (let i = 0; i < 12; i++) m.ruido(17 * p + i * 0.085 + (i % 3) * 0.012, 0.05, 0.9 - i * 0.055, { grave: 2600, agudo: 900, some: 0.014 }); // palmas
  }],
  // Derrota: o trombone desanimado, quatro notas descendo e a última escorregando tremida.
  derrota: [3.1, 0.8, (m) => {
    [[0, 293.7], [0.42, 277.2], [0.84, 261.6]].forEach(([t, f]) => { m.metal(t, f, 0.3, 0.42, { brilho: 0.75, ate: f * 0.955 }); m.metal(t, f / 2, 0.3, 0.2, { brilho: 0.6, ate: f * 0.4775 }); });
    for (let i = 0; i < 5; i++) { const a = 246.9 * 0.962 ** i, v = 0.44 - i * 0.062; m.metal(1.28 + i * 0.27, a, 0.2, v, { brilho: 0.75, ate: a * 0.94 }); m.metal(1.28 + i * 0.27, a / 2, 0.2, v / 2, { brilho: 0.6, ate: a * 0.47 }); }
    m.toque(2.62, 82, 0.12, 0.4, { ate: 55 });
  }],
  mensagem: [0.24, 0.6, (m) => { m.toque(0, 1250, 0.035, 0.5, { ate: 820, sobe: 0.004 }); m.toque(0.07, 1660, 0.03, 0.35, { sobe: 0.003 }); }],
  convite: [1, 0.7, (m) => { [[0, 587.3], [0.12, 740], [0.24, 987.8]].forEach(([t, f]) => m.sino(t, f, 0.18, 0.42)); }],
};

export function criarSom(nome, sr = 44100) {
  const [segundos, volume, receita] = RECEITAS[nome], m = mesa(segundos, sr);
  receita(m);
  let pico = 0; for (const x of m.b) pico = Math.max(pico, Math.abs(x));
  const n = m.b.length, sai = Math.round(0.02 * sr);
  for (let i = 0; i < n; i++) m.b[i] *= ((volume * 0.9) / pico) * Math.min(1, (n - 1 - i) / sai);
  return m.b;
}
