import { chaveNick, nivelDe } from './config.js';
import { Erro } from './conta.js';
const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;
const SISTEMA = "('emissao','reserva','casa')";
export const MAX_AMIGOS = 200, MAX_TEXTO = 300;

// Amizades, bloqueios e mensagens. Quem está on-line e os convites ficam no servidor.
export class Amigos {
  constructor({ banco, contas, agora = Date.now }) {
    Object.assign(this, { db: banco.db, banco, contas, agora });
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS amizades (
        de TEXT NOT NULL REFERENCES contas(id), para TEXT NOT NULL REFERENCES contas(id), aceita INTEGER NOT NULL DEFAULT 0, quando INTEGER NOT NULL, PRIMARY KEY (de, para));
      CREATE INDEX IF NOT EXISTS amizades_para ON amizades (para);
      CREATE TABLE IF NOT EXISTS bloqueios (quem TEXT NOT NULL REFERENCES contas(id), alvo TEXT NOT NULL REFERENCES contas(id), PRIMARY KEY (quem, alvo));
      CREATE TABLE IF NOT EXISTS mensagens (
        id INTEGER PRIMARY KEY, de TEXT NOT NULL REFERENCES contas(id), para TEXT NOT NULL REFERENCES contas(id), texto TEXT NOT NULL, quando INTEGER NOT NULL, lida INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS mensagens_par ON mensagens (de, para, id);
      CREATE INDEX IF NOT EXISTS mensagens_para ON mensagens (para, lida);
    `);
  }
  achar(nick, eu) {
    const c = typeof nick === 'string' && this.db.prepare(`SELECT id, nome, foto, chamar FROM contas WHERE nick = ? AND id NOT IN ${SISTEMA}`).get(chaveNick(nick.slice(0, 40)));
    if (!c) throw new Erro('Jogador não encontrado', 404);
    if (c.id === eu) throw new Erro('Esse perfil é seu');
    return c;
  }
  bloqueou(quem, alvo) { return !!this.db.prepare('SELECT 1 FROM bloqueios WHERE quem = ? AND alvo = ?').get(quem, alvo); }
  // 'amigos', 'enviado', 'recebido', 'bloqueado' ou 'nada', do ponto de vista de `eu`.
  relacao(eu, ele) {
    if (this.bloqueou(eu, ele)) return 'bloqueado';
    const l = this.db.prepare('SELECT de, aceita FROM amizades WHERE (de = ? AND para = ?) OR (de = ? AND para = ?)').get(eu, ele, ele, eu);
    return !l ? 'nada' : l.aceita ? 'amigos' : l.de === eu ? 'enviado' : 'recebido';
  }
  contar(id) { return this.db.prepare('SELECT COUNT(*) AS n FROM amizades WHERE aceita = 1 AND (de = ? OR para = ?)').get(id, id).n; }
  apagar(a, b) { this.db.prepare('DELETE FROM amizades WHERE (de = ? AND para = ?) OR (de = ? AND para = ?)').run(a, b, b, a); }

  mudar(eu, { nick, acao }) {
    const ele = this.achar(nick, eu), r = this.relacao(eu, ele.id);
    const aceitar = () => {
      if (this.contar(eu) >= MAX_AMIGOS) throw new Erro('Sua lista de amigos está cheia');
      if (this.contar(ele.id) >= MAX_AMIGOS) throw new Erro('A lista de amigos dessa pessoa está cheia');
      this.db.prepare('UPDATE amizades SET aceita = 1, quando = ? WHERE de = ? AND para = ?').run(this.agora(), ele.id, eu);
    };
    const passos = {
      pedir: () => {
        if (r === 'recebido') return aceitar(); // os dois queriam
        if (r === 'bloqueado') throw new Erro('Desbloqueie essa pessoa primeiro');
        if (r !== 'nada') return;
        if (this.bloqueou(ele.id, eu)) throw new Erro('Essa pessoa não está recebendo pedidos');
        this.contas.freio('amigo:' + eu, 30, DIA); this.contas.freio(`amigo:${eu}:${ele.id}`, 3, 7 * DIA);
        if (this.db.prepare('SELECT COUNT(*) AS n FROM amizades WHERE aceita = 0 AND de = ?').get(eu).n >= 50) throw new Erro('Você já tem muitos pedidos esperando resposta');
        this.db.prepare('INSERT INTO amizades (de, para, quando) VALUES (?,?,?)').run(eu, ele.id, this.agora());
      },
      aceitar: () => { if (r !== 'recebido') throw new Erro('Esse pedido não existe mais'); aceitar(); },
      recusar: () => { if (r === 'recebido') this.apagar(eu, ele.id); },
      cancelar: () => { if (r === 'enviado') this.apagar(eu, ele.id); },
      desfazer: () => { if (r === 'amigos') this.apagar(eu, ele.id); },
      bloquear: () => { this.db.prepare('INSERT OR IGNORE INTO bloqueios (quem, alvo) VALUES (?,?)').run(eu, ele.id); this.apagar(eu, ele.id); },
      desbloquear: () => { this.db.prepare('DELETE FROM bloqueios WHERE quem = ? AND alvo = ?').run(eu, ele.id); },
    };
    if (!Object.hasOwn(passos, acao)) throw new Erro('Pedido inválido');
    this.banco.transacao(passos[acao]);
    return { id: ele.id, novo: acao === 'pedir' && r === 'nada' };
  }

  ids(eu) { return this.db.prepare('SELECT CASE WHEN de = ? THEN para ELSE de END AS id FROM amizades WHERE aceita = 1 AND (de = ? OR para = ?)').all(eu, eu, eu).map((l) => l.id); }
  lista(eu, situacao) {
    const todos = this.db.prepare(`SELECT c.id, c.nome, c.foto, a.aceita, a.de, (SELECT COUNT(*) FROM mensagens m WHERE m.de = c.id AND m.para = ? AND m.lida = 0) AS novas
      FROM amizades a JOIN contas c ON c.id = CASE WHEN a.de = ? THEN a.para ELSE a.de END WHERE a.de = ? OR a.para = ?`).all(eu, eu, eu, eu);
    const peso = { online: 0, partida: 1, offline: 2 }, so = ({ id, nome, foto }) => ({ nome, foto, elo: this.banco.elo(id) });
    return {
      amigos: todos.filter((c) => c.aceita).map((c) => ({ ...so(c), novas: c.novas, ...situacao(c.id) })).sort((a, b) => peso[a.situacao] - peso[b.situacao] || a.nome.localeCompare(b.nome, 'pt-BR')),
      pedidos: todos.filter((c) => !c.aceita && c.de !== eu).map(so), enviados: todos.filter((c) => !c.aceita && c.de === eu).map(so),
      bloqueados: this.db.prepare('SELECT c.id, c.nome, c.foto FROM bloqueios b JOIN contas c ON c.id = b.alvo WHERE b.quem = ? ORDER BY c.nome').all(eu).map(so),
    };
  }
  buscar(eu, q) {
    const c = typeof q === 'string' ? chaveNick(q.trim().slice(0, 20)) : '';
    if (c.length < 2) throw new Erro('Digite pelo menos 2 letras');
    this.contas.freio('buscar:' + eu, 40, MIN);
    return this.db.prepare(`SELECT c.id, c.nome, c.foto, (SELECT COALESCE(SUM(xp),0) FROM pontos WHERE conta = c.id) AS xp FROM contas c
      WHERE substr(c.nick, 1, ?) = ? AND c.id <> ? AND c.id NOT IN ${SISTEMA} AND NOT EXISTS (SELECT 1 FROM bloqueios WHERE quem = c.id AND alvo = ?) ORDER BY length(c.nick), c.nick LIMIT 10`)
      .all([...c].length, c, eu, eu).map((l) => ({ nome: l.nome, foto: l.foto, nivel: nivelDe(l.xp).n, elo: this.banco.elo(l.id), relacao: this.relacao(eu, l.id) }));
  }

  mandar(eu, { nick, texto }) {
    const ele = this.achar(nick, eu);
    if (this.relacao(eu, ele.id) !== 'amigos') throw new Erro('Vocês precisam ser amigos para conversar');
    const t = typeof texto === 'string' ? texto.normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}\u200B\u202A-\u202E\u2066-\u2069]+/gu, ' ').trim() : '';
    if (!t) throw new Erro('Escreva uma mensagem');
    if ([...t].length > MAX_TEXTO) throw new Erro(`A mensagem pode ter até ${MAX_TEXTO} letras`);
    this.contas.freio('msg:' + eu, 8, 10000); this.contas.freio('msgs:' + eu, 300, HORA);
    const repetida = this.db.prepare('SELECT texto FROM mensagens WHERE de = ? AND para = ? AND quando > ? ORDER BY id DESC LIMIT 2').all(eu, ele.id, this.agora() - MIN);
    if (repetida.length === 2 && repetida.every((m) => m.texto === t)) throw new Erro('Você já mandou isso agora há pouco');
    const quando = this.agora(), id = Number(this.db.prepare('INSERT INTO mensagens (de, para, texto, quando) VALUES (?,?,?,?)').run(eu, ele.id, t, quando).lastInsertRowid);
    return { ele, m: { id, texto: t, quando } };
  }
  conversa(eu, nick, antes = Infinity) {
    const ele = this.achar(nick, eu);
    if (this.relacao(eu, ele.id) !== 'amigos') throw new Erro('Vocês precisam ser amigos para conversar', 403);
    const l = this.db.prepare('SELECT id, de, texto, quando FROM mensagens WHERE ((de = ? AND para = ?) OR (de = ? AND para = ?)) AND id < ? ORDER BY id DESC LIMIT 31').all(eu, ele.id, ele.id, eu, Number.isFinite(antes) ? antes : Number.MAX_SAFE_INTEGER);
    return { mais: l.length > 30, lista: l.slice(0, 30).reverse().map(({ de, ...m }) => ({ ...m, minha: de === eu })) };
  }
  ler(eu, { nick }) { this.db.prepare('UPDATE mensagens SET lida = 1 WHERE de = ? AND para = ? AND lida = 0').run(this.achar(nick, eu).id, eu); }
  // A denúncia de conversa leva uma cópia do que a pessoa escreveu para quem denuncia.
  provas(eu, ele) { return this.db.prepare('SELECT texto, quando FROM mensagens WHERE de = ? AND para = ? ORDER BY id DESC LIMIT 20').all(ele, eu).reverse(); }
  faxina() { this.db.prepare('DELETE FROM mensagens WHERE quando < ?').run(this.agora() - 90 * DIA); }
}
