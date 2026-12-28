import { porAvatar, desenhoDe, nomeDoElo, AVATARES, ELOS } from './avatar.js';
const $ = (id) => document.getElementById(id);
const NIVEL_CHAMAR = { todos: 'Todos', amigos: 'Só amigos', ninguem: 'Ninguém' };

export function criarConta({ el, fichas, token, entrou, saiu, aviso, publico, eu, nomeDoModo, quanto, botoesDoJogador }) {
  let D = null, F = null, lendo = 0;
  async function mandar(rota, dados = {}) {
    let r, d;
    const foto = dados instanceof Blob;
    try { r = await fetch('/api/' + rota, { method: 'POST', headers: { 'Content-Type': foto ? 'image/jpeg' : 'application/json', ...(token() && { Authorization: 'Bearer ' + token() }) }, body: foto ? dados : JSON.stringify(dados) }); d = await r.json(); } catch { throw new Error('Sem conexão com o site'); }
    if (!r.ok) throw new Error(d.erro);
    return d;
  }
  async function ler(rota) { const r = await fetch('/api/' + rota, { headers: { Authorization: 'Bearer ' + token() } }), d = await r.json(); if (!r.ok) throw new Error(d.erro); return d; }

  // Um formulário dentro de janela: trava o botão enquanto envia e mostra o erro ali mesmo.
  function ligarForm(form, enviar) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const b = form.querySelector('button:not([type])'), er = form.querySelector('.f-erro');
      if (b.disabled) return;
      b.disabled = true; er.textContent = '';
      try { await enviar(Object.fromEntries(new FormData(form))); } catch (x) { er.textContent = x.message; } finally { b.disabled = false; }
    };
  }
  function campoSenha(input) {
    const b = el('button', { type: 'button', className: 'olho', textContent: 'Mostrar', onclick: () => { const v = input.type === 'password'; input.type = v ? 'text' : 'password'; b.textContent = v ? 'Esconder' : 'Mostrar'; } });
    input.after(b);
  }
  document.querySelectorAll('#d-entrar input[type=password]').forEach(campoSenha);

  // ---------- entrar e criar conta ----------
  const teste = () => (publico().email === 'teste' ? ' Modo de teste: o código está no arquivo dados/emails-de-teste.txt.' : '');
  function vista(v) {
    const conta = v === 'login' || v === 'criar';
    $('e-aceite').hidden = $('e-abas').hidden = $('bt-google').hidden = $('e-ou').hidden = !conta;
    for (const n of ['login', 'criar', 'esqueci', 'redefinir']) $('f-' + n).hidden = n !== v;
    for (const n of ['login', 'criar']) { $('e-' + n).className = n === v ? 'ativo' : ''; $('e-' + n).setAttribute('aria-pressed', n === v); }
    $('e-titulo').textContent = { login: 'Entrar', criar: 'Criar conta', esqueci: 'Recuperar senha', redefinir: 'Criar senha nova' }[v];
    $('bt-google').disabled = !publico().google;
    $('bt-google').lastChild.textContent = publico().google ? 'Continuar com Google' : 'Google: em breve';
    document.querySelectorAll('#d-entrar .f-erro').forEach((n) => (n.textContent = ''));
    if ($('d-entrar').open) $('f-' + v).querySelector('input').focus();
  }
  function abrir(v) { vista(v); if (!$('d-entrar').open) $('d-entrar').showModal(); }
  const terminar = (t) => { document.querySelectorAll('#d-entrar form').forEach((f) => f.reset?.()); entrou(t); };
  $('e-login').onclick = $('volta-login').onclick = () => vista('login');
  $('e-criar').onclick = () => vista('criar');
  $('esqueci').onclick = () => { $('es-email').value = $('l-email').value; vista('esqueci'); };
  ligarForm($('f-login'), async (d) => terminar((await mandar('login', d)).token));
  ligarForm($('f-criar'), async (d) => terminar((await mandar('criar-conta', d)).token));
  ligarForm($('f-esqueci'), async (d) => { await mandar('esqueci', d); vista('redefinir'); $('rd-email').value = d.email; $('rd-nota').textContent = `Se ${d.email} tiver conta, o código chega em instantes. Olhe também o spam.` + teste(); });
  ligarForm($('f-redefinir'), async (d) => { terminar((await mandar('redefinir', d)).token); aviso('Senha nova criada. Você saiu dos outros aparelhos.'); });

  async function google(para, dados = {}) { const { url } = await mandar('google-comecar', { para, ...dados }); location.href = url; }
  $('bt-google').onclick = () => google('entrar').catch((e) => aviso(e.message));
  // Na volta do Google, o endereço traz só um código de uso único.
  if (location.hash.startsWith('#google=')) {
    const codigo = location.hash.slice(8);
    history.replaceState(null, '', '#inicio');
    mandar('google-terminar', { codigo }).then((r) => {
      if (r.erro) return aviso(r.erro);
      if (r.token) { terminar(r.token); if (r.nova) { location.hash = 'perfil'; aviso('Conta criada. Você pode trocar o nick aqui.'); } return; }
      location.hash = 'perfil'; aviso(r.para === 'ligar' ? 'Google ligado à sua conta.' : 'Confirmado. Agora faça a mudança em até 10 minutos.');
    }).catch((e) => aviso(e.message));
  }

  // ---------- janela de um campo ou dois ----------
  function perguntar({ titulo, nota = '', campos, botao = 'Salvar', enviar }) {
    const form = el('form', { className: 'e-form' });
    form.append(el('h2', { textContent: titulo }), ...(nota ? [el('p', { className: 'nota', textContent: nota })] : []));
    for (const { no, rotulo, dica, opcoes, lista, valor, ...c } of campos) {
      if (no) { form.append(no); continue; }
      if (lista) { const s = el('select', { name: c.name }, ...lista.map(([v, t]) => el('option', { value: v, textContent: t }))); if (valor != null) s.value = valor; form.append(el('label', {}, rotulo, s, ...(dica ? [el('small', { textContent: dica })] : []))); continue; }
      if (opcoes) { form.append(el('fieldset', { className: 'escolhas' }, el('legend', { textContent: rotulo }), ...opcoes.map(([v, t], i) => el('label', { className: 'opcao' }, el('input', { type: 'radio', name: c.name, value: v, checked: !i }), t)))); continue; }
      const i = el('input', { required: true, ...c }), caixa = el('span', { className: 'cx' }, i);
      form.append(el('label', {}, rotulo, caixa, ...(dica ? [el('small', { textContent: dica })] : [])));
      if (c.type === 'password') campoSenha(i);
    }
    const erro = el('p', { className: 'f-erro' }); erro.setAttribute('role', 'alert');
    form.append(erro, el('div', { className: 'acoes' }, el('button', { className: 'forte', textContent: botao }), el('button', { type: 'button', className: 'claro', textContent: 'Cancelar', onclick: () => $('d-conta').close() })));
    ligarForm(form, async (d) => { if ((await enviar(d)) !== false) { $('d-conta').close(); atualizar(); } });
    $('d-conta').replaceChildren(form);
    if (!$('d-conta').open) $('d-conta').showModal();
    $('d-conta').scrollTop = 0;
    (form.querySelector('input:not([type=radio])') ?? form.querySelector('input'))?.focus();
  }
  const cSenha = { rotulo: 'Senha atual', name: 'atual', type: 'password', autocomplete: 'current-password' };
  const cNova = { rotulo: 'Senha nova', name: 'senha', type: 'password', minLength: 8, maxLength: 128, autocomplete: 'new-password', dica: 'Pelo menos 8 caracteres.' };
  const cCodigo = { rotulo: 'Código de 6 números', name: 'codigo', inputMode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9 ]{6,7}', maxLength: 7, className: 'codigo' };
  // Quem só usa Google confirma lá antes; quem tem senha digita aqui.
  function comIdentidade(f) {
    if (D.temSenha || !D.google || D.confirmado) return f(D.temSenha ? [cSenha] : []);
    perguntar({ titulo: 'Confirme que é você', nota: 'Sua conta entra pelo Google. Vamos até lá confirmar e você volta para cá.', campos: [], botao: 'Confirmar no Google', enviar: async () => { await google('confirmar'); return false; } });
  }
  const acoes = {
    nick: () => perguntar({ titulo: 'Trocar nick', nota: 'De 2 a 16 letras. Dá para trocar até 3 vezes por dia.', campos: [{ rotulo: 'Nick', name: 'nome', minLength: 2, maxLength: 16, value: D.nome, autocomplete: 'nickname' }], enviar: (d) => mandar('nick', d) }),
    proteger: () => perguntar({ titulo: 'Proteger minha conta', nota: 'Hoje esta conta só existe neste navegador. Com e-mail e senha você entra de qualquer aparelho, com as mesmas fichas.', botao: 'Proteger', campos: [{ rotulo: 'E-mail', name: 'email', type: 'email', autocomplete: 'email' }, { ...cNova, rotulo: 'Senha' }], enviar: (d) => mandar('proteger', d) }),
    senha: () => comIdentidade((c) => perguntar({ titulo: D.temSenha ? 'Trocar senha' : 'Criar senha', nota: 'Seus outros aparelhos vão precisar entrar de novo.', campos: [...c, cNova], enviar: async (d) => { await mandar('senha', d); aviso('Senha salva.'); } })),
    email: () => comIdentidade((c) => perguntar({ titulo: 'Trocar e-mail', nota: 'Vamos mandar um código para o endereço novo.', campos: [{ rotulo: 'E-mail novo', name: 'email', type: 'email', autocomplete: 'email' }, ...c], botao: 'Mandar código', enviar: async (d) => { await mandar('email', d); digitar(true, d.email); return false; } })),
    google: () => (D.temSenha ? perguntar({ titulo: 'Ligar ao Google', nota: 'Depois disso você entra com um clique.', campos: [cSenha], botao: 'Continuar no Google', enviar: async (d) => { await google('ligar', d); return false; } }) : google('ligar').catch((e) => aviso(e.message))),
    confirmar: async () => { try { await mandar('codigo-email'); digitar(false, D.email); } catch (e) { aviso(e.message); } },
    outros: async () => { try { await mandar('sair-dos-outros'); aviso('Pronto. Só este aparelho continua na conta.'); atualizar(); } catch (e) { aviso(e.message); } },
    sair: async () => { try { await mandar('sair'); saiu(); } catch (e) { aviso(e.message); } },
  };
  function digitar(troca, email) {
    perguntar({ titulo: 'Digite o código', nota: `Mandamos um código para ${email}. Ele vale por 15 minutos.` + teste(), campos: [cCodigo], botao: 'Confirmar', enviar: async (d) => { await mandar('confirmar-email', { ...d, troca }); aviso(troca ? 'E-mail trocado.' : 'E-mail confirmado.'); } });
  }

  // ---------- foto ----------
  // A imagem é cortada em quadrado e refeita aqui: o arquivo original não sai do aparelho.
  $('foto-arquivo').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) throw new Error('Use uma foto JPG, PNG ou WebP.');
      if (f.size > 10e6) throw new Error('Essa foto passa de 10 MB. Escolha uma menor.');
      const b = await createImageBitmap(f).catch(() => { throw new Error('Não consegui abrir essa imagem.'); }), lado = Math.min(b.width, b.height), c = el('canvas', { width: 320, height: 320 }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 320); x.imageSmoothingQuality = 'high'; x.drawImage(b, (b.width - lado) / 2, (b.height - lado) / 2, lado, lado, 0, 0, 320, 320);
      await mandar('foto', await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86)));
      $('d-conta').close(); aviso('Sua foto já está valendo.'); atualizar();
    } catch (x) { aviso(x.message); }
  };
  $('foto-trocar').onclick = () => {
    const d = $('d-conta'), fechar = el('button', { type: 'button', className: 'icone j-fechar', textContent: '×', onclick: () => d.close() }); fechar.setAttribute('aria-label', 'Fechar');
    const modelo = (nome, i) => {
      const id = 'av-' + (i + 1), b = el('button', { type: 'button', className: D?.foto === id ? 'ativo' : '' }, el('img', { src: desenhoDe(id), alt: '', width: 112, height: 112 }), el('span', { textContent: nome })); b.setAttribute('aria-pressed', D?.foto === id);
      b.onclick = async () => { try { await mandar('avatar', { avatar: i + 1 }); d.close(); aviso('Avatar trocado.'); atualizar(); } catch (e) { aviso(e.message); } };
      return b;
    };
    d.replaceChildren(el('h2', { className: 'av-titulo', textContent: 'Escolha seu avatar' }), el('div', { className: 'av-modelos' }, ...AVATARES.map(modelo)),
      el('div', { className: 'av-foto' }, el('button', { type: 'button', className: 'forte', textContent: 'Enviar minha foto', onclick: () => $('foto-arquivo').click() }), el('p', { className: 'nota', textContent: 'JPG, PNG ou WebP de até 10 MB. Se escolher um modelo, a foto enviada é apagada.' })), fechar);
    d.showModal();
  };
  $('nick-trocar').onclick = () => acoes.nick();

  // ---------- perfil ----------
  async function atualizar() {
    const minha = ++lendo;
    try { const d = await ler('perfil'); if (minha !== lendo) return; D = d; F = d.historico; desenhar(); } catch { /* a página volta a tentar ao abrir */ }
  }
  const dia = (ms) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const num = (t, v) => el('div', {}, el('b', { textContent: v }), el('span', { textContent: t }));
  const pc = (o) => (o.partidas ? Math.round((o.vitorias / o.partidas) * 100) + '%' : '–');
  const numeros = (d) => [num(d.partidas === 1 ? 'partida' : 'partidas', d.partidas), num(d.vitorias === 1 ? 'vitória' : 'vitórias', d.vitorias), num('aproveitamento', pc(d)), num('fichas ganhas', fichas(d.ganhas))];
  const porJogo = (t, o) => el('p', {}, el('b', { textContent: t }), o.partidas ? `${quanto(o.vitorias, 'vitória', 'vitórias')} em ${quanto(o.partidas, 'partida', 'partidas')}` : 'Nenhuma partida ainda');
  function linha(nome, valor, selo, ...botoes) {
    return el('div', { className: 'c-linha' }, el('div', {}, el('span', { textContent: nome }), el('b', { textContent: valor }), ...(selo ? [el('em', { className: selo[1] ? 'ok' : 'falta', textContent: selo[0] })] : [])), ...botoes.filter(Boolean).map(([t, a]) => el('button', { className: 'claro', textContent: t, onclick: acoes[a] })));
  }
  function desenhar() {
    $('p-perfil').classList.toggle('lendo', !D);
    if (!D) return;
    porAvatar($('pf-foto'), D.nome, D.foto, D.elo); $('pf-nome').textContent = D.nome;
    const { n, de, ate } = D.nivel;
    $('pf-nivel').textContent = `Nível ${n} · ${nomeDoElo(D.elo)}`; $('pf-xp').textContent = `${D.xp.toLocaleString('pt-BR')} XP · faltam ${(ate - D.xp).toLocaleString('pt-BR')} para o nível ${n + 1}`;
    $('pf-barra').style.width = ((D.xp - de) / (ate - de)) * 100 + '%';
    $('pf-elos').replaceChildren(...ELOS.map((e, i) => el('li', { className: i + 1 === D.elo ? 'atual' : i + 1 < D.elo ? '' : 'falta' }, porAvatar(el('span', { className: 'avatar' }), D.nome, D.foto, i + 1), el('b', { textContent: e.nome }), el('span', { textContent: `nível ${e.nivel}` }))));
    const prox = ELOS[D.elo]; $('pf-proxima').textContent = prox ? `Próxima borda: ${prox.nome}, faltam ${(25 * prox.nivel * (prox.nivel - 1) - D.xp).toLocaleString('pt-BR')} XP.` : 'Você já tem a borda mais alta do salão.';
    $('pf-numeros').replaceChildren(...numeros(D)); $('pf-jogos').replaceChildren(porJogo('Truco', D.truco), porJogo('Sinuca', D.sinuca));
    const protegida = D.email || D.google, p = publico();
    $('pf-alerta').hidden = protegida;
    $('pf-conta').replaceChildren(...(protegida ? [
      D.email && linha('E-mail', D.email, D.verificado ? ['Confirmado', true] : ['Falta confirmar', false], !D.verificado && ['Confirmar', 'confirmar'], ['Trocar', 'email']),
      D.email && linha('Senha', D.temSenha ? '••••••••' : 'Sem senha', null, [D.temSenha ? 'Trocar' : 'Criar', 'senha']),
      linha('Google', D.google ? 'Ligado' : p.google ? 'Não ligado' : 'Em breve', null, !D.google && p.google && ['Ligar', 'google']),
      linha('Aparelhos', D.aparelhos === 1 ? 'Só este' : `${D.aparelhos} na conta`, null, D.aparelhos > 1 && ['Sair dos outros', 'outros']),
    ].filter(Boolean) : [linha('Entrada', 'Só neste navegador', ['Sem proteção', false], ['Criar e-mail e senha', 'proteger'])]));
    $('pf-atividade').parentElement.hidden = !D.atividade.length;
    $('pf-atividade').replaceChildren(...D.atividade.map((a) => el('li', {}, el('span', { textContent: a.texto }), el('time', { textContent: dia(a.quando) }))));
    $('pf-sair').hidden = !protegida;
    document.querySelectorAll('#pf-chamar input').forEach((i) => (i.checked = i.value === D.chamar));
    $('pf-historico').replaceChildren(...(F.lista.length ? F.lista.map((h) => el('li', { className: h.venceu ? 'h-venceu' : 'h-perdeu' },
      el('i', { textContent: h.venceu ? 'V' : 'D', title: h.venceu ? 'Vitória' : 'Derrota' }), el('div', {}, el('b', { textContent: 'contra ' + h.adversario }), el('span', { textContent: `${nomeDoModo(h.modo)} · ${dia(h.quando)}` })),
      el('div', {}, el('b', { textContent: (h.fichas < 0 ? '−' : '+') + fichas(Math.abs(h.fichas)) }), el('span', { textContent: `+${h.xp} XP` })))) : [el('li', { className: 'h-nada', textContent: 'Suas partidas valendo fichas aparecem aqui. Treino não entra.' })]));
    $('pf-mais').hidden = !F.mais;
  }
  $('pf-mais').onclick = async () => { try { const h = await ler('historico?antes=' + F.lista.at(-1).quando); F = { mais: h.mais, lista: [...F.lista, ...h.lista] }; desenhar(); } catch (e) { aviso(e.message); } };
  $('pf-proteger').onclick = () => acoes.proteger();
  $('pf-sair').onclick = () => acoes.sair();
  $('pf-chamar').append(...Object.entries(NIVEL_CHAMAR).map(([v, t]) => el('label', {}, el('input', { type: 'radio', name: 'chamar', value: v, onchange: () => mandar('chamar', { quem: v }).then(() => { D.chamar = v; }, (e) => { aviso(e.message); desenhar(); }) }), el('span', { textContent: t }))));

  // ---------- perfil de outro jogador ----------
  async function verJogador(nick) {
    if (!eu()) return abrir('criar');
    if (nick === eu().nome) { location.hash = 'perfil'; return; }
    let j; try { j = await ler('jogador?nick=' + encodeURIComponent(nick)); } catch (e) { return aviso(e.message); }
    $('d-conta').replaceChildren(el('div', { className: 'j-topo' }, porAvatar(el('span', { className: 'avatar' }), j.nome, j.foto, j.elo), el('div', {}, el('h2', { textContent: j.nome }), el('p', { textContent: `${nomeDoElo(j.elo)} · nível ${j.nivel.n} · ${j.xp.toLocaleString('pt-BR')} XP` }))),
      el('div', { className: 'pf-numeros' }, ...numeros(j)), el('div', { className: 'pf-jogos' }, porJogo('Truco', j.truco), porJogo('Sinuca', j.sinuca)),
      el('div', { className: 'acoes j-acoes' }, ...botoesDoJogador(j, () => verJogador(j.nome))));
    mostrarCartao();
  }
  function mostrarCartao() {
    const fecha = el('button', { className: 'icone j-fechar', textContent: '×', onclick: () => $('d-conta').close() }); fecha.setAttribute('aria-label', 'Fechar'); $('d-conta').append(fecha);
    if (!$('d-conta').open) $('d-conta').showModal();
  }
  function verRobo() {
    $('d-conta').replaceChildren(el('div', { className: 'j-topo' }, porAvatar(el('span', { className: 'avatar' }), 'Robô do Boteco', 'av-robo'), el('div', {}, el('h2', { textContent: 'Robô do Boteco' }), el('p', { textContent: 'Parceiro de treino' }))),
      el('p', { textContent: 'Ele não tem nível nem fichas. Contra outros jogadores, aqui aparecem o nível, as vitórias e as fichas ganhas.' }));
    mostrarCartao();
  }
  function denunciar(j) { perguntar({ titulo: 'Denunciar ' + j.nome, nota: 'A pessoa não fica sabendo quem denunciou.', botao: 'Enviar denúncia', campos: [{ rotulo: 'O que está errado?', name: 'motivo', opcoes: [...(j.foto && !j.foto.startsWith('av-') ? [['foto', 'A foto é ofensiva ou imprópria']] : []), ...(j.escreveu ? [['mensagem', 'As mensagens dessa pessoa (as últimas vão junto)']] : []), ['nick', 'O nick é ofensivo'], ['outro', 'Outro comportamento ruim']] }], enviar: async (d) => { await mandar('denunciar', { nick: j.nome, ...d }); aviso('Denúncia enviada. Obrigado por avisar.'); } }); }
  return { perguntar, google, abrir, atualizar, desenhar, verJogador, verRobo, denunciar, mandar, ler, esquecer() { D = F = null; lendo++; } };
}
