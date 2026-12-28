import { randomBytes, randomInt } from 'node:crypto';
import { Erro } from './conta.js';
import { DIA_MS, custo, diaDe } from './config.js';
import { MODOS } from './truco.js';
import { SINUCAS } from './sinuca.js';
import { limparFoto } from './foto.js';

const MIN = 60000, FUSO = 3 * 3600000;
export const MINIMO = 4; // com menos gente que isso, o torneio não acontece
export const TRAVA = 10 * MIN; // perto da hora, inscrito não começa outra partida
export const ATRASO = 5 * MIN; // site fora do ar por mais que isso na hora marcada: cancela
export const PARTE_VICE = 30; // % do bolo; o resto é do campeão
const GRATIS = [5000, 2000]; // prêmio da casa nos torneios sem inscrição
// Todo dia, no horário de Brasília. Entrada em centésimos de ficha.
export const AGENDA = [
  ['cafe', '09:00', 'Café com Truco', 'paulista', 8, 0],
  ['giz', '10:30', 'Primeiro Giz', 'bola9', 8, 0],
  ['meio-dia', '12:00', 'Truco do Meio-Dia', 'paulista', 16, 500],
  ['buteco', '13:30', 'Sinuca de Buteco', 'bola8', 8, 500],
  ['sesta', '15:00', 'Sesta Mineira', 'mineiro', 8, 0],
  ['cacapa', '16:30', 'Caçapa de Ouro', 'brasileira', 8, 1000],
  ['zap', '18:00', 'Happy Hour do Zap', 'paulista', 16, 200],
  ['rei', '19:00', 'Rei da Mesa', 'bola8', 16, 5000],
  ['queijo', '20:00', 'Truco, Queijo e Prosa', 'mineiro', 16, 1000],
  ['tabela', '21:00', 'Tabela e Fé', 'bola9', 16, 2000],
  ['barao', '22:00', 'Mão de Ferro', 'paulista', 8, 10000],
  ['saideira', '23:00', 'Saideira', 'bola8', 8, 0],
  ['coruja', '00:30', 'Coruja do Pano Verde', 'brasileira', 8, 0],
].map(([chave, hora, nome, modo, vagas, entrada]) => ({ chave, hora, nome, modo, vagas, entrada }));

// Capas prontas: uma para cada torneio do dia e duas coringas. A capa enviada pelo dono é guardada pelo número da imagem.
export const CAPAS = [...AGENDA.map((m) => m.chave), 'baralho', 'bolas'], CAPA_BYTES = 600000, CAPA_LADO = 1600, CAPA_MAX = 40;
export const capaPadrao = (chave, modo) => (AGENDA.some((m) => m.chave === chave) ? chave : Object.hasOwn(MODOS, modo) ? 'baralho' : 'bolas');

export const nomeDaFase = (faltam) => ['Final', 'Semifinal', 'Quartas de final', 'Oitavas de final'][faltam] ?? `Fase de ${2 ** (faltam + 1)}`;
export function premios(t, inscritos) {
  if (!t.entrada) return [t.p1 ?? GRATIS[0], t.p2 ?? GRATIS[1]];
  const bolo = t.entrada * inscritos, vice = Math.floor((bolo * PARTE_VICE) / 100);
  return [bolo - vice, vice];
}
// Ordem da chave: 1º contra último, 2º contra penúltimo… e as folgas ficam espalhadas.
export function ordem(n) { let o = [0]; while (o.length < n) o = o.flatMap((x) => [x, o.length * 2 - 1 - x]); return o; }

// Tudo fica no banco; `ao` avisa o servidor: comecar(partida), chamar(conta), mudou(), aviso(conta, texto), tirarDaFila(conta), saldo(conta).
export class Torneios {
  constructor({ banco, agora = Date.now, chamada = 90000, ao, sorteio = randomInt }) {
    Object.assign(this, { banco, db: banco.db, agora, chamada, ao, sorteio, lembrados: new Set() });
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS torneios (id TEXT PRIMARY KEY, chave TEXT NOT NULL, nome TEXT NOT NULL, modo TEXT NOT NULL, vagas INTEGER NOT NULL, entrada INTEGER NOT NULL, inicio INTEGER NOT NULL,
        situacao TEXT NOT NULL DEFAULT 'aberto', motivo TEXT, campeao TEXT REFERENCES contas(id), vice TEXT REFERENCES contas(id), fim INTEGER);
      CREATE INDEX IF NOT EXISTS torneios_inicio ON torneios (inicio);
      CREATE TABLE IF NOT EXISTS inscricoes (torneio TEXT NOT NULL REFERENCES torneios(id), conta TEXT NOT NULL REFERENCES contas(id), pago INTEGER NOT NULL, quando INTEGER NOT NULL, PRIMARY KEY (torneio, conta));
      CREATE INDEX IF NOT EXISTS inscricoes_conta ON inscricoes (conta);
      CREATE TABLE IF NOT EXISTS confrontos (torneio TEXT NOT NULL REFERENCES torneios(id), rodada INTEGER NOT NULL, n INTEGER NOT NULL, a TEXT, b TEXT,
        situacao TEXT NOT NULL DEFAULT 'esperando', aqui_a INTEGER NOT NULL DEFAULT 0, aqui_b INTEGER NOT NULL DEFAULT 0, vence INTEGER, vencedor TEXT, motivo TEXT, placar TEXT, PRIMARY KEY (torneio, rodada, n));
    `);
    for (const p of ['p1', 'p2']) banco.coluna('torneios', p + ' INTEGER');
    this.db.exec("CREATE TABLE IF NOT EXISTS agenda (chave TEXT PRIMARY KEY, hora TEXT NOT NULL, nome TEXT NOT NULL, modo TEXT NOT NULL, vagas INTEGER NOT NULL, entrada INTEGER NOT NULL, p1 INTEGER, p2 INTEGER, ativo INTEGER NOT NULL DEFAULT 1)");
    for (const m of AGENDA) this.db.prepare('INSERT OR IGNORE INTO agenda (chave, hora, nome, modo, vagas, entrada, p1, p2) VALUES (?,?,?,?,?,?,?,?)').run(m.chave, m.hora, m.nome, m.modo, m.vagas, m.entrada, ...(m.entrada ? [null, null] : GRATIS));
    this.db.exec('CREATE TABLE IF NOT EXISTS capas (id TEXT PRIMARY KEY, dados BLOB NOT NULL, quando INTEGER NOT NULL)');
    for (const tab of ['torneios', 'agenda']) {
      banco.coluna(tab, 'capa TEXT');
      for (const m of this.db.prepare(`SELECT DISTINCT chave, modo FROM ${tab} WHERE capa IS NULL`).all()) this.db.prepare(`UPDATE ${tab} SET capa = ? WHERE capa IS NULL AND chave = ? AND modo = ?`).run(capaPadrao(m.chave, m.modo), m.chave, m.modo);
    }
    // O site caiu no meio: ninguém perde a inscrição por isso.
    for (const t of this.db.prepare("SELECT * FROM torneios WHERE situacao = 'andamento'").all()) this.cancelar(t, 'O site reiniciou no meio do torneio');
    this.agendar();
  }
  t(id) { const t = typeof id === 'string' && this.db.prepare('SELECT * FROM torneios WHERE id = ?').get(id); if (!t) throw new Erro('Esse torneio não existe', 404); return t; }
  inscritos(id) { return this.db.prepare('SELECT i.conta, i.pago, c.nome, c.foto FROM inscricoes i JOIN contas c ON c.id = i.conta WHERE torneio = ? ORDER BY i.quando, i.rowid').all(id); }

  // Deixa prontos os torneios das próximas 24 horas.
  agendar() {
    const agora = this.agora(), por = this.db.prepare('INSERT OR IGNORE INTO torneios (id, chave, nome, modo, vagas, entrada, inicio, p1, p2, capa) VALUES (?,?,?,?,?,?,?,?,?,?)');
    for (const dia of [diaDe(agora), diaDe(agora + DIA_MS)]) for (const m of this.db.prepare('SELECT * FROM agenda WHERE ativo = 1').all()) {
      const inicio = Date.parse(`${dia}T${m.hora}:00Z`) + FUSO;
      if (inicio > agora && inicio <= agora + DIA_MS) por.run(`${dia}-${m.chave}`, m.chave, m.nome, m.modo, m.vagas, m.entrada, inicio, m.p1, m.p2, m.capa);
    }
  }

  // ---------- o que o dono muda no painel. Cada um devolve a frase para o registro ----------
  agenda() { return this.db.prepare('SELECT * FROM agenda ORDER BY hora, chave').all().map((m) => ({ ...m, ativo: !!m.ativo })); }
  conferir({ nome, modo, vagas, entrada, p1, p2 }) {
    const n = typeof nome === 'string' ? nome.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : '';
    if (n.length < 3 || n.length > 28) throw new Erro('O nome precisa ter de 3 a 28 letras');
    if (typeof modo !== 'string' || !(Object.hasOwn(MODOS, modo) || Object.hasOwn(SINUCAS, modo))) throw new Erro('Escolha o jogo');
    if (![4, 8, 16, 32].includes(vagas)) throw new Erro('Escolha 4, 8, 16 ou 32 vagas');
    if (!Number.isInteger(entrada) || entrada < 0 || entrada > 200000 || (entrada && entrada < 25)) throw new Erro('A inscrição vai de 0,25 a 2.000 fichas, ou zero para ser grátis');
    if (entrada) return { nome: n, modo, vagas, entrada, p1: null, p2: null };
    if (!Number.isInteger(p1) || !Number.isInteger(p2) || p1 < 100 || p2 < 0 || p2 > p1 || p1 > 10000000) throw new Erro('Nos grátis, o prêmio do campeão vai de 1 a 100.000 fichas e o do vice não pode passar dele');
    return { nome: n, modo, vagas, entrada, p1, p2 };
  }
  // ---------- capas ----------
  capa(id) { return this.db.prepare('SELECT dados FROM capas WHERE id = ?').get(id)?.dados; }
  capas() { return this.db.prepare('SELECT id FROM capas ORDER BY quando DESC, rowid DESC').all().map((c) => c.id); }
  escolherCapa(capa, padrao) {
    if (capa === undefined) return padrao;
    if (typeof capa !== 'string' || !(CAPAS.includes(capa) || this.db.prepare('SELECT 1 FROM capas WHERE id = ?').get(capa))) throw new Erro('Escolha uma capa da lista');
    return capa;
  }
  guardarCapa(dados) {
    const limpa = limparFoto(dados, CAPA_BYTES, CAPA_LADO), id = randomBytes(16).toString('hex');
    if (!limpa) throw new Erro('Essa imagem não serve. Use uma imagem JPG, PNG ou WebP.');
    // Chegou no limite: sai a mais antiga que nenhum torneio usa.
    if (this.capas().length >= CAPA_MAX && !this.db.prepare('DELETE FROM capas WHERE id = (SELECT id FROM capas c WHERE NOT EXISTS (SELECT 1 FROM torneios WHERE capa = c.id) AND NOT EXISTS (SELECT 1 FROM agenda WHERE capa = c.id) ORDER BY quando, rowid LIMIT 1)').run().changes) throw new Erro(`Já são ${CAPA_MAX} capas em uso`);
    this.db.prepare('INSERT INTO capas (id, dados, quando) VALUES (?,?,?)').run(id, limpa, this.agora());
    return id;
  }
  quando(dia, hora) {
    if (typeof dia !== 'string' || typeof hora !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(dia) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new Erro('Confira o dia e a hora');
    const t = Date.parse(`${dia}T${hora}:00Z`) + FUSO;
    if (!(t >= this.agora() + 5 * MIN && t <= this.agora() + 30 * DIA_MS)) throw new Erro('Escolha um horário entre daqui a 5 minutos e 30 dias');
    return t;
  }
  salvarModelo({ chave, hora, ativo, capa: pedida, ...d }) {
    const antes = chave == null ? null : typeof chave === 'string' && this.db.prepare('SELECT * FROM agenda WHERE chave = ?').get(chave);
    if (antes === undefined || antes === false) throw new Erro('Esse torneio diário não existe');
    if (typeof hora !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora) || typeof ativo !== 'boolean') throw new Erro('Confira a hora');
    const m = this.conferir(d), k = antes?.chave ?? 'd' + randomBytes(4).toString('hex'), capa = this.escolherCapa(pedida, antes?.capa ?? capaPadrao(k, m.modo));
    this.db.prepare(`INSERT INTO agenda (chave, hora, nome, modo, vagas, entrada, p1, p2, ativo, capa) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT (chave) DO UPDATE SET hora = excluded.hora, nome = excluded.nome, modo = excluded.modo, vagas = excluded.vagas, entrada = excluded.entrada, p1 = excluded.p1, p2 = excluded.p2, ativo = excluded.ativo, capa = excluded.capa`).run(k, hora, m.nome, m.modo, m.vagas, m.entrada, m.p1, m.p2, ativo ? 1 : 0, capa);
    // Os próximos que ainda estão vazios já seguem a mudança. Onde tem gente inscrita, vale o combinado.
    this.db.prepare("DELETE FROM torneios WHERE chave = ? AND situacao = 'aberto' AND inicio > ? AND NOT EXISTS (SELECT 1 FROM inscricoes WHERE torneio = torneios.id)").run(k, this.agora());
    // A capa é só aparência: muda até onde já tem gente inscrita.
    this.db.prepare("UPDATE torneios SET capa = ? WHERE chave = ? AND situacao = 'aberto'").run(capa, k);
    this.agendar();
    return `${!antes ? 'Criou o torneio diário' : antes.ativo && !ativo ? 'Desligou o torneio diário' : !antes.ativo && ativo ? 'Ligou o torneio diário' : 'Mudou o torneio diário'} ${m.nome}: ${hora}, ${m.modo}, ${m.vagas} vagas, inscrição ${m.entrada / 100}${m.entrada ? '' : `, prêmios ${m.p1 / 100} e ${m.p2 / 100}`}`;
  }
  criar({ dia, hora, capa, ...d }) {
    const m = this.conferir(d), inicio = this.quando(dia, hora), id = 'avulso-' + randomBytes(5).toString('hex');
    this.db.prepare('INSERT INTO torneios (id, chave, nome, modo, vagas, entrada, inicio, p1, p2, capa) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, 'avulso', m.nome, m.modo, m.vagas, m.entrada, inicio, m.p1, m.p2, this.escolherCapa(capa, capaPadrao('avulso', m.modo)));
    return `Criou o torneio ${m.nome} para ${dia} às ${hora}: ${m.modo}, ${m.vagas} vagas, inscrição ${m.entrada / 100}`;
  }
  editar({ id, dia, hora, capa, ...d }) {
    const t = this.t(id), gente = this.inscritos(id).length, m = this.conferir(d);
    if (t.situacao !== 'aberto' || t.inicio <= this.agora()) throw new Erro('Esse torneio já começou');
    const mesmaHora = new Date(t.inicio - FUSO).toISOString().slice(0, 16) === `${dia}T${hora}`, inicio = mesmaHora ? t.inicio : this.quando(dia, hora), [a1, a2] = premios(t, 0);
    if (gente && (inicio !== t.inicio || m.modo !== t.modo || m.entrada !== t.entrada || (!t.entrada && (m.p1 !== a1 || m.p2 !== a2)))) throw new Erro('Já tem gente inscrita: só dá para mudar o nome, a capa e as vagas. Para o resto, cancele e crie outro.');
    if (m.vagas < gente) throw new Erro(`Já são ${gente} inscritos`);
    this.db.prepare('UPDATE torneios SET nome = ?, modo = ?, vagas = ?, entrada = ?, inicio = ?, p1 = ?, p2 = ?, capa = ? WHERE id = ?').run(m.nome, m.modo, m.vagas, m.entrada, inicio, m.p1, m.p2, this.escolherCapa(capa, t.capa), id);
    this.lembrados.delete(id);
    return `Mudou o torneio ${t.nome} (${id}): ${m.nome}, ${dia} às ${hora}, ${m.modo}, ${m.vagas} vagas, inscrição ${m.entrada / 100}`;
  }
  // Conta suspensa: sai dos torneios que ainda não começaram, com a inscrição de volta.
  retirar(conta) { for (const { torneio } of this.db.prepare("SELECT i.torneio FROM inscricoes i JOIN torneios t ON t.id = i.torneio WHERE i.conta = ? AND t.situacao = 'aberto'").all(conta)) this.banco.transacao(() => this.devolver(torneio, conta)); this.ao.mudou(); }

  inscrever(conta, { id }) {
    this.banco.transacao(() => {
      const t = this.t(id), gente = this.inscritos(t.id);
      if (t.situacao !== 'aberto' || t.inicio <= this.agora()) throw new Erro('As inscrições já fecharam');
      if (gente.some((g) => g.conta === conta)) throw new Erro('Você já está inscrito');
      if (gente.length >= t.vagas) throw new Erro('As vagas acabaram');
      const pago = t.entrada ? custo(t.entrada) : 0;
      if (this.banco.saldo(conta) < pago) throw new Erro('Faltam fichas para a inscrição');
      if (pago) this.banco.mover(conta, 'reserva', pago, 'inscricao', t.id);
      this.db.prepare('INSERT INTO inscricoes (torneio, conta, pago, quando) VALUES (?,?,?,?)').run(t.id, conta, pago, this.agora());
    });
    this.ao.saldo(conta); this.ao.mudou();
  }
  desinscrever(conta, { id }) {
    this.banco.transacao(() => {
      const t = this.t(id);
      if (t.situacao !== 'aberto' || t.inicio <= this.agora()) throw new Erro('O torneio já começou');
      if (!this.devolver(t.id, conta)) throw new Erro('Você não está inscrito');
    });
    this.ao.saldo(conta); this.ao.mudou();
  }
  devolver(id, conta) {
    const i = this.db.prepare('DELETE FROM inscricoes WHERE torneio = ? AND conta = ? RETURNING pago').get(id, conta);
    if (i?.pago) this.banco.mover('reserva', conta, i.pago, 'devolucao', id);
    return !!i;
  }
  // Quem se inscreveu continua na lista, com tudo devolvido.
  cancelar(t, motivo) {
    const gente = this.inscritos(t.id);
    this.banco.transacao(() => {
      for (const g of gente) if (g.pago) this.banco.mover('reserva', g.conta, g.pago, 'devolucao', t.id);
      this.db.prepare('UPDATE inscricoes SET pago = 0 WHERE torneio = ?').run(t.id);
      this.db.prepare("UPDATE torneios SET situacao = 'cancelado', motivo = ?, fim = ? WHERE id = ?").run(motivo, this.agora(), t.id);
      this.db.prepare("UPDATE confrontos SET situacao = 'pronto' WHERE torneio = ?").run(t.id);
    });
    this.ao.parar?.(t.id);
    for (const g of gente) { this.ao.saldo(g.conta); this.ao.aviso(g.conta, `${t.nome} foi cancelado. ${motivo}.${t.entrada ? ' Sua inscrição voltou inteira.' : ''}`); }
    this.ao.mudou();
  }

  // Roda a cada segundo: abre a agenda, lembra os inscritos, começa na hora e tira quem não apareceu.
  tique() {
    const agora = this.agora();
    this.agendar();
    for (const t of this.db.prepare("SELECT * FROM torneios WHERE situacao = 'aberto' AND inicio <= ? ORDER BY inicio").all(agora + 5 * MIN)) {
      if (t.inicio > agora) {
        if (this.lembrados.has(t.id)) continue;
        this.lembrados.add(t.id);
        for (const g of this.inscritos(t.id)) this.ao.aviso(g.conta, `${t.nome} começa em ${Math.max(1, Math.round((t.inicio - agora) / MIN))} min. Fique por aqui.`);
      } else if (agora - t.inicio > ATRASO) this.cancelar(t, 'O site estava fora do ar na hora marcada');
      else this.iniciar(t);
    }
    for (const c of this.db.prepare("SELECT * FROM confrontos WHERE situacao = 'chamando' AND vence <= ?").all(agora)) {
      const v = c.aqui_a ? c.a : c.aqui_b ? c.b : null;
      this.fechar(c, v, v ? 'ausente' : 'ausentes');
    }
  }
  iniciar(t) {
    this.lembrados.delete(t.id);
    // Quem ainda está vivo em outro torneio não dá conta de dois: sai deste com a inscrição de volta.
    for (const g of this.inscritos(t.id)) if (this.vivo(g.conta)) {
      this.banco.transacao(() => this.devolver(t.id, g.conta));
      this.ao.saldo(g.conta); this.ao.aviso(g.conta, `Você saiu de ${t.nome} porque ainda está em outro torneio.${t.entrada ? ' A inscrição voltou inteira.' : ''}`);
    }
    const gente = this.inscritos(t.id).map((g) => g.conta);
    if (gente.length < MINIMO) return this.cancelar(t, `Precisava de ${MINIMO} pessoas e ${gente.length === 1 ? 'só 1 se inscreveu' : gente.length ? `só ${gente.length} se inscreveram` : 'ninguém se inscreveu'}`);
    for (let i = gente.length - 1; i > 0; i--) { const k = this.sorteio(i + 1); [gente[i], gente[k]] = [gente[k], gente[i]]; }
    let vagas = 4; while (vagas < gente.length) vagas *= 2;
    const lugar = ordem(vagas).map((i) => gente[i] ?? null), rodadas = Math.log2(vagas);
    this.banco.transacao(() => {
      this.db.prepare("UPDATE torneios SET situacao = 'andamento' WHERE id = ?").run(t.id);
      const por = this.db.prepare('INSERT INTO confrontos (torneio, rodada, n, a, b) VALUES (?,?,?,?,?)');
      for (let r = 0; r < rodadas; r++) for (let n = 0; n < vagas / 2 ** (r + 1); n++) por.run(t.id, r, n, r ? null : lugar[n * 2], r ? null : lugar[n * 2 + 1]);
    });
    for (let n = 0; n < vagas / 2; n++) this.preparar(this.c(t.id, 0, n));
    this.ao.mudou();
  }
  c(id, rodada, n) { return this.db.prepare('SELECT * FROM confrontos WHERE torneio = ? AND rodada = ? AND n = ?').get(id, rodada, n); }
  mudar(c, d) { Object.assign(c, d); this.db.prepare(`UPDATE confrontos SET ${Object.keys(d).map((k) => k + ' = ?').join(', ')} WHERE torneio = ? AND rodada = ? AND n = ?`).run(...Object.values(d), c.torneio, c.rodada, c.n); }
  rodadas(id) { return this.db.prepare('SELECT MAX(rodada) + 1 AS n FROM confrontos WHERE torneio = ?').get(id).n; }

  // Os dois lados já estão definidos: chama os jogadores ou passa quem ficou sozinho.
  preparar(c) {
    if (!c.a || !c.b) return this.fechar(c, c.a ?? c.b, 'folga');
    this.mudar(c, { situacao: 'chamando', vence: this.agora() + this.chamada });
    for (const conta of [c.a, c.b]) { this.ao.tirarDaFila(conta); this.ao.chamar(conta); }
  }
  fechar(c, vencedor, motivo, placar = null) {
    if (c.situacao === 'pronto') return;
    const antes = c.situacao;
    this.mudar(c, { situacao: 'pronto', vencedor, motivo, placar });
    if (antes === 'chamando') for (const conta of [c.a, c.b]) {
      this.ao.chamar(conta);
      this.ao.aviso(conta, conta !== vencedor ? 'Você não entrou a tempo e saiu do torneio.' : 'Seu adversário não apareceu. Você avançou!');
    }
    const total = this.rodadas(c.torneio);
    if (c.rodada === total - 1) this.encerrar(c);
    else {
      const par = this.c(c.torneio, c.rodada, c.n ^ 1), prox = this.c(c.torneio, c.rodada + 1, c.n >> 1);
      this.mudar(prox, { [c.n % 2 ? 'b' : 'a']: vencedor });
      if (par.situacao === 'pronto') this.preparar(prox);
    }
    this.ao.mudou();
  }
  encerrar(final) {
    const t = this.t(final.torneio), campeao = final.vencedor;
    // Os dois finalistas sumiram, ou nem houve finalista: não há campeão.
    if (!campeao) return this.cancelar(t, 'Ninguém apareceu para a final');
    const gente = this.inscritos(t.id), vice = campeao === final.a ? final.b : final.a, [p1, p2] = premios(t, gente.length), de = t.entrada ? 'reserva' : 'emissao';
    this.banco.transacao(() => {
      this.banco.mover(de, campeao, vice ? p1 : t.entrada ? p1 + p2 : p1, 'premio-torneio', t.id);
      if (vice && p2) this.banco.mover(de, vice, p2, 'premio-torneio', t.id);
      // A taxa é o que cada um pagou além da entrada, mesmo que ela tenha mudado depois da inscrição.
      if (t.entrada) this.banco.mover('reserva', 'casa', gente.reduce((s, g) => s + g.pago - t.entrada, 0), 'taxa', t.id);
      this.db.prepare("UPDATE torneios SET situacao = 'encerrado', campeao = ?, vice = ?, fim = ? WHERE id = ?").run(campeao, vice, this.agora(), t.id);
    });
    for (const conta of [campeao, vice]) if (conta) this.ao.saldo(conta);
  }

  // O confronto em que a pessoa está agora, ou o próximo dela.
  vivo(conta) { return this.db.prepare("SELECT c.* FROM confrontos c JOIN torneios t ON t.id = c.torneio WHERE t.situacao = 'andamento' AND c.situacao <> 'pronto' AND (c.a = ? OR c.b = ?)").get(conta, conta); }
  // Motivo para não começar outra partida agora, ou null.
  ocupado(conta) {
    if (this.vivo(conta)) return 'Você está em um torneio. Espere a sua vez.';
    const t = this.db.prepare("SELECT t.nome FROM inscricoes i JOIN torneios t ON t.id = i.torneio WHERE i.conta = ? AND t.situacao = 'aberto' AND t.inicio <= ?").get(conta, this.agora() + TRAVA);
    return t ? `${t.nome} já vai começar. Fique livre para a sua vez.` : null;
  }
  chamadaDe(conta) {
    const c = this.vivo(conta);
    if (c?.situacao !== 'chamando') return null;
    const t = this.t(c.torneio), lado = c.a === conta ? 'a' : 'b', ele = this.db.prepare('SELECT id, nome, foto FROM contas WHERE id = ?').get(lado === 'a' ? c.b : c.a);
    return { id: t.id, nome: t.nome, modo: t.modo, fase: nomeDaFase(this.rodadas(t.id) - 1 - c.rodada), adversario: ele.nome, foto: ele.foto, elo: this.banco.elo(ele.id), estou: !!c['aqui_' + lado], resta: Math.max(0, c.vence - this.agora()) };
  }
  entrar(conta, { id }) {
    const c = this.vivo(conta);
    if (!c || c.torneio !== id || c.situacao !== 'chamando') throw new Erro('Essa chamada não vale mais');
    this.mudar(c, { [c.a === conta ? 'aqui_a' : 'aqui_b']: 1 });
    if (!c.aqui_a || !c.aqui_b) return this.ao.chamar(conta);
    this.mudar(c, { situacao: 'jogando' });
    for (const x of [c.a, c.b]) this.ao.chamar(x);
    const t = this.t(id);
    this.ao.comecar({ torneio: { id, nome: t.nome, fase: nomeDaFase(this.rodadas(id) - 1 - c.rodada), rodada: c.rodada, n: c.n }, modo: t.modo, contas: [c.a, c.b] });
    this.ao.mudou();
  }
  // A partida acabou. Devolve o que cada um dos dois deve ler na tela final.
  terminou({ id, rodada, n }, vencedor, placar) {
    const c = this.c(id, rodada, n), total = this.rodadas(id), final = rodada === total - 1;
    if (c.situacao !== 'jogando') return {};
    const perdedor = c.a === vencedor ? c.b : c.a, pr = premios(this.t(id), this.inscritos(id).length);
    this.fechar(c, vencedor, 'jogo', placar);
    return { [vencedor]: final ? { lugar: 1, premio: pr[0] } : { proxima: nomeDaFase(total - 2 - rodada) }, [perdedor]: final ? { lugar: 2, premio: pr[1] } : { lugar: null } };
  }

  // ---------- o que a tela mostra ----------
  resumo(t, conta) {
    const gente = this.inscritos(t.id), semId = (id) => { const g = gente.find((x) => x.conta === id); return g ? { nome: g.nome, foto: g.foto, elo: this.banco.elo(id) } : null; }, [p1, p2] = premios(t, gente.length), [m1, m2] = premios(t, t.vagas);
    return { id: t.id, nome: t.nome, capa: t.capa, modo: t.modo, vagas: t.vagas, minimo: MINIMO, entrada: t.entrada, custo: t.entrada ? custo(t.entrada) : 0, resta: t.inicio - this.agora(), inicio: t.inicio, situacao: t.situacao, motivo: t.motivo,
      inscritos: gente.length, premios: { agora: [p1, p2], cheio: [m1, m2] }, campeao: semId(t.campeao), vice: semId(t.vice), inscrito: gente.some((g) => g.conta === conta), vivo: this.vivo(conta)?.torneio === t.id };
  }
  premioDoCampeao(id) { return premios(this.t(id), this.inscritos(id).length)[0]; }
  lista(conta) {
    const agora = this.agora();
    return this.db.prepare("SELECT * FROM torneios WHERE situacao IN ('aberto','andamento') OR fim > ? ORDER BY inicio").all(agora - DIA_MS).map((t) => this.resumo(t, conta));
  }
  ver(id, conta) {
    const t = this.t(id), gente = new Map(this.inscritos(id).map((g) => [g.conta, { nome: g.nome, foto: g.foto, elo: this.banco.elo(g.conta) }])), quem = (x) => (x ? gente.get(x) ?? null : null), cs = this.db.prepare('SELECT * FROM confrontos WHERE torneio = ? ORDER BY rodada, n').all(id), rodadas = [];
    for (const c of cs) (rodadas[c.rodada] ??= []).push({ a: quem(c.a), b: quem(c.b), situacao: c.situacao, motivo: c.motivo, placar: c.placar, venceu: !c.vencedor ? null : c.vencedor === c.a ? 'a' : 'b', meu: !!conta && (c.a === conta || c.b === conta) });
    return { ...this.resumo(t, conta), jogadores: [...gente.values()], rodadas: rodadas.map((jogos, r) => ({ nome: nomeDaFase(rodadas.length - 1 - r), jogos })) };
  }
}
