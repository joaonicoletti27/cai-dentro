import test from 'node:test';
import assert from 'node:assert/strict';
import { criarServidor } from '../src/servidor.js';

async function ate(f, ms = 4000) { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('demorou demais: ' + f); await new Promise((ok) => setTimeout(ok, 5)); } }
const com = (op, f) => async () => {
  const relogio = { t: Date.now() }, { servidor, banco } = criarServidor({ arquivo: ':memory:', limites: !!op.limites, agora: () => relogio.t, tempos: { aviso: 1, robo: 1, ...op.tempos } });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  async function pessoa(nome, ligada = true) {
    const { token, id } = banco.criarJogador(nome), cab = { authorization: 'Bearer ' + token }, k = { id, nome, estado: null, amigos: null, convites: null, msgs: [], avisos: [], pedidos: [] };
    k.post = async (rota, d = {}) => { const r = await fetch(`${base}/api/${rota}`, { method: 'POST', headers: { ...cab, 'content-type': 'application/json' }, body: JSON.stringify(d) }); return { status: r.status, ...(await r.json()) }; };
    k.ver = async (rota) => { const r = await fetch(`${base}/api/${rota}`, { headers: cab }); return { status: r.status, ...(await r.json()) }; };
    k.amizade = (nick, acao) => k.post('amizade', { nick, acao });
    k.ligar = async () => {
      k.ctl = new AbortController(); k.estado = null;
      const r = await fetch(`${base}/api/eventos`, { headers: cab, signal: k.ctl.signal });
      (async () => { let s = ''; try { for await (const x of r.body.pipeThrough(new TextDecoderStream())) { const p = (s + x).split('\n\n'); s = p.pop(); for (const m of p) { const [, tipo, d] = /^(?:event: (\w+)\n)?data: (.*)$/.exec(m) ?? []; if (!d) continue; const v = JSON.parse(d); if (!tipo) k.estado = v; else if (tipo === 'mensagem') k.msgs.push(v); else if (tipo === 'pedido') k.pedidos.push(v.nome); else { k[tipo] = v; if (v.aviso) k.avisos.push(v.aviso); } } } } catch {} })();
      await ate(() => k.estado && k.amigos);
    };
    if (ligada) await k.ligar();
    return k;
  }
  const amigos = async (a, b) => { await a.amizade(b.nome, 'pedir'); await b.amizade(a.nome, 'aceitar'); };
  try { await f({ pessoa, amigos, banco, relogio }); } finally { await new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }); }
};

test('pedido, aceite, situação on-line, em partida e off-line', com({}, async (s) => {
  const a = await s.pessoa('Ana'), b = await s.pessoa('Beto');
  assert.deepEqual((await a.ver('buscar?nick=be')).lista, [{ nome: 'Beto', foto: 'av-' + s.banco.db.prepare("SELECT avatar FROM contas WHERE nome = 'Beto'").get().avatar, nivel: 1, elo: 1, relacao: 'nada' }]);
  assert.equal((await a.ver('buscar?nick=b')).status, 400); assert.equal((await a.ver('buscar?nick=%25_')).lista?.length ?? 0, 0); assert.deepEqual((await a.ver('buscar?nick=casa')).lista, []);
  await a.amizade('beto', 'pedir'); await ate(() => b.amigos.pedidos.length === 1 && b.pedidos.length === 1);
  assert.equal(a.amigos.amigos.length, 0); assert.equal((await a.amizade('Beto', 'aceitar')).status, 400, 'aceitou o próprio pedido');
  await b.amizade('Ana', 'aceitar'); await ate(() => a.amigos.amigos[0]?.situacao === 'online');
  await b.post('treino', { modo: 'bola8' }); await ate(() => a.amigos.amigos[0].situacao === 'partida'); assert.equal(a.amigos.amigos[0].modo, 'bola8');
  await b.post('desistir'); await ate(() => a.amigos.amigos[0].situacao === 'online');
  b.ctl.abort(); await ate(() => a.amigos.amigos[0].situacao === 'offline');
  assert.ok(!JSON.stringify(a.amigos).includes(b.id), 'número interno da conta vazou');
  assert.equal((await a.amizade('Ana', 'pedir')).status, 400); assert.equal((await a.amizade('Beto', 'explodir')).status, 400);
}));
test('mensagem só entre amigos, chega na hora, limpa e com limite', com({ limites: true }, async (s) => {
  const a = await s.pessoa('Ana'), b = await s.pessoa('Beto'), c = await s.pessoa('Caio');
  const m = (texto, de = a, nick = 'Beto') => de.post('mensagem', { nick, texto });
  assert.equal((await m('oi')).status, 400);
  await s.amigos(a, b); assert.equal((await m('  o\u202Ei\n<b>  ')).status, 200);
  await ate(() => b.msgs.length === 1 && b.amigos.amigos[0]?.novas === 1); assert.deepEqual([b.msgs[0].texto, b.msgs[0].com, b.msgs[0].minha, a.msgs[0].minha], ['o i <b>', 'Ana', false, true]);
  assert.equal((await c.ver('conversa?nick=Ana')).status, 403); assert.equal(c.msgs.length, 0);
  for (const ruim of ['', '   ', 'x'.repeat(301), null, 5]) assert.equal((await m(ruim)).status, 400);
  await b.post('lida', { nick: 'Ana' }); await ate(() => b.amigos.amigos[0].novas === 0);
  await m('compra'); await m('compra'); assert.match((await m('compra')).erro, /já mandou/);
  s.relogio.t += 11000; let r; for (let i = 0; i < 9; i++) r = await m('spam ' + i); assert.equal(r.status, 429);
  const l = await b.ver('conversa?nick=Ana'); assert.equal(l.lista.length, 11); assert.equal(l.lista[0].texto, 'o i <b>');
  assert.equal((await b.post('denunciar', { nick: 'Ana', motivo: 'mensagem' })).status, 200); assert.equal((await c.post('denunciar', { nick: 'Ana', motivo: 'mensagem' })).status, 400);
  assert.ok(s.banco.db.prepare("SELECT alvo FROM denuncias WHERE motivo = 'mensagem'").get().alvo.includes('spam 1'));
}));
test('bloquear corta tudo e não conta para a outra pessoa', com({}, async (s) => {
  const a = await s.pessoa('Ana'), b = await s.pessoa('Beto'); await s.amigos(a, b);
  await a.post('convidar', { nick: 'Beto', modo: 'paulista', entrada: 25 }); await ate(() => b.convites?.recebidos.length);
  await b.amizade('Ana', 'bloquear'); await ate(() => !a.amigos.amigos.length && !a.convites.enviado);
  assert.ok(!JSON.stringify([a.amigos, a.avisos]).includes('bloque' + 'ou'));
  assert.equal((await a.post('mensagem', { nick: 'Beto', texto: 'oi' })).status, 400); assert.equal((await a.amizade('Beto', 'pedir')).status, 400);
  assert.match((await a.post('convidar', { nick: 'Beto', modo: 'paulista', entrada: 25 })).erro, /não pode receber/); assert.deepEqual((await a.ver('buscar?nick=beto')).lista, []);
  await b.amizade('Ana', 'desbloquear'); assert.equal((await a.amizade('Beto', 'pedir')).status, 200);
}));
test('convite aceito começa a partida valendo, com a taxa certa', com({}, async (s) => {
  const a = await s.pessoa('Ana'), b = await s.pessoa('Beto'), c = await s.pessoa('Caio'); await s.amigos(a, b);
  await b.post('mesa', { modo: 'bola9', entrada: 100 }); // estava em uma fila: as fichas dela voltam
  await a.post('convidar', { nick: 'Beto', modo: 'mineiro', entrada: 500 }); await ate(() => b.convites?.recebidos.length);
  const { id } = b.convites.recebidos[0];
  assert.equal((await c.post('convite', { id, acao: 'aceitar' })).status, 400, 'outra pessoa aceitou'); assert.equal((await a.post('convite', { id, acao: 'aceitar' })).status, 400, 'aceitou o próprio convite');
  assert.equal(s.banco.saldo(a.id), 500000, 'convite cobrou antes da hora');
  await b.post('convite', { id, acao: 'aceitar' }); await ate(() => a.estado.jogo && b.estado.jogo);
  assert.equal(a.estado.jogo.modo, 'mineiro'); assert.equal(s.banco.saldo(a.id), 499465); assert.equal(s.banco.saldo(b.id), 499465);
  assert.equal((await b.post('convite', { id, acao: 'aceitar' })).status, 400, 'aceitou duas vezes');
  assert.match((await c.post('convidar', { nick: 'Ana', modo: 'mineiro', entrada: 25 })).erro, /não pode receber/, 'estranho soube da partida');
  await a.post('desistir'); await ate(() => b.estado.jogo.fase === 'fim'); assert.equal(s.banco.saldo(b.id), 500465);
  // Da tela final dá para aceitar outro convite direto.
  await a.post('convidar', { nick: 'Beto', modo: 'bola8', entrada: 25 }); await ate(() => b.convites.recebidos.length); await b.post('convite', { id: b.convites.recebidos[0].id, acao: 'aceitar' });
  await ate(() => a.estado.jogo.modo === 'bola8' && b.estado.jogo.modo === 'bola8'); assert.equal(s.banco.db.prepare('SELECT SUM(saldo) AS n FROM contas').get().n, 0);
}));
test('convite expira, pode ser recusado e respeita quem pode chamar', com({ tempos: { convite: 500 } }, async (s) => {
  const a = await s.pessoa('Ana'), b = await s.pessoa('Beto'), off = await s.pessoa('Duda', false), chama = (nick = 'Beto', entrada = 25) => a.post('convidar', { nick, modo: 'bola8', entrada });
  assert.equal((await chama()).status, 200); await ate(() => a.avisos.includes('Beto não respondeu')); assert.equal(b.convites.recebidos.length, 0);
  await chama(); await ate(() => b.convites.recebidos.length); await b.post('convite', { id: b.convites.recebidos[0].id, acao: 'recusar' }); await ate(() => a.avisos.includes('Beto não quis jogar agora'));
  await b.post('chamar', { quem: 'amigos' }); assert.match((await chama()).erro, /não pode receber/); await s.amigos(a, b); assert.equal((await chama()).status, 200);
  await b.post('chamar', { quem: 'ninguem' }); assert.match((await chama()).erro, /não pode receber/);
  assert.match((await chama('Duda')).erro, /não pode receber/); await s.amigos(a, off); assert.match((await chama('Duda')).erro, /off-line/);
  s.banco.mover(a.id, 'emissao', 499990, 'teste'); await b.post('chamar', { quem: 'todos' }); assert.match((await chama()).erro, /Faltam fichas/);
  assert.equal((await chama('Beto', 33)).status, 400);
}));
test('muitos pedidos e convites seguidos travam', com({ limites: true }, async (s) => {
  const a = await s.pessoa('Ana'), b = await s.pessoa('Beto'); let r;
  for (let i = 0; i < 4; i++) { r = await a.amizade('Beto', 'pedir'); await b.amizade('Ana', 'recusar'); } assert.equal(r.status, 429);
  for (let i = 0; i < 6; i++) r = await a.post('convidar', { nick: 'Beto', modo: 'bola8', entrada: 25 }); assert.equal(r.status, 429);
}));
