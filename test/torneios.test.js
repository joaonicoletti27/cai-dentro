import test from 'node:test';
import assert from 'node:assert/strict';
import { Banco } from '../src/banco.js';
import { Torneios, AGENDA, MINIMO, TRAVA, ordem, premios } from '../src/torneios.js';
import { criarServidor } from '../src/servidor.js';
import { DIA_MS, SALDO_INICIAL } from '../src/config.js';

const MIN = 60000, OITO = Date.parse('2026-12-22T11:00:00Z'); // 8h em Brasília
function preparar(n = 0) {
  const r = { t: OITO }, b = new Banco(':memory:', () => r.t), jogos = [], avisos = [];
  const novo = () => new Torneios({ banco: b, agora: () => r.t, sorteio: () => 0, ao: { saldo() {}, mudou() {}, chamar() {}, tirarDaFila() {}, aviso: (c, x) => avisos.push([c, x]), comecar: (j) => jogos.push(j) } });
  const t = novo(), gente = Array.from({ length: n }, (_, i) => b.criarJogador('Jogador ' + 'ABCDEFGHIJKLMNOPQ'[i]).id), soma = () => b.db.prepare('SELECT SUM(saldo) s FROM contas').get().s;
  const achar = (chave) => t.lista(null).find((x) => x.id.endsWith('-' + chave));
  // Todos entram na mesa e o primeiro de cada confronto vence, até acabar.
  const jogarTudo = (id) => { for (let k = 0; k < 40 && t.t(id).situacao === 'andamento'; k++) { for (const c of gente) if (t.chamadaDe(c)?.estou === false) t.entrar(c, { id }); for (const j of jogos.splice(0)) t.terminou(j.torneio, j.contas[0], '11 × 5'); } };
  return { r, b, t, gente, jogos, avisos, soma, achar, jogarTudo, novo };
}

test('treze torneios por dia, nomes únicos, truco e sinuca, grátis e pagos', () => {
  const { t, r } = preparar();
  assert.equal(AGENDA.length, 13); assert.equal(new Set(AGENDA.map((a) => a.nome)).size, 13);
  const l = t.lista(null); assert.equal(l.length, 13); assert.ok(l.every((x) => x.resta > 0 && x.resta <= DIA_MS));
  assert.equal(l[0].nome, 'Café com Truco'); assert.equal(l[0].resta, 60 * MIN);
  t.tique(); r.t += 30 * MIN; t.tique(); assert.equal(t.lista(null).length, 13);
  for (const n of [4, 8, 16]) { const o = ordem(n); assert.deepEqual([...o].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i)); for (let i = 0; i < n; i += 2) assert.equal(o[i] + o[i + 1], n - 1); }
  assert.deepEqual(premios({ entrada: 500 }, 5), [1750, 750]);
});

test('inscrição cobra a taxa por cima, devolve inteira ao sair e respeita vagas e prazo', () => {
  const { r, b, t, gente, soma, achar } = preparar(9), { id } = achar('buteco'), [a] = gente;
  t.inscrever(a, { id }); assert.equal(b.saldo(a), SALDO_INICIAL - 535);
  assert.throws(() => t.inscrever(a, { id }), /já está inscrito/);
  t.desinscrever(a, { id }); assert.equal(b.saldo(a), SALDO_INICIAL); assert.throws(() => t.desinscrever(a, { id }), /não está inscrito/);
  for (const c of gente.slice(0, 8)) t.inscrever(c, { id });
  assert.throws(() => t.inscrever(gente[8], { id }), /vagas acabaram/);
  for (const x of ['nada', null, 7]) assert.throws(() => t.inscrever(a, { id: x }), /não existe/);
  r.t = achar('buteco').inicio; assert.throws(() => t.desinscrever(a, { id }), /já começou/); assert.throws(() => t.inscrever(gente[8], { id }), /já fecharam/);
  assert.equal(soma(), 0); b.fechar();
});

test('pouca gente cancela e devolve tudo', () => {
  const { r, b, t, gente, avisos, soma, achar } = preparar(MINIMO - 1), { id, inicio } = achar('buteco');
  for (const c of gente) t.inscrever(c, { id });
  r.t = inicio - 5 * MIN; t.tique(); assert.match(avisos[0][1], /começa em 5 min/); t.tique(); assert.equal(avisos.length, 3);
  r.t = inicio; t.tique();
  assert.equal(t.t(id).situacao, 'cancelado'); for (const c of gente) assert.equal(b.saldo(c), SALDO_INICIAL);
  assert.match(avisos.at(-1)[1], /voltou inteira/); assert.equal(b.saldo('reserva'), 0); assert.equal(soma(), 0); b.fechar();
});

for (const n of [4, 5, 7, 8]) test(`mata-mata completo com ${n} pessoas: folgas, prêmios e contas fechadas`, () => {
  const { r, b, t, gente, soma, achar, jogarTudo } = preparar(n), { id, inicio } = achar('buteco');
  for (const c of gente) t.inscrever(c, { id });
  r.t = inicio; t.tique();
  const v = t.ver(id, gente[0]), folgas = v.rodadas[0].jogos.filter((j) => j.motivo === 'folga').length;
  assert.equal(folgas, (n > 4 ? 8 : 4) - n); assert.equal(v.rodadas.at(-1).nome, 'Final');
  jogarTudo(id);
  const f = t.ver(id, null); assert.equal(f.situacao, 'encerrado'); assert.ok(f.campeao && f.vice);
  const [p1, p2] = premios({ entrada: 500 }, n), saldos = gente.map((c) => b.saldo(c) - SALDO_INICIAL + 535).sort((x, y) => y - x);
  assert.deepEqual(saldos, [p1, p2, ...Array(n - 2).fill(0)]);
  assert.equal(b.saldo('casa'), 35 * n); assert.equal(b.saldo('reserva'), 0); assert.equal(soma(), 0);
  assert.equal(b.db.prepare('SELECT COUNT(*) n FROM pontos').get().n, 0); b.fechar();
});

test('quem não aparece perde; se ninguém aparece, tudo volta', () => {
  const { r, b, t, gente, soma, achar, jogos, jogarTudo } = preparar(4), { id, inicio } = achar('buteco');
  for (const c of gente) t.inscrever(c, { id });
  r.t = inicio; t.tique();
  const v = t.vivo(gente[0]); t.entrar(gente[0], { id }); assert.equal(t.chamadaDe(gente[0]).estou, true); assert.equal(jogos.length, 0);
  r.t += 89999; t.tique(); assert.ok(t.chamadaDe(gente[0]));
  r.t += 1; t.tique();
  const s = t.ver(id, null).rodadas; assert.deepEqual(s[0].jogos.map((j) => j.motivo).sort(), ['ausente', 'ausentes']);
  // O outro lado sumiu inteiro: quem apareceu é campeão e leva o bolo todo.
  assert.equal(v.torneio, id); assert.equal(t.t(id).situacao, 'encerrado'); assert.equal(t.t(id).campeao, gente[0]); assert.equal(b.saldo(gente[0]), SALDO_INICIAL - 535 + 2000);
  const cafe = achar('cacapa'); for (const c of gente) t.inscrever(c, { id: cafe.id });
  const antes = gente.map((c) => b.saldo(c)); r.t = cafe.inicio; t.tique(); r.t += 90000; t.tique();
  assert.equal(t.t(cafe.id).situacao, 'cancelado'); assert.deepEqual(gente.map((c) => b.saldo(c)), antes.map((x) => x + 1070)); assert.equal(b.saldo('reserva'), 0); assert.equal(soma(), 0);
  jogarTudo(cafe.id); b.fechar();
});

test('perto da hora fica reservado, e o site reiniciar no meio devolve a inscrição', () => {
  const { r, b, t, gente, achar, novo, soma } = preparar(4), { id, inicio } = achar('buteco');
  for (const c of gente) t.inscrever(c, { id });
  assert.equal(t.ocupado(gente[0]), null); r.t = inicio - TRAVA; assert.match(t.ocupado(gente[0]), /já vai começar/);
  r.t = inicio; t.tique(); assert.match(t.ocupado(gente[0]), /em um torneio/);
  const t2 = novo(); assert.equal(t2.t(id).situacao, 'cancelado'); for (const c of gente) assert.equal(b.saldo(c), SALDO_INICIAL);
  assert.equal(t2.ocupado(gente[0]), null); assert.equal(soma(), 0);
  r.t = achar('cacapa').inicio + 6 * MIN; t2.tique(); assert.equal(t2.t(achar('cacapa').id).situacao, 'cancelado'); b.fechar();
});

test('pelo site: quatro jogadores, chamada, partidas e campeão', async () => {
  const r = { t: OITO }, { servidor, banco, torneios } = criarServidor({ arquivo: ':memory:', limites: false, agora: () => r.t, tempos: { torneios: 5, aviso: 1 } });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}/api/`, ps = [];
  const ate = async (f) => { for (let i = 0; !f(); i++) { assert.ok(i < 600, String(f)); await new Promise((ok) => setTimeout(ok, 5)); } };
  try {
    for (const nome of ['Ana', 'Beto', 'Caio', 'Duda']) {
      const { token, id } = banco.criarJogador(nome), authorization = 'Bearer ' + token, p = { id, nome };
      p.post = async (rota, d = {}) => { const q = await fetch(base + rota, { method: 'POST', headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify(d) }); return { status: q.status, ...(await q.json()) }; };
      const e = await fetch(base + 'eventos', { headers: { authorization } });
      (async () => { let s = ''; try { for await (const x of e.body.pipeThrough(new TextDecoderStream())) { const m = (s + x).split('\n\n'); s = m.pop(); for (const y of m) { const [, tipo, d] = /^(?:event: (\w+)\n)?data: (.*)$/.exec(y) ?? []; if (d) p[tipo ?? 'estado'] = JSON.parse(d); } } } catch { /* fechou */ } })();
      ps.push(p);
    }
    const lista = (await (await fetch(base + 'torneios')).json()).lista, { id } = lista[0];
    for (const p of ps) assert.equal((await p.post('inscrever', { id })).status, 200);
    r.t = lista[0].inicio - MIN; assert.match((await ps[0].post('treino', { modo: 'paulista' })).erro, /já vai começar/);
    r.t = lista[0].inicio; await ate(() => ps.every((p) => p.torneio?.chamada));
    assert.match((await ps[0].post('mesa', { modo: 'paulista', entrada: 25 })).erro, /torneio/);
    for (const p of ps) assert.equal((await p.post('entrar-torneio', { id })).status, 200);
    await ate(() => ps.every((p) => p.estado?.jogo?.torneio));
    assert.equal(ps[0].estado.jogo.torneio.fase, 'Semifinal'); assert.equal(ps[0].estado.jogo.treino, false);
    const [x] = ps, y = ps.find((p) => p.nome === x.estado.jogo.adversario), outros = ps.filter((p) => p !== x && p !== y);
    await y.post('desistir'); await outros[0].post('desistir');
    await ate(() => x.estado.jogo.fase === 'fim' && x.torneio.chamada && outros[1].torneio.chamada);
    assert.equal(x.estado.jogo.torneio.proxima, 'Final'); assert.equal(x.torneio.chamada.fase, 'Final');
    await x.post('entrar-torneio', { id }); await outros[1].post('entrar-torneio', { id });
    await ate(() => x.estado.jogo.torneio.fase === 'Final' && x.estado.jogo.fase !== 'fim'); await outros[1].post('desistir');
    await ate(() => x.estado.jogo.torneio.lugar === 1);
    assert.equal(x.estado.eu.saldo, SALDO_INICIAL + 5000); assert.equal(torneios.t(id).campeao, x.id);
    const v = await (await fetch(base + 'torneio?id=' + id)).json(); assert.equal(v.campeao.nome, x.nome); assert.ok(!JSON.stringify(v).includes(x.id));
  } finally { await new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }); }
});

test('quem se inscreveu antes de a taxa mudar não desequilibra as contas', () => {
  const { r, b, t, gente, soma, achar, jogarTudo } = preparar(4), { id, inicio } = achar('buteco');
  for (const c of gente) t.inscrever(c, { id });
  b.mover(gente[0], 'reserva', 15, 'inscricao', id); b.db.prepare('UPDATE inscricoes SET pago = 550 WHERE torneio = ? AND conta = ?').run(id, gente[0]);
  r.t = inicio; t.tique(); jogarTudo(id);
  assert.equal(b.saldo('casa'), 35 * 4 + 15); assert.equal(b.saldo('reserva'), 0); assert.equal(soma(), 0); b.fechar();
});
