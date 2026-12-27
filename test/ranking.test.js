import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Banco } from '../src/banco.js';
import { criarServidor } from '../src/servidor.js';
import { SALAS, XP_SALAS, diaDe, fimDoMes, xpDaPartida } from '../src/config.js';

const HORA = 3600000, DEZ = Date.parse('2026-12-10T15:00:00Z');
function ambiente(inicio = DEZ) {
  const t = { agora: inicio, arquivo: join(mkdtempSync(join(tmpdir(), 'caidentro-')), 't.db') };
  t.b = new Banco(t.arquivo, () => t.agora);
  t.nova = (nome) => t.b.criarJogador(nome).id;
  t.joga = (vence, perde, modo = 'paulista', entrada = 25) => { t.agora += 60000; const id = t.b.abrir(modo, entrada, vence); t.b.completar(id, perde); return t.b.pagar(id, vence); };
  return t;
}
const nomes = (r) => r.lista.map((l) => l.nome);

test('XP por sala: vencedor leva a tabela, perdedor leva 20%', () => {
  assert.deepEqual(SALAS.map((e) => xpDaPartida(e, true, 0)), XP_SALAS);
  assert.deepEqual(SALAS.map((e) => xpDaPartida(e, false, 0)), [1, 2, 3, 4, 6, 9, 12, 16, 22, 30, 40, 50]);
});
test('repetir o adversário no mesmo dia rende cada vez menos, e volta ao normal no dia seguinte', () => {
  const t = ambiente(), a = t.nova('Ana'), b = t.nova('Beto'), c = t.nova('Caio');
  const xp = Array.from({ length: 7 }, (_, i) => t.joga(a, b, i % 2 ? 'bola8' : 'paulista', 10000)[a].xp);
  assert.deepEqual(xp, [80, 56, 36, 20, 8, 0, 0]);
  assert.equal(t.joga(a, c, 'paulista', 10000)[a].xp, 80);
  t.agora += 24 * HORA;
  assert.equal(t.joga(b, a, 'paulista', 10000)[b].xp, 80);
  t.b.fechar();
});
test('truco e sinuca nunca se misturam', () => {
  const t = ambiente(), a = t.nova('Ana'), b = t.nova('Beto'), c = t.nova('Caio');
  t.joga(a, b, 'mineiro'); t.joga(c, b, 'bola9');
  assert.deepEqual(nomes(t.b.ranking('truco')), ['Ana', 'Beto']); assert.deepEqual(nomes(t.b.ranking('sinuca')), ['Caio', 'Beto']);
  t.b.fechar();
});
test('empate em XP: mais vitórias, depois quem chegou primeiro', () => {
  const t = ambiente(), [a, b, c, d, e, f] = ['Ana', 'Beto', 'Caio', 'Duda', 'Edu', 'Fafá'].map(t.nova);
  t.joga(a, d, 'paulista', 100); t.joga(b, e, 'paulista', 100); // 10 e 10, uma vitória cada
  t.joga(c, f); t.joga(c, d); // 5 + 5, duas vitórias
  assert.deepEqual(nomes(t.b.ranking('truco')).slice(0, 3), ['Caio', 'Ana', 'Beto']);
  t.b.fechar();
});
test('resultado conta posição antes e depois e quem está logo acima', () => {
  const t = ambiente(), a = t.nova('Ana'), b = t.nova('Beto'), c = t.nova('Caio');
  t.joga(a, b, 'paulista', 200);
  const r = t.joga(c, b, 'paulista', 25);
  assert.equal(r[c].antes, null); assert.deepEqual(r[c].depois, { pos: 2, xp: 5 }); assert.deepEqual(r[c].acima, { nome: 'Ana', xp: 15 });
  const r2 = t.joga(c, b, 'paulista', 200000);
  assert.deepEqual([r2[c].antes.pos, r2[c].depois.pos, r2[c].acima], [2, 1, null]); assert.equal(r2[c].total, 5 + 175);
  t.b.fechar();
});
test('o mês vira à meia-noite de Brasília, paga 100/75/50 uma vez só e guarda os campeões', () => {
  const virada = fimDoMes(DEZ);
  assert.equal(new Date(virada).toISOString(), '2027-01-01T03:00:00.000Z');
  assert.deepEqual([diaDe(virada - 1), diaDe(virada)], ['2026-12-31', '2027-01-01']);
  const t = ambiente(), [a, b, c, d] = ['Ana', 'Beto', 'Caio', 'Duda'].map(t.nova);
  t.joga(a, d, 'paulista', 1000); t.joga(b, d, 'paulista', 500); t.joga(c, d, 'paulista', 200);
  const antes = [a, b, c, d].map((x) => t.b.saldo(x));
  t.agora = virada - 1; assert.equal(t.b.fecharMeses(), false);
  t.agora = virada; assert.equal(t.b.fecharMeses(), true); assert.equal(t.b.fecharMeses(), false);
  assert.deepEqual([a, b, c, d].map((x, i) => t.b.saldo(x) - antes[i]), [10000, 7500, 5000, 0]);
  const r = t.b.ranking('truco', a);
  assert.deepEqual(r.lista, []); assert.equal(r.eu, null); assert.equal(t.b.xpTotal(a), 30);
  assert.deepEqual(r.campeoes.map((m) => [m.mes, ...m.podio.map((p) => p.nome)]), [['2026-12', 'Ana', 'Beto', 'Caio']]);
  t.b.fechar();
  const de_novo = new Banco(t.arquivo, () => t.agora); assert.equal(de_novo.saldo(a) - antes[0], 10000);
  assert.equal(de_novo.db.prepare('SELECT SUM(saldo) s FROM contas').get().s, 0); de_novo.fechar();
});
test('partidas de antes do XP entram no ranking, sem contar duas vezes', () => {
  const t = ambiente(), a = t.nova('Ana'), b = t.nova('Beto');
  t.joga(a, b); t.b.db.exec("DELETE FROM pontos; UPDATE movimentos SET quando = '2026-12-10 15:00:00'"); t.b.fechar();
  for (let i = 0; i < 2; i++) { const x = new Banco(t.arquivo, () => t.agora); assert.deepEqual(x.ranking('truco').lista.map((l) => [l.nome, l.xp]), [['Ana', 5], ['Beto', 1]]); x.fechar(); }
});
test('as capas do pódio e a coroa são entregues pelo site', async () => {
  const { servidor, parar } = criarServidor({ arquivo: ':memory:' }); await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  try {
    for (const [nome, tipo] of [['podio-truco.webp', 'image/webp'], ['podio-truco-celular.webp', 'image/webp'], ['podio-sinuca.webp', 'image/webp'], ['podio-sinuca-celular.webp', 'image/webp'], ['coroa.webp', 'image/webp']]) {
      const r = await fetch(`http://127.0.0.1:${servidor.address().port}/img/${nome}`);
      assert.equal(r.status, 200, nome); assert.equal(r.headers.get('content-type'), tipo); assert.ok((await r.arrayBuffer()).byteLength > 10000);
    }
  } finally { parar?.(); servidor.closeAllConnections(); servidor.close(); }
});
