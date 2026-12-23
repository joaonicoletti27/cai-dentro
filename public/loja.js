import { L, A, R } from './fisica.js';
import { criarEsfera, pintarEsfera } from './esfera.js';
import { corDaBola } from './sinuca.js';
import { carta } from './truco.js';
import { tocar } from './som.js';
import { B, TACO, TACOS, VERSOS, FUNDOS, aoCarregarFeltro, pintarMesa, pintarTaco, versoNaMesa, vestirFeltro } from './visual.js';
const $ = (id) => document.getElementById(id);

// Loja (só o que ainda dá para comprar) e inventário (tudo o que é da pessoa).
export function criarLoja({ el, fichas, aviso, mandar, comConta, eu, publico }) {
  let vista = '', acervo = '', categoria = '', aberto = null;
  const telas = new Set();
  aoCarregarFeltro(() => { for (const f of telas) f(); });
  const tem = (i) => !i.preco || !!eu()?.itens.includes(i.id), usando = (i) => (eu() ? eu().usa[i.tipo] === i.id : !i.preco);

  // ---------- desenhos ----------
  function tela(l, h, pintar) { const c = el('canvas', { width: l, height: h }); pintar(c.getContext('2d'), l, h); return c; }
  function taco(i, grande) {
    // O pano vem do estilo; aqui vai só o taco, com o cabo inteiro à vista.
    const pintar = (g) => {
      g.clearRect(0, 0, 960, 600);
      const um = (x, y, e, giro) => { g.save(); g.translate(x, y); g.rotate(giro); g.scale(e, e); pintarTaco(g, i.id, e); g.restore(); };
      const e = 1.9, cabo = (x, y) => um(x + TACO * e * Math.cos(0.3), y - TACO * e * Math.sin(0.3), e, -0.3);
      // Na vitrine, o cabo e a ponta de perto. Na prévia grande, o cabo de perto e o taco inteiro.
      if (grande) { cabo(60, 340); um(930, 500, 0.98, 0); } else { cabo(60, 420); um(840, 455, e, -0.3); }
    };
    const c = tela(960, 600, pintar); if (TACOS[i.id]?.foto) telas.add(() => pintar(c.getContext('2d'))); return c;
  }
  function mesa(i, grande) {
    const l = grande ? 1100 : 640, escala = l / (L + 2 * B), h = Math.round((A + 2 * B) * escala), c = el('canvas', { width: l, height: h });
    const pintar = () => {
      const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, l, h);
      g.drawImage(pintarMesa({ largura: l, altura: h, escala, modo: 'bola8', item: i.id }), 0, 0);
      g.setTransform(escala, 0, 0, escala, B * escala, B * escala);
      const bolas = [[0, 0.24, 0.5]]; let id = 1;
      for (let f = 0; f < 5; f++) for (let k = 0; k <= f; k++) bolas.push([id++, 0.64 + (f * R * 1.76) / L, 0.5 + ((k - f / 2) * 2.04 * R) / A]);
      for (const [n, x, y] of bolas) { g.fillStyle = '#0006'; g.beginPath(); g.ellipse(x * L + 7, y * A + 12, R, R, 0, 0, 7); g.fill(); pintarEsfera(g, criarEsfera(false), n, corDaBola('bola8', n), x * L, y * A, escala, false); }
    };
    telas.add(pintar); pintar(); return c;
  }
  const naMesa = (item, ...cartas) => { const n = el('div', { className: 'feltro' }, ...cartas); vestirFeltro(n, item); return n; };
  function desenho(i, grande) {
    const n = el('div', { className: `arte a-${i.tipo}${grande ? ' grande' : ''}` });
    n.setAttribute('role', 'img'); n.setAttribute('aria-label', `${i.nome}: ${i.texto}`);
    if (i.tipo === 'taco') n.append(taco(i, grande));
    else if (i.tipo === 'cartas') {
      const cs = [null, null, ...(grande ? [{ v: 'A', n: 'espadas' }, { v: '7', n: 'copas' }] : [null])].map((c) => carta(c)), f = naMesa('mesa-casa', ...cs);
      f.style.setProperty('--verso', grande ? `url(${VERSOS[i.id]})` : versoNaMesa(i.id)); n.append(f);
    } else if (i.tipo === 'mesa') { n.append(mesa(i, grande)); if (grande) n.append(naMesa(i.id, ...[{ v: '3', n: 'ouros' }, { v: 'K', n: 'paus' }, null].map((c) => carta(c)))); }
    else { // a mesa no meio e o fundo em volta, como na partida
      n.style.setProperty('--papel', FUNDOS[i.id] ? `url(${grande ? FUNDOS[i.id] : FUNDOS[i.id].replace('.webp', '-p.webp')})` : 'none'); n.classList.toggle('cena', !FUNDOS[i.id]?.startsWith('data:'));
      n.append(naMesa('mesa-casa', carta({ v: 'A', n: 'espadas' }), carta(null), carta({ v: '7', n: 'copas' }))); if (grande) n.append(mesa({ id: 'mesa-casa' }, true));
    }
    return n;
  }
  const guardados = new Map();
  const pronto = (i, onde, grande) => { const k = onde + i.id; if (!guardados.has(k)) guardados.set(k, desenho(i, grande)); return guardados.get(k); };

  // ---------- comprar e usar ----------
  const preco = (i) => (tem(i) ? 'Já é seu' : `${fichas(i.preco)} fichas`);
  const ONDE = { taco: 'Seu adversário também vê o seu taco. A mira e a força são iguais em todos.', cartas: 'Muda só o verso. A frente continua igual, fácil de ler. Vale para o baralho inteiro na sua tela. Só você vê; o adversário continua com o baralho dele.', mesa: 'Vale para a sinuca e para o truco. Só você vê; o adversário continua com a mesa dele.', fundo: 'Aparece em volta da mesa, só durante a partida, no truco e na sinuca. Só você vê.' };
  async function usar(i) { try { await mandar('usar', { item: i.id }); tocar('aceitar', { forca: 0.6 }); return true; } catch (e) { aviso(e.message); } }
  const usarAgora = (i) => el('button', { type: 'button', className: 'forte', textContent: 'Usar agora', onclick: async (e) => { e.target.disabled = true; if (await usar(i)) { $('d-item').close(); aviso(`${i.nome} está em uso.`); } else e.target.disabled = false; } });
  function comprarBotao(i) {
    const falta = eu() && eu().saldo < i.preco, b = el('button', { type: 'button', className: 'forte', textContent: falta ? 'Faltam fichas' : 'Comprar', disabled: !!falta });
    b.setAttribute('aria-label', `${b.textContent}: ${i.nome}`);
    b.onclick = () => comConta(async () => {
      if (tem(i)) return ver(i);
      b.disabled = true; aberto = null; // daqui em diante, quem troca o conteúdo da janela é a compra
      try { await mandar('comprar', { item: i.id, preco: i.preco }); tocar('vitoria', { forca: 0.5 }); if ($('d-item').open) comprado(i); else aviso(`${i.nome} foi para o seu inventário.`); }
      catch (e) { aviso(e.message); b.disabled = false; aberto = i.id; }
    });
    return b;
  }
  function janela(i, classe, ...partes) {
    const d = $('d-item'), fechar = el('button', { type: 'button', className: 'icone j-fechar', textContent: '×', onclick: () => d.close() }); fechar.setAttribute('aria-label', 'Fechar');
    d.classList.toggle('comprado', classe); d.replaceChildren(...partes, fechar); if (!d.open) d.showModal();
  }
  function ver(i) {
    aberto = i.id; const saldo = eu()?.saldo;
    const nota = !tem(i) && saldo != null ? (saldo >= i.preco ? `Você tem ${fichas(saldo)} e fica com ${fichas(saldo - i.preco)}.` : `Você tem ${fichas(saldo)}. Faltam ${fichas(i.preco - saldo)}.`) : '';
    janela(i, false, desenho(i, true), el('div', { className: 'it-texto' }, el('h2', { id: 'it-nome', textContent: i.nome }), el('p', { textContent: i.texto }), el('p', { className: 'nota', textContent: ONDE[i.tipo] })), el('div', { className: 'it-pe' }, el('p', {}, el('b', { textContent: preco(i) }), nota), tem(i) ? usarAgora(i) : comprarBotao(i)));
  }
  // O item já saiu da loja; aqui ele aparece brilhando, com o próximo passo na mão.
  function comprado(i) {
    const selo = el('b', { className: 'it-selo', textContent: 'É seu!' }), arte = el('div', { className: 'it-premio' }, desenho(i, true), selo), agora = usarAgora(i);
    janela(i, true, arte, el('div', { className: 'it-texto' }, el('h2', { id: 'it-nome', textContent: i.nome }), el('p', { textContent: 'Foi para o seu inventário.' })), el('div', { className: 'it-pe' }, el('button', { type: 'button', className: 'claro', textContent: 'Ver inventário', onclick: () => { $('d-item').close(); location.hash = 'inventario'; } }), agora));
    agora.focus({ preventScroll: true });
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    selo.animate([{ transform: 'rotate(-24deg) scale(2.4)', opacity: 0 }, { transform: 'rotate(-6deg) scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-8deg) scale(1)' }], { duration: 420, delay: 180, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
    for (let n = 0; n < 26; n++) {
      const p = el('i', { className: 'it-papel' }), a = Math.PI * (1 + n / 25), f = 130 + (n * 53) % 170; p.style.background = ['#fb5b00', '#f5b400', '#fff', '#22b36b', '#2b9be0'][n % 5]; arte.append(p);
      p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * f * 1.4}px,${Math.sin(a) * f * 0.7}px) rotate(${n * 40}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * f * 1.7}px,${Math.sin(a) * f * 0.7 + 240}px) rotate(${n * 97}deg)`, opacity: 0 }], { duration: 1500, delay: 260, fill: 'both', easing: 'cubic-bezier(.1,.8,.4,1)' }).onfinish = () => p.remove();
    }
  }
  $('d-item').addEventListener('close', () => { if (!$('d-item').open) { aberto = null; $('d-item').replaceChildren(); } });

  // ---------- páginas ----------
  const aVenda = (tipo) => publico().loja.itens.some((i) => i.tipo === tipo && i.ativo && !tem(i));
  function comprarDaVitrine(i) { const b = comprarBotao(i); if (!b.disabled) b.onclick = () => ver(i); return b; }
  function vazia(tipo, titulo) {
    if (aVenda(tipo)) return '';
    const tudo = publico().loja.itens.some((i) => i.tipo === tipo && i.preco && tem(i));
    return el('div', { className: 'loja-vazia' }, el('p', {}, el('b', { textContent: tudo ? 'Você já tem tudo daqui' : 'Nada à venda por enquanto' }), tudo ? `Está tudo no seu inventário.` : 'Volte outro dia.'), ...(tudo ? [el('button', { type: 'button', className: 'claro', textContent: 'Ver inventário', onclick: () => { location.hash = 'inventario'; } })] : []));
  }
  function desenhar() {
    const loja = publico().loja; if (!loja) return;
    const chave = JSON.stringify([eu()?.itens, eu()?.usa, eu()?.saldo, categoria, loja.itens]); if (chave === vista) return; vista = chave;
    const cats = Object.entries(loja.categorias);
    $('loja-filtro').replaceChildren(...[['', 'Tudo'], ...cats].map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, className: k === categoria ? 'ativo' : '', onclick: () => { categoria = k; desenhar(); } }); b.setAttribute('aria-pressed', k === categoria); return b; }));
    $('loja-itens').replaceChildren(...cats.filter(([k]) => !categoria || k === categoria).map(([k, t]) => el('section', {}, el('h2', { textContent: t }), el('div', { className: 'vitrine' }, ...loja.itens.filter((i) => i.tipo === k && i.ativo && !tem(i)).map((i) => {
      const olhar = el('button', { type: 'button', className: 'it-ver', onclick: () => ver(i) }, pronto(i, 'loja')); olhar.setAttribute('aria-label', `Ver ${i.nome} em tamanho grande`);
      return el('article', { className: 'item' }, olhar, el('div', {}, el('h3', { textContent: i.nome }), el('span', { textContent: preco(i) })), comprarDaVitrine(i));
    })), vazia(k, t))));
    if (aberto && $('d-item').open) ver(loja.itens.find((i) => i.id === aberto));
  }
  function inventario() {
    const loja = publico().loja; if (!loja || !eu()) return;
    const chave = JSON.stringify([eu().itens, eu().usa, loja.itens]); if (chave === acervo) return; acervo = chave;
    const foco = document.activeElement?.dataset?.item;
    $('inv-partes').replaceChildren(...Object.entries(loja.categorias).map(([tipo, titulo]) => {
      const meus = loja.itens.filter((i) => i.tipo === tipo && tem(i)), atual = meus.find(usando) ?? meus[0];
      const escolher = (i) => {
        const on = i === atual, b = el('button', { type: 'button', className: 'inv-item' + (on ? ' ativo' : '') }, pronto(i, 'inv'), el('b', { textContent: i.nome }), el('span', { textContent: on ? 'Em uso' : 'Usar' }));
        b.dataset.item = i.id; b.setAttribute('aria-pressed', on); b.onclick = () => { if (!on) usar(i); }; return b;
      };
      return el('section', { className: 'cartao inv-parte' }, el('div', { className: 'inv-palco' }, pronto(atual, 'palco', true), el('div', {}, el('em', { textContent: 'Em uso' }), el('b', { textContent: atual.nome }), el('p', { textContent: atual.texto }))),
        el('div', { className: 'inv-lado' }, el('h2', { textContent: titulo }), el('p', { className: 'nota', textContent: ONDE[tipo] }), el('div', { className: 'inv-itens' }, ...meus.map(escolher), ...(aVenda(tipo) ? [el('button', { type: 'button', className: 'inv-mais', textContent: 'Ver mais na loja', onclick: () => { categoria = tipo; vista = ''; location.hash = 'loja'; } })] : []))));
    }));
    if (foco) document.querySelector(`#inv-partes [data-item="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
  }
  return { desenhar, inventario, desenho, esquecer() { vista = acervo = ''; if ($('d-item').open) $('d-item').close(); } };
}
