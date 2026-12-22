import test from 'node:test';
import assert from 'node:assert/strict';
import { criarServidor } from '../src/servidor.js';

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function ate(f) { for (let i = 0; !(await f()); i++) { assert.ok(i < 400, String(f)); await espera(5); } }

test('jogadores ao vivo: contas e não abas, robô de fora, por modalidade e por sala', async () => {
  const { servidor, banco } = criarServidor({ arquivo: ':memory:', tempos: { vivos: 10, queda: 40, filaQueda: 40 } });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}/api/`, publico = async () => (await (await fetch(base + 'publico')).json()).vivos;
  const entrar = async (nome) => {
    const { token } = banco.criarJogador(nome), authorization = 'Bearer ' + token, k = { vivos: null, abas: [] };
    k.aba = async () => { const c = new AbortController(), r = await fetch(base + 'eventos', { headers: { authorization }, signal: c.signal }); k.abas.push(c); (async () => { let s = ''; try { for await (const x of r.body.pipeThrough(new TextDecoderStream())) { const m = (s + x).split('\n\n'); s = m.pop(); for (const y of m) { if (y.startsWith('event: vivos')) k.vivos = JSON.parse(y.split('data: ')[1]); else if (y.startsWith('data: ')) { k.estado = JSON.parse(y.slice(6)); k.vivos = k.estado.vivos; } } } } catch { /* fechou */ } })(); };
    k.post = async (rota, d = {}) => (await fetch(base + rota, { method: 'POST', headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify(d) })).status;
    k.sair = () => k.abas.splice(0).forEach((c) => c.abort());
    await k.aba(); await ate(() => k.vivos); return k;
  };
  try {
    assert.deepEqual(await publico(), { n: 0, modos: {}, salas: {} });
    const a = await entrar('Ana'); assert.equal(a.vivos.n, 1); await a.aba();
    const b = await entrar('Beto'), c = await entrar('Caio'); await ate(() => a.vivos.n === 3);
    await c.post('treino', { modo: 'bola8' }); await ate(() => a.vivos.modos.bola8 === 1); assert.deepEqual(a.vivos.salas, {});
    await a.post('mesa', { modo: 'paulista', entrada: 25 }); await ate(() => b.estado.salas['paulista:25']); assert.equal(b.vivos.modos.paulista, undefined, 'esperar não é jogar');
    await b.post('mesa', { modo: 'paulista', entrada: 25 }); await ate(() => c.vivos.modos.paulista === 2);
    assert.deepEqual(await publico(), { n: 3, modos: { bola8: 1, paulista: 2 }, salas: { 'paulista:25': 2 } });
    assert.ok(!JSON.stringify(await publico()).includes('Ana'));
    await a.post('desistir'); await ate(() => b.vivos.modos.paulista === undefined); assert.deepEqual(b.vivos.salas, {});
    a.abas.shift().abort(); await espera(40); assert.equal(b.vivos.n, 3, 'fechar uma aba não tira a pessoa');
    a.sair(); await ate(() => b.vivos.n === 2);
  } finally { await new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }); }
});
