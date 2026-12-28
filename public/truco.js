// Mesa de truco: desenha o que o servidor mandou e anima a diferença para o estado anterior.
import { tocar } from './som.js';
import { porAvatar } from './avatar.js';
const inicial = (nome) => [...nome][0].toUpperCase();
const $ = (id) => document.getElementById(id);
const NAIPE = { paus: '♣\uFE0E', copas: '♥\uFE0E', espadas: '♠\uFE0E', ouros: '♦\uFE0E' };
const ORDEM = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
const VOO = 480, PASSO = 110;
const calmo = matchMedia('(prefers-reduced-motion:reduce)');
let ant = null, enviar = null, preso = '', darAte = 0, clicada = 0, notaAte = 0, nota = '', janela = '';

function el(tag, props = {}, ...filhos) { const n = Object.assign(document.createElement(tag), props); n.append(...filhos); return n; }
function svg(tag, attrs = {}, texto) { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (texto) n.textContent = texto; return n; }
const marca = (j) => `${j.id}:${j.seq}`;

// ---------- cartas ----------
const L = 34, C = 50, D = 66;
const PONTOS = { 2: [[C, 40], [C, 100]], 3: [[C, 36], [C, 70], [C, 104]], 4: [[L, 42], [D, 42], [L, 98], [D, 98]], 5: [[L, 42], [D, 42], [C, 70], [L, 98], [D, 98]], 6: [[L, 38], [D, 38], [L, 70], [D, 70], [L, 102], [D, 102]], 7: [[L, 38], [D, 38], [C, 54], [L, 70], [D, 70], [L, 102], [D, 102]] };
export function carta(c, { tag = 'div', manilha = false, ...props } = {}) {
  if (!c) return el(tag, { className: 'carta verso', ...props });
  const n = el(tag, { className: `carta ${c.n}${manilha ? ' manilha' : ''}`, ...props }), s = svg('svg', { viewBox: '0 0 100 140', 'aria-hidden': 'true' }), naipe = NAIPE[c.n];
  const canto = () => [svg('text', { x: 14, y: 25, 'font-size': 25, 'text-anchor': 'middle' }, c.v), svg('text', { x: 14, y: 43, 'font-size': 19, 'text-anchor': 'middle' }, naipe)];
  const baixo = svg('g', { transform: 'rotate(180 50 70)' });
  baixo.append(...canto()); s.append(...canto(), baixo);
  if (PONTOS[c.v]) for (const [x, y] of PONTOS[c.v]) s.append(svg('text', { x, y: y + 9, 'font-size': 26, 'text-anchor': 'middle', ...(y > 72 && { transform: `rotate(180 ${x} ${y})` }) }, naipe));
  else if (c.v === 'A') s.append(svg('text', { x: 50, y: 92, 'font-size': 66, 'text-anchor': 'middle' }, naipe));
  else s.append(svg('rect', { x: 27, y: 27, width: 46, height: 86, rx: 5, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 }), svg('text', { x: 50, y: 72, 'font-size': 44, 'text-anchor': 'middle' }, c.v), svg('text', { x: 50, y: 103, 'font-size': 32, 'text-anchor': 'middle' }, naipe));
  n.append(s);
  n.setAttribute('aria-label', `${c.v} de ${c.n}${manilha ? ', manilha' : ''}`);
  if (tag === 'div') n.setAttribute('role', 'img');
  return n;
}
const leque = (cs) => cs.map((c, i) => { c.style.setProperty('--g', (i - (cs.length - 1) / 2) * 9 + 'deg'); return c; });
const ehManilha = (j, c) => !!c && (j.modo === 'mineiro' ? ['4paus', '7copas', 'Aespadas', '7ouros'].includes(c.v + c.n) : c.v === ORDEM[(ORDEM.indexOf(j.vira.v) + 1) % 10]);

// ---------- movimento ----------
const lugar = (n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: n.offsetWidth }; };
// Leva a carta de um lugar até onde ela já está. `virar` mostra o verso na primeira metade.
function voar(n, de, { atraso = 0, dura = VOO, virar = false, bater = false } = {}) {
  if (calmo.matches || !de || !n.offsetWidth) return;
  const fim = lugar(n), dx = de.x - fim.x, dy = de.y - fim.y, e = (de.l || fim.l) / fim.l, t = { duration: dura, delay: atraso, fill: 'backwards' };
  n.style.zIndex = 5;
  const a = n.animate([
    { translate: `${dx}px ${dy}px`, scale: e, easing: 'cubic-bezier(.3,.1,.3,1)' },
    { translate: `${dx * 0.12}px ${dy * 0.12 - 8}px`, scale: bater ? 1.2 : 1.06, boxShadow: '0 26px 24px #0007', offset: 0.68, easing: 'cubic-bezier(.6,0,1,1)' },
    { translate: '0 0', scale: bater ? 0.95 : 1, offset: 0.88, easing: 'ease-out' },
    { translate: '0 0', scale: 1 },
  ], t);
  if (virar) {
    n.animate([{ rotate: 'y 180deg' }, { rotate: 'y 0deg', offset: 0.7 }, { rotate: 'y 0deg' }], t);
    n.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0, offset: 0.351 }, { opacity: 0 }], { ...t, pseudoElement: '::after' });
  } else if (bater) n.animate([{ rotate: '-22deg' }, { rotate: '5deg', offset: 0.7 }, { rotate: '0deg', offset: 0.88 }, { rotate: '0deg' }], t);
  a.onfinish = a.oncancel = () => (n.style.zIndex = '');
  if (bater) {
    const onda = el('i', { className: 'impacto' });
    n.parentElement.append(onda);
    const o = onda.animate([{ opacity: 0.7, scale: 0.8 }, { opacity: 0, scale: 1.7 }], { duration: 380, delay: atraso + dura * 0.86, easing: 'ease-out' });
    o.onfinish = o.oncancel = () => onda.remove();
  }
}
// Recolhe a carta da mesa para o lado de quem ganhou a rodada.
function recolher(n, quem) {
  if (calmo.matches) return;
  const p = lugar(n), c = n.cloneNode(true), alt = n.offsetHeight;
  c.classList.remove('ganhou', 'perdeu');
  Object.assign(c.style, { position: 'fixed', left: p.x - p.l / 2 + 'px', top: p.y - alt / 2 + 'px', width: p.l + 'px', height: alt + 'px', zIndex: 4, pointerEvents: 'none' });
  $('truco').append(c);
  const y = quem === 'eu' ? 170 : quem === 'ele' ? -170 : 0;
  const a = c.animate([{ translate: '0 0', opacity: 1 }, { translate: `0 ${y}px`, scale: 0.7, opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
  a.onfinish = a.oncancel = () => c.remove();
}

// ---------- placar ----------
function placar(j, nomeEu, fotoEu, eloEu) {
  const nomes = [nomeEu, j.adversario], [a, b] = j.pontos, parada = !['jogar', 'responder', 'decidir'].includes(j.fase);
  ['eu', 'ele'].forEach((lado, i) => {
    const p = j.pontos[i], antes = ant ? ant.pontos[i] : p, q = $('q-' + lado);
    porAvatar($('qa-' + lado), nomes[i], i ? j.fotoDele : fotoEu, i ? j.nivelDele?.elo : eloEu);
    q.classList.toggle('frente', p > j.pontos[1 - i]);
    q.classList.toggle('vez', !parada && j.minhaVez === (i === 0));
    if ($('qp-' + lado).textContent === String(p) && $('qt-' + lado).children.length === j.meta) return;
    $('qp-' + lado).textContent = p;
    $('qt-' + lado).replaceChildren(...Array.from({ length: j.meta }, (_, k) => {
      const n = el('i', { className: k < p ? 'cheio' : '' });
      if (k >= antes && k < p && !calmo.matches) n.animate([{ scale: 0, translate: '0 -26px', opacity: 0 }, { scale: 1.5, translate: '0 0', opacity: 1, offset: 0.7 }, { scale: 1 }], { duration: 420, delay: (k - antes) * 90, fill: 'backwards' });
      return n;
    }));
    $('qt-' + lado).setAttribute('aria-label', `${p} de ${j.meta} tentos`);
    if (p > antes && !calmo.matches) $('qp-' + lado).animate([{ scale: 1 }, { scale: 1.6 }, { scale: 1 }], { duration: 600, easing: 'ease-out' });
  });
  $('q-nome-ele').textContent = $('rotulo-ele').textContent = j.adversario;
  $('q-situacao').textContent = a === b ? 'Empatado' : '';
  $('valendo').textContent = j.valor;
  $('valendo-un').textContent = j.valor === 1 ? 'ponto' : 'pontos';
  $('rodadas').replaceChildren(...[0, 1, 2].map((i) => {
    const r = j.rodadas[i], n = el('i', { className: (r === -1 ? 'empate' : r ?? '') + (j.fase === 'rodada' && i === j.rodadas.length - 1 ? ' nova' : ''), textContent: r === -1 ? '=' : r === 'eu' ? inicial(nomes[0]) : r === 'ele' ? inicial(nomes[1]) : i + 1 });
    n.title = `${i + 1}ª rodada: ${r === -1 ? 'empate' : r === 'eu' ? 'sua' : r === 'ele' ? 'de ' + j.adversario : 'ainda não jogada'}`;
    return n;
  }));
}

function mensagem(j) {
  if (j.caiu && j.fase !== 'fim') return `${j.adversario} caiu. Tem 60 segundos para voltar.`;
  if (j.fase === 'mao') {
    if (j.resumo.vencedor === -1) return 'Tudo empatado, ninguém pontua';
    const eu = j.resumo.vencedor === 'eu', quanto = `+${j.resumo.valor} para ${eu ? 'você' : j.adversario}`;
    return j.resumo.motivo === 'correu' ? `${eu ? j.adversario + ' correu' : 'Você correu'}. ${quanto}` : quanto;
  }
  if (j.fase === 'rodada') { const u = j.rodadas.at(-1); return u === -1 ? 'Empatou' : u === 'eu' ? 'Você fez a rodada' : `${j.adversario} fez a rodada`; }
  if (j.fase === 'decidir' && !j.minhaVez) return `${j.adversario} está decidindo a mão de ${j.meta - 1}`;
  if (performance.now() < notaAte) return nota;
  return j.fechada && j.fase === 'jogar' && j.minhaVez ? 'Mão às cegas: escolha uma carta' : '';
}

// ---------- ações ----------
async function jogar(tipo, indice) {
  const j = ant;
  if (!j || preso === marca(j)) return;
  preso = marca(j); clicada = indice ?? 0;
  liberar();
  const ok = await enviar({ seq: j.seq, tipo, indice });
  if (!ok && preso === marca(j)) { preso = ''; janela = ''; liberar(); }
}
const pts = (n) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`;
function abrirJanela(j) {
  const d = $('pedido'), decidir = j.fase === 'decidir';
  if (janela !== marca(j)) {
    janela = marca(j);
    $('pedido-titulo').textContent = decidir ? `Mão de ${j.meta - 1}` : j.pedido.nome + '!';
    d.classList.toggle('longo', decidir);
    $('pedido-quem').textContent = decidir ? 'Você está a um passo de ganhar' : `${j.adversario} pediu ${j.pedido.nome.toLowerCase()}`;
    const vale = decidir ? j.valorEspecial : j.pedido.valor;
    $('pedido-vale').textContent = decidir ? `Jogar vale ${pts(vale)}. Correr dá ${pts(j.valor)} para ${j.adversario}.` : `A mão passa a valer ${pts(vale)}. Correr dá ${pts(j.valor)} para ${j.adversario}.`;
    $('pedido-cartas').replaceChildren(...j.cartas.map((c) => carta(c, { manilha: ehManilha(j, c) })));
    $('pedido-vira').hidden = !j.vira;
    $('pedido-vira-carta').replaceChildren(...(j.vira ? [carta(j.vira)] : []));
    // A carta que ele já jogou nesta rodada também pesa na decisão.
    $('pedido-mesa').hidden = !j.mesa[1];
    $('pedido-mesa-carta').replaceChildren(...(j.mesa[1] ? [carta(j.mesa[1], { manilha: ehManilha(j, j.mesa[1]) })] : []));
    const bs = [el('button', { className: 'forte', textContent: decidir ? 'Jogar' : 'Aceitar', onclick: () => jogar('aceitar') })];
    bs.push(el('button', { className: 'correr', textContent: 'Correr', onclick: () => jogar('correr') }));
    if (j.aumento) bs.push(el('button', { className: 'subir', onclick: () => jogar('aumentar') }, `Pedir ${j.aumento.toLowerCase()}`, el('small', { textContent: `vale ${j.valorAumento}` })));
    // Um instante travado, para um clique que já estava a caminho de uma carta não responder sem querer.
    bs.forEach((b) => (b.disabled = true));
    setTimeout(() => bs.forEach((b) => (b.disabled = preso === marca(j))), 350);
    $('pedido-botoes').replaceChildren(...bs);
  } else if (preso === marca(j)) $('pedido-botoes').querySelectorAll('button').forEach((b) => (b.disabled = true));
  if (!d.open) { d.showModal(); $('pedido-titulo').focus(); }
}
const fecharJanela = () => { janela = ''; if ($('pedido').open) $('pedido').close(); };
// Libera ou trava os botões conforme o estado atual. Também roda quando a distribuição termina.
function liberar() {
  const j = ant;
  if (!j) return;
  const pronto = performance.now() >= darAte, livre = pronto && preso !== marca(j), jogando = j.fase === 'jogar';
  for (const b of $('minha-mao').children) b.disabled = !(livre && j.minhaVez && jogando);
  $('b-truco').textContent = (jogando && j.aumento) || 'Truco';
  $('b-truco').disabled = !(livre && jogando && j.aumento);
  $('b-correr').disabled = !(livre && j.minhaVez && jogando);
  if (pronto && j.minhaVez && (j.fase === 'responder' || j.fase === 'decidir')) abrirJanela(j); else fecharJanela();
  const grito = j.fase === 'responder' && !j.minhaVez;
  if (grito) { $('grito-nome').textContent = j.pedido.nome + '!'; $('grito-texto').textContent = `Vale ${pts(j.pedido.valor)}. Esperando resposta de ${j.adversario}`; }
  $('grito').hidden = !grito;
}

export function pararTruco() { ant = null; preso = ''; darAte = 0; notaAte = 0; fecharJanela(); for (const lado of ['eu', 'ele']) $('qp-' + lado).textContent = ''; }

export function desenharTruco(j, { nome, foto, elo, pote, pedir }) {
  enviar = pedir;
  const igual = ant && marca(ant) === marca(j), nova = !ant || ant.mao !== j.mao;
  if (ant?.fase === 'responder' && !ant.minhaVez && j.fase === 'jogar') { nota = `${j.adversario} aceitou! Vale ${pts(j.valor)}`; notaAte = performance.now() + 2500; setTimeout(() => { if (ant) $('aviso-truco').textContent = mensagem(ant); }, 2550); }
  $('aviso-truco').textContent = mensagem(j);
  $('aviso-truco').classList.toggle('depois', j.fase === 'rodada');
  $('pote').textContent = pote;
  $('vez').textContent = j.minhaVez ? 'Sua vez' : ['jogar', 'responder', 'decidir'].includes(j.fase) ? 'Vez do outro' : 'Aguarde';
  $('vez').className = j.minhaVez ? 'minha' : '';
  if (igual) { ant = j; return liberar(); }

  // Onde cada carta estava antes de mexer na mesa.
  const mao = [...$('minha-mao').children].map(lugar), dele = [...$('mao-dele').children].map(lugar);
  const antes = nova ? null : ant;
  let saiu = -1;
  if (antes && j.cartas.length < antes.cartas.length) {
    const m = j.mesa[0];
    saiu = antes.cartas.findIndex((c) => c && m && c.v === m.v && c.n === m.n);
    if (saiu < 0) saiu = Math.min(clicada, mao.length - 1);
  }
  placar(j, nome, foto, elo);
  $('truco').classList.toggle('sem-vira', !j.vira);

  const dar = nova && j.cartas.length === 3 && j.cartasDele === 3 && !j.rodadas.length && !j.mesa[0] && !j.mesa[1];
  if (nova || !antes || j.cartas.length !== antes.cartas.length) {
    const cs = leque(j.cartas.map((c, i) => { const n = carta(c, { tag: 'button', manilha: ehManilha(j, c), onclick: () => jogar('carta', i) }); if (!c) n.setAttribute('aria-label', `Carta fechada ${i + 1}`); return n; }));
    $('minha-mao').replaceChildren(...cs);
    if (saiu >= 0) { const resto = mao.filter((_, i) => i !== saiu); cs.forEach((n, i) => { if (!calmo.matches && resto[i]) { const f = lugar(n); n.animate([{ translate: `${resto[i].x - f.x}px ${resto[i].y - f.y}px` }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' }); } }); }
  }
  if ($('mao-dele').children.length !== j.cartasDele || nova) $('mao-dele').replaceChildren(...leque(Array.from({ length: j.cartasDele }, () => carta(null))));
  if (nova) $('vira').replaceChildren(...(j.vira ? [carta(j.vira)] : []));

  const u = ['rodada', 'mao', 'fim'].includes(j.fase) && j.mesa[0] && j.mesa[1] ? j.rodadas.at(-1) : null;
  ['eu', 'ele'].forEach((lado, i) => {
    const caixa = $('mesa-' + lado), c = j.mesa[i], chave = c ? `${j.mao}:${j.rodadas.length - (u !== null ? 1 : 0)}:${c.v}${c.n}` : '';
    if (caixa.dataset.c !== chave) {
      const velha = caixa.querySelector('.carta');
      if (velha && ant) recolher(velha, ant.rodadas.at(-1));
      caixa.dataset.c = chave;
      caixa.replaceChildren(c ? carta(c, { manilha: ehManilha(j, c) }) : el('div', { className: 'vazia' }));
      if (c && antes) voar(caixa.firstChild, i ? dele.at(-1) : mao[saiu], { virar: i === 1 || !antes.cartas[saiu], bater: true });
      // O tapa soa quando a carta encosta na mesa.
      if (c && antes) { if (!calmo.matches) tocar('carta', { forca: 0.6 }); tocar('bater', { atraso: calmo.matches ? 0 : VOO * 0.87, lado: i ? 0.15 : -0.15 }); }
    }
    const n = caixa.querySelector('.carta');
    if (n && u !== null) { n.classList.toggle('ganhou', u === lado); n.classList.toggle('perdeu', u !== -1 && u !== lado); }
  });

  if (antes) {
    const correu = (j.fase === 'mao' || j.fase === 'fim') && antes.fase !== 'mao' && j.resumo?.motivo === 'correu';
    if (j.fase === 'responder') tocar(j.minhaVez ? 'trucado' : 'truco');
    else if (correu) tocar('correr');
    else if (j.fase === 'jogar' && (antes.fase === 'responder' || antes.fase === 'decidir')) tocar('aceitar');
  }
  ant = j;
  if (dar) for (let i = 0; i < (calmo.matches ? 1 : j.vira ? 7 : 6); i++) tocar('carta', { atraso: i < 6 ? i * PASSO + 40 : 6 * PASSO + 280, forca: 0.8, lado: i === 6 ? -0.4 : 0 });
  if (dar && !calmo.matches) {
    const f = document.querySelector('.feltro').getBoundingClientRect(), b = document.querySelector('.baralho');
    const de = b.offsetWidth && j.vira ? lugar(b) : { x: f.left + Math.max(70, f.width * 0.11), y: f.top + f.height / 2 };
    [...$('minha-mao').children].forEach((n, i) => voar(n, de, { atraso: i * 2 * PASSO, dura: 380, virar: !!j.cartas[i] }));
    [...$('mao-dele').children].forEach((n, i) => voar(n, de, { atraso: (i * 2 + 1) * PASSO, dura: 380 }));
    if (j.vira) voar($('vira').firstChild, de, { atraso: 6 * PASSO + 120, dura: 520, virar: true });
    const falta = 6 * PASSO + (j.vira ? 640 : 380);
    darAte = performance.now() + falta;
    setTimeout(liberar, falta + 20);
  }
  liberar();
}

$('b-truco').onclick = () => jogar('aumentar');
$('b-correr').onclick = () => jogar('correr');
$('pedido').addEventListener('cancel', (e) => e.preventDefault());
// O navegador fecha a janela no segundo Esc mesmo assim: reabre enquanto faltar a resposta.
$('pedido').addEventListener('close', () => { if (janela) setTimeout(liberar); });
