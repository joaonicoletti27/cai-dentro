import { porAvatar } from './avatar.js';
import { tocar } from './som.js';
const $ = (id) => document.getElementById(id);

// A aba de amigos: lista, conversa e convites para jogar.
export function criarAmigos({ el, icone, fichas, mandar, ler, aviso, eu, mesas, modos, verJogador, denunciar, livre }) {
  let A = null, V = { recebidos: [], enviado: null }, aberto = null, conversa = null, achados = null, prazo = { meu: 0, dele: 0 }, visto = 0, buscando = 0;
  const painel = $('amigos'), avatar = (c, extra = '') => porAvatar(el('span', { className: 'avatar ' + extra }), c.nome, c.foto, c.elo);
  const bt = (t, f, classe = 'claro', dica) => { const b = el('button', { type: 'button', className: classe, textContent: t, onclick: async () => { b.disabled = true; try { await f(); } catch (e) { aviso(e.message); } finally { b.disabled = false; } } }); if (dica) b.setAttribute('aria-label', dica); return b; };
  const amizade = (nick, acao) => mandar('amizade', { nick, acao });
  const onde = (a) => (a.situacao === 'partida' ? 'Jogando ' + modos[a.modo] : a.situacao === 'online' ? 'On-line' : 'Off-line');
  const relacao = (nome) => { const tem = (l) => l.some((c) => c.nome === nome); return !A ? 'nada' : tem(A.amigos) ? 'amigos' : tem(A.enviados) ? 'enviado' : tem(A.pedidos) ? 'recebido' : tem(A.bloqueados) ? 'bloqueado' : 'nada'; };

  // ---------- abrir e fechar ----------
  const visivel = () => !painel.hidden;
  function abrir(nick) {
    if (!eu()) return;
    painel.hidden = false; $('aba-amigos').setAttribute('aria-expanded', 'true'); document.body.classList.add('com-amigos');
    if (nick) conversar(nick); else { mostrar(); $('am-titulo').focus({ preventScroll: true }); }
  }
  function fechar() { painel.hidden = true; $('aba-amigos').setAttribute('aria-expanded', 'false'); document.body.classList.remove('com-amigos'); conversa = null; }
  const alternar = () => (visivel() ? fechar() : abrir());
  $('aba-amigos').onclick = $('menu-amigos').onclick = alternar; $('am-fechar').onclick = fechar;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && visivel() && !document.querySelector('dialog[open]')) fechar(); });

  // ---------- lista ----------
  function linha(c, texto, ...botoes) { return el('li', { className: 'am-gente' }, avatar(c), el('div', {}, el('button', { type: 'button', className: 'elo-nick', textContent: c.nome, onclick: () => verJogador(c.nome) }), el('span', { textContent: texto })), ...botoes); }
  function amigo(a) {
    const li = el('li', { className: `am-amigo ${a.situacao}${aberto === a.nome ? ' aberto' : ''}` });
    const topo = el('button', { type: 'button', className: 'am-linha', onclick: () => { aberto = aberto === a.nome ? null : a.nome; mostrar(); } }, el('span', { className: 'am-foto' }, avatar(a), el('i')), el('div', {}, el('b', { textContent: a.nome }), el('span', { textContent: onde(a) })), ...(a.novas ? [el('em', { textContent: a.novas > 99 ? '99+' : a.novas, title: 'mensagens novas' })] : []));
    topo.setAttribute('aria-expanded', aberto === a.nome); li.append(topo);
    if (aberto === a.nome) {
      const chamar = bt('Chamar para jogar', () => convidar(a.nome), 'forte'); chamar.disabled = a.situacao !== 'online';
      li.append(el('div', { className: 'am-acoes' }, chamar, bt('Mensagem', () => conversar(a.nome)), bt('Ver perfil', () => verJogador(a.nome))));
    }
    return li;
  }
  function selo() {
    const n = A ? A.pedidos.length + A.amigos.reduce((s, a) => s + a.novas, 0) : 0;
    document.querySelectorAll('.am-selo').forEach((s) => { s.hidden = !n; s.textContent = n > 99 ? '99+' : n; });
    $('aba-amigos').setAttribute('aria-label', n ? `Amigos, ${n} ${n === 1 ? 'novidade' : 'novidades'}` : 'Amigos');
  }
  function mostrar() {
    $('am-lista').hidden = !!conversa; $('am-conversa').hidden = !conversa;
    if (!A || conversa || !visivel()) return;
    const foco = painel.contains(document.activeElement) && document.activeElement.className === 'am-linha' ? document.activeElement.querySelector('b').textContent : null;
    const parte = (titulo, itens) => (itens.length ? [el('h3', { textContent: titulo }), el('ul', {}, ...itens)] : []);
    const on = A.amigos.filter((a) => a.situacao !== 'offline'), off = A.amigos.filter((a) => a.situacao === 'offline');
    const acao = { nada: (c) => bt('Adicionar', async () => { await amizade(c.nome, 'pedir'); await buscar(); }, 'forte', 'Adicionar ' + c.nome), enviado: () => el('em', { textContent: 'Pedido enviado' }), recebido: (c) => bt('Aceitar', async () => { await amizade(c.nome, 'aceitar'); await buscar(); }, 'forte'), amigos: () => el('em', { textContent: 'Já é amigo' }), bloqueado: () => el('em', { textContent: 'Bloqueado' }) };
    $('am-corpo').replaceChildren(...(achados
      ? achados.length ? parte('Resultado da busca', achados.map((c) => linha(c, `Nível ${c.nivel}`, acao[c.relacao](c)))) : [el('p', { className: 'am-nada', textContent: 'Ninguém com esse nick.' })]
      : [
        ...parte('Pedidos para você', A.pedidos.map((c) => linha(c, 'Quer ser seu amigo', bt('Aceitar', () => amizade(c.nome, 'aceitar'), 'forte', 'Aceitar ' + c.nome), bt('Recusar', () => amizade(c.nome, 'recusar'), 'claro', 'Recusar ' + c.nome)))),
        ...parte(`On-line (${on.length})`, on.map(amigo)), ...parte(`Off-line (${off.length})`, off.map(amigo)),
        ...(A.amigos.length ? [] : [el('p', { className: 'am-nada', textContent: 'Você ainda não tem amigos aqui. Busque pelo nick ou adicione quem jogou com você na tela final.' })]),
        ...parte('Pedidos enviados', A.enviados.map((c) => linha(c, 'Esperando resposta', bt('Cancelar', () => amizade(c.nome, 'cancelar'))))),
        ...parte('Bloqueados', A.bloqueados.map((c) => linha(c, 'Não fala com você', bt('Desbloquear', () => amizade(c.nome, 'desbloquear'))))),
      ]));
    if (foco) [...document.querySelectorAll('.am-linha')].find((b) => b.querySelector('b').textContent === foco)?.focus();
  }
  async function buscar() {
    const q = $('am-busca').value.trim(), minha = ++buscando;
    if ([...q].length < 2) { achados = null; return mostrar(); }
    try { const r = await ler('buscar?nick=' + encodeURIComponent(q)); if (minha === buscando) { achados = r.lista; mostrar(); } } catch (e) { if (minha === buscando) aviso(e.message); }
  }
  let pausa; $('am-busca').oninput = () => { clearTimeout(pausa); pausa = setTimeout(buscar, 300); };
  $('am-form-busca').onsubmit = (e) => { e.preventDefault(); clearTimeout(pausa); buscar(); };

  // ---------- conversa ----------
  const hora = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), diaDe = (ms) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
  async function conversar(nick) {
    conversa = { nick, lista: [], mais: false }; mostrar(); topoDaConversa(); $('cv-lista').replaceChildren(); $('cv-texto').value = '';
    const minha = conversa;
    try { const r = await ler('conversa?nick=' + encodeURIComponent(nick)); if (conversa !== minha) return; minha.lista = r.lista; minha.mais = r.mais; desenharConversa(true); marcarLida(); if (matchMedia('(hover:hover)').matches) $('cv-texto').focus(); } catch (e) { aviso(e.message); conversa = null; mostrar(); }
  }
  const marcarLida = () => { if (conversa && A?.amigos.find((a) => a.nome === conversa.nick)?.novas !== 0) mandar('lida', { nick: conversa.nick }).catch(() => {}); };
  function topoDaConversa() {
    const a = A?.amigos.find((x) => x.nome === conversa.nick); if (!a) return;
    $('cv-quem').replaceChildren(avatar(a), el('div', {}, el('b', { textContent: a.nome }), el('span', { textContent: onde(a) })));
    $('cv-chamar').disabled = a.situacao !== 'online';
  }
  function desenharConversa(fim) {
    const l = $('cv-lista'), sobra = l.scrollHeight - l.scrollTop; let dia = '';
    const itens = conversa.lista.flatMap((m) => { const d = diaDe(m.quando), n = el('li', { className: m.minha ? 'minha' : '' }, el('p', { textContent: m.texto }), el('time', { textContent: hora(m.quando) })); const r = d === dia ? [n] : [el('li', { className: 'cv-dia', textContent: d }), n]; dia = d; return r; });
    l.replaceChildren(...(conversa.mais ? [el('li', { className: 'cv-dia' }, bt('Ver mais antigas', async () => { const c = conversa, r = await ler(`conversa?nick=${encodeURIComponent(c.nick)}&antes=${c.lista[0].id}`); if (conversa !== c) return; c.lista = [...r.lista, ...c.lista]; c.mais = r.mais; desenharConversa(false); }))] : []), ...(itens.length ? itens : [el('li', { className: 'cv-dia', textContent: 'Mande a primeira mensagem.' })]));
    l.scrollTop = fim ? l.scrollHeight : l.scrollHeight - sobra;
  }
  $('cv-voltar').onclick = () => { conversa = null; mostrar(); };
  $('cv-quem').onclick = () => verJogador(conversa.nick);
  $('cv-chamar').onclick = () => convidar(conversa.nick);
  $('cv-form').onsubmit = async (e) => {
    e.preventDefault(); const t = $('cv-texto'), texto = t.value; if (!texto.trim()) return;
    t.value = ''; try { await mandar('mensagem', { nick: conversa.nick, texto }); } catch (x) { if (!t.value) t.value = texto; aviso(x.message); }
  };
  function chegou(m) {
    const aqui = conversa?.nick === m.com && visivel();
    if (aqui && !conversa.lista.some((x) => x.id === m.id)) { conversa.lista.push(m); desenharConversa(true); if (!m.minha && !document.hidden) marcarLida(); }
    // No meio de uma partida, a mensagem espera calada: só o número na aba avisa depois.
    if (!m.minha && livre() && !(aqui && !document.hidden)) { tocar('mensagem'); if (!aqui) aviso(`${m.com}: ${[...m.texto].slice(0, 60).join('')}`); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visivel() && conversa) marcarLida(); });

  // ---------- convites ----------
  function convidar(nick) {
    const d = $('d-convidar'), lista = mesas(), saldo = eu().saldo, pode = lista.filter((s) => s.custo <= saldo);
    $('cd-titulo').textContent = 'Chamar ' + nick; $('cd-erro').textContent = '';
    if (!$('cd-modo').options.length) $('cd-modo').append(...Object.entries(modos).map(([v, t]) => new Option(t, v)));
    const antes = $('cd-sala').value;
    $('cd-sala').replaceChildren(...lista.map((s) => { const o = new Option(`${s.nome} · entrada ${fichas(s.entrada)}`, s.entrada); o.disabled = s.custo > saldo; return o; }));
    $('cd-sala').value = pode.some((s) => s.entrada === +antes) ? antes : pode[0]?.entrada ?? '';
    const nota = () => { const s = lista.find((x) => x.entrada === +$('cd-sala').value); $('cd-nota').textContent = s ? `Cada um paga ${fichas(s.custo)} e quem vencer leva ${fichas(s.premio)}. As fichas só saem se o convite for aceito.` : 'Você não tem fichas para nenhuma sala.'; $('cd-enviar').disabled = !s; };
    $('cd-sala').onchange = nota; nota();
    $('cd-form').onsubmit = async (e) => { e.preventDefault(); $('cd-enviar').disabled = true; $('cd-erro').textContent = ''; try { await mandar('convidar', { nick, modo: $('cd-modo').value, entrada: +$('cd-sala').value }); d.close(); if ($('d-conta').open) $('d-conta').close(); if (matchMedia('(max-width:760px)').matches) fechar(); } catch (x) { $('cd-erro').textContent = x.message; } finally { $('cd-enviar').disabled = false; } };
    d.showModal();
  }
  $('cd-cancelar').onclick = () => $('d-convidar').close();
  function convites(v) {
    V = v; if (v.aviso && livre()) aviso(v.aviso);
    const meu = v.enviado, r = v.recebidos[0], d = $('d-convite'), sala = (e) => mesas().find((s) => s.entrada === e);
    $('convite-meu').hidden = !meu;
    if (meu) { prazo.meu = performance.now() + meu.resta; $('cm-texto').textContent = `Esperando ${meu.nome} responder`; $('cm-jogo').textContent = `${modos[meu.modo]} · ${sala(meu.entrada).nome}`; $('cm-cancelar').onclick = () => mandar('convite', { id: meu.id, acao: 'cancelar' }).catch((e) => aviso(e.message)); }
    if (!r) { if (d.open) d.close(); return relogio(); }
    const s = sala(r.entrada), falta = eu().saldo < s.custo; prazo.dele = performance.now() + r.resta;
    porAvatar($('cv-av'), r.nome, r.foto, r.elo); $('ct-titulo').textContent = `${r.nome} chamou você`; $('ct-jogo').textContent = `${modos[r.modo]} · ${s.nome}`;
    $('ct-nota').textContent = falta ? `Você precisa de ${fichas(s.custo)} fichas para esta sala.` : `Você paga ${fichas(s.custo)}. Quem vencer leva ${fichas(s.premio)}.`;
    $('ct-mais').textContent = v.recebidos.length > 1 ? `Mais ${v.recebidos.length - 1} esperando` : '';
    const responder = (acao) => mandar('convite', { id: r.id, acao }).catch((e) => aviso(e.message));
    $('ct-aceitar').disabled = falta; $('ct-aceitar').onclick = () => responder('aceitar'); $('ct-recusar').onclick = () => responder('recusar'); d.oncancel = (e) => { e.preventDefault(); responder('recusar'); };
    if (!d.open) d.showModal(); $('ct-titulo').focus();
    if (r.id > visto) { visto = r.id; tocar('convite'); }
    relogio();
  }
  function relogio() {
    const seg = (t) => Math.max(0, Math.ceil((t - performance.now()) / 1000)) + 's';
    if (V.enviado) $('cm-tempo').textContent = seg(prazo.meu);
    if (V.recebidos.length) $('ct-recusar').textContent = `Agora não (${seg(prazo.dele)})`;
  }
  setInterval(relogio, 500);

  // ---------- perfil de outro jogador e tela final ----------
  function botoes(j, refazer) {
    const faz = (acao, msg) => async () => { await amizade(j.nome, acao); if (msg) aviso(msg); await refazer(); };
    const p = { nada: ['Adicionar amigo', 'pedir', 'Pedido enviado.'], recebido: ['Aceitar amizade', 'aceitar', 'Agora vocês são amigos.'], enviado: ['Cancelar pedido', 'cancelar'], amigos: ['Desfazer amizade', 'desfazer'], bloqueado: ['Desbloquear', 'desbloquear'] }[j.relacao];
    const principal = bt(p[0], faz(p[1], p[2]), ['nada', 'recebido'].includes(j.relacao) ? 'forte' : 'claro');
    return [
      ...(j.relacao === 'amigos' ? [bt('Mensagem', () => { $('d-conta').close(); abrir(j.nome); }, 'forte')] : []), ...(j.relacao === 'bloqueado' ? [] : [bt('Chamar para jogar', () => convidar(j.nome))]), principal,
      ...(j.relacao === 'bloqueado' ? [] : [bt('Bloquear', faz('bloquear', `${j.nome} não pode mais falar com você nem chamar para jogar.`))]), bt('Denunciar', () => denunciar(j)),
    ];
  }
  // No fim da partida: o convite de amizade para quem acabou de jogar com você.
  let doFim = null;
  function noFim(nome) {
    doFim = nome; const b = $('fim-amigo'), r = nome ? relacao(nome) : null;
    b.hidden = !nome || r === 'bloqueado'; if (b.hidden) return;
    b.disabled = r === 'enviado' || r === 'amigos';
    b.textContent = { nada: `Adicionar ${nome} como amigo`, enviado: 'Pedido de amizade enviado', recebido: `Aceitar amizade de ${nome}`, amigos: `${nome} é seu amigo` }[r];
    b.onclick = async () => { b.disabled = true; try { await amizade(nome, r === 'recebido' ? 'aceitar' : 'pedir'); } catch (e) { aviso(e.message); b.disabled = false; } };
  }

  const eventos = {
    amigos(d) { A = d; if (conversa) { if (!d.amigos.some((a) => a.nome === conversa.nick)) { conversa = null; mostrar(); } else topoDaConversa(); } selo(); mostrar(); if (doFim) noFim(doFim); },
    mensagem: chegou, convites,
    pedido({ nome }) { if (livre()) { tocar('mensagem'); aviso(`${nome} quer ser seu amigo.`); } },
  };
  return {
    receber(tipo, d) { eventos[tipo]?.(d); }, botoes, noFim,
    // Durante a partida a aba some; na tela final ela volta.
    ajustar(mostra) { $('aba-amigos').hidden = !mostra; $('menu-amigos').hidden = !eu(); if (!mostra && visivel()) fechar(); if (!livre() && $('d-convidar').open) $('d-convidar').close(); },
    esquecer() { A = null; V = { recebidos: [], enviado: null }; achados = doFim = null; $('am-busca').value = ''; $('am-corpo').replaceChildren(); fechar(); selo(); $('convite-meu').hidden = true; if ($('d-convite').open) $('d-convite').close(); },
  };
}
