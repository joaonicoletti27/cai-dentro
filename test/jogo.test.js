import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Partida, forca, vencedorDaMao, embaralhar } from '../src/truco.js';
import { jogadaDoRobo } from '../src/robo.js';
import { Banco } from '../src/banco.js';
import { SALAS, custo, taxa, premio } from '../src/config.js';

const c = (s) => ({ v: s[0], n: { p: 'paus', c: 'copas', e: 'espadas', o: 'ouros' }[s[1]] });
const fixo = (...x) => () => x.map(c);
const novoArquivo = () => join(mkdtempSync(join(tmpdir(), 'caidentro-')), 't.db');

test('taxa é somada à entrada: mesa de 0,25 custa 0,28', () => {
  assert.equal(custo(25), 28);
  assert.deepEqual(SALAS.map(custo), [28, 107, 214, 535, 1070, 2675, 5350, 10700, 21200, 52500, 105000, 210000]);
  assert.deepEqual(SALAS.map(taxa), [3, 7, 14, 35, 70, 175, 350, 700, 1200, 2500, 5000, 10000]);
  assert.equal(premio(25), 50);
});
test('baralho tem 40 cartas únicas', () => assert.equal(new Set(embaralhar().map((x) => x.v + x.n)).size, 40));
test('manilhas', () => {
  const f = (s, m, v) => forca(c(s), m, v && c(v));
  assert.ok(f('4p', 'paulista', '3o') > f('4c', 'paulista', '3o') && f('4o', 'paulista', '3o') > f('3p', 'paulista', '3o'));
  assert.ok(f('4p', 'mineiro') > f('7c', 'mineiro') && f('7c', 'mineiro') > f('Ae', 'mineiro') && f('Ae', 'mineiro') > f('7o', 'mineiro') && f('7o', 'mineiro') > f('3p', 'mineiro'));
  assert.equal(f('3p', 'mineiro'), f('3o', 'mineiro'));
});
test('empates', () => {
  for (const [r, v] of [[[0], undefined], [[-1], undefined], [[-1, 1], 1], [[-1, -1], undefined], [[-1, -1, 0], 0], [[-1, -1, -1], -1], [[0, -1], 0], [[0, 0], 0], [[0, 1], undefined], [[0, 1, -1], 0], [[0, 1, 1], 1]]) assert.equal(vencedorDaMao(r), v, String(r));
});
test('pedidos de truco, corrida e aumento', () => {
  const p = new Partida('paulista', { primeiro: 0 });
  p.agir(0, { tipo: 'aumentar' });
  assert.throws(() => p.agir(0, { tipo: 'aceitar' }));
  p.agir(1, { tipo: 'aumentar' });
  assert.equal(p.visao(0).pedido.valor, 6);
  assert.equal(p.visao(0).valorAumento, 9);
  assert.equal(p.visao(1).valorAumento, null);
  p.agir(0, { tipo: 'correr' });
  assert.deepEqual(p.pontos, [0, 3]);
  const q = new Partida('mineiro', { primeiro: 0 });
  q.agir(0, { tipo: 'aumentar' }); q.agir(1, { tipo: 'aceitar' });
  assert.equal(q.valor, 4); assert.equal(q.vez, 0); assert.equal(q.podeAumentar(0), false);
});
test('paulista: mão de 11 e partida até 12; mineiro: mão de 10 e partida até 11', () => {
  for (const [modo, corre, joga, quase] of [['paulista', 1, 3, 11], ['mineiro', 2, 4, 10]]) {
    const p = new Partida(modo, { primeiro: 1 });
    p.pontos = [quase - 1, 0]; p.novaMao(); assert.equal(p.fase, 'jogar'); assert.equal(p.podeAumentar(1), true); assert.equal(p.visao(0).meta, quase + 1);
    p.primeiro = 1; p.pontos = [quase, 0]; p.novaMao();
    assert.equal(p.fase, 'decidir'); assert.equal(p.podeAumentar(0), false);
    p.agir(0, { tipo: 'correr' }); assert.deepEqual(p.pontos, [quase, corre]);
    p.novaMao(); p.agir(0, { tipo: 'aceitar' }); assert.equal(p.valor, joga); assert.equal(p.vez, 1);
    assert.throws(() => p.agir(1, { tipo: 'aumentar' }));
  }
  const p = new Partida('paulista', { primeiro: 0, baralho: fixo('3p', '3c', '3e', '5p', '5c', '5e', 'Ko') });
  p.pontos = [11, 11]; p.novaMao();
  assert.deepEqual(p.visao(0).cartas, [null, null, null]);
  for (let i = 0; i < 2; i++) { p.agir(0, { tipo: 'carta', indice: 0 }); p.agir(1, { tipo: 'carta', indice: 0 }); p.avancar(); }
  assert.equal(p.fase, 'fim'); assert.equal(p.vencedor, 0); assert.equal(p.pontos[0], 12);
});
test('1000 partidas inteiras terminam corretamente', () => {
  for (let i = 0; i < 1000; i++) {
    const p = new Partida(i % 2 ? 'paulista' : 'mineiro');
    let n = 0;
    while (p.fase !== 'fim' && n++ < 3000) p.vez == null ? p.avancar() : p.agir(p.vez, jogadaDoRobo(p.visao(p.vez)));
    assert.equal(p.fase, 'fim'); const fim = i % 2 ? 12 : 11; assert.ok(p.pontos[p.vencedor] >= fim); assert.ok(p.pontos[1 - p.vencedor] < fim);
  }
});
test('fichas: prêmio, taxa, devolução e saldo insuficiente', () => {
  const b = new Banco(novoArquivo());
  const x = b.criarJogador('Ana').id, y = b.criarJogador('Beto').id;
  for (const e of SALAS) {
    const [sx, sy, casa] = [b.saldo(x), b.saldo(y), b.saldo('casa')];
    const id = b.abrir('paulista', e, x); b.completar(id, y); b.pagar(id, x);
    assert.equal(b.saldo(x), sx - custo(e) + 2 * e); assert.equal(b.saldo(y), sy - custo(e)); assert.equal(b.saldo('casa'), casa + 2 * taxa(e));
    assert.throws(() => b.pagar(id, x));
    b.devolver(id); assert.equal(b.saldo(y), sy - custo(e));
  }
  assert.throws(() => b.abrir('paulista', 200000, y), /insuficientes/);
  const s = b.saldo(x); b.abrir('mineiro', 25, x); b.devolverPendentes(); assert.equal(b.saldo(x), s);
  assert.equal(b.saldo('reserva'), 0);
  assert.equal(b.db.prepare('SELECT SUM(saldo) s FROM contas').get().s, 0);
  b.fechar();
});

test('correr na própria vez entrega o valor da mão', () => {
  const p = new Partida('mineiro', { primeiro: 0 });
  assert.throws(() => p.agir(1, { tipo: 'correr' }));
  p.agir(0, { tipo: 'correr' }); assert.deepEqual(p.pontos, [0, 2]);
});
