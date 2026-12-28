import { porAvatar } from './avatar.js';
import { registrar } from './visual.js';
import { capaDe } from './torneios.js';
const $ = (id) => document.getElementById(id);
const ABAS = { painel: 'Painel', jogadores: 'Jogadores', torneios: 'Torneios', loja: 'Loja', ajustes: 'Ajustes', denuncias: 'Denúncias', registro: 'Registro' };
const TIPOS = { entrada: 'Entrada em sala', premio: 'Prêmio de partida', devolucao: 'Devolução', 'boas-vindas': 'Boas-vindas', recarga: 'Recarga grátis', loja: 'Compra na loja', 'premio-ranking': 'Prêmio do ranking', inscricao: 'Inscrição em torneio', 'premio-torneio': 'Prêmio de torneio', ajuste: 'Ajuste da casa', emissao: 'Emissão' };
const CAPAS = { baralho: 'Quatro ases', bolas: 'Pirâmide de bolas', cafe: 'Café com Truco', giz: 'Primeiro Giz', 'meio-dia': 'Truco do Meio-Dia', buteco: 'Sinuca de Buteco', sesta: 'Sesta Mineira', cacapa: 'Caçapa de Ouro', zap: 'Happy Hour do Zap', rei: 'Rei da Mesa', queijo: 'Truco, Queijo e Prosa', tabela: 'Tabela e Fé', barao: 'Mão de Ferro', saideira: 'Saideira', coruja: 'Coruja do Pano Verde' };
const DESENHOS = { liso: 'Liso', pontas: 'Pontas', losangos: 'Losangos', completo: 'Pontas, losangos e frisos', azulejo: 'Azulejo', listras: 'Listras', bolinhas: 'Bolinhas' };
const CORES = {
  taco: [['madeira', 'Madeira', '#d9a35b'], ['cabo', 'Cabo', '#7a1f2b'], ['detalhe', 'Detalhes', '#f3cf6d'], ['ponta', 'Ponta', '#2f6fb0']],
  cartas: [['fundo', 'Fundo', '#0f5a35'], ['traco', 'Desenho', '#f3cf6d']], mesa: [['pano', 'Pano', '#1d6f96'], ['madeira', 'Madeira', '#6b4224']], fundo: [['traco', 'Desenho', '#c94400']],
};
const DE = { taco: ['liso', 'pontas', 'losangos', 'completo'], cartas: ['azulejo', 'losangos', 'listras', 'bolinhas'], mesa: null, fundo: ['azulejo', 'losangos', 'listras', 'bolinhas'] };

export function criarAdmin({ el, fichas, token, aviso, modos, onde, irPara, perguntar, google, desenhoDoItem, categorias }) {
  let S = null, vez = 0, busca = '', soSuspensos = false, folha = 0;
  const raiz = $('p-admin'), visivel = () => !raiz.hidden && !$('miolo').hidden && !document.hidden;
  const quando = (ms) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const numero = (n) => n.toLocaleString('pt-BR');
  const botao = (t, f, classe = 'claro') => el('button', { type: 'button', className: classe, textContent: t, onclick: f });
  const nota = (t) => el('p', { className: 'nota', textContent: t });
  const cartao = (titulo, ...n) => el('section', { className: 'cartao' }, el('h2', { textContent: titulo }), ...n);
  const foto = (p) => porAvatar(el('span', { className: 'avatar' }), p.nome, p.foto);
  // "1.250,50" vira centésimos. Ponto no lugar da vírgula é recusado, para ninguém errar o valor.
  function centavos(t, nome = 'Fichas') { const v = String(t).trim(); if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(v)) throw new Error(`${nome}: escreva assim: 1.250 ou 1250,50`); return Math.round(Number(v.replaceAll('.', '').replace(',', '.')) * 100); }

  async function falar(rota, dados) {
    let r, d;
    try { r = await fetch('/api/admin/' + rota, { method: dados ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token(), ...(dados && { 'Content-Type': dados instanceof Blob ? 'image/jpeg' : 'application/json' }) }, ...(dados && { body: dados instanceof Blob ? dados : JSON.stringify(dados) }) }); d = await r.json(); } catch { throw new Error('Sem conexão com o site'); }
    if (r.status === 423) { if ($('d-conta').open) $('d-conta').close(); S = null; abrir(); }
    if (!r.ok) throw Object.assign(new Error(d.erro), { status: r.status });
    return d;
  }
  const mudar = (rota, msg) => async (dados) => { await falar(rota, dados); aviso(msg); mostrar(); };

  // ---------- porta de entrada ----------
  async function abrir() {
    const minha = ++vez;
    if (!token()) return irPara('inicio');
    try { S = await falar('estado'); } catch (e) { if (minha === vez) { raiz.replaceChildren(); if (e.status === 404) irPara('inicio'); else aviso(e.message); } return; }
    if (minha !== vez) return;
    if (S.aberta) return mostrar();
    porta();
  }
  function porta(pedeCodigo = false, atual = '') {
    const form = el('form', { className: 'e-form' }), erro = el('p', { className: 'f-erro' }); erro.setAttribute('role', 'alert');
    const campo = (rotulo, props, dica) => el('label', {}, rotulo, el('input', { required: true, ...props }), ...(dica ? [el('small', { textContent: dica })] : []));
    const pagina = (titulo, ...n) => raiz.replaceChildren(el('section', { className: 'cartao adm-porta' }, el('h1', { textContent: titulo }), ...n));
    if (!S.protegida) return pagina('Página do dono', nota('Primeiro proteja sua conta com e-mail e senha. Depois volte aqui.'), botao('Ir para o perfil', () => irPara('perfil'), 'forte'));
    if (!S.temSenha && S.google && !S.confirmado) return pagina(S.dono ? 'Confirme que é você' : 'Página do dono', nota('Sua conta entra pelo Google. Confirme lá e depois volte a esta página.'), botao('Confirmar no Google', () => google('confirmar').catch((e) => aviso(e.message)), 'forte'));
    if (!S.dono) form.append(campo('Código do dono', { name: 'codigo', autocomplete: 'off', autocapitalize: 'characters', maxLength: 20 }, 'Está no arquivo dados/codigo-do-dono.txt, no computador do site.'));
    if (S.temSenha && !pedeCodigo) form.append(campo('Sua senha', { name: 'atual', type: 'password', autocomplete: 'current-password' }));
    if (pedeCodigo) form.append(campo('Código de 6 números', { name: 'codigo', inputMode: 'numeric', autocomplete: 'one-time-code', className: 'codigo', maxLength: 7 }, 'Mandamos para o seu e-mail. Vale por 15 minutos.'));
    form.append(erro, el('button', { className: 'forte', textContent: S.dono ? 'Abrir o painel' : 'Virar dono do site' }));
    form.onsubmit = async (e) => {
      e.preventDefault(); const b = form.lastChild; if (b.disabled) return; b.disabled = true; erro.textContent = '';
      const d = { atual, ...Object.fromEntries(new FormData(form)) };
      try { const r = await falar(S.dono ? 'abrir' : 'assumir', d); if (r.codigo) return porta(true, d.atual); S = { ...S, dono: true, aberta: true }; mostrar(); } catch (x) { erro.textContent = x.message; } finally { b.disabled = false; }
    };
    pagina(S.dono ? 'Confirme que é você' : 'Página do dono', nota(S.dono ? 'O painel fecha sozinho depois de 15 minutos parado.' : 'O site ainda não tem dono. Quem usar o código fica com esta página, uma vez só.'), form);
    form.querySelector('input')?.focus();
  }

  // ---------- moldura ----------
  const aba = () => { const [, a] = onde().split('/'); return a === 'jogador' ? 'jogadores' : ABAS[a] ? a : 'painel'; };
  function moldura(...n) {
    raiz.replaceChildren(el('div', { className: 'adm-topo' }, el('h1', { textContent: 'Admin' }), botao('Fechar o painel', async () => { try { await falar('fechar', {}); } catch { /* já fechou */ } S = null; irPara('perfil'); })),
      el('nav', { className: 'niveis' }, ...Object.entries(ABAS).map(([k, t]) => { const b = botao(t, () => irPara('admin/' + k), k === aba() ? 'ativo' : ''); if (k === aba()) b.setAttribute('aria-current', 'page'); return b; })), ...n);
    raiz.querySelector('.niveis .ativo')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  }
  async function mostrar(silencioso) {
    if (!S?.aberta) return abrir();
    const minha = ++vez, [, a, id] = onde().split('/'), qual = a === 'jogador' ? 'jogador' : aba();
    const rota = qual === 'jogador' ? 'jogador?id=' + encodeURIComponent(id ?? '') : qual === 'jogadores' ? listaRota() : qual;
    try { const d = await falar(rota); if (minha === vez && S) telas[qual](d); } catch (e) { if (!silencioso && e.status !== 423) { aviso(e.message); if (qual === 'jogador') irPara('admin/jogadores'); } }
  }

  // ---------- painel ----------
  const tabela = (cab, linhas) => el('div', { className: 'adm-rola' }, el('table', { className: 'adm-tabela' }, el('thead', {}, el('tr', {}, ...cab.map((t) => el('th', { textContent: t })))), el('tbody', {}, ...linhas.map((l) => el('tr', {}, ...l.map((v, i) => el(i ? 'td' : 'th', { textContent: v })))))));
  const caixa = (t, v, f) => el(f ? 'button' : 'div', { className: 'adm-num', ...(f && { type: 'button', onclick: f }) }, el('span', { textContent: t }), el('b', { textContent: v }));
  const pessoa = (p, extra, ...bs) => el('li', {}, foto(p), el('div', {}, el('button', { type: 'button', className: 'elo-nick', textContent: p.nome, onclick: () => irPara('admin/jogador/' + p.id) }), el('span', { textContent: extra })), ...bs);
  const fazendo = (p) => (p.fila ? `Na fila: ${modos[p.fila.modo]}, ${fichas(p.fila.entrada)}` : p.situacao === 'partida' ? `Jogando ${modos[p.modo]}` : p.situacao === 'online' ? 'On-line' : 'Off-line');
  const min = (ms) => { const m = Math.floor(ms / 60000); return m ? `há ${m} min` : 'agora há pouco'; };
  function telaPainel(d) {
    const P = d.periodos, linha = (t, k, f = fichas) => [t, f(P.hoje[k]), f(P.semana[k]), f(P.mes[k])];
    moldura(el('div', { className: 'adm-nums' }, caixa('On-line agora', d.online.length), caixa('Partidas ao vivo', d.partidas.length), caixa('Caixa da casa', fichas(d.casa)), caixa('Denúncias abertas', d.denuncias, () => irPara('admin/denuncias'))),
      el('div', { className: 'pf-colunas' }, el('div', {}, cartao('Partidas ao vivo', d.partidas.length ? el('ul', { className: 'adm-lista' }, ...d.partidas.map((p) => el('li', {}, el('div', {}, el('b', { textContent: `${p.a} × ${p.b}` }), el('span', { textContent: `${modos[p.modo]} · ${p.torneio ?? (p.treino ? 'Treino' : `Sala ${fichas(p.entrada)}`)} · ${min(p.ha)}` })), ...(p.placar ? [el('strong', { textContent: p.placar.join(' × ') })] : [])))) : nota('Nenhuma partida agora.')),
        cartao('On-line agora', d.online.length ? el('ul', { className: 'adm-lista' }, ...d.online.map((p) => pessoa(p, fazendo(p)))) : nota('Ninguém no site agora.'))),
      el('div', {}, cartao('Movimento de fichas', tabela(['', 'Hoje', '7 dias', '30 dias'], [linha('Apostadas', 'apostado'), linha('Taxa da casa', 'taxa'), linha('Loja', 'loja'), linha('Criadas pela casa', 'novas'), linha('Partidas', 'partidas', numero), linha('Cadastros', 'cadastros', numero)]), nota('“Criadas pela casa” são as fichas novas: boas-vindas, recargas, prêmios grátis e ajustes, menos o que foi tirado.')),
        cartao('Últimos 7 dias', tabela(['Dia', 'Cadastros', 'Partidas', 'Taxa'], d.dias.map((x) => [x.dia.slice(8) + '/' + x.dia.slice(5, 7), numero(x.cadastros), numero(x.partidas), fichas(x.taxa)]))),
        cartao('Fichas no site', tabela(['', 'Fichas'], [[`Com ${numero(d.jogadores.n)} jogadores`, fichas(d.jogadores.saldo)], ['Presas em mesas e torneios', fichas(d.reserva)], ['Com a casa', fichas(d.casa)]])))));
  }

  // ---------- jogadores ----------
  const listaRota = () => `jogadores?q=${encodeURIComponent(soSuspensos ? '!suspensos' : busca)}&p=${folha}`;
  let espera;
  function telaJogadores(d) {
    const lista = el('ul', { className: 'adm-lista' }, ...d.lista.map((p) => pessoa(p, `${fichas(p.saldo)} fichas · ${p.suspenso ? 'Suspenso' : fazendo(p)}${p.criada ? ` · desde ${new Date(p.criada).toLocaleDateString('pt-BR')}` : ''}`))), vazio = d.lista.length ? lista : nota('Ninguém encontrado.');
    const pe = el('div', { className: 'acoes' }, ...(folha ? [botao('Anteriores', () => { folha--; mostrar(); })] : []), ...(d.mais ? [botao('Próximos', () => { folha++; mostrar(); })] : []));
    // Ao digitar, só a lista muda: o campo não perde o cursor.
    const velha = $('adm-resultado'); if (velha) return velha.replaceChildren(vazio, pe);
    const campo = el('input', { type: 'search', placeholder: 'Nick ou e-mail', value: busca, maxLength: 100, oninput: () => { busca = campo.value; soSuspensos = marca.checked = false; folha = 0; clearTimeout(espera); espera = setTimeout(mostrar, 250); } }); campo.setAttribute('aria-label', 'Buscar jogador');
    const marca = el('input', { type: 'checkbox', checked: soSuspensos, onchange: () => { soSuspensos = marca.checked; folha = 0; mostrar(); } });
    moldura(el('section', { className: 'cartao' }, el('div', { className: 'adm-busca' }, campo, el('label', { className: 'opcao' }, marca, 'Só suspensos')), el('div', { id: 'adm-resultado' }, vazio, pe)));
  }
  const cMotivo = { rotulo: 'Motivo', name: 'motivo', minLength: 5, maxLength: 200, autocomplete: 'off', dica: 'Fica no registro.' };
  function telaJogador(d) {
    const pergunta = (titulo, texto, botaoTexto, campos, enviar) => perguntar({ titulo, nota: texto, campos, botao: botaoTexto, enviar });
    const ajuste = (sinal) => () => pergunta(sinal > 0 ? `Dar fichas para ${d.nome}` : `Tirar fichas de ${d.nome}`, `Saldo atual: ${fichas(d.saldo)} fichas. O jogador vê o ajuste e o motivo no perfil.`, sinal > 0 ? 'Dar fichas' : 'Tirar fichas', [{ rotulo: 'Quantas fichas', name: 'valor', inputMode: 'decimal', autocomplete: 'off' }, cMotivo], (f) => mudar('ajustar', 'Ajuste feito.')({ id: d.id, valor: sinal * centavos(f.valor), motivo: f.motivo }));
    const suspender = () => pergunta(`Suspender ${d.nome}`, 'Sai do site na hora. Se estiver jogando, o adversário vence. Quem está suspenso vê o motivo.', 'Suspender', [{ rotulo: 'Por quanto tempo', name: 'dias', lista: [[1, '1 dia'], [3, '3 dias'], [7, '7 dias'], [30, '30 dias'], [0, 'Sem prazo']] }, cMotivo], (f) => mudar('suspender', 'Jogador suspenso.')({ id: d.id, dias: +f.dias, motivo: f.motivo }));
    const reativar = () => pergunta(`Reativar ${d.nome}`, 'A pessoa volta a entrar na hora.', 'Reativar', [cMotivo], (f) => mudar('reativar', 'Jogador reativado.')({ id: d.id, motivo: f.motivo }));
    const lista = (l, vazio, f) => (l.length ? el('ul', { className: 'adm-lista' }, ...l.map(f)) : nota(vazio)), sinal = (v) => (v < 0 ? '−' : '+') + fichas(Math.abs(v));
    moldura(el('a', { className: 'volta', href: '#admin/jogadores', textContent: '‹ Todos os jogadores' }),
      el('section', { className: 'cartao adm-jogador' }, foto(d), el('div', {}, el('h2', { textContent: d.nome }), el('p', { textContent: `${d.email ?? 'Sem e-mail'}${d.email ? (d.verificado ? ' (confirmado)' : ' (não confirmado)') : ''}${d.google ? ' · Google' : ''}` }), el('p', { textContent: `Nível ${d.nivel.n} · ${numero(d.xp)} XP · ${numero(d.vitorias)} vitórias em ${numero(d.partidas)} partidas · ${fazendo(d)}` })), el('b', { className: 'adm-saldo', textContent: fichas(d.saldo) + ' fichas' }),
        ...(d.suspenso ? [el('p', { className: 'adm-suspenso', textContent: `Suspenso ${d.suspenso.ate ? 'até ' + quando(d.suspenso.ate) : 'sem prazo'}. Motivo: ${d.suspenso.motivo}.` })] : []),
        el('div', { className: 'acoes' }, botao('Dar fichas', ajuste(1)), botao('Tirar fichas', ajuste(-1)), ...(d.dono ? [] : [d.suspenso ? botao('Reativar', reativar) : botao('Suspender', suspender)]))),
      el('div', { className: 'pf-colunas' }, el('div', {}, cartao('Últimas partidas', lista(d.historico, 'Nenhuma partida valendo fichas.', (h) => el('li', {}, el('div', {}, el('b', { textContent: `${h.venceu ? 'Venceu' : 'Perdeu de'} ${h.adversario}` }), el('span', { textContent: `${modos[h.modo]} · ${quando(h.quando)}` })), el('strong', { textContent: sinal(h.fichas) })))),
        cartao('Quem mais enfrentou', lista(d.adversarios, 'Ninguém ainda.', (a) => pessoa(a, `${numero(a.partidas)} partidas, venceu ${numero(a.vitorias)}`)))),
      el('div', {}, cartao('Entradas e saídas de fichas', lista(d.movimentos, 'Nada ainda.', (m) => el('li', {}, el('div', {}, el('b', { textContent: TIPOS[m.tipo] ?? m.tipo }), el('span', { textContent: quando(m.quando) })), el('strong', { textContent: sinal(m.valor) })))),
        cartao('O que você já fez nesta conta', lista(d.registro, 'Nada até agora.', (x) => el('li', {}, el('div', {}, el('b', { textContent: x.texto }), el('span', { textContent: quando(x.quando) })))), ...(d.denuncias ? [nota(`Já recebeu ${numero(d.denuncias)} ${d.denuncias === 1 ? 'denúncia' : 'denúncias'}.`)] : [])))));
  }

  // ---------- torneios ----------
  const partes = (ms) => { const t = new Date(ms - 3 * 3600000).toISOString(); return { dia: t.slice(0, 10), hora: t.slice(11, 16) }; }; // Brasília
  let enviadas = [];
  // A imagem é cortada em 16 por 10 e refeita aqui: o arquivo original não sai do aparelho.
  async function prepararCapa(f) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) throw new Error('Use uma imagem JPG, PNG ou WebP.');
    if (f.size > 20e6) throw new Error('Essa imagem passa de 20 MB. Escolha uma menor.');
    const b = await createImageBitmap(f).catch(() => { throw new Error('Não consegui abrir essa imagem.'); });
    if (b.width < 640 || b.height < 300) throw new Error('Essa imagem é pequena demais. Use uma com pelo menos 640 por 300.');
    const lw = Math.min(b.width, b.height * 1.6), lh = lw / 1.6, w = Math.min(1600, Math.round(lw)), h = Math.round(w / 1.6), c = el('canvas', { width: w, height: h }), x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(b, (b.width - lw) / 2, (b.height - lh) / 2, lw, lh, 0, 0, w, h);
    for (const q of [0.86, 0.75, 0.6, 0.45]) { const r = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q)); if (r.size <= 600000) return r; }
    throw new Error('Essa imagem ficou pesada demais. Tente outra.');
  }
  function escolheCapa(atual, modo) {
    const grade = el('div', { className: 'capas-grade' }), erro = el('small', { className: 'f-erro' }); erro.setAttribute('role', 'alert');
    const padrao = (m) => (['paulista', 'mineiro'].includes(m) ? 'baralho' : 'bolas');
    let mexeu = !!atual;
    const opcao = (id, nome) => el('label', {}, el('input', { type: 'radio', name: 'capa', value: id, checked: id === (atual ?? padrao(modo)), onchange: () => { mexeu = true; } }), el('img', { src: capaDe(id, true), alt: '', width: 704, height: 440, loading: 'lazy' }), el('span', { textContent: nome }));
    const arquivo = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true }), enviar = botao('Enviar minha imagem', () => arquivo.click());
    arquivo.onchange = async () => {
      const f = arquivo.files[0]; arquivo.value = ''; if (!f) return;
      enviar.disabled = true; erro.textContent = '';
      try { const { id } = await falar('capa', await prepararCapa(f)); enviadas = [id, ...enviadas]; const n = opcao(id, 'Enviada por você'); grade.prepend(n); n.querySelector('input').checked = mexeu = true; grade.scrollTop = 0; } catch (x) { erro.textContent = x.message; } finally { enviar.disabled = false; }
    };
    grade.append(...enviadas.map((id) => opcao(id, 'Enviada por você')), ...Object.entries(CAPAS).map(([id, nome]) => opcao(id, nome)));
    const caixa = el('fieldset', { className: 'esc-capa' }, el('legend', { textContent: 'Capa' }), grade, enviar, arquivo, erro);
    setTimeout(() => { // a capa coringa acompanha o jogo até o dono escolher uma
      const s = caixa.closest('form')?.elements.modo; s?.addEventListener('change', () => { if (!mexeu) grade.querySelector(`[value=${padrao(s.value)}]`).checked = true; });
      const m = grade.querySelector('input:checked')?.parentNode; if (m) grade.scrollTop = m.offsetTop - grade.offsetTop - 8;
    });
    return caixa;
  }
  function formTorneio(tipo, t = {}) {
    const diario = tipo === 'diario', novo = !t.nome, q = !diario && t.inicio ? partes(t.inicio) : { dia: partes(Date.now()).dia, hora: t.hora ?? '20:00' };
    perguntar({ titulo: novo ? (diario ? 'Criar torneio diário' : 'Criar torneio de um dia') : t.nome, botao: novo ? 'Criar' : 'Salvar', nota: (diario ? 'Vale para os próximos. Um torneio que já tem inscritos continua como foi combinado.' : t.inscritos ? 'Já tem gente inscrita: só o nome, a capa e as vagas podem mudar.' : '') + ' Horário de Brasília.', campos: [
      { rotulo: 'Nome', name: 'nome', minLength: 3, maxLength: 28, value: t.nome ?? '', autocomplete: 'off' }, { rotulo: 'Jogo', name: 'modo', lista: Object.entries(modos), valor: t.modo },
      ...(diario ? [] : [{ rotulo: 'Dia', name: 'dia', type: 'date', value: q.dia }]), { rotulo: 'Hora', name: 'hora', type: 'time', value: q.hora }, { rotulo: 'Vagas', name: 'vagas', lista: [4, 8, 16, 32].map((v) => [v, v]), valor: t.vagas ?? 8 },
      { rotulo: 'Inscrição em fichas', name: 'entrada', inputMode: 'decimal', value: fichas(t.entrada ?? 0), autocomplete: 'off', dica: '0 deixa grátis. A taxa entra por cima: 7%, 6% a partir de 200 e 5% a partir de 500.' },
      { rotulo: 'Prêmio do campeão', name: 'p1', inputMode: 'decimal', value: fichas(t.p1 ?? 5000), autocomplete: 'off', dica: 'Só vale nos grátis. Com inscrição, o campeão leva 70% e o vice 30%.' }, { rotulo: 'Prêmio do vice', name: 'p2', inputMode: 'decimal', value: fichas(t.p2 ?? 2000), autocomplete: 'off' },
      ...(diario ? [{ rotulo: 'Situação', name: 'ativo', lista: [['1', 'Ligado'], ['', 'Desligado']], valor: t.ativo === false ? '' : '1' }] : []), { no: escolheCapa(t.capa, t.modo ?? Object.keys(modos)[0]) },
    ], enviar: (f) => mudar(diario ? 'agenda-salvar' : novo ? 'torneio-criar' : 'torneio-editar', novo ? 'Torneio criado.' : 'Torneio salvo.')({ ...(diario ? { chave: t.chave ?? null, ativo: !!f.ativo } : { id: t.id, dia: f.dia }), nome: f.nome, capa: f.capa, modo: f.modo, hora: f.hora, vagas: +f.vagas, entrada: centavos(f.entrada, 'Inscrição'), p1: centavos(f.p1, 'Prêmio do campeão'), p2: centavos(f.p2, 'Prêmio do vice') }) });
  }
  const mini = (c) => el('img', { className: 'adm-capa', src: capaDe(c, true), alt: '', width: 704, height: 440, loading: 'lazy' });
  function telaTorneios(d) {
    enviadas = d.capas;
    const cancelar = (t) => () => perguntar({ titulo: `Cancelar ${t.nome}?`, nota: `${t.inscritos ? `${t.inscritos} ${t.inscritos === 1 ? 'pessoa recebe' : 'pessoas recebem'} a inscrição de volta e o motivo.` : 'Ninguém está inscrito.'}${t.situacao === 'andamento' ? ' As partidas em andamento param na hora.' : ''}`, campos: [{ ...cMotivo, dica: 'Os inscritos vão ler isto.' }], botao: 'Cancelar torneio', enviar: (f) => mudar('torneio-cancelar', 'Torneio cancelado.')({ id: t.id, motivo: f.motivo }) });
    const custa = (t) => (t.entrada ? `inscrição ${fichas(t.entrada)}` : 'grátis'), vivos = d.lista.filter((t) => ['aberto', 'andamento'].includes(t.situacao));
    moldura(el('div', { className: 'acoes' }, botao('Criar torneio de um dia', () => formTorneio('unico'), 'forte'), botao('Criar torneio diário', () => formTorneio('diario'))),
      cartao('Próximos e acontecendo', vivos.length ? el('ul', { className: 'adm-lista adm-tor' }, ...vivos.map((t) => el('li', {}, el('strong', { textContent: partes(t.inicio).hora }), mini(t.capa), el('div', {}, el('b', { textContent: t.nome }), el('span', { textContent: `${partes(t.inicio).dia.split('-').reverse().slice(0, 2).join('/')} · ${modos[t.modo]} · ${custa(t)} · ${t.inscritos} de ${t.vagas} vagas${t.situacao === 'andamento' ? ' · acontecendo' : ''}` })), el('div', { className: 'acoes' }, ...(t.situacao === 'aberto' ? [botao('Editar', () => formTorneio('unico', { ...t, p1: t.premios.agora[0], p2: t.premios.agora[1] }))] : []), botao('Cancelar', cancelar(t)))))) : nota('Nenhum torneio marcado.')),
      cartao('Todo dia', el('ul', { className: 'adm-lista adm-tor' }, ...d.agenda.map((m) => el('li', { className: m.ativo ? '' : 'adm-fora' }, el('strong', { textContent: m.hora }), mini(m.capa), el('div', {}, el('b', { textContent: m.nome }), el('span', { textContent: `${modos[m.modo]} · ${custa(m)} · ${m.vagas} vagas · ${m.ativo ? 'ligado' : 'desligado'}` })), el('div', { className: 'acoes' }, botao('Editar', () => formTorneio('diario', m))))))));
  }

  // ---------- loja ----------
  function criarItem() {
    const d = $('d-conta'), form = el('form', { className: 'e-form' }), previa = el('div', { className: 'adm-previa' }), opcoes = el('div', { className: 'adm-cores' }), erro = el('p', { className: 'f-erro' }); erro.setAttribute('role', 'alert');
    const tipo = el('select', { name: 'tipo' }, ...Object.entries(categorias()).map(([k, t]) => el('option', { value: k, textContent: t })));
    const visual = () => Object.fromEntries([...opcoes.querySelectorAll('[name]')].map((i) => [i.name, i.value]));
    const ver = () => { registrar([{ id: 'previa', tipo: tipo.value, visual: visual() }]); previa.replaceChildren(desenhoDoItem({ id: 'previa', tipo: tipo.value, nome: 'Prévia', texto: 'como vai ficar' })); };
    const montar = () => {
      opcoes.replaceChildren(...CORES[tipo.value].map(([k, t, v]) => el('label', {}, t, el('input', { type: 'color', name: k, value: v, oninput: ver }))), ...(DE[tipo.value] ? [el('label', {}, 'Desenho', el('select', { name: 'desenho', onchange: ver }, ...DE[tipo.value].map((x) => el('option', { value: x, textContent: DESENHOS[x] }))))] : []));
      ver();
    };
    const campo = (t, p) => { const i = el('input', { required: true, autocomplete: 'off', ...p }); return [el('label', {}, t, i), i]; }, [n, iNome] = campo('Nome', { minLength: 2, maxLength: 24 }), [x, iTexto] = campo('Descrição', { minLength: 5, maxLength: 90 }), [c, iPreco] = campo('Preço em fichas', { inputMode: 'decimal' });
    tipo.onchange = montar;
    const enviar = el('button', { className: 'forte', textContent: 'Colocar à venda' });
    form.append(el('h2', { textContent: 'Criar item' }), previa, el('label', {}, 'Tipo', tipo), opcoes, n, x, c, erro, el('div', { className: 'acoes' }, enviar, botao('Cancelar', () => d.close())));
    form.onsubmit = async (e) => { e.preventDefault(); if (enviar.disabled) return; enviar.disabled = true; erro.textContent = ''; try { await mudar('item-criar', 'Item à venda na loja.')({ tipo: tipo.value, nome: iNome.value, texto: iTexto.value, preco: centavos(iPreco.value, 'Preço'), visual: visual() }); d.close(); } catch (z) { erro.textContent = z.message; } finally { enviar.disabled = false; } };
    montar(); d.replaceChildren(form); if (!d.open) d.showModal(); d.scrollTop = 0; tipo.focus();
  }
  function telaLoja(d) {
    registrar(d.itens);
    const editar = (i) => () => perguntar({ titulo: i.nome, nota: i.preco ? 'Quem já comprou continua com o item, mesmo fora da venda.' : 'Este é o item grátis da categoria: só o nome e a descrição mudam.', campos: [{ rotulo: 'Nome', name: 'nome', minLength: 2, maxLength: 24, value: i.nome, autocomplete: 'off' }, { rotulo: 'Descrição', name: 'texto', minLength: 5, maxLength: 90, value: i.texto, autocomplete: 'off' }, ...(i.preco ? [{ rotulo: 'Preço em fichas', name: 'preco', inputMode: 'decimal', value: fichas(i.preco), autocomplete: 'off' }, { rotulo: 'Situação', name: 'ativo', lista: [['1', 'À venda'], ['', 'Fora da venda']], valor: i.ativo ? '1' : '' }] : [])], enviar: (f) => mudar('item-editar', 'Item salvo.')({ id: i.id, nome: f.nome, texto: f.texto, preco: i.preco ? centavos(f.preco, 'Preço') : 0, ativo: i.preco ? !!f.ativo : true }) });
    moldura(el('div', { className: 'acoes' }, botao('Criar item', criarItem, 'forte')), ...Object.entries(categorias()).map(([k, t]) => cartao(t, el('ul', { className: 'adm-lista adm-itens' }, ...d.itens.filter((i) => i.tipo === k).map((i) => el('li', { className: i.ativo ? '' : 'adm-fora' }, desenhoDoItem(i), el('div', {}, el('b', { textContent: i.nome }), el('span', { textContent: i.preco ? `${fichas(i.preco)} fichas · ${numero(i.vendidos)} ${i.vendidos === 1 ? 'vendido' : 'vendidos'}${i.ativo ? '' : ' · fora da venda'}` : 'Grátis' })), botao('Editar', editar(i))))))));
  }

  // ---------- ajustes ----------
  function telaAjustes(d) {
    const form = el('form', { className: 'adm-ajustes' }), erro = el('p', { className: 'f-erro' }), salvar = el('button', { className: 'forte', textContent: 'Salvar ajustes' }); erro.setAttribute('role', 'alert');
    const xp = d.salas.map((s, i) => el('input', { type: 'number', min: 0, max: 10000, step: 1, required: true, value: d.xp[i] })), pr = d.premios.map((v) => el('input', { inputMode: 'decimal', required: true, value: fichas(v), autocomplete: 'off' }));
    form.append(cartao('XP por sala', nota('É o que o vencedor ganha. Quem perde leva 20%. Vale para as próximas partidas; o XP já ganho não muda.'), el('div', { className: 'adm-campos' }, ...d.salas.map((s, i) => el('label', {}, `${s.nome} (${fichas(s.entrada)})`, xp[i])))),
      cartao('Prêmios do ranking', nota('Em fichas, para cada ranking (truco e sinuca). Valem já para o mês atual, que é pago na virada. Zero deixa a posição sem prêmio.'), el('div', { className: 'adm-campos' }, ...pr.map((n, i) => el('label', {}, `${i + 1}º lugar`, n)))), erro, el('div', { className: 'acoes' }, salvar));
    form.onsubmit = async (e) => { e.preventDefault(); if (salvar.disabled) return; salvar.disabled = true; erro.textContent = ''; try { await mudar('ajustes-salvar', 'Ajustes salvos.')({ xp: xp.map((n) => n.valueAsNumber), premios: pr.map((n) => centavos(n.value, 'Prêmio')) }); } catch (x) { erro.textContent = x.message; } finally { salvar.disabled = false; } };
    moldura(form);
  }

  // ---------- denúncias e registro ----------
  const TITULO = { foto: 'Foto', nick: 'Nick', mensagem: 'Mensagens', outro: 'Comportamento' }, SIM = { foto: 'Tirar a foto', nick: 'Trocar o nick', mensagem: 'Marcar como procede', outro: 'Marcar como procede' };
  function telaDenuncias(d) {
    const resolver = (g, procede) => async (e) => { e.target.disabled = true; try { await mudar('resolver', procede ? 'Denúncia aceita.' : 'Denúncia arquivada.')({ id: g.id, procede }); } catch (x) { aviso(x.message); mostrar(); } };
    moldura(cartao('Denúncias abertas', d.denuncias.length ? el('ul', { className: 'adm-lista adm-den' }, ...d.denuncias.map((g) => el('li', {}, el('div', {}, el('b', { textContent: `${TITULO[g.motivo]} de ${g.nome}` }), el('span', { textContent: `${g.vezes} ${g.vezes === 1 ? 'denúncia' : 'denúncias'} · ${quando(g.quando)} · por ${g.quem}` }),
      ...(g.imagem ? [el('img', { src: g.imagem, alt: 'Foto denunciada', width: 160, height: 160 })] : []), ...(g.noAr === false ? [nota(g.motivo === 'foto' ? 'Esta foto já não está no ar.' : `O nick denunciado era “${g.texto}” e já mudou.`)] : []), ...(g.mensagens ? [el('ol', { className: 'adm-msgs' }, ...g.mensagens.map((m) => el('li', {}, el('time', { textContent: quando(m.quando) }), m.texto)))] : [])),
      el('div', { className: 'acoes' }, botao(SIM[g.motivo], resolver(g, true), 'forte'), botao('Arquivar', resolver(g, false)), botao('Ver jogador', () => irPara('admin/jogador/' + g.conta)))))) : nota('Nenhuma denúncia esperando.')),
      cartao('Duplas suspeitas', nota('Duplas que jogaram demais entre si nos últimos 30 dias. É só um alerta: podem ser amigos. Olhe os dois antes de decidir.'), d.duplas.length ? el('ul', { className: 'adm-lista adm-den' }, ...d.duplas.map((l) => el('li', {}, el('div', {}, el('b', { textContent: `${l.nomeA} e ${l.nomeB}` }), el('span', { textContent: `${l.partidas} partidas: ${l.va} × ${l.partidas - l.va} · última ${quando(l.ultima)}` }), el('ul', {}, ...l.sinais.map((s) => el('li', { textContent: s })))), el('div', { className: 'acoes' }, botao('Ver ' + l.nomeA, () => irPara('admin/jogador/' + l.a)), botao('Ver ' + l.nomeB, () => irPara('admin/jogador/' + l.b)))))) : nota('Nada suspeito.')));
  }
  function telaRegistro(d) {
    const linha = (x) => el('li', {}, el('div', {}, el('b', { textContent: x.texto }), el('span', { textContent: `${quando(x.quando)} · ${x.quem ?? '–'}` }))), lista = el('ul', { className: 'adm-lista' }, ...d.lista.map(linha)); let fim = d;
    const mais = botao('Ver mais', async () => { mais.disabled = true; try { fim = await falar('registro?antes=' + fim.lista.at(-1).id); lista.append(...fim.lista.map(linha)); mais.hidden = !fim.mais; } catch (e) { aviso(e.message); } mais.disabled = false; }); mais.hidden = !d.mais;
    moldura(cartao('Registro', nota('Tudo o que é feito no painel. O próprio banco de dados recusa apagar ou mudar estas linhas.'), d.lista.length ? lista : nota('Nada ainda.'), mais));
  }
  const telas = { painel: telaPainel, jogadores: telaJogadores, jogador: telaJogador, torneios: telaTorneios, loja: telaLoja, ajustes: telaAjustes, denuncias: telaDenuncias, registro: telaRegistro };
  // O painel se atualiza sozinho enquanto está na tela.
  setInterval(() => { if (S?.aberta && visivel() && aba() === 'painel' && !document.querySelector('dialog[open]')) mostrar(true); }, 5000);
  return { abrir: () => { folha = 0; mostrar(); }, esquecer() { S = null; vez++; busca = ''; raiz.replaceChildren(); } };
}
