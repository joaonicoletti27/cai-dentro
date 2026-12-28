import { porAvatar } from './avatar.js';
import { tocar } from './som.js';
const $ = (id) => document.getElementById(id);
const TRUCO = ['paulista', 'mineiro'];
// Capa da coleção ou enviada pelo dono. Na lista vai a versão pequena. O número no fim muda quando as imagens mudam.
export const capaDe = (c, pequena) => (/^[a-f0-9]{32}$/.test(c) ? '/capa/' + c : `/img/torneio-${c}${pequena ? '-p' : ''}.jpg?2`);

// Lista, página do torneio com a chave e a chamada para a mesa.
export function criarTorneios({ el, icone, fichas, modos, mandar, ler, aviso, comConta, eu, irPara, onde, jogando }) {
  let L = null, T = null, qual = '', vista = '', chamada = null, prazo = 0, dispensada = '', soou = '', buscando = 0;
  const titulo = document.title;
  const aberto = () => (onde().startsWith('torneios/') ? onde().slice(9) : null);
  const naPagina = () => !$('p-torneios').hidden && !$('miolo').hidden;
  const chaveDe = (c) => (c ? `${c.id}|${c.fase}` : '');

  async function buscar() {
    const id = aberto(), minha = ++buscando;
    try {
      const d = await ler(id ? 'torneio?id=' + encodeURIComponent(id) : 'torneios'), t = performance.now();
      if (minha !== buscando) return;
      if (id) { d.ate = t + d.resta; T = d; } else { for (const x of d.lista) x.ate = t + x.resta; L = d.lista; }
      desenhar();
    } catch (e) { if (id && minha === buscando) { aviso(e.message); irPara('torneios'); } }
  }

  // ---------- pedaços ----------
  const hora = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  function dia(ms) { const d = (x) => new Date(x).toDateString(), hoje = Date.now(); return d(ms) === d(hoje) ? 'Hoje' : d(ms) === d(hoje + 86400000) ? 'Amanhã' : d(ms) === d(hoje - 86400000) ? 'Ontem' : new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); }
  function falta(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, d2 = (n) => String(n).padStart(2, '0');
    if (h >= 48) return `${Math.floor(h / 24)} dias`;
    return h ? `${h}h ${d2(m)}min` : `${m}:${d2(s % 60)}`;
  }
  const relogio = (t) => { const n = el('b', { className: 't-falta', textContent: falta(t.ate - performance.now()) }); n.dataset.ate = t.ate; return n; };
  const premio = (t) => (t.situacao === 'aberto' ? t.premios.cheio : t.premios.agora);
  function acao(t) {
    const b = (texto, classe, f) => el('button', { type: 'button', className: classe, textContent: texto, onclick: (e) => { e.stopPropagation(); f(e.target); } });
    const pedir = (rota, msg) => async (n) => { n.disabled = true; try { await mandar(rota, { id: t.id }); aviso(msg); tocar('aceitar', { forca: 0.6 }); await buscar(); } catch (e) { aviso(e.message); n.disabled = false; } };
    if (chamada?.id === t.id) return b(chamada.estou ? 'Esperando o adversário' : 'Entrar na mesa', 'forte', () => { dispensada = ''; chamar(); });
    if (t.situacao !== 'aberto') return aberto() ? null : b(t.situacao === 'cancelado' ? 'Ver detalhes' : 'Ver a chave', 'claro', () => irPara('torneios/' + t.id));
    if (t.inscrito) return b('Sair do torneio', 'claro', pedir('desinscrever', t.custo ? `Você saiu. ${fichas(t.custo)} fichas voltaram.` : 'Você saiu do torneio.'));
    const cheio = t.inscritos >= t.vagas, pobre = eu() && eu().saldo < t.custo;
    const n = b(cheio ? 'Vagas esgotadas' : pobre ? 'Faltam fichas' : t.custo ? `Entrar por ${fichas(t.custo)}` : 'Entrar de graça', 'forte', (n) => comConta(() => pedir('inscrever', `Você está em ${t.nome}. Esteja no site às ${hora(t.inicio)}.`)(n)));
    n.disabled = cheio || pobre; return n;
  }
  const vagas = (t) => { const i = el('i'); i.style.width = Math.min(100, (t.inscritos / t.vagas) * 100) + '%'; return el('div', { className: 't-vagas' }, el('span', { textContent: `${t.inscritos} de ${t.vagas} vagas` }), el('div', { className: 'barra' }, i)); };
  const pessoa = (p, extra) => porAvatar(el('span', { className: 'avatar' }), p.nome, p.foto, p.elo);

  const SITUACAO = { aberto: 'Aberto', andamento: 'Acontecendo', encerrado: 'Encerrado', cancelado: 'Cancelado' };
  const selos = (t) => el('p', { className: 't-selos' }, ...(['aberto', 'andamento'].includes(t.situacao) && (t.vivo || t.inscrito) ? [el('em', { className: 'meu', textContent: t.vivo ? 'Você está jogando' : 'Você está dentro' })] : []), el('em', { className: t.situacao, textContent: SITUACAO[t.situacao] }));
  const quantia = (t) => el('p', { className: 't-quantia' }, t.situacao === 'encerrado' ? 'Prêmio' : t.entrada && t.situacao === 'aberto' ? 'Campeão leva até' : 'Campeão leva', el('b', { textContent: fichas(premio(t)[0]) }), ' fichas');

  function cartao(t) {
    const p2 = premio(t)[1], fim = t.situacao === 'encerrado', cancelado = t.situacao === 'cancelado';
    const n = el('article', { className: `torneio ${t.situacao}${t.inscrito && !cancelado ? ' dentro' : ''}` },
      el('div', { className: 't-capa' }, el('img', { src: capaDe(t.capa, true), alt: '', width: 704, height: 440, loading: 'lazy' }),
        el('div', { className: 't-alto' }, el('p', { className: 't-quando' }, el('b', { textContent: hora(t.inicio) }), dia(t.inicio)), selos(t)),
        el('div', { className: 't-baixo' }, el('div', {}, el('h3', {}, el('a', { href: '#torneios/' + t.id, textContent: t.nome })), el('p', {}, icone(TRUCO.includes(t.modo) ? 'truco' : 'sinuca'), modos[t.modo])), ...(cancelado ? [] : [quantia(t)]))));
    if (cancelado) n.append(el('p', { className: 't-motivo', textContent: t.motivo + '.' }));
    else if (fim) n.append(el('div', { className: 't-campeao' }, pessoa(t.campeao), el('p', {}, el('b', { textContent: t.campeao.nome }), 'Campeão')));
    else n.append(el('div', { className: 't-info' }, el('div', {}, el('span', { textContent: t.situacao === 'aberto' ? 'Começa em' : 'Jogadores' }), t.situacao === 'aberto' ? relogio(t) : el('b', { textContent: t.inscritos })), el('div', {}, el('span', { textContent: 'Vice leva' }), el('b', { textContent: fichas(p2) }))), ...(t.situacao === 'aberto' ? [vagas(t)] : []));
    const b = acao(t); if (b && !(cancelado)) n.append(b);
    return n;
  }

  // ---------- chave ----------
  const MOTIVO = { ausente: 'Não apareceu', ausentes: 'Ninguém apareceu', folga: 'Passou direto' };
  function confronto(j) {
    const lado = (q) => {
      const p = j[q], n = el('div', { className: `c-lado${j.venceu === q ? ' venceu' : j.situacao === 'pronto' && p ? ' saiu' : ''}${p && p.nome === eu()?.nome ? ' sou' : ''}` });
      n.append(p ? pessoa(p) : el('span', { className: 'avatar vago', textContent: '?' }), el('span', { className: 'c-nome', textContent: p ? p.nome : j.motivo === 'folga' || j.motivo === 'ausentes' ? 'Sem adversário' : 'A definir' }));
      if (j.venceu === q) n.append(el('b', { textContent: '✓', title: 'Venceu' }));
      return n;
    };
    const nota = j.situacao === 'jogando' ? 'Jogando agora' : j.situacao === 'chamando' ? 'Chamando para a mesa' : j.placar ?? MOTIVO[j.motivo] ?? '';
    return el('li', { className: `confronto ${j.situacao}${j.meu ? ' meu' : ''}` }, lado('a'), lado('b'), ...(nota ? [el('small', { textContent: nota })] : []));
  }
  function detalhe(t) {
    const [p1, p2] = premio(t), info = (r, v, nota) => el('div', {}, el('span', { textContent: r }), v instanceof Node ? v : el('b', { textContent: v }), ...(nota ? [el('small', { textContent: nota })] : []));
    const estado = { aberto: ['Começa em', relogio(t)], andamento: ['Situação', 'Acontecendo'], encerrado: ['Situação', 'Encerrado'], cancelado: ['Situação', 'Cancelado'] }[t.situacao], b = acao(t);
    const topo = [el('section', { className: `td-capa ${t.situacao}` }, el('picture', {}, el('source', { media: '(max-width:760px)', srcset: capaDe(t.capa, true) }), el('img', { src: capaDe(t.capa), alt: '', width: 1600, height: 720 })),
      el('div', { className: 'td-txt' }, selos(t), el('h1', { textContent: t.nome }), el('p', { className: 'td-quando' }, icone(TRUCO.includes(t.modo) ? 'truco' : 'sinuca'), `${modos[t.modo]} · ${dia(t.inicio)}, ${hora(t.inicio)}`), ...(t.situacao === 'cancelado' ? [] : [quantia(t)]), ...(b ? [b] : []))),
      el('section', { className: 'cartao td-info' }, info(...estado), info('Inscrição', t.custo ? fichas(t.custo) : 'Grátis', t.custo ? `${fichas(t.entrada)} para o prêmio + ${fichas(t.custo - t.entrada)} de taxa` : ''), info('Vagas', `${t.inscritos} de ${t.vagas}`, `Mínimo de ${t.minimo} para acontecer`), info('Campeão', fichas(p1), t.entrada && t.situacao === 'aberto' ? 'Com todas as vagas' : ''), info('Vice', fichas(p2)))];
    const corpo = [];
    if (t.motivo) corpo.push(el('p', { className: 't-motivo cartao', textContent: `${t.motivo}.${t.entrada ? ' Todas as inscrições voltaram inteiras.' : ''}` }));
    if (t.campeao) corpo.push(el('section', { className: 'cartao td-podio' }, el('div', { className: 't-campeao' }, pessoa(t.campeao), el('p', {}, el('b', { textContent: t.campeao.nome }), 'Campeão')), ...(t.vice ? [el('div', { className: 't-campeao' }, pessoa(t.vice), el('p', {}, el('b', { textContent: t.vice.nome }), 'Vice'))] : [])));
    if (t.rodadas.length) corpo.push(el('section', { className: 'cartao' }, el('h2', { textContent: 'Chave' }), el('div', { className: 'chave', tabIndex: 0 }, ...t.rodadas.map((r) => el('div', { className: 'rodada-t' }, el('h3', { textContent: r.nome }), el('ol', {}, ...r.jogos.map(confronto)))))));
    else corpo.push(el('section', { className: 'cartao' }, el('h2', { textContent: `Inscritos (${t.inscritos})` }), t.jogadores.length ? el('ul', { className: 'td-gente' }, ...t.jogadores.map((p) => el('li', {}, pessoa(p), p.nome))) : el('p', { className: 'nota', textContent: 'Ninguém ainda. Seja o primeiro.' }), ...(t.situacao === 'aberto' ? [el('p', { className: 'nota', textContent: 'A chave é sorteada na hora de começar.' })] : [])));
    corpo.push(el('section', { className: 'cartao td-regras' }, el('h2', { textContent: 'Como funciona' }), el('ul', {}, ...[
      'Mata-mata: perdeu, saiu. Quem vence avança sozinho para a próxima fase.',
      'Na sua vez, o site chama você com som e aviso. Você tem 90 segundos para entrar na mesa; quem não entra perde.',
      'Se faltar gente para fechar a chave, alguns passam direto pela primeira fase, por sorteio.',
      `Com menos de ${t.minimo} pessoas, o torneio é cancelado e a inscrição volta inteira.`,
      'Nos 10 minutos antes do início, e enquanto você estiver vivo na chave, não dá para começar outra partida.',
      'Torneio não dá XP nem conta para o ranking do mês.'].map((x) => el('li', { textContent: x })))));
    const rola = document.querySelector('.chave')?.scrollLeft;
    $('torneio-ver').replaceChildren(el('a', { href: '#torneios', className: 'volta', textContent: '‹ Todos os torneios' }), ...topo, ...corpo);
    if (rola) document.querySelector('.chave').scrollLeft = rola;
  }

  function desenhar() {
    const id = aberto();
    $('torneios-lista').hidden = !!id; $('torneio-ver').hidden = !id;
    const chave = JSON.stringify([id, qual, id ? T : L, eu()?.nome, eu()?.saldo, chamada && [chamada.id, chamada.estou]], (k, v) => (k === 'resta' || k === 'ate' ? undefined : v));
    if (chave === vista) return;
    if (id) { if (T?.id !== id) return $('torneio-ver').replaceChildren(el('p', { className: 'nota', textContent: 'Carregando…' })); vista = chave; return detalhe(T); }
    if (!L) return; vista = chave;
    $('torneios-filtro').replaceChildren(...[['', 'Todos'], ['truco', 'Truco'], ['sinuca', 'Sinuca']].map(([k, t]) => { const b = el('button', { type: 'button', textContent: t, className: k === qual ? 'ativo' : '', onclick: () => { qual = k; desenhar(); } }); b.setAttribute('aria-pressed', k === qual); return b; }));
    const l = L.filter((t) => !qual || TRUCO.includes(t.modo) === (qual === 'truco')), de = (...s) => l.filter((t) => s.includes(t.situacao));
    const parte = (nome, itens, vazio) => (itens.length || vazio ? [el('section', {}, el('h2', { textContent: nome }), itens.length ? el('div', { className: 'torneios' }, ...itens.map(cartao)) : el('p', { className: 'nota', textContent: vazio }))] : []);
    $('torneios-partes').replaceChildren(...parte('Acontecendo agora', de('andamento')), ...parte('Inscrições abertas', de('aberto'), 'Nenhum torneio aberto agora.'), ...parte('Encerrados', de('encerrado', 'cancelado').reverse()));
  }

  // ---------- chamada para a mesa ----------
  function receber({ chamada: c, aviso: texto }) {
    chamada = c; if (texto) aviso(texto);
    if (c) { prazo = performance.now() + c.resta; if (soou !== chaveDe(c)) { soou = chaveDe(c); dispensada = ''; tocar('convite'); if (jogando()) aviso(`${c.nome} chamou você. Termine esta partida em ${Math.ceil(c.resta / 1000)}s ou você perde a vaga.`); } }
    else soou = '';
    chamar(); if (naPagina()) desenhar();
  }
  function chamar() {
    const d = $('d-chamada'), c = chamada;
    document.title = c && !c.estou ? 'Sua vez no torneio!' : titulo;
    if (!c || jogando() || dispensada === chaveDe(c)) { if (d.open) d.close(); return; }
    porAvatar($('ch-av'), c.adversario, c.foto, c.elo);
    $('ch-titulo').textContent = c.estou ? 'Você está na mesa' : 'É a sua vez!'; $('ch-jogo').textContent = `${c.nome} · ${c.fase}`;
    $('ch-nota').textContent = c.estou ? `Esperando ${c.adversario} entrar. Se não entrar a tempo, você avança.` : `${modos[c.modo]} contra ${c.adversario}. Quem não entrar a tempo perde.`;
    $('ch-entrar').hidden = $('ch-nao').hidden = c.estou;
    if (!d.open) { d.showModal(); $('ch-titulo').focus(); }
    contar();
  }
  $('ch-entrar').onclick = async () => { $('ch-entrar').disabled = true; try { await mandar('entrar-torneio', { id: chamada.id }); } catch (e) { aviso(e.message); } finally { $('ch-entrar').disabled = false; } };
  $('ch-nao').onclick = () => { dispensada = chaveDe(chamada); $('d-chamada').close(); aviso('Você ainda pode entrar pela página do torneio, até o tempo acabar.'); };
  $('d-chamada').addEventListener('cancel', (e) => e.preventDefault());
  // O navegador fecha a janela no segundo Esc: reabre enquanto a chamada valer.
  $('d-chamada').addEventListener('close', () => setTimeout(chamar, 0));
  function contar() { if (chamada) $('ch-tempo').textContent = falta(prazo - performance.now()); }
  setInterval(() => { contar(); if (naPagina()) document.querySelectorAll('[data-ate]').forEach((n) => (n.textContent = falta(n.dataset.ate - performance.now()))); }, 500);
  setInterval(() => { if (naPagina() && !document.hidden) buscar(); }, 15000);

  return { buscar, desenhar, receber, chamar, mudou() { if (naPagina()) buscar(); }, esquecer() { chamada = L = T = null; vista = ''; chamar(); } };
}
