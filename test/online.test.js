import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarServidor } from '../src/servidor.js';

const novoArquivo = () => join(mkdtempSync(join(tmpdir(), 'caidentro-')), 't.db');

async function ambiente(tempos = {}) {
  const { servidor, banco } = criarServidor({ arquivo: novoArquivo(), tempos: { rodada: 5, mao: 5, robo: 1, ...tempos } });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  async function cliente(nome) {
    const post = (rota, d = {}, t) => fetch(`${base}/api/${rota}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` }, body: JSON.stringify(d) });
    const { token } = banco.criarJogador(nome);
    const k = { estado: null, ctl: new AbortController(), post: (r, d) => post(r, d, token) };
    const r = await fetch(`${base}/api/eventos`, { headers: { authorization: `Bearer ${token}` }, signal: k.ctl.signal });
    (async () => { let s = ''; try { for await (const x of r.body.pipeThrough(new TextDecoderStream())) { const p = (s + x).split('\n\n'); s = p.pop(); for (const m of p) if (m.startsWith('data')) k.estado = JSON.parse(m.slice(6)); } } catch {} })();
    await ate(() => k.estado);
    return k;
  }
  return { base, banco, cliente, fim: () => new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }) };
}
async function ate(f, ms = 4000) { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('demorou demais: ' + f); await new Promise((ok) => setTimeout(ok, 5)); } }

test('dois jogadores online: cartas secretas, turno, desistência e pagamento', async () => {
  const s = await ambiente();
  try {
    const a = await s.cliente('Ana'), b = await s.cliente('Beto');
    await a.post('mesa', { modo: 'paulista', entrada: 25 });
    await ate(() => a.estado.fila); assert.equal(a.estado.eu.saldo, 499972);
    assert.equal((await a.post('mesa', { modo: 'paulista', entrada: 25 })).status, 400);
    await b.post('mesa', { modo: 'paulista', entrada: 25 });
    await ate(() => a.estado.jogo && b.estado.jogo);
    const texto = JSON.stringify(a.estado);
    for (const x of b.estado.jogo.cartas) assert.ok(!texto.includes(JSON.stringify(x)), 'carta do adversário vazou');
    const [vez, espera] = a.estado.jogo.minhaVez ? [a, b] : [b, a];
    const seq = vez.estado.jogo.seq;
    assert.equal((await espera.post('jogada', { seq, tipo: 'carta', indice: 0 })).status, 400);
    assert.equal((await vez.post('jogada', { seq, tipo: 'carta', indice: 9 })).status, 400);
    assert.equal((await vez.post('jogada', { seq, tipo: 'carta', indice: 0 })).status, 200);
    assert.equal((await vez.post('jogada', { seq, tipo: 'carta', indice: 0 })).status, 409);
    await b.post('desistir');
    await ate(() => a.estado.jogo.fase === 'fim' && b.estado.jogo.fase === 'fim');
    assert.equal(a.estado.eu.saldo, 500022); assert.equal(s.banco.saldo('casa'), 6);
    assert.equal(a.estado.jogo.resultado.xp, 5); assert.equal(b.estado.jogo.resultado.xp, 1);
    const pub = await (await fetch(s.base + '/api/ranking')).json(), texto2 = JSON.stringify(pub);
    assert.deepEqual(pub.truco.lista.map((l) => l.nome), ['Ana', 'Beto']); assert.deepEqual(pub.sinuca.lista, []); assert.equal(pub.truco.eu, null);
    for (const { id } of s.banco.db.prepare('SELECT id FROM contas').all()) if (id.length > 20) assert.ok(!texto2.includes(id), 'identificador da conta vazou');
    a.ctl.abort(); b.ctl.abort();
  } finally { await s.fim(); }
});
test('queda de conexão dá vitória ao outro; queda na fila devolve fichas', async () => {
  const s = await ambiente({ queda: 60, filaQueda: 40 });
  try {
    const a = await s.cliente('Ana'), b = await s.cliente('Beto'), d = await s.cliente('Duda');
    await d.post('mesa', { modo: 'mineiro', entrada: 200000 }); d.ctl.abort();
    await ate(() => s.banco.saldo('reserva') === 0);
    await a.post('mesa', { modo: 'mineiro', entrada: 100 }); await b.post('mesa', { modo: 'mineiro', entrada: 100 });
    await ate(() => a.estado.jogo); b.ctl.abort();
    await ate(() => a.estado.jogo.fase === 'fim');
    assert.equal(a.estado.jogo.motivo, 'queda'); assert.equal(a.estado.eu.saldo, 500093);
    a.ctl.abort();
  } finally { await s.fim(); }
});
test('acesso sem sessão e pedidos inválidos são recusados', async () => {
  const s = await ambiente();
  try {
    assert.equal((await fetch(s.base + '/api/eventos')).status, 401);
    assert.equal((await fetch(s.base + '/../src/config.js')).status, 404);
    const a = await s.cliente('Ana');
    assert.equal((await a.post('mesa', { modo: '__proto__', entrada: 25 })).status, 400);
    assert.equal((await a.post('mesa', { modo: 'paulista', entrada: -25 })).status, 400);
    a.ctl.abort();
  } finally { await s.fim(); }
});
test('sinuca online: mesma taxa, tacada só na vez, partida inteira paga uma vez', async () => {
  const { tacadaDoRobo } = await import('../src/robo-sinuca.js');
  const s = await ambiente({ animacao: 1 });
  try {
    const a = await s.cliente('Ana'), b = await s.cliente('Beto');
    for (const k of [a, b]) await k.post('mesa', { modo: 'bola9', entrada: 25 });
    await ate(() => a.estado.jogo && b.estado.jogo);
    assert.equal(a.estado.eu.saldo, 499972);
    const fora = a.estado.jogo.minhaVez ? b : a;
    assert.equal((await fora.post('jogada', { seq: fora.estado.jogo.seq, tipo: 'tacar', angulo: 0, forca: 1, x: 350, y: 500 })).status, 400);
    const t0 = Date.now();
    while (a.estado.jogo.fase !== 'fim' && Date.now() - t0 < 50000) {
      const k = [a, b].find((q) => q.estado.jogo.minhaVez && q.estado.jogo.fase === 'jogar');
      if (k) { const v = k.estado.jogo; const r = await k.post('jogada', { seq: v.seq, ...tacadaDoRobo(v) }); if (r.status === 429) await new Promise((ok) => setTimeout(ok, 1000)); else await ate(() => k.estado.jogo.seq > v.seq); }
      else await new Promise((ok) => setTimeout(ok, 3));
    }
    assert.equal(a.estado.jogo.fase, 'fim');
    await ate(() => b.estado.jogo.fase === 'fim');
    assert.deepEqual([a.estado.eu.saldo, b.estado.eu.saldo].sort(), [499972, 500022]);
    assert.equal(s.banco.saldo('casa'), 6); assert.equal(s.banco.saldo('reserva'), 0);
    a.ctl.abort(); b.ctl.abort();
  } finally { await s.fim(); }
});
