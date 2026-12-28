import { tocar } from './som.js';
import { criarEsfera, rolarEsfera, pintarEsfera } from './esfera.js';
import { B, MESAS, aoCarregarFeltro, pintarMesa, pintarTaco, TACO } from './visual.js';
import { cair, buracoDe, tamanhoEm, QUADRO } from './queda.js';
import { L, A, R, DT, LINHA, BOCA, bater, passo, novosEventos, parado, podeFicar, mirar, forcaEm, gestoDoTaco, ganhoDaMira, voltaCurta } from './fisica.js';
import { janela, dedo, caixa } from './giro.js';
const $ = (id) => document.getElementById(id), tela = $('pano'), g = tela.getContext('2d');
const CORES = ['#fbf7ec', '#f5b400', '#1550b5', '#d8141c', '#5b2a8f', '#f56a00', '#0b6b38', '#7c2a16', '#17120f'];
const BRASIL = ['#fbf7ec', '#d8141c', '#f5b400', '#0b7a34', '#83401a', '#1550b5', '#ee84a5', '#17120f'];
const BATE = 130, SOME = 260, CURSO = 330; // avanço do taco e sumiço (ms), recuo máximo do taco na mesa
let j = null, jogar = null, bolas = [], angulo = 0, alvoMira = 0, pos = null, anim = null, modoToque = null, vertical = false, escala = 1, enviado = false, quadro = 0, fundo = null, fundoChave = '', ef = { x: 0, y: 0 }, recuo = 0, carga = null, disparo = null, ultimoRecuo = 0, pegou = null, esferas = new Map(), sumindo = [], nomes = ['', ''];
const calha = $('canaleta'), gc = calha.getContext('2d');
let fila = [], filaDe = null, antesQuadro = 0;
let visual = {}, contar = null, dele = { alvo: null, r: 0 }, contei = { chave: '', t: 0, indo: false, relogio: 0 };
aoCarregarFeltro(() => { fundoChave = ''; pedirQuadro(); });

export const corDaBola = (modo, id) => (modo === 'brasileira' ? { cor: BRASIL[id], lista: false } : { cor: CORES[id > 8 ? id - 8 : id], lista: id > 8 });

export const pararSinuca = () => { limparTaco(); j = null; anim = null; largar(); fila = []; filaDe = null; sumindo = []; esferas.clear(); };
const minha = () => j && j.fase === 'jogar' && j.minhaVez && !enviado;
const nomeBola = (id) => (id === 0 ? 'branca' : String(id));

export function textoSinuca(v, adv) {
  if (v.fase === 'tacada') return '';
  let antes = '';
  const u = v.ultima;
  if (u) {
    const quem = u.por === 'eu' ? 'Você' : adv;
    if (u.falta) antes = `Falta de ${u.por === 'eu' ? 'você' : adv}: ${u.falta}. `;
    else if (u.caidas.length) antes = `${quem} matou ${u.caidas.map(nomeBola).join(' e ')}. `;
  }
  if (v.fase === 'fim') return antes;
  return antes + (!v.minhaVez ? '' : v.naMao ? 'Posicione a branca, puxe o taco e solte.' : !u ? 'Mire, puxe o taco e solte.' : '');
}
// `aparencia` diz a mesa, o meu taco e o taco do adversário. Só muda o desenho.
// `mostrar` manda a minha mira para o adversário ver o taco se mexendo.
export function desenharSinuca(novo, enviar, quem, aparencia, mostrar) {
  contar = mostrar;
  visual = aparencia;
  const mudou = !j || j.seq !== novo.seq;
  nomes = quem;
  j = novo; jogar = enviar;
  if (mudou) {
    enviado = false; largar();
    bolas = j.bolas.map((b) => ({ ...b, vx: 0, vy: 0 }));
    anim = null; modoToque = null;
    const branca = bolas.find((b) => b.id === 0);
    if (j.tacada) { bater(branca, j.tacada); anim = { t: performance.now() + BATE, feito: 0, ev: { ...novosEventos(), sons: [] }, bateu: false, vistas: 0, x: branca.x, y: branca.y }; angulo = Math.atan2(j.tacada.vy, j.tacada.vx); }
    pos = { x: branca.x, y: branca.y };
    if (!j.tacada) dele = { alvo: null, r: 0 };
    if (j.fase === 'jogar') {
      if (j.minhaVez) porEfeito(0, 0);
      const a = bolas.filter((b) => j.alvos.includes(b.id)).sort((p, q) => Math.hypot(p.x - pos.x, p.y - pos.y) - Math.hypot(q.x - pos.x, q.y - pos.y))[0];
      if (a) angulo = Math.atan2(a.y - pos.y, a.x - pos.x);
    }
    alvoMira = angulo;
  }
  $('comandos').classList.toggle('parado', !minha());
  for (const c of $('comandos').querySelectorAll('button')) c.disabled = !minha();
  $('puxador').setAttribute('aria-disabled', !minha());
  arrumarFila();
  medir();
  pedirQuadro();
}
// O taco do adversário vai até onde ele está mirando. Chegam poucos pontos por segundo, e o caminho entre eles é desenhado aqui.
export function miraDele(d) { if (!j || j.minhaVez || j.fase !== 'jogar' || d.seq !== j.seq) return; dele.alvo = d; pedirQuadro(); }
const vendo = () => j.fase === 'jogar' && !j.minhaVez;
function seguirDele(dt) {
  const d = dele.alvo; if (!d) return false;
  const k = 1 - Math.exp(-dt / (d.calma ? 0.2 : 0.08)), gira = voltaCurta(d.a - angulo), puxa = d.r - dele.r, x = (d.x ?? pos.x) - pos.x, y = (d.y ?? pos.y) - pos.y;
  const falta = Math.abs(gira) > 1e-4 || Math.abs(puxa) > 1e-3 || Math.hypot(x, y) > 0.3, q = falta ? k : 1;
  angulo += gira * q; dele.r += puxa * q; pos = { x: pos.x + x * q, y: pos.y + y * q };
  return falta;
}
const ESPERA = 90; // no máximo umas onze por segundo, e nunca duas ao mesmo tempo
async function contarMira() {
  if (!contar || !j || j.treino || contei.indo || contei.relogio || !minha()) return;
  const d = { seq: j.seq, a: Math.round(voltaCurta(angulo) * 1e4) / 1e4, r: Math.round(recuo * 100) / 100, x: Math.round(pos.x * 10) / 10, y: Math.round(pos.y * 10) / 10 }, chave = JSON.stringify(d), falta = contei.t + ESPERA - performance.now();
  if (chave === contei.chave) return;
  if (falta > 0) { contei.relogio = setTimeout(() => { contei.relogio = 0; contarMira(); }, falta); return; }
  contei.chave = chave; contei.t = performance.now(); contei.indo = true;
  await contar(d); contei.indo = false; contarMira();
}
// Celular deitado: a mesa fica com quase a tela toda e os comandos viram uma faixa fina embaixo (os tamanhos casam com estilo.css).
// Em tela comprida os jogadores vão para os lados da mesa; nas outras, para uma linha em cima. Vale o que deixar a mesa maior.
const FAIXA = 50, FILETE = 36, LADO = 82;
function mesaDeitada(w, h, a) {
  const q = $('jogo'), e = getComputedStyle(q), l = q.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight), alto = a - parseFloat(e.paddingBottom) - FAIXA, c = 1 + CALHA / w;
  const emCima = Math.min((l - 14) / c, ((alto - FILETE) * w) / h), nosLados = Math.min((l - 2 * LADO - 6) / c, ((alto - 5) * w) / h), lados = nosLados > emCima, css = Math.max(200, emCima, nosLados);
  q.classList.toggle('lados', lados); q.style.setProperty('--lado', Math.floor((l - css * c - 6) / 2) + 'px');
  return css;
}
function medir() {
  const larg = tela.parentElement.clientWidth;
  if (!larg) return;
  const { l, a } = janela(), deitado = a <= 520 && l > a;
  vertical = larg < 560 && !deitado;
  if (!deitado) $('jogo').classList.remove('lados');
  const w = vertical ? A + 2 * B : L + 2 * B, h = vertical ? L + 2 * B : A + 2 * B;
  // Usa a altura que sobra na tela, para mesa e comandos caberem juntos.
  const sobra = a - caixa(tela).top - scrollY - (deitado ? 8 : $('comandos').offsetHeight + (vertical ? 16 : 32));
  const css = deitado ? mesaDeitada(w, h, a) : Math.min(larg / (1 + CALHA / w) - 8, 1240, Math.max(vertical ? 200 : 300, (sobra * w) / h)), dpr = Math.min(devicePixelRatio || 1, 2);
  tela.style.width = css + 'px'; tela.style.height = (css * h) / w + 'px';
  if (tela.width !== Math.round(css * dpr)) { tela.width = Math.round(css * dpr); tela.height = Math.round((css * dpr * h) / w); }
  escala = tela.width / w;
  calha.style.width = (css * CALHA) / w + 'px'; calha.style.height = tela.style.height;
  if (calha.height !== tela.height || calha.width !== Math.round(CALHA * escala)) { calha.width = Math.round(CALHA * escala); calha.height = tela.height; }
  if (vertical !== esferas.vertical) { esferas.clear(); esferas.vertical = vertical; }
}
// ---------- canaleta: as bolas que caíram descem e param encostadas ----------
const CALHA = 158, TOPO = 70;
const fundoDaCalha = () => (vertical ? L : A) + 2 * B - 34 - R;
const donoDaBola = (id) => {
  if (j.modo === 'bola8') { const g = id < 8 ? 'lisas' : id > 8 ? 'listradas' : null; return g && j.grupos[0] ? (j.grupos[0] === g ? 0 : 1) : null; }
  return j.mortas[0].includes(id) ? 0 : j.mortas[1].includes(id) ? 1 : null;
};
const soltarNaCalha = (id, espera = 0) => { 
  if (!id || fila.some((f) => f.id === id)) return;
  const e = criarEsfera(false);
  // Começa girada de um jeito que, rolando até o lugar dela, pare com o número para cima.
  rolarEsfera(e, 0, -(fundoDaCalha() - fila.length * 2 * R + R));
  fila.push({ id, y: -R, v: 0, desde: performance.now() + espera, e });
};
function arrumarFila() {
  if (j.tacada) { if (filaDe === null) carregarFila(); return; }
  if (filaDe === null) return carregarFila();
  fila = fila.filter((f) => j.canaleta.includes(f.id));
  for (const id of j.canaleta) soltarNaCalha(id);
  calha.setAttribute('aria-label', legenda());
}
function carregarFila() { filaDe = 1; fila = j.canaleta.map((id, i) => ({ id, y: fundoDaCalha() - i * 2 * R, v: 0, desde: 0, parada: true, e: criarEsfera(false) })); calha.setAttribute('aria-label', legenda()); }
const legenda = () => (j.canaleta.length ? 'Bolas que já caíram: ' + j.canaleta.map((id) => { const d = donoDaBola(id); return id + (d === null ? '' : d ? ` (${nomes[1]})` : ' (você)'); }).join(', ') : 'Nenhuma bola caiu ainda');
function desenharCalha(dt) {
  const H = calha.height / escala, agora = performance.now();
  let mexe = false;
  fila.forEach((f, i) => {
    const alvo = fundoDaCalha() - i * 2 * R;
    if (f.parada) { f.y = alvo; return; }
    mexe = true;
    if (agora < f.desde) return;
    f.v += 2600 * dt;
    let d = f.v * dt;
    const teto = i && !fila[i - 1].parada ? fila[i - 1].y - 2 * R : alvo;
    if (f.y + d >= teto) { d = Math.max(0, teto - f.y); if (teto === alvo && f.v < 260) { f.parada = true; d = alvo - f.y; if (i) tocar('bola', { forca: 0.22, abafar: true, lado: 0.5 }); } f.v *= -0.26; }
    f.y += d; rolarEsfera(f.e, 0, d);
  });
  gc.setTransform(escala, 0, 0, escala, 0, 0);
  gc.clearRect(0, 0, CALHA, H);
  const m = gc.createLinearGradient(0, 0, CALHA, 0); (MESAS[visual.mesa] ?? MESAS['mesa-casa']).madeira.forEach((c, i) => m.addColorStop(i / 2, c));
  gc.fillStyle = m; gc.beginPath(); gc.roundRect(0, 0, CALHA, H, 46); gc.fill();
  const x = 14, larg = 2 * R + 14, cx = x + larg / 2, c = gc.createLinearGradient(x, 0, x + larg, 0); c.addColorStop(0, '#050302'); c.addColorStop(0.5, '#2a211c'); c.addColorStop(1, '#0a0706');
  gc.fillStyle = c; gc.beginPath(); gc.roundRect(x, 24, larg, H - 48, 40); gc.fill();
  gc.save(); gc.beginPath(); gc.roundRect(x, 24, larg, H - 48, 40); gc.clip();
  for (const f of fila) if (agora >= f.desde) pintarEsfera(gc, f.e, f.id, corDaBola(j.modo, f.id), cx, f.y, escala, false);
  const s = gc.createLinearGradient(0, 24, 0, 24 + TOPO); s.addColorStop(0, '#000'); s.addColorStop(1, '#0000'); gc.fillStyle = s; gc.fillRect(x, 24, larg, TOPO);
  gc.restore();
  // De quem é cada bola: laranja é você, claro é o adversário.
  for (const f of fila) {
    const d = donoDaBola(f.id);
    if (d === null || !f.parada) continue;
    gc.fillStyle = d ? '#f7f2e6' : '#f76600'; gc.beginPath(); gc.arc(CALHA - 34, f.y, 23, 0, 7); gc.fill();
    gc.fillStyle = d ? '#17120f' : '#fff'; gc.font = '800 28px "Segoe UI",Arial'; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.fillText([...nomes[d]][0].toUpperCase(), CALHA - 34, f.y + 2);
  }
  return mexe;
}
function pedirQuadro() { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; if (j) desenhar(); }); }

const peso = (v) => Math.min(1, (v / 3200) ** 0.75);
const ladoDe = (p) => (vertical ? 0.5 - p.y / A : p.x / L - 0.5) * 0.9;
// Na saída são dezenas de batidas juntas: ficam as mais fortes de cada quadro.
function baterSons(sons) {
  for (const s of sons.filter((s) => s.v > 25).sort((a, b) => b.v - a.v).slice(0, 5)) tocar(s.tipo, { forca: Math.max(0.03, peso(s.v)), abafar: true, lado: ladoDe(s) });
}

function desenhar() {
  const agora = performance.now(), dt = Math.min(0.05, (agora - antesQuadro) / 1000);
  antesQuadro = agora;
  if (anim && agora >= anim.t) {
    const alvo = Math.min(12000, Math.floor((agora - anim.t) / 1000 / DT)), aoVivo = alvo - anim.feito < 90;
    if (!anim.bateu) { anim.bateu = true; if (aoVivo) tocar('taco', { forca: 0.25 + 0.75 * j.tacada.forca, abafar: true, lado: ladoDe(anim) }); }
    while (anim.feito < alvo && !parado(bolas)) {
      passo(bolas, anim.ev); anim.feito++;
      for (const b of bolas) if (b.rx || b.ry) rolarEsfera(esferaDe(b.id), b.rx * DT, b.ry * DT);
    }
    // Voltando de outra aba, a animação corre para alcançar: nada de tocar tudo de uma vez.
    if (aoVivo) baterSons(anim.ev.sons);
    anim.ev.sons.length = 0;
    for (; anim.vistas < anim.ev.locais.length; anim.vistas++) {
      const b = anim.ev.locais[anim.vistas], c = buracoDe(b, !!MESAS[visual.mesa]?.foto), q = cair(b, c), bate = q.batidas[0];
      sumindo.push({ id: b.id, c, ...q, t: agora, feito: 0 });
      if (aoVivo) { tocar('cacapa', { atraso: bate?.t ?? 90, forca: 0.35 + 0.65 * peso(bate?.v ?? 0), lado: ladoDe(b) }); if (b.id) tocar('calha', { atraso: q.dura, lado: 0.5 }); }
      soltarNaCalha(b.id, q.dura);
    }
    if (parado(bolas) && agora > anim.t + SOME) anim = null;
  }
  const chave = [tela.width, vertical, j.modo, visual.mesa].join();
  if (chave !== fundoChave) { fundoChave = chave; fundo = pintarMesa({ largura: tela.width, altura: tela.height, escala, vertical, modo: j.modo, item: visual.mesa }); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, tela.width, tela.height); g.drawImage(fundo, 0, 0);
  g.scale(escala, escala);
  if (vertical) g.transform(0, 1, -1, 0, A + 2 * B, 0);
  g.translate(B, B);
  const vez = minha();
  const mexendo = vendo() && seguirDele(dt);
  // O taco desliza até a mira pedida. A tacada sai sempre no ângulo que está na tela; puxando, a mira fica parada.
  let girando = false;
  if (vez && !carga) { const falta = voltaCurta(alvoMira - angulo); girando = Math.abs(falta) > 2e-5; angulo = girando ? angulo + falta * (1 - Math.exp(-Math.min(dt, 0.02) / 0.045)) : alvoMira; }
  else alvoMira = angulo;
  if (vez) {
    if (j.naMao === 'saida') { g.fillStyle = '#ffffff1c'; g.fillRect(0, 0, LINHA, A); }
    const dx = Math.cos(angulo), dy = Math.sin(angulo), m = mirar(bolas, pos.x, pos.y, dx, dy), fx = pos.x + dx * m.d, fy = pos.y + dy * m.d;
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([18, 14]); g.beginPath(); g.moveTo(pos.x, pos.y); g.lineTo(fx, fy); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(fx, fy, R, 0, 7); g.stroke();
    if (m.bola) {
      const certa = j.alvos.includes(m.bola.id), nx = (m.bola.x - fx) / (2 * R), ny = (m.bola.y - fy) / (2 * R);
      g.strokeStyle = certa ? '#ffc91f' : '#ff8f8f'; g.lineWidth = 8; g.beginPath(); g.moveTo(m.bola.x, m.bola.y); g.lineTo(m.bola.x + nx * 170, m.bola.y + ny * 170); g.stroke();
    }
  }
  sumindo = sumindo.filter((s) => agora - s.t < s.dura);
  for (const s of sumindo) naCacapa(s, (agora - s.t) / QUADRO);
  for (const b of bolas) {
    const p = b.id === 0 && (vez || vendo()) ? pos : b;
    if (vez && j.alvos.includes(b.id) && !j.saida) { g.strokeStyle = '#ffc91f'; g.lineWidth = 6; g.beginPath(); g.arc(p.x, p.y, R + 7, 0, 7); g.stroke(); }
    bola(b.id, p.x, p.y);
  }
  limparTaco();
  // O taco fica por cima das bolas, da borda e do fundo, em uma camada do tamanho da janela: puxado enquanto miro, avançando na tacada e sumindo logo depois.
  if (vez || enviado) taco(pos, R + 16 + recuo * CURSO, 1);
  else if (vendo()) taco(pos, R + 16 + dele.r * CURSO, 1);
  else if (anim && agora < anim.t + SOME) {
    const k = Math.max(0, (anim.t - agora) / BATE), depois = Math.max(0, (agora - anim.t) / SOME);
    taco(anim, R + 2 + (14 + (j.tacada.por === 'eu' ? ultimoRecuo : dele.r || j.tacada.forca) * CURSO) * (1 - (1 - k) ** 2), 1 - depois);
  }
  if (carga) mostrarForca(forcaEm(agora - carga.t));
  if (carga || disparo !== null) anel(disparo ?? forcaEm(agora - carga.t));
  const mexe = desenharCalha(dt);
  contarMira();
  if (anim || mexe || sumindo.length || carga || girando || mexendo) pedirQuadro();
}
// A bola dentro da caçapa: rola com o movimento, fica menor e mais escura, e a beirada passa a cobrir quem já desceu.
function naCacapa(s, k) {
  const n = Math.min(s.quadros.length - 2, Math.floor(k)), a = s.quadros[n], b = s.quadros[n + 1], f = Math.min(1, k - n), entre = (e) => a[e] + (b[e] - a[e]) * f;
  for (; s.feito < n; s.feito++) rolarEsfera(esferaDe(s.id), s.quadros[s.feito + 1].x - s.quadros[s.feito].x, s.quadros[s.feito + 1].y - s.quadros[s.feito].y);
  const z = entre('z'), e = tamanhoEm(z), desceu = Math.min(1, z / (R * 0.7)), escuro = Math.min(1, (z / 135) ** 1.15);
  g.save(); g.beginPath(); g.arc(s.c.x, s.c.y, s.c.r + 2.7 * R * (1 - desceu), 0, 7); g.clip();
  g.translate(entre('x'), entre('y')); g.scale(e, e); bola(s.id, 0, 0, z < 0.5); // a sombra só existe enquanto ela está no pano
  g.fillStyle = `rgba(4,3,2,${escuro})`; g.beginPath(); g.arc(0, 0, R + 1, 0, 7); g.fill(); g.restore();
}
const esferaDe = (id) => { let e = esferas.get(id); if (!e) esferas.set(id, (e = criarEsfera(vertical))); return e; };
// Verde na fraca, amarelo na média, vermelho na forte, passando aos poucos de uma para a outra.
const corDaForca = (p) => (p < 0.5 ? `hsl(${Math.round(140 - 186 * p)} 92% ${Math.round(42 + 12 * p)}%)` : `hsl(${Math.round(94 - 94 * p)} 95% ${Math.round(48 + 2 * p)}%)`);
// O anel de força em volta da branca. O contorno claro mostra até onde ele chega.
const ANEL = 58, ABRE = 132;
function anel(p) {
  const r = ANEL + ABRE * p, cor = corDaForca(p);
  g.save();
  g.strokeStyle = '#ffffff66'; g.lineWidth = 4; g.setLineDash([10, 16]); g.beginPath(); g.arc(pos.x, pos.y, ANEL + ABRE, 0, 7); g.stroke(); g.setLineDash([]);
  // Só o halo da borda é colorido: a branca e as bolas de dentro continuam limpas.
  const halo = g.createRadialGradient(pos.x, pos.y, R, pos.x, pos.y, r), claro = cor.replace(')', ' / 0)');
  halo.addColorStop(0, claro); halo.addColorStop(0.35, claro); halo.addColorStop(1, cor.replace(')', ' / .6)'));
  g.fillStyle = halo; g.beginPath(); g.arc(pos.x, pos.y, r, 0, 7); g.fill();
  g.strokeStyle = '#000a'; g.lineWidth = 26; g.stroke();
  g.strokeStyle = cor; g.lineWidth = 17; g.shadowColor = cor; g.shadowBlur = (10 + 22 * p) * escala; g.stroke(); g.shadowColor = 'transparent';
  g.strokeStyle = '#fff9'; g.lineWidth = 3; g.stroke();
  g.restore();
}
const camada = $('camada-taco'), gt = camada.getContext('2d');
let tacoNaTela = false;
function limparTaco() { if (tacoNaTela) { gt.setTransform(1, 0, 0, 1, 0, 0); gt.clearRect(0, 0, camada.width, camada.height); tacoNaTela = false; } }
function taco(de, r, alfa) {
  const q = caixa(tela), c = caixa(camada), n = tela.width / q.width, w = Math.round(c.width * n), h = Math.round(c.height * n);
  if (camada.width !== w || camada.height !== h) { camada.width = w; camada.height = h; }
  // A mesma conta da mesa, começando onde ela está na janela.
  gt.setTransform(escala, 0, 0, escala, (q.left - c.left) * n, (q.top - c.top) * n);
  if (vertical) gt.transform(0, 1, -1, 0, A + 2 * B, 0);
  gt.translate(B, B); gt.globalAlpha = alfa; gt.translate(de.x, de.y); gt.rotate(angulo); gt.translate(-r, 0);
  pintarTaco(gt, (j.tacada ? j.tacada.por === 'ele' : !j.minhaVez) ? visual.tacoDele : visual.taco, escala);
  tacoNaTela = true;
}
function bola(id, x, y, sombra = true) {
  if (sombra) { g.fillStyle = '#0006'; g.beginPath(); g.ellipse(x + (vertical ? 12 : 7), y + (vertical ? -7 : 12), R * 1.02, R, 0, 0, 7); g.fill(); }
  pintarEsfera(g, esferaDe(id), id, corDaBola(j.modo, id), x, y, escala, vertical);
}

function ponto(e) {
  const q = caixa(tela), d = dedo(e), k = ((vertical ? A : L) + 2 * B) / q.width, sx = (d.x - q.left) * k, sy = (d.y - q.top) * k;
  return vertical ? { x: sy - B, y: A + B - sx } : { x: sx - B, y: sy - B };
}
const umPx = () => ((vertical ? A : L) + 2 * B) / (tela.clientWidth || 1); // quanto da mesa cabe em 1 px da tela
const doisLados = (p) => { const x = p.x - pos.x, y = p.y - pos.y, c = Math.cos(angulo), s = Math.sin(angulo); return { atras: -(x * c + y * s), lado: y * c - x * s }; };
const noTaco = (p, tipo) => { const { atras, lado } = doisLados(p); return atras > R && atras < R + 16 + TACO && Math.abs(lado) < (tipo === 'mouse' ? Math.max(30, 12 * umPx()) : Math.max(60, 24 * umPx())); };
const naBranca = (p) => j.naMao && Math.hypot(p.x - pos.x, p.y - pos.y) < R * 2.2;
const paraOnde = (p) => Math.atan2(p.y - pos.y, p.x - pos.x);
// Soma o giro do dedo em volta da branca, com o ganho da rapidez. O que sobra de cada passo não se perde.
function girarCom(p, quando) {
  const a = pegou.antes, px = Math.hypot(p.x - a.x, p.y - a.y) / umPx(), longe = Math.hypot(p.x - pos.x, p.y - pos.y);
  if (!px) return;
  pegou.rapidez += (px / Math.max(0.004, (quando - a.t) / 1000) - pegou.rapidez) * 0.4;
  pegou.andou += px;
  if (longe > R && Math.hypot(a.x - pos.x, a.y - pos.y) > R) alvoMira += voltaCurta(paraOnde(p) - paraOnde(a)) * ganhoDaMira(pegou.rapidez, longe / umPx());
  pegou.antes = { ...p, t: quando };
}
function mover(e) {
  if (!minha()) return;
  const p = ponto(e);
  if (modoToque === 'taco') {
    // Ainda não se sabe se é para girar ou puxar: espera o movimento ficar claro.
    const d = doisLados(p), atras = d.atras - pegou.atras, lado = d.lado - pegou.lado;
    if (Math.hypot(atras, lado) < (e.pointerType === 'mouse' ? 6 : 10) * umPx()) return;
    modoToque = gestoDoTaco(atras, lado);
  }
  if (modoToque === 'puxar') return puxar((doisLados(p).atras - pegou.atras) / umPx(), (doisLados(p).atras - pegou.atras) / CURSO, e.timeStamp);
  if (modoToque === 'girar' || modoToque === 'mira') girarCom(p, e.timeStamp);
  else if (modoToque === 'branca') { if (podeFicar(bolas, p.x, p.y, j.naMao)) pos = p; }
  pedirQuadro();
}
function pegar(e) {
  if (!minha() || pegou || carga || e.button) return;
  const p = ponto(e);
  // Em cima do taco, gira ou puxa. Em qualquer outro lugar da mesa, mira.
  modoToque = naBranca(p) ? 'branca' : noTaco(p, e.pointerType) ? 'taco' : 'mira';
  pegou = { dedo: e.pointerId, ...doisLados(p), antes: { ...p, t: e.timeStamp }, rapidez: 0, andou: 0 };
  // Tocar longe da linha aponta para lá. Perto dela, só ajusta, para não perder a mira já feita.
  if (modoToque === 'mira' && Math.abs(voltaCurta(paraOnde(p) - alvoMira)) > 0.2) { alvoMira = paraOnde(p); pegou.andou = 99; }
  if (modoToque === 'taco') tela.style.cursor = 'grabbing';
  tela.setPointerCapture(e.pointerId); mover(e);
}
tela.addEventListener('pointerdown', pegar);
// A parte do taco que passa da mesa também pode ser puxada. Botões e comandos continuam com o clique deles.
$('jogo').addEventListener('pointerdown', (e) => {
  if (!minha() || e.target === tela || e.target.closest('button,a,input,label,dialog,#comandos') || !noTaco(ponto(e), e.pointerType)) return;
  e.preventDefault(); pegar(e);
});
tela.addEventListener('pointermove', (e) => {
  if (modoToque) { if (e.pointerId === pegou?.dedo) mover(e); }
  else if (e.pointerType === 'mouse') { const p = minha() && ponto(e); tela.style.cursor = p && (naBranca(p) || noTaco(p, 'mouse')) ? 'grab' : ''; }
});
tela.addEventListener('pointerup', (e) => {
  if (e.pointerId !== pegou?.dedo) return;
  if (modoToque === 'mira' && pegou.andou < 4 && minha()) alvoMira = paraOnde(ponto(e)); // toque sem arrastar: aponta exatamente ali
  soltar(e.timeStamp);
});
tela.addEventListener('pointercancel', (e) => { if (e.pointerId === pegou?.dedo) largar(); });
const girar = (d) => { if (minha() && !carga) { alvoMira += d; pedirQuadro(); } };
// Um clique dá um passo bem fino; segurar gira devagar, sem parar.
for (const [id, d] of [['mira-menos', -0.002], ['mira-mais', 0.002]]) {
  const b = $(id); let relogio = 0;
  const parar = () => clearInterval(relogio);
  b.onclick = () => girar(d);
  b.addEventListener('pointerdown', () => { parar(); const t = performance.now(); relogio = setInterval(() => { if (!minha()) parar(); else if (performance.now() - t > 350) girar(d); }, 30); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) b.addEventListener(n, parar);
}
tela.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.004, ArrowRight: 0.004 }[e.key]; if (d) { e.preventDefault(); girar(d); } else teclaDaForca(e); });
function porEfeito(x, y) { const d = Math.max(1, Math.hypot(x, y)); ef = { x: x / d, y: y / d }; $('ponto').style.transform = `translate(${ef.x * 22}px,${-ef.y * 22}px)`; }
const arrastarEfeito = (e) => { if (!minha()) return; const q = caixa($('efeito')), d = dedo(e); porEfeito((d.x - q.left - q.width / 2) / 22, -(d.y - q.top - q.height / 2) / 22); };
$('efeito').addEventListener('pointerdown', (e) => { $('efeito').setPointerCapture(e.pointerId); arrastarEfeito(e); });
$('efeito').addEventListener('pointermove', (e) => { if (e.buttons) arrastarEfeito(e); });
$('efeito').addEventListener('dblclick', () => porEfeito(0, 0));
$('efeito').addEventListener('keydown', (e) => { const d = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }[e.key]; if (d && minha()) { e.preventDefault(); porEfeito(ef.x + d[0], ef.y + d[1]); } });
// ---------- força: puxar o taco arma, e ela oscila sozinha até soltar ----------
const ARMA = 14, CANCELA = 8; // em px da tela: puxar isto arma a tacada; voltar até aqui cancela
function mostrarForca(p) {
  const q = $('puxador');
  q.style.setProperty('--p', p); q.style.setProperty('--r', recuo); q.style.setProperty('--cor', corDaForca(p)); q.classList.toggle('puxando', !!carga || disparo !== null);
  const t = disparo !== null ? '' : !carga ? 'Puxe o taco e solte' : carga.tecla ? 'Enter taca, Esc cancela' : 'Solte para tacar';
  if ($('puxador-texto').textContent !== t) $('puxador-texto').textContent = t;
}
function puxar(px, quanto, quando) {
  recuo = Math.max(0, Math.min(1, quanto));
  if (!carga && px >= ARMA) carga = { t: quando };
  else if (carga && px < CANCELA) carga = null;
  if (!carga) mostrarForca(0);
  pedirQuadro();
}
// Desfaz tudo sem tacar.
function largar() { modoToque = null; pegou = null; carga = null; disparo = null; recuo = 0; tela.style.cursor = ''; mostrarForca(0); pedirQuadro(); }
function soltar(quando) { if (carga && minha()) tacar(forcaEm(quando - carga.t)); else largar(); }
$('puxador').addEventListener('pointerdown', (e) => { if (!minha() || pegou || carga || e.button) return; $('puxador').setPointerCapture(e.pointerId); pegou = { dedo: e.pointerId, x: dedo(e).x }; });
$('puxador').addEventListener('pointermove', (e) => { if (e.pointerId === pegou?.dedo && minha()) puxar(dedo(e).x - pegou.x, (dedo(e).x - pegou.x) / ($('puxador').clientWidth * 0.72), e.timeStamp); });
$('puxador').addEventListener('pointerup', (e) => { if (e.pointerId === pegou?.dedo) soltar(e.timeStamp); });
$('puxador').addEventListener('pointercancel', (e) => { if (e.pointerId === pegou?.dedo) largar(); });
// No teclado, Enter começa, Enter de novo taca e Esc cancela. Segurar a tecla não dispara.
function teclaDaForca(e) {
  if (e.key === 'Escape' && (carga || pegou)) { e.preventDefault(); return largar(); }
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  if (e.repeat || !minha() || pegou) return;
  if (carga) return soltar(e.timeStamp);
  carga = { t: e.timeStamp, tecla: true }; recuo = 0.5; pedirQuadro();
}
$('puxador').addEventListener('keydown', teclaDaForca);
// Sair da janela ou do controle no meio da tacada cancela.
addEventListener('blur', () => { if (carga || pegou) largar(); });
for (const c of [tela, $('puxador')]) c.addEventListener('blur', () => { if (carga?.tecla) largar(); });
async function tacar(forca) {
  disparo = forca; ultimoRecuo = recuo; carga = null; pegou = null; modoToque = null; enviado = true; tela.style.cursor = '';
  mostrarForca(forca); pedirQuadro();
  const seq = j.seq;
  const ok = await jogar({ seq, tipo: 'tacar', angulo: Math.atan2(Math.sin(angulo), Math.cos(angulo)), forca: Math.round(forca * 100) / 100, x: pos.x, y: pos.y, ex: ef.x, ey: ef.y });
  if (!ok && j?.seq === seq) { enviado = false; largar(); }
}
const ajustar = () => { if (j) { medir(); pedirQuadro(); } };
new ResizeObserver(ajustar).observe(tela.parentElement);
addEventListener('resize', ajustar);
addEventListener('scroll', () => { if (tacoNaTela) pedirQuadro(); }, { passive: true });
