import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { chaveNick, DIA_MS, LOJA_DIAS, RECARGA_MINIMA, PREMIOS_RANKING, SALAS, SALDO_INICIAL, XP_SALAS, custo, diaDe, eloDe, jogoDe, mesDe, premio, taxa, xpDaPartida, AVATARES } from './config.js';

const hash = (t) => createHash('sha256').update(t).digest('hex');

// Toda ficha que sai de uma conta entra em outra, e cada movimento fica registrado.
export class Banco {
  constructor(arquivo, agora = Date.now) {
    this.agora = agora;
    this.xps = new Map(); // XP total de cada conta, refeito quando ela ganha mais
    this.tabelas = new Map(); // ranking pronto, refeito só quando uma partida é paga
    this.db = new DatabaseSync(arquivo);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS contas (
        id TEXT PRIMARY KEY, nome TEXT NOT NULL, sessao TEXT UNIQUE,
        saldo INTEGER NOT NULL DEFAULT 0 CHECK (saldo >= 0 OR id = 'emissao'));
      CREATE TABLE IF NOT EXISTS movimentos (
        id INTEGER PRIMARY KEY, de TEXT NOT NULL REFERENCES contas(id), para TEXT NOT NULL REFERENCES contas(id),
        valor INTEGER NOT NULL CHECK (valor > 0), tipo TEXT NOT NULL, partida TEXT,
        quando TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
      CREATE TABLE IF NOT EXISTS partidas (
        id TEXT PRIMARY KEY, modo TEXT NOT NULL, entrada INTEGER NOT NULL, taxa INTEGER NOT NULL,
        j0 TEXT NOT NULL REFERENCES contas(id), j1 TEXT REFERENCES contas(id),
        situacao TEXT NOT NULL, vencedor TEXT, quando TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
      CREATE TABLE IF NOT EXISTS pontos (
        partida TEXT NOT NULL REFERENCES partidas(id), conta TEXT NOT NULL REFERENCES contas(id), adversario TEXT NOT NULL,
        jogo TEXT NOT NULL, mes TEXT NOT NULL, dia TEXT NOT NULL, xp INTEGER NOT NULL, venceu INTEGER NOT NULL, quando INTEGER NOT NULL,
        PRIMARY KEY (partida, conta));
      CREATE INDEX IF NOT EXISTS pontos_mes ON pontos (mes, jogo);
      CREATE INDEX IF NOT EXISTS pontos_conta ON pontos (conta, dia);
      CREATE TABLE IF NOT EXISTS campeoes (
        mes TEXT NOT NULL, jogo TEXT NOT NULL, posicao INTEGER NOT NULL, conta TEXT NOT NULL REFERENCES contas(id),
        nome TEXT NOT NULL, xp INTEGER NOT NULL, premio INTEGER NOT NULL, PRIMARY KEY (mes, jogo, posicao));
      CREATE TABLE IF NOT EXISTS sessoes (
        hash TEXT PRIMARY KEY, conta TEXT NOT NULL REFERENCES contas(id), criada INTEGER NOT NULL, vista INTEGER NOT NULL, confirmada INTEGER NOT NULL DEFAULT 0, aparelho TEXT);
      CREATE INDEX IF NOT EXISTS sessoes_conta ON sessoes (conta);
      CREATE TABLE IF NOT EXISTS codigos (
        conta TEXT NOT NULL REFERENCES contas(id), tipo TEXT NOT NULL, email TEXT NOT NULL, hash TEXT NOT NULL, vence INTEGER NOT NULL, tentativas INTEGER NOT NULL, PRIMARY KEY (conta, tipo));
      CREATE TABLE IF NOT EXISTS atividade (id INTEGER PRIMARY KEY, conta TEXT NOT NULL REFERENCES contas(id), texto TEXT NOT NULL, quando INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS atividade_conta ON atividade (conta);
      CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, conta TEXT NOT NULL REFERENCES contas(id), dados BLOB NOT NULL, quando INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS denuncias (
        id INTEGER PRIMARY KEY, quem TEXT NOT NULL REFERENCES contas(id), conta TEXT NOT NULL REFERENCES contas(id), motivo TEXT NOT NULL, alvo TEXT NOT NULL, foto TEXT, quando INTEGER NOT NULL,
        situacao TEXT NOT NULL DEFAULT 'aberta', UNIQUE (quem, conta, motivo, alvo));
      CREATE INDEX IF NOT EXISTS movimentos_para ON movimentos (para, tipo);
      CREATE TABLE IF NOT EXISTS compras (conta TEXT NOT NULL REFERENCES contas(id), item TEXT NOT NULL, preco INTEGER NOT NULL, quando INTEGER NOT NULL, PRIMARY KEY (conta, item));
      CREATE TABLE IF NOT EXISTS usos (conta TEXT NOT NULL REFERENCES contas(id), tipo TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (conta, tipo));
      CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
      INSERT OR IGNORE INTO contas (id, nome) VALUES ('emissao','Emissão'),('reserva','Reserva das mesas'),('casa','Casa');
    `);
    this.migrarContas();
    this.coluna('contas', 'suspensa INTEGER'); this.coluna('contas', 'suspensao TEXT'); this.darAvatares();
    const guardado = this.db.prepare("SELECT valor FROM ajustes WHERE chave = 'jogo'").get();
    this.ajustes = guardado ? JSON.parse(guardado.valor) : { xp: [...XP_SALAS], premios: [...PREMIOS_RANKING] };
    if (this.ajustes.xp.length !== SALAS.length) this.ajustes.xp = [...XP_SALAS];
    // Partidas pagas antes de existir XP também contam.
    const antigas = this.db.prepare(`SELECT p.*, (SELECT MAX(quando) FROM movimentos m WHERE m.partida = p.id) AS fim FROM partidas p
      WHERE situacao = 'paga' AND NOT EXISTS (SELECT 1 FROM pontos WHERE partida = p.id) ORDER BY fim`).all();
    if (antigas.length) this.transacao(() => { for (const p of antigas) this.pontuar(p, p.vencedor, Date.parse(p.fim.replace(' ', 'T') + 'Z')); });
    this.fecharMeses();
  }

  // Todo mundo tem um dos seis avatares prontos. A coluna foto guarda o que aparece: "av-3" ou o número da foto enviada.
  darAvatares() {
    this.coluna('contas', 'avatar INTEGER');
    this.db.exec(`UPDATE contas SET avatar = 1 + rowid % ${AVATARES} WHERE avatar IS NULL AND id NOT IN ('emissao','reserva','casa'); UPDATE contas SET foto = 'av-' || avatar WHERE foto IS NULL AND avatar IS NOT NULL`);
  }
  coluna(tabela, definicao) { if (!this.db.prepare(`PRAGMA table_info(${tabela})`).all().some((c) => c.name === definicao.split(' ')[0])) this.db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${definicao}`); }
  salvarAjustes(a) { this.db.prepare("INSERT INTO ajustes (chave, valor) VALUES ('jogo', ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor").run(JSON.stringify(a)); this.ajustes = a; }

  // Contas de antes do login: ganham os campos novos, a sessão vai para a tabela própria e nicks repetidos recebem um número.
  migrarContas() {
    const tem = new Set(this.db.prepare('PRAGMA table_info(contas)').all().map((c) => c.name));
    if (tem.has('nick')) return;
    this.transacao(() => {
      for (const c of ['email TEXT', 'verificado INTEGER NOT NULL DEFAULT 0', 'google TEXT', 'senha TEXT', 'foto TEXT', "chamar TEXT NOT NULL DEFAULT 'todos'", 'criada INTEGER', 'nick TEXT']) this.db.exec('ALTER TABLE contas ADD COLUMN ' + c);
      const usados = new Set();
      for (const { id, nome } of this.db.prepare('SELECT id, nome FROM contas ORDER BY rowid').all()) {
        let n = nome; for (let i = 2; usados.has(chaveNick(n)); i++) n = [...nome].slice(0, 13).join('') + i;
        usados.add(chaveNick(n));
        this.db.prepare('UPDATE contas SET nome = ?, nick = ? WHERE id = ?').run(n, chaveNick(n), id);
      }
      this.db.exec('CREATE UNIQUE INDEX contas_nick ON contas (nick); CREATE UNIQUE INDEX contas_email ON contas (email); CREATE UNIQUE INDEX contas_google ON contas (google)');
      this.db.prepare("INSERT INTO sessoes (hash, conta, criada, vista) SELECT sessao, id, ?, ? FROM contas WHERE sessao IS NOT NULL").run(this.agora(), this.agora());
      this.db.exec('UPDATE contas SET sessao = NULL');
    });
  }

  // Uma transação dentro de outra faz parte da de fora: ou tudo entra, ou nada.
  transacao(fn) {
    if (this.dentro) return fn();
    this.db.exec('BEGIN IMMEDIATE'); this.dentro = true;
    try { const r = fn(); this.db.exec('COMMIT'); return r; }
    catch (e) { this.db.exec('ROLLBACK'); this.tabelas.clear(); throw e; }
    finally { this.dentro = false; }
  }

  mover(de, para, valor, tipo, partida = null) {
    const r = this.db.prepare("UPDATE contas SET saldo = saldo - ? WHERE id = ? AND (saldo >= ? OR id = 'emissao')").run(valor, de, valor);
    if (r.changes !== 1) throw new Error('Fichas insuficientes');
    this.db.prepare('UPDATE contas SET saldo = saldo + ? WHERE id = ?').run(valor, para);
    this.db.prepare('INSERT INTO movimentos (de, para, valor, tipo, partida) VALUES (?,?,?,?,?)').run(de, para, valor, tipo, partida);
  }

  criarJogador(nome, { email = null, senha = null, google = null, verificado = 0, aparelho = null, semSessao = false } = {}) {
    const id = randomUUID(); let token = null;
    this.transacao(() => {
      this.db.prepare('INSERT INTO contas (id, nome, nick, email, senha, google, verificado, criada) VALUES (?,?,?,?,?,?,?,?)').run(id, nome, chaveNick(nome), email, senha, google, verificado, this.agora());
      if (!semSessao) token = this.criarSessao(id, aparelho);
      this.db.prepare("UPDATE contas SET avatar = 1 + rowid % CAST(? AS INTEGER), foto = 'av-' || (1 + rowid % CAST(? AS INTEGER)) WHERE id = ?").run(AVATARES, AVATARES, id);
      this.mover('emissao', id, SALDO_INICIAL, 'boas-vindas');
    });
    return { id, token };
  }

  // Só o resumo do token fica guardado: quem copiar o banco não consegue entrar.
  criarSessao(conta, aparelho = null) {
    const token = randomBytes(32).toString('hex'), agora = this.agora();
    this.db.prepare('INSERT INTO sessoes (hash, conta, criada, vista, aparelho) VALUES (?,?,?,?,?)').run(hash(token), conta, agora, agora, aparelho);
    this.db.prepare('DELETE FROM sessoes WHERE conta = ? AND hash NOT IN (SELECT hash FROM sessoes WHERE conta = ? ORDER BY vista DESC, rowid DESC LIMIT 10)').run(conta, conta);
    return token;
  }
  porToken(token) {
    const s = this.db.prepare('SELECT s.hash AS sessao, s.vista, s.confirmada, c.id, c.nome, c.foto, c.suspensa, c.suspensao, (c.email IS NOT NULL OR c.google IS NOT NULL) AS protegida FROM sessoes s JOIN contas c ON c.id = s.conta WHERE s.hash = ?').get(hash(token));
    if (!s) return undefined;
    const parada = this.agora() - s.vista;
    // Conta sem e-mail não tem como voltar, então a entrada dela não vence.
    if (s.protegida && parada > 60 * 86400000) { this.db.prepare('DELETE FROM sessoes WHERE hash = ?').run(s.sessao); return undefined; }
    if (parada > 3600000) this.db.prepare('UPDATE sessoes SET vista = ? WHERE hash = ?').run(this.agora(), s.sessao);
    return s;
  }
  // Devolve as sessões que caíram, para o servidor fechar as conexões delas.
  encerrarSessoes(conta, menos = '') { return this.db.prepare('DELETE FROM sessoes WHERE conta = ? AND hash <> ? RETURNING hash').all(conta, menos).map((l) => l.hash); }
  saldo(id) { return this.db.prepare('SELECT saldo FROM contas WHERE id = ?').get(id).saldo; }

  // Até quanto a recarga grátis completa o saldo.
  recarga(id) { return Math.max(RECARGA_MINIMA, SALDO_INICIAL - this.db.prepare('SELECT COALESCE(SUM(preco), 0) AS n FROM compras WHERE conta = ? AND quando > ?').get(id, this.agora() - LOJA_DIAS * DIA_MS).n); }
  recarregar(id) {
    this.transacao(() => {
      const falta = this.recarga(id) - this.saldo(id);
      if (falta <= 0) throw new Error('Você ainda tem fichas suficientes');
      this.mover('emissao', id, falta, 'recarga');
    });
  }

  abrir(modo, entrada, j0) {
    const id = randomUUID();
    this.transacao(() => {
      this.db.prepare("INSERT INTO partidas (id, modo, entrada, taxa, j0, situacao) VALUES (?,?,?,?,?,'esperando')").run(id, modo, entrada, taxa(entrada), j0);
      this.mover(j0, 'reserva', custo(entrada), 'entrada', id);
    });
    return id;
  }

  completar(id, j1) {
    this.transacao(() => {
      const p = this.db.prepare("SELECT * FROM partidas WHERE id = ? AND situacao = 'esperando'").get(id);
      if (!p || p.j0 === j1) throw new Error('Mesa indisponível');
      this.mover(j1, 'reserva', p.entrada + p.taxa, 'entrada', id);
      this.db.prepare("UPDATE partidas SET j1 = ?, situacao = 'jogando' WHERE id = ?").run(j1, id);
    });
  }

  // Devolve o que mudou no XP e no ranking de cada um dos dois.
  pagar(id, vencedor) {
    this.fecharMeses();
    return this.transacao(() => {
      const p = this.db.prepare("SELECT * FROM partidas WHERE id = ? AND situacao = 'jogando'").get(id);
      if (!p || ![p.j0, p.j1].includes(vencedor)) throw new Error('Partida já encerrada');
      this.mover('reserva', vencedor, premio(p.entrada), 'premio', id);
      this.mover('reserva', 'casa', p.taxa * 2, 'taxa', id);
      this.db.prepare("UPDATE partidas SET situacao = 'paga', vencedor = ? WHERE id = ?").run(vencedor, id);
      const agora = this.agora(), jogo = jogoDe(p.modo), antes = this.tabela(jogo, mesDe(agora));
      const ganhos = this.pontuar(p, vencedor, agora), depois = this.tabela(jogo, mesDe(agora));
      return Object.fromEntries([p.j0, p.j1].map((c) => {
        const a = antes.find((l) => l.id === c), d = depois.find((l) => l.id === c), acima = depois[d.pos - 2];
        return [c, { ...ganhos[c], jogo, antes: a ? { pos: a.pos, xp: a.xp } : null, depois: { pos: d.pos, xp: d.xp }, acima: acima ? { nome: acima.nome, xp: acima.xp } : null, total: this.xpTotal(c) }];
      }));
    });
  }

  pontuar(p, vencedor, quando) {
    const dia = diaDe(quando), jogo = jogoDe(p.modo);
    const repetidas = this.db.prepare('SELECT COUNT(*) AS n FROM pontos WHERE conta = ? AND adversario = ? AND dia = ?').get(p.j0, p.j1, dia).n;
    const ganhos = {};
    for (const [eu, ele] of [[p.j0, p.j1], [p.j1, p.j0]]) {
      const xp = xpDaPartida(p.entrada, eu === vencedor, repetidas, this.ajustes.xp);
      this.db.prepare('INSERT INTO pontos (partida, conta, adversario, jogo, mes, dia, xp, venceu, quando) VALUES (?,?,?,?,?,?,?,?,?)').run(p.id, eu, ele, jogo, dia.slice(0, 7), dia, xp, eu === vencedor ? 1 : 0, quando);
      ganhos[eu] = { xp, repetidas }; this.xps.delete(eu);
    }
    this.tabelas.clear();
    return ganhos;
  }
  xpTotal(id) {
    if (!this.xps.has(id)) this.xps.set(id, this.db.prepare('SELECT COALESCE(SUM(xp), 0) AS xp FROM pontos WHERE conta = ?').get(id).xp);
    return this.xps.get(id);
  }
  elo(id) { return eloDe(this.xpTotal(id)); }
  // Tudo o que a pessoa já recebeu de prêmio: partidas, torneios e ranking. Não conta o que ela pagou para entrar.
  ganhas(id) { return this.db.prepare("SELECT COALESCE(SUM(valor), 0) AS n FROM movimentos WHERE para = ? AND tipo IN ('premio','premio-torneio','premio-ranking')").get(id).n; }

  devolver(id) {
    this.transacao(() => {
      const p = this.db.prepare("SELECT * FROM partidas WHERE id = ? AND situacao IN ('esperando','jogando')").get(id);
      if (!p) return;
      for (const j of [p.j0, p.j1]) if (j) this.mover('reserva', j, p.entrada + p.taxa, 'devolucao', id);
      this.db.prepare("UPDATE partidas SET situacao = 'devolvida' WHERE id = ?").run(id);
    });
  }

  // Ordem: XP do mês, depois vitórias, depois quem chegou primeiro àquele XP.
  tabela(jogo, mes = mesDe(this.agora())) {
    const chave = jogo + mes;
    if (!this.tabelas.has(chave)) this.tabelas.set(chave, this.db.prepare(`SELECT c.id, c.nome, c.foto, COUNT(*) AS partidas, SUM(p.venceu) AS vitorias, SUM(p.xp) AS xp
      FROM pontos p JOIN contas c ON c.id = p.conta WHERE p.mes = ? AND p.jogo = ? GROUP BY c.id
      ORDER BY xp DESC, vitorias DESC, MAX(CASE WHEN p.xp > 0 THEN p.quando END), c.id`).all(mes, jogo).map((l, i) => ({ ...l, elo: this.elo(l.id), pos: i + 1 })));
    return this.tabelas.get(chave);
  }
  ranking(jogo, eu = null) {
    this.fecharMeses();
    const lista = this.tabela(jogo), semId = ({ id, ...l }) => l, minha = lista.find((l) => l.id === eu), meses = new Map();
    for (const { mes, ...c } of this.db.prepare('SELECT mes, posicao AS pos, nome, xp, premio FROM campeoes WHERE jogo = ? ORDER BY mes DESC, posicao LIMIT 36').all(jogo)) meses.set(mes, [...(meses.get(mes) ?? []), c]);
    return { lista: lista.slice(0, 50).map(semId), eu: minha ? semId(minha) : null, campeoes: [...meses].map(([mes, podio]) => ({ mes, podio })) };
  }

  // Vira o mês: guarda os três primeiros de cada ranking e paga os prêmios, uma vez só.
  fecharMeses() {
    const abertos = this.db.prepare(`SELECT DISTINCT mes, jogo FROM pontos p WHERE mes < ? AND xp > 0
      AND NOT EXISTS (SELECT 1 FROM campeoes c WHERE c.mes = p.mes AND c.jogo = p.jogo) ORDER BY mes`).all(mesDe(this.agora()));
    if (abertos.length) this.transacao(() => {
      for (const { mes, jogo } of abertos) this.tabela(jogo, mes).filter((l) => l.xp > 0).slice(0, 3).forEach((l, i) => {
        this.db.prepare('INSERT INTO campeoes (mes, jogo, posicao, conta, nome, xp, premio) VALUES (?,?,?,?,?,?,?)').run(mes, jogo, i + 1, l.id, l.nome, l.xp, this.ajustes.premios[i]);
        if (this.ajustes.premios[i]) this.mover('emissao', l.id, this.ajustes.premios[i], 'premio-ranking');
      });
    });
    return abertos.length > 0;
  }

  // Se o site caiu no meio de partidas, todos recebem de volta.
  devolverPendentes() {
    for (const { id } of this.db.prepare("SELECT id FROM partidas WHERE situacao IN ('esperando','jogando')").all()) this.devolver(id);
  }
  fechar() { this.db.close(); }
}
