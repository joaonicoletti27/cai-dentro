import test from 'node:test';
import assert from 'node:assert/strict';
// Fora do navegador, só o mínimo que o arquivo de som espera encontrar.
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.addEventListener = () => {};
const { COMPASSO, compasso } = await import('../public/musica.js');

test('música: calma, sem nota aguda ou forte, e sempre dentro do compasso', () => {
  let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647, onde = { i: 3 };
  let total = 0;
  for (let n = 0; n < 400; n++) {
    const notas = compasso(n, azar, onde); total += notas.length;
    for (const x of notas) { assert.ok(x.t >= 0 && x.t < COMPASSO); assert.ok(x.f > 60 && x.f < 800, String(x.f)); assert.ok(x.vol > 0 && x.vol <= 0.17); }
    assert.ok(notas.filter((x) => x.tipo === 'melodia').length <= 6);
  }
  assert.ok(total / 400 < 12, 'poucas notas por compasso');
});
