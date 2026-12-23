// Aparência dos itens da loja. Nada aqui muda regra ou física.
import { L, A, LINHA, BOCA, CACAPAS } from './fisica.js';
export const B = 104; // borda de madeira

// Com foto, as cores servem para a barra de força e para enquanto a imagem carrega.
export const TACOS = {
  'taco-casa': { foto: '/img/taco-classico.webp', madeira: ['#f3d59b', '#b67a37'], ponta: '#2f6fb0', faixa: '#17120f', cabo: ['#4a2616', '#2c140a'] },
  'taco-premium': { foto: '/img/taco-premium.webp', madeira: ['#e3b978', '#a8763a'], ponta: '#1f63a8', faixa: '#c9c9c9', cabo: ['#5a3218', '#2b1408'] },
  'taco-shadow': { foto: '/img/taco-shadow.webp', madeira: ['#3a3a3b', '#0e0e0f'], ponta: '#1f63a8', faixa: '#8a8a8a', cabo: ['#2c2c2d', '#0a0a0b'] },
  'taco-bone': { foto: '/img/taco-bone.webp', madeira: ['#ead9ad', '#b39a66'], ponta: '#1f63a8', faixa: '#6b3f22', cabo: ['#e6d6b0', '#a98f62'] },
  'taco-royal': { foto: '/img/taco-royal.webp', madeira: ['#3b3a3c', '#050505'], ponta: '#1f63a8', faixa: '#d9a441', cabo: ['#2a2623', '#070605'] },
  'taco-eclipse': { foto: '/img/taco-eclipse.webp', madeira: ['#4a464c', '#141216'], ponta: '#1f63a8', faixa: '#7a3fc0', cabo: ['#3a343f', '#121014'] },
};
// pano: cor de referência do tecido. A mesa da casa usa a foto do feltro por cima de um verde próprio.
// foto: a mesa inteira vista de cima, 2048 x 1120, já na medida das caçapas e tabelas da física. As cores servem para o truco e para enquanto ela carrega.
// O ?2 muda quando a imagem muda, para o navegador não mostrar a antiga guardada.
export const MESAS = {
  'mesa-casa': { foto: '/img/mesa-classica.webp?2', pano: '#0f5a35', fundo: '#0b4a29', luz: '#2fa86a55', tabela: '#14713f', madeira: ['#6b3319', '#4a2110', '#34160a'], veios: ['#7a3a1c66', '#24100766'] },
  'mesa-boteco': { foto: '/img/mesa-boteco.webp?2', pano: '#144b4a', madeira: ['#8a5a34', '#4e3729', '#351e13'] },
  'mesa-rua': { foto: '/img/mesa-rua.webp?2', pano: '#3a394b', madeira: ['#566064', '#3e4448', '#202427'] },
  'mesa-atlantida': { foto: '/img/mesa-atlantida.webp?2', pano: '#20566f', madeira: ['#3e7882', '#1d4b57', '#0b2632'] },
  'mesa-imperial': { foto: '/img/mesa-imperial.webp?2', pano: '#4e2737', madeira: ['#5a4036', '#3a2230', '#1b1219'] },
  'mesa-eclipse': { foto: '/img/mesa-eclipse.webp?2', pano: '#202b41', madeira: ['#3a4266', '#28304e', '#141a2e'] },
};
export const VERSOS = { 'cartas-casa': '/img/verso-raiz.webp', 'cartas-faroeste': '/img/verso-faroeste.webp', 'cartas-shogun': '/img/verso-shogun.webp', 'cartas-reliquia': '/img/verso-reliquia.webp', 'cartas-imperial': '/img/verso-imperial.webp', 'cartas-draconica': '/img/verso-draconica.webp' };
export const FUNDOS = { 'fundo-casa': null, 'fundo-boteco': '/img/fundo-boteco.webp', 'fundo-sinuca': '/img/fundo-sinuca.webp', 'fundo-praia': '/img/fundo-praia.webp', 'fundo-campo': '/img/fundo-campo.webp', 'fundo-quebrada': '/img/fundo-quebrada.webp' };

// Itens criados no painel: as cores e o desenho escolhidos viram o mesmo formato dos itens de cima.
const mistura = (h, com, q) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - q) + com * q).toString(16).padStart(2, '0')).join('');
const escuro = (h, q) => mistura(h, 0, q), clara = (h, q) => mistura(h, 255, q);
// No truco, a foto do feltro (verde) entra por cima do pano e puxaria a cor. Aqui a conta é feita ao contrário, para sobrar a cor escolhida.
const FOTO = [0.03, 0.22, 0.08];
const semVerde = (h) => '#' + FOTO.map((f, i) => { const alvo = parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16) / 255, k = 1 - 2 * f; return Math.round(255 * (Math.sqrt((1 - k) ** 2 + 4 * k * alvo) - (1 - k)) / (2 * k)).toString(16).padStart(2, '0'); }).join('');
const MOTIVOS = {
  azulejo: (c) => `<path d="M0 0h50v50H0z" fill="none" stroke="${c}" stroke-width="1.6"/><path fill="${c}" d="M0 0h15A15 15 0 0 1 0 15zM50 0v15A15 15 0 0 1 35 0zM50 50H35A15 15 0 0 1 50 35zM0 50V35A15 15 0 0 1 15 50zM25 7Q32 18 25 25Q18 18 25 7zM25 43Q32 32 25 25Q18 32 25 43zM7 25Q18 18 25 25Q18 32 7 25zM43 25Q32 18 25 25Q32 32 43 25z"/>`,
  losangos: (c) => `<path fill="none" stroke="${c}" stroke-width="2.500" d="M25 1L49 25L25 49L1 25z"/><path fill="${c}" d="M25 13L37 25L25 37L13 25z"/>`,
  listras: (c) => `<path stroke="${c}" stroke-width="7" d="M-5 30L30 -5M-5 55L55 -5M20 55L55 20"/>`,
  bolinhas: (c) => `<g fill="${c}"><circle cx="12.500" cy="12.500" r="6"/><circle cx="37.500" cy="37.500" r="6"/></g>`,
};
const emUrl = (s) => "data:image/svg+xml," + encodeURIComponent(s).replace(/[()'*!]/g, (c) => '%' + c.charCodeAt(0).toString(16));
// O que falta em uma mesa sai das duas cores dela.
const completa = (m) => ({ luz: clara(m.pano, 0.4) + '55', tabela: clara(m.pano, 0.1), truco: semVerde(clara(m.pano, 0.08)), veios: [clara(m.madeira[1], 0.22) + '66', escuro(m.madeira[1], 0.6) + '66'], ...m });
for (const id in MESAS) if (MESAS[id].foto) MESAS[id] = completa(MESAS[id]);
export function registrar(itens) {
  for (const { id, tipo, visual: v } of itens ?? []) {
    if (!v) continue;
    if (tipo === 'taco') TACOS[id] = { madeira: [clara(v.madeira, 0.18), escuro(v.madeira, 0.3)], ponta: v.ponta, faixa: v.detalhe, cabo: [clara(v.cabo, 0.12), escuro(v.cabo, 0.5)], ...(['pontas', 'completo'].includes(v.desenho) && { pontas: v.cabo }), ...(['losangos', 'completo'].includes(v.desenho) && { losangos: v.detalhe }), ...(v.desenho === 'completo' && { frisos: [v.detalhe, v.detalhe] }) };
    else if (tipo === 'mesa') MESAS[id] = completa({ pano: v.pano, madeira: [clara(v.madeira, 0.12), v.madeira, escuro(v.madeira, 0.35)] });
    else if (tipo === 'cartas') VERSOS[id] = emUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="150" height="200" viewBox="0 0 150 200" preserveAspectRatio="none"><defs><pattern id="a" width="25" height="25" patternUnits="userSpaceOnUse"><g transform="scale(.5)">${MOTIVOS[v.desenho](v.traco)}</g></pattern></defs><path fill="${v.fundo}" d="M0 0h150v200H0z"/><path fill="url(#a)" d="M12 12h125v175H12z"/><path fill="none" stroke="${v.traco}" stroke-width="3" d="M9 9h132v182H9z"/></svg>`);
    else FUNDOS[id] = emUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 50 50"><path fill="${escuro(v.traco, 0.62)}" d="M0 0h50v50H0z"/><g opacity=".75">${MOTIVOS[v.desenho](v.traco)}</g></svg>`);
  }
}

let foto = null; const esperando = new Set();
function fotoDoFeltro() { if (!foto) { foto = new Image(); foto.onload = () => { for (const f of esperando) f(); }; foto.src = '/img/feltro.jpg'; } return foto; }
export function aoCarregarFeltro(f) { esperando.add(f); fotoDoFeltro(); }

// Fotos dos tacos e das mesas. Tacos: 2000 x 240, com a ponta em x = 1942,5 e o eixo no meio. Cada uma é reduzida uma vez só para o tamanho da tela.
const fotos = new Map(), reduzidas = new Map(), FOTO_ESCALA = 2.1, PONTA = 1942.5, EIXO = 119.5;
function fotoDe(id) {
  const src = (TACOS[id] ?? MESAS[id])?.foto; if (!src) return null;
  if (!fotos.has(id)) { const i = new Image(); i.onload = () => { for (const f of esperando) f(); }; i.src = src; fotos.set(id, i); }
  const i = fotos.get(id); return i.complete && i.naturalWidth ? i : null;
}
function reduzida(id, foto, tamanho) {
  const k = Math.min(1, tamanho), chave = id + k.toFixed(3); if (k === 1) return foto;
  if (!reduzidas.has(chave)) {
    if (reduzidas.size > 24) reduzidas.clear();
    // De metade em metade, para os detalhes finos não serrilharem.
    let de = foto, l = foto.naturalWidth, a = foto.naturalHeight; const fim = [Math.max(1, Math.round(l * k)), Math.max(1, Math.round(a * k))];
    do { l = Math.max(fim[0], Math.ceil(l / 2)); a = Math.max(fim[1], Math.ceil(a / 2)); const c = document.createElement('canvas'); c.width = l; c.height = a; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(de, 0, 0, l, a); de = c; } while (l > fim[0]);
    reduzidas.set(chave, de);
  }
  return reduzidas.get(chave);
}

// Ponta do taco em x = 0, cabo para a esquerda. O tamanho é o mesmo em todos.
export const TACO = 900;
export function pintarTaco(g, item, escala) {
  const v = TACOS[item] ?? TACOS['taco-casa'], c = TACO;
  const forma = (de, ate, l1, l2, cor) => { g.fillStyle = cor; g.beginPath(); g.moveTo(-de, -l1); g.lineTo(-ate, -l2); g.lineTo(-ate, l2); g.lineTo(-de, l1); g.fill(); };
  const redondo = ([a, b], l) => { const m = g.createLinearGradient(0, -l, 0, l); m.addColorStop(0, a); m.addColorStop(1, b); return m; };
  g.shadowColor = '#0008'; g.shadowBlur = 10 * escala; g.shadowOffsetY = 10 * escala;
  const foto = fotoDe(item);
  if (foto) { g.imageSmoothingQuality = 'high'; g.drawImage(reduzida(item, foto, escala / FOTO_ESCALA), -PONTA / FOTO_ESCALA, -EIXO / FOTO_ESCALA, 2000 / FOTO_ESCALA, 240 / FOTO_ESCALA); g.shadowColor = 'transparent'; return; }
  forma(14, c, 7, 14, redondo(v.madeira, 14)); g.shadowColor = 'transparent';
  forma(0, 9, 7, 7, v.ponta); forma(9, 24, 7, 7, '#f7f2e6');
  if (v.pontas) for (const [y, n] of [[-6, 0.5], [0, 0.44], [6, 0.5]]) { g.fillStyle = v.pontas; g.beginPath(); g.moveTo(-c * n, y * 0.9); g.lineTo(-c * 0.69, y - 4); g.lineTo(-c * 0.69, y + 4); g.fill(); }
  forma(c * 0.68, c * 0.7, 12, 12, v.faixa); forma(c * 0.7, c, 12, 15, redondo(v.cabo, 15));
  if (v.losangos) for (const k of [0.76, 0.81, 0.86, 0.91]) { const x = -c * k; g.fillStyle = v.losangos; g.beginPath(); g.moveTo(x - 17, 0); g.lineTo(x, -7); g.lineTo(x + 17, 0); g.lineTo(x, 7); g.fill(); }
  if (v.frisos) { forma(c * 0.72, c * 0.727, 12.5, 12.5, v.frisos[0]); forma(c * 0.95, c * 0.957, 14.6, 14.6, v.frisos[1]); forma(c * 0.965, c * 0.972, 14.7, 14.7, v.frisos[0]); }
}
// Mesa inteira, já com caçapas. Serve para o jogo e para a prévia da loja.
export function pintarMesa({ largura, altura, escala, vertical = false, modo, item }) {
  const v = MESAS[item] ?? MESAS['mesa-casa'], feltro = fotoDoFeltro();
  const cv = document.createElement('canvas'); cv.width = largura; cv.height = altura;
  const q = cv.getContext('2d'), W = L + 2 * B, H = A + 2 * B, N = 40;
  q.scale(escala, escala); if (vertical) q.transform(0, 1, -1, 0, H, 0);
  const foto = fotoDe(item);
  if (foto) { q.imageSmoothingQuality = 'high'; q.drawImage(reduzida(item, foto, (escala * W) / foto.naturalWidth), 0, 0, W, H); return cv; }
  q.fillStyle = v.madeira[1]; q.beginPath(); q.roundRect(0, 0, W, H, 78); q.fill(); q.clip();
  // veios da madeira
  let semente = 7; const ale = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { q.strokeStyle = ale() > 0.5 ? v.veios[0] : v.veios[1]; q.lineWidth = 1 + ale() * 3; const lado = i % 4, d = ale() * (B - N), a = ale() * (lado < 2 ? W : H), n = 120 + ale() * 420; q.beginPath(); if (lado < 2) { const y = lado ? H - d : d; q.moveTo(a, y); q.lineTo(a + n, y + ale() * 6 - 3); } else { const x = lado === 2 ? d : W - d; q.moveTo(x, a); q.lineTo(x + ale() * 6 - 3, a + n); } q.stroke(); }
  q.strokeStyle = '#00000088'; q.lineWidth = 8; q.beginPath(); q.roundRect(0, 0, W, H, 78); q.stroke();
  q.translate(B, B);
  q.fillStyle = v.fundo ?? v.pano; q.fillRect(-N, -N, L + 2 * N, A + 2 * N);
  if (feltro.complete && feltro.naturalWidth) { q.save(); if (v.fundo) q.globalAlpha = 0.75; else { q.globalAlpha = 0.5; q.globalCompositeOperation = 'soft-light'; } q.beginPath(); q.rect(-N, -N, L + 2 * N, A + 2 * N); q.clip(); for (let x = -N; x < L + N; x += 700) for (let y = -N; y < A + N; y += 700) q.drawImage(feltro, x, y, 701, 701); q.restore(); }
  const luz = q.createRadialGradient(L / 2, A / 2, 100, L / 2, A / 2, 1150); luz.addColorStop(0, v.luz); luz.addColorStop(1, '#00000055'); q.fillStyle = luz; q.fillRect(0, 0, L, A);
  // tabelas
  const borda = (p) => { q.fillStyle = v.tabela; q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.shadowColor = '#000b'; q.shadowBlur = 16 * escala; q.fill(); q.shadowColor = 'transparent'; };
  for (const [a, b] of [[64, L / 2 - BOCA], [L / 2 + BOCA, L - 64]]) { borda([[a - 34, -N], [b + 12, -N], [b, 0], [a, 0]]); borda([[a - 34, A + N], [b + 12, A + N], [b, A], [a, A]]); }
  borda([[-N, 30], [-N, A - 30], [0, A - 64], [0, 64]]); borda([[L + N, 30], [L + N, A - 30], [L, A - 64], [L, 64]]);
  q.strokeStyle = '#ffffff38'; q.lineWidth = 4; q.beginPath(); q.moveTo(LINHA, 0); q.lineTo(LINHA, A); q.stroke();
  // marcas e detalhes
  const M = -(B + N) / 2, losango = (x, y) => { q.fillStyle = '#f4ead9'; q.beginPath(); q.moveTo(x, y - 9); q.lineTo(x + 7, y); q.lineTo(x, y + 9); q.lineTo(x - 7, y); q.fill(); };
  for (const k of [1, 2, 3, 5, 6, 7]) { losango((L * k) / 8, M); losango((L * k) / 8, A - M); }
  for (const k of [1, 2, 3]) { losango(M, (A * k) / 4); losango(L - M, (A * k) / 4); }
  if (modo === 'bola8') { q.strokeStyle = '#fb5b00'; q.lineWidth = 7; for (const sx of [1, -1]) for (const sy of [1, -1]) { const X = (x) => (sx > 0 ? x : L - x), Y = (y) => (sy > 0 ? y : A - y); q.beginPath(); q.moveTo(X(75), Y(M - 8)); q.lineTo(X(190), Y(M - 8)); q.lineTo(X(215), Y(M + 14)); q.stroke(); q.beginPath(); q.moveTo(X(M - 8), Y(75)); q.lineTo(X(M - 8), Y(165)); q.lineTo(X(M + 14), Y(190)); q.stroke(); } }
  for (const [x, y] of CACAPAS) {
    const meio = x === L / 2, cx = meio ? x : x ? L + 12 : -12, cy = meio ? (y ? A + 34 : -34) : y ? A + 12 : -12, r = meio ? 54 : 66;
    const c = q.createLinearGradient(cx - r, cy - r, cx + r, cy + r); c.addColorStop(0, '#6d6762'); c.addColorStop(0.5, '#2b2725'); c.addColorStop(1, '#4b4541');
    q.fillStyle = c; q.beginPath(); q.arc(cx, cy, r + 13, 0, 7); q.fill();
    const f = q.createRadialGradient(cx, cy + 10, 6, cx, cy, r); f.addColorStop(0, '#000'); f.addColorStop(0.75, '#0c0806'); f.addColorStop(1, '#2a1b13'); q.fillStyle = f; q.beginPath(); q.arc(cx, cy, r, 0, 7); q.fill();
  }
  return cv;
}

// Troca a aparência da página: verso das cartas, pano do truco, taco dos comandos e fundo de jogo.
const url = (f) => (f ? `url(${f})` : '');
const por = (n, nome, valor) => (valor ? n.style.setProperty(nome, valor) : n.style.removeProperty(nome));
// Na mesa a carta é pequena: usa uma cópia já reduzida, senão o desenho fino vira granulado.
export const versoNaMesa = (id) => { const f = VERSOS[id]; return !f ? '' : f.startsWith('data:') ? url(f) : `image-set(url(${f.replace('.webp', '-p.webp')}) 1x, url(${f.replace('.webp', '-m.webp')}) 2x)`; };
const baixados = new Set(), baixar = (f) => { if (f && !f.startsWith('data:') && !baixados.has(f)) { baixados.add(f); new Image().src = f.replace('.webp', devicePixelRatio > 1 ? '-m.webp' : '-p.webp'); } };
export function vestir(usa, usaDele) {
  fotoDe(usa?.taco); fotoDe(usaDele?.taco); baixar(VERSOS[usa?.cartas]); // já baixa antes de aparecer
  fotoDe(usa?.mesa);
  const $ = (id) => document.getElementById(id), t = TACOS[usa?.taco] ?? TACOS['taco-casa'], jogo = $('jogo');
  por(jogo, '--verso', versoNaMesa(usa?.cartas)); // o baralho inteiro, só na tela de quem usa
  vestirFeltro(document.querySelector('#truco .feltro'), usa?.mesa);
  for (const [n, c] of [['--t1', t.madeira[0]], ['--t2', t.madeira[1]], ['--t3', t.ponta]]) por($('sinuca'), n, c);
  // O fundo veste só a tela da partida: páginas, loja e resultado ficam sempre lisos.
  const f = FUNDOS[usa?.fundo]; jogo.toggleAttribute('data-fundo', !!f); jogo.toggleAttribute('data-foto', !!f && !f.startsWith('data:')); // foto preenche a tela; estampa do painel se repete
  por(jogo, '--papel', url(f));
}
export function vestirFeltro(n, item) {
  const m = MESAS[item], outra = !!m && item !== 'mesa-casa';
  n.classList.toggle('tingido', outra);
  for (const [nome, i] of [['--mad1', 0], ['--mad2', 1], ['--mad3', 2]]) por(n, nome, outra && m.madeira[i]);
  por(n, '--pano', outra && m.truco);
}
