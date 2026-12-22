import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { Erro } from './conta.js';
import { DIA_MS, SALAS, NOMES_SALAS, chaveNick, diaDe } from './config.js';

const MIN = 60000, SISTEMA = "('emissao','reserva','casa')", MAX = 100000000; // até 1 milhão de fichas por vez
export const PARADO = 15 * MIN, SESSAO_MAX = 4 * 3600000;
const resumo = (t) => createHash('sha256').update(t).digest();
export const fichas = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
export function texto(v, min, max, nome) {
  const t = typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : '';
  if (t.length < min || t.length > max) throw new Erro(`${nome}: escreva de ${min} a ${max} letras`);
  return t;
}
export function inteiro(v, min, max, nome) { if (!Number.isInteger(v) || v < min || v > max) throw new Erro(`${nome}: valor fora do limite`); return v; }
const motivoDe = (d) => texto(d.motivo, 5, 200, 'Motivo').replace(/[.\s]+$/, '');

// Tudo aqui exige: ser o dono, ter confirmado a identidade nesta sessão e a confirmação ainda valer.
export class Admin {
  constructor({ banco, contas, loja, torneios, correio, agora = Date.now, ao }) {
    Object.assign(this, { banco, db: banco.db, contas, loja, torneios, correio, agora, ao, abertas: new Map(), codigo: null, aoAssumir: null });
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS dono (um INTEGER PRIMARY KEY CHECK (um = 1), conta TEXT NOT NULL REFERENCES contas(id));
      CREATE TABLE IF NOT EXISTS registro (id INTEGER PRIMARY KEY AUTOINCREMENT, quando INTEGER NOT NULL, quem TEXT NOT NULL, acao TEXT NOT NULL, alvo TEXT, texto TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS registro_alvo ON registro (alvo);
      CREATE TRIGGER IF NOT EXISTS registro_nao_apaga BEFORE DELETE ON registro BEGIN SELECT RAISE(ABORT, 'O registro não pode ser apagado'); END;
      CREATE TRIGGER IF NOT EXISTS registro_nao_muda BEFORE UPDATE ON registro BEGIN SELECT RAISE(ABORT, 'O registro não pode ser mudado'); END;
      CREATE INDEX IF NOT EXISTS movimentos_quando ON movimentos (quando);
      CREATE INDEX IF NOT EXISTS movimentos_de ON movimentos (de);
      CREATE INDEX IF NOT EXISTS movimentos_para ON movimentos (para);
    `);
  }
  dono() { return this.db.prepare('SELECT conta FROM dono').get()?.conta ?? null; }
  registrar(acao, frase, alvo = null, quem = this.dono()) { this.db.prepare('INSERT INTO registro (quando, quem, acao, alvo, texto) VALUES (?,?,?,?,?)').run(this.agora(), quem, acao, alvo, frase); }
  // A mudança e a linha do registro entram juntas, ou nenhuma das duas.
  fazer(acao, alvo, f) { return this.banco.transacao(() => { const frase = f(); this.registrar(acao, frase, alvo); }); }

  // ---------- quem entra ----------
  estado(s) {
    const dono = this.dono(), c = this.contas.conta(s.id);
    if (dono && dono !== s.id) throw new Erro('Não encontrado', 404);
    return { dono: !!dono, aberta: this.aberta(s, false), protegida: !!(c.email || c.google), temSenha: !!c.senha, google: !!c.google, confirmado: s.confirmada > this.agora() - 9 * MIN };
  }
  // O código fica em um arquivo no computador do site: só quem mexe nele vira dono, e só uma vez.
  async assumir(s, { codigo, atual }) {
    if (this.dono() || !this.codigo) throw new Erro('Não encontrado', 404);
    const c = this.contas.conta(s.id);
    if (!c.email && !c.google) throw new Erro('Proteja sua conta com e-mail e senha primeiro');
    this.contas.freio('dono', 20, 60 * MIN);
    await this.contas.identidade(s, atual);
    if (this.dono()) throw new Erro('Não encontrado', 404);
    if (typeof codigo !== 'string' || !timingSafeEqual(resumo(codigo.toUpperCase().replace(/[^A-Z0-9]/g, '')), resumo(this.codigo))) throw new Erro('Código do dono errado');
    this.banco.transacao(() => { this.db.prepare('INSERT INTO dono (um, conta) VALUES (1, ?)').run(s.id); this.registrar('acesso', `${c.nome} virou dono do site`, s.id); });
    this.codigo = null; this.aoAssumir?.();
    this.abertas.set(s.sessao, { visto: this.agora(), desde: this.agora() });
    this.ao.refrescar(s.id);
  }
  // Senha (ou Google) de novo; com o envio de e-mails ligado, também um código no e-mail.
  async abrir(s, { atual, codigo }, aparelho) {
    if (this.dono() !== s.id) throw new Erro('Não encontrado', 404);
    try { await this.contas.identidade(s, atual); } catch (e) { if (e.status === 403 && this.contas.conta(s.id).senha) this.registrar('acesso', `Senha errada ao abrir o painel, em ${aparelho}`); throw e; }
    if (this.correio.modo === 'real') {
      const c = this.contas.conta(s.id);
      if (!c.email || !c.verificado) throw new Erro('Confirme seu e-mail no perfil antes de abrir o painel');
      if (!codigo) { this.contas.codigo(c, 'admin', c.email, 'Se não foi você, troque sua senha agora.', 'Alguém com a sua senha está abrindo o painel de Admin.'); return { codigo: true }; }
      this.contas.usarCodigo(s.id, 'admin', codigo);
    }
    this.abertas.set(s.sessao, { visto: this.agora(), desde: this.agora() });
    this.registrar('acesso', `Painel aberto em ${aparelho}`); this.contas.anotar(s.id, `Painel de Admin aberto em ${aparelho}`);
    return { ok: true };
  }
  aberta(s, toque) {
    const a = this.abertas.get(s.sessao), agora = this.agora();
    if (!a || agora - a.visto > PARADO || agora - a.desde > SESSAO_MAX) { this.abertas.delete(s.sessao); return false; }
    if (toque) a.visto = agora;
    return true;
  }
  exigir(s, toque = true) {
    if (this.dono() !== s.id) throw new Erro('Não encontrado', 404);
    if (!this.aberta(s, toque)) throw new Erro('Confirme que é você para continuar', 423);
    this.contas.freio('admin:' + s.id, 240, MIN);
  }

  // ---------- painel ----------
  painel() {
    const agora = this.agora(), desde = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' '), meiaNoite = Date.parse(diaDe(agora) + 'T03:00:00Z');
    const periodo = (ms) => {
      const m = new Map(), soma = (...t) => t.reduce((n, k) => n + (m.get(k) ?? 0), 0);
      for (const l of this.db.prepare('SELECT tipo, SUM(valor) AS v FROM movimentos WHERE quando >= ? GROUP BY tipo').all(desde(ms))) m.set(l.tipo, l.v);
      const novas = this.db.prepare("SELECT COALESCE(SUM(CASE WHEN de = 'emissao' THEN valor ELSE -valor END), 0) AS v FROM movimentos WHERE quando >= ? AND (de = 'emissao' OR para = 'emissao')").get(desde(ms)).v;
      return { apostado: soma('entrada', 'inscricao') - soma('devolucao'), taxa: soma('taxa'), loja: soma('loja'), novas, partidas: this.db.prepare('SELECT COUNT(*) / 2 AS n FROM pontos WHERE quando >= ?').get(ms).n, cadastros: this.db.prepare('SELECT COUNT(*) AS n FROM contas WHERE criada >= ?').get(ms).n };
    };
    const dias = Array.from({ length: 7 }, (_, i) => { const de = meiaNoite - i * DIA_MS, um = (sql, ...v) => this.db.prepare(sql).get(...v).n; return { dia: diaDe(de), cadastros: um('SELECT COUNT(*) AS n FROM contas WHERE criada >= ? AND criada < ?', de, de + DIA_MS), partidas: um('SELECT COUNT(*) / 2 AS n FROM pontos WHERE quando >= ? AND quando < ?', de, de + DIA_MS), taxa: um("SELECT COALESCE(SUM(valor), 0) AS n FROM movimentos WHERE tipo = 'taxa' AND quando >= ? AND quando < ?", desde(de), desde(de + DIA_MS)) }; });
    return { ...this.ao.aoVivo(), periodos: { hoje: periodo(meiaNoite), semana: periodo(agora - 7 * DIA_MS), mes: periodo(agora - 30 * DIA_MS) }, dias,
      casa: this.banco.saldo('casa'), reserva: this.banco.saldo('reserva'), jogadores: this.db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(saldo), 0) AS saldo FROM contas WHERE id NOT IN ${SISTEMA}`).get(), denuncias: this.denunciasAbertas() };
  }
  denunciasAbertas() { return this.db.prepare("SELECT COUNT(*) AS n FROM (SELECT 1 FROM denuncias WHERE situacao = 'aberta' GROUP BY conta, motivo, alvo)").get().n; }

  // ---------- jogadores ----------
  achar(id) { const c = typeof id === 'string' && this.db.prepare(`SELECT * FROM contas WHERE id = ? AND id NOT IN ${SISTEMA}`).get(id); if (!c) throw new Erro('Jogador não encontrado', 404); return c; }
  suspensao(c) { return c.suspensa > this.agora() ? { ate: c.suspensa >= SEM_PRAZO ? null : c.suspensa, motivo: c.suspensao } : null; }
  jogadores(q, pagina) {
    const t = String(q ?? '').trim().slice(0, 100), n = t && chaveNick(t), p = Math.max(0, Math.min(10000, pagina | 0)), so = t === '!suspensos';
    const l = this.db.prepare(`SELECT id, nome, foto, email, saldo, criada, suspensa, suspensao FROM contas WHERE id NOT IN ${SISTEMA} AND (? = '' OR (? AND suspensa > ?) OR (NOT ? AND (instr(nick, ?) > 0 OR instr(COALESCE(email, ''), ?) > 0)))
      ORDER BY criada DESC, rowid DESC LIMIT 31 OFFSET ?`).all(t, so ? 1 : 0, this.agora(), so ? 1 : 0, n, t.toLowerCase(), p * 30);
    return { mais: l.length > 30, lista: l.slice(0, 30).map((c) => ({ id: c.id, nome: c.nome, foto: c.foto, email: c.email, saldo: c.saldo, criada: c.criada, suspenso: this.suspensao(c), ...this.ao.situacao(c.id) })) };
  }
  jogador(id) {
    const c = this.achar(id);
    return {
      id, ...this.contas.resumoDoJogador(c), email: c.email, verificado: !!c.verificado, google: !!c.google, saldo: c.saldo, criada: c.criada, suspenso: this.suspensao(c), dono: id === this.dono(), ...this.ao.situacao(id),
      historico: this.contas.historico(id).lista,
      movimentos: this.db.prepare('SELECT de, valor, tipo, quando FROM movimentos WHERE de = ? OR para = ? ORDER BY id DESC LIMIT 20').all(id, id).map((m) => ({ tipo: m.tipo, valor: m.de === id ? -m.valor : m.valor, quando: Date.parse(m.quando.replace(' ', 'T') + 'Z') })),
      registro: this.db.prepare('SELECT quando, texto FROM registro WHERE alvo = ? ORDER BY id DESC LIMIT 10').all(id),
      adversarios: this.db.prepare('SELECT c.id, c.nome, COUNT(*) AS partidas, SUM(venceu) AS vitorias FROM pontos p JOIN contas c ON c.id = p.adversario WHERE p.conta = ? GROUP BY c.id ORDER BY partidas DESC LIMIT 5').all(id),
      denuncias: this.db.prepare('SELECT COUNT(*) AS n FROM denuncias WHERE conta = ?').get(id).n,
    };
  }
  suspender({ id, dias, ...d }) {
    const c = this.achar(id), motivo = motivoDe(d);
    if (id === this.dono()) throw new Erro('Você não pode suspender a si mesmo');
    if (![0, 1, 3, 7, 30].includes(dias)) throw new Erro('Escolha o prazo');
    this.fazer('jogador', id, () => {
      this.db.prepare('UPDATE contas SET suspensa = ?, suspensao = ? WHERE id = ?').run(dias ? this.agora() + dias * DIA_MS : SEM_PRAZO, motivo, id);
      return `Suspendeu ${c.nome} ${dias ? `por ${dias} ${dias === 1 ? 'dia' : 'dias'}` : 'sem prazo'}. Motivo: ${motivo}`;
    });
    this.ao.suspender(id);
  }
  reativar({ id, ...d }) {
    const c = this.achar(id), motivo = motivoDe(d);
    if (!this.suspensao(c)) throw new Erro('Esse jogador não está suspenso');
    this.fazer('jogador', id, () => { this.db.prepare('UPDATE contas SET suspensa = NULL, suspensao = NULL WHERE id = ?').run(id); return `Reativou ${c.nome}. Motivo: ${motivo}`; });
  }
  ajustar({ id, valor, ...d }) {
    const c = this.achar(id), motivo = motivoDe(d);
    if (!inteiro(valor, -MAX, MAX, 'Fichas')) throw new Erro('Escreva quantas fichas');
    if (valor < 0 && c.saldo < -valor) throw new Erro(`${c.nome} só tem ${fichas(c.saldo)} fichas livres`);
    this.fazer('fichas', id, () => {
      if (valor > 0) this.banco.mover('emissao', id, valor, 'ajuste'); else this.banco.mover(id, 'emissao', -valor, 'ajuste');
      this.contas.anotar(id, `Ajuste de ${valor > 0 ? '+' : '−'}${fichas(Math.abs(valor))} fichas pela casa: ${motivo}`);
      return `${valor > 0 ? 'Deu' : 'Tirou'} ${fichas(Math.abs(valor))} fichas ${valor > 0 ? 'para' : 'de'} ${c.nome}. Saldo: ${fichas(c.saldo)} → ${fichas(c.saldo + valor)}. Motivo: ${motivo}`;
    });
    this.ao.refrescar(id);
  }

  // ---------- denúncias e duplas ----------
  denuncias() {
    const grupos = this.db.prepare(`SELECT MIN(d.id) AS id, d.conta, d.motivo, d.alvo, d.foto, COUNT(*) AS vezes, MAX(d.quando) AS quando, group_concat(q.nome, ', ') AS quem, c.nome, c.foto AS atual, c.nome = d.alvo AS mesmoNick
      FROM denuncias d JOIN contas c ON c.id = d.conta JOIN contas q ON q.id = d.quem WHERE d.situacao = 'aberta' GROUP BY d.conta, d.motivo, d.alvo ORDER BY vezes DESC, quando DESC LIMIT 50`).all();
    return { denuncias: grupos.map(({ alvo, foto, atual, mesmoNick, ...g }) => ({ ...g, noAr: g.motivo === 'foto' ? atual === foto : g.motivo === 'nick' ? !!mesmoNick : null, mensagens: g.motivo === 'mensagem' ? JSON.parse(alvo) : null, texto: ['foto', 'mensagem'].includes(g.motivo) ? null : alvo,
      imagem: foto ? this.imagem(foto) : null })), duplas: this.duplas() };
  }
  imagem(foto) { const f = this.db.prepare('SELECT dados FROM fotos WHERE id = ?').get(foto); return f ? 'data:image/jpeg;base64,' + Buffer.from(f.dados).toString('base64') : null; }
  resolver({ id, procede }) {
    const d = Number.isInteger(id) && this.db.prepare("SELECT * FROM denuncias WHERE id = ? AND situacao = 'aberta'").get(id);
    if (!d || typeof procede !== 'boolean') throw new Erro('Essa denúncia já foi resolvida');
    const c = this.contas.conta(d.conta); let feito = 'sem mudança na conta';
    this.fazer('denúncia', d.conta, () => {
      this.db.prepare("UPDATE denuncias SET situacao = ? WHERE conta = ? AND motivo = ? AND alvo = ? AND situacao = 'aberta'").run(procede ? 'procede' : 'arquivada', d.conta, d.motivo, d.alvo);
      if (procede && d.motivo === 'foto') { feito = 'foto retirada'; if (c.foto === d.foto) { this.contas.largarFoto(c.id); this.contas.anotar(c.id, 'Sua foto foi retirada depois de uma denúncia'); } }
      if (procede && d.motivo === 'nick' && c.nome === d.alvo) {
        const novo = this.contas.sugerirNick('Jogador'); feito = `nick trocado para ${novo}`;
        this.db.prepare('UPDATE contas SET nome = ?, nick = ? WHERE id = ?').run(novo, chaveNick(novo), c.id); this.banco.tabelas.clear();
        this.contas.anotar(c.id, `Seu nick foi trocado para ${novo} depois de uma denúncia`);
      }
      return procede ? `Aceitou a denúncia de ${d.motivo} contra ${c.nome}: ${feito}` : `Arquivou a denúncia de ${d.motivo} contra ${c.nome}`;
    });
    this.ao.refrescar(c.id);
  }
  // Mesma dupla muitas vezes em 30 dias, com sinais de combinação. É só um alerta: quem decide é o dono.
  duplas() {
    const de = this.agora() - 30 * DIA_MS, totais = new Map(this.db.prepare('SELECT conta, COUNT(*) AS n FROM pontos WHERE quando > ? GROUP BY conta').all(de).map((l) => [l.conta, l.n]));
    const noDia = new Map(this.db.prepare('SELECT a, b, MAX(n) AS n FROM (SELECT conta AS a, adversario AS b, COUNT(*) AS n FROM pontos WHERE quando > ? AND conta < adversario GROUP BY 1, 2, dia) GROUP BY 1, 2').all(de).map((l) => [l.a + l.b, l.n]));
    return this.db.prepare(`SELECT o.conta AS a, o.adversario AS b, x.nome AS nomeA, y.nome AS nomeB, COUNT(*) AS partidas, SUM(o.venceu) AS va, SUM(CASE WHEN o.venceu THEN p.entrada ELSE -p.entrada END) AS liquido, MAX(o.quando) AS ultima
      FROM pontos o JOIN partidas p ON p.id = o.partida JOIN contas x ON x.id = o.conta JOIN contas y ON y.id = o.adversario WHERE o.quando > ? AND o.conta < o.adversario GROUP BY 1, 2 HAVING partidas >= 6`).all(de).map((l) => {
      const sinais = [], dia = noDia.get(l.a + l.b), parte = l.partidas / Math.min(totais.get(l.a), totais.get(l.b)), lado = Math.max(l.va, l.partidas - l.va) / l.partidas;
      if (dia >= 6) sinais.push(`${dia} partidas no mesmo dia`);
      if (l.partidas >= 10 && parte >= 0.6) sinais.push(`${Math.round(parte * 100)}% das partidas de um deles são contra o outro`);
      if (l.partidas >= 8 && lado >= 0.85) sinais.push(`${l.va * 2 > l.partidas ? l.nomeA : l.nomeB} ganhou ${Math.round(lado * 100)}% das vezes`);
      if (Math.abs(l.liquido) >= 100000) sinais.push(`${fichas(Math.abs(l.liquido))} fichas passaram de ${l.liquido > 0 ? l.nomeB : l.nomeA} para ${l.liquido > 0 ? l.nomeA : l.nomeB}`);
      return { ...l, sinais };
    }).filter((l) => l.sinais.length).sort((x, y) => y.sinais.length - x.sinais.length || y.partidas - x.partidas).slice(0, 30);
  }

  // ---------- torneios, loja e ajustes ----------
  verTorneios() { return { agenda: this.torneios.agenda(), lista: this.torneios.lista(null), capas: this.torneios.capas() }; }
  capa(dados) { let id; this.fazer('torneio', null, () => { id = this.torneios.guardarCapa(dados); return 'Enviou uma capa de torneio'; }); return { id }; }
  'agenda-salvar'(d) { this.fazer('torneio', null, () => this.torneios.salvarModelo(d)); this.ao.torneios(); }
  'torneio-criar'(d) { this.fazer('torneio', null, () => this.torneios.criar(d)); this.ao.torneios(); }
  'torneio-editar'(d) { this.fazer('torneio', null, () => this.torneios.editar(d)); this.ao.torneios(); }
  'torneio-cancelar'({ id, ...d }) {
    const t = this.torneios.t(id), motivo = motivoDe(d);
    if (!['aberto', 'andamento'].includes(t.situacao)) throw new Erro('Esse torneio já acabou');
    this.fazer('torneio', null, () => { this.torneios.cancelar(t, motivo); return `Cancelou ${t.nome} (${t.id}). Motivo: ${motivo}`; });
  }
  verLoja() {
    const v = new Map(this.db.prepare('SELECT item, COUNT(*) AS n, SUM(preco) AS total FROM compras GROUP BY item').all().map((l) => [l.item, l]));
    return { itens: this.loja.itens.map((i) => ({ ...i, vendidos: v.get(i.id)?.n ?? 0, total: v.get(i.id)?.total ?? 0 })) };
  }
  'item-criar'(d) { this.fazer('loja', null, () => { const i = this.loja.criar(d); return `Criou o item ${i.nome} por ${fichas(i.preco)} fichas`; }); this.ao.publico(); }
  'item-editar'(d) { this.fazer('loja', null, () => this.loja.editar(d, fichas)); this.ao.publico(); }
  verAjustes() { return { ...this.banco.ajustes, salas: SALAS.map((e, i) => ({ entrada: e, nome: NOMES_SALAS[i] })) }; }
  'ajustes-salvar'({ xp, premios }) {
    if (!Array.isArray(xp) || xp.length !== SALAS.length || !Array.isArray(premios) || premios.length !== 3) throw new Erro('Pedido inválido');
    xp.forEach((v, i) => inteiro(v, 0, 10000, `XP da sala ${NOMES_SALAS[i]}`)); premios.forEach((v, i) => inteiro(v, 0, MAX, `Prêmio do ${i + 1}º lugar`));
    const a = this.banco.ajustes, mudou = [...xp.flatMap((v, i) => (v === a.xp[i] ? [] : [`XP ${NOMES_SALAS[i]} ${a.xp[i]} → ${v}`])), ...premios.flatMap((v, i) => (v === a.premios[i] ? [] : [`${i + 1}º do ranking ${fichas(a.premios[i])} → ${fichas(v)} fichas`]))];
    if (!mudou.length) throw new Erro('Nada mudou');
    this.fazer('ajustes', null, () => { this.banco.salvarAjustes({ xp, premios }); return 'Mudou: ' + mudou.join('; '); });
    this.ao.publico();
  }
  registro(antes) { const l = this.db.prepare('SELECT r.id, r.quando, r.acao, r.texto, c.nome AS quem FROM registro r LEFT JOIN contas c ON c.id = r.quem WHERE r.id < ? ORDER BY r.id DESC LIMIT 31').all(antes > 0 ? antes : Number.MAX_SAFE_INTEGER); return { mais: l.length > 30, lista: l.slice(0, 30) }; }
}
export const SEM_PRAZO = 8640000000000000;
export const ESCRITA = ['suspender', 'reativar', 'ajustar', 'resolver', 'agenda-salvar', 'torneio-criar', 'torneio-editar', 'torneio-cancelar', 'item-criar', 'item-editar', 'ajustes-salvar'];
export const novoCodigo = () => { const L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c = ''; while (c.length < 12) for (const b of randomBytes(16)) if (b < 248 && c.length < 12) c += L[b % 31]; return c; };
