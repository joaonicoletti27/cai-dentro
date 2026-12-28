import test from 'node:test';
import assert from 'node:assert/strict';
import { RECEITAS, criarSom } from '../public/sintese.js';
import { R, A, L, bater, novosEventos, parado, passo, velocidade } from '../public/fisica.js';

const pico = (b) => b.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
// Frequência média, pesada pela energia de cada faixa: diz se o som é grave ou agudo.
function centro(b, sr = 44100) { let s = 0, e = 0; for (let f = 60; f < 9000; f *= 1.08) { let re = 0, im = 0; for (let i = 0; i < b.length; i++) { const w = (6.283185 * f * i) / sr; re += b[i] * Math.cos(w); im += b[i] * Math.sin(w); } const p = (re * re + im * im) * f; s += p * f; e += p; } return s / e; }

test('todo som sai limpo: sem estourar, sem estalo no começo ou no fim', () => {
  for (const nome of Object.keys(RECEITAS)) for (const sr of [44100, 48000]) {
    const b = criarSom(nome, sr), media = b.reduce((s, x) => s + x, 0) / b.length;
    assert.ok(b.every(Number.isFinite), nome); assert.ok(pico(b) > 0.3 && pico(b) <= 0.9001, `${nome}: pico ${pico(b)}`);
    assert.ok(Math.abs(b[0]) < 0.05 && Math.abs(b.at(-1)) < 0.001, `${nome}: pontas`); assert.ok(Math.abs(media) < 0.02, `${nome}: média ${media}`);
  }
});
test('bola é aguda, taco é médio, tabela e caçapa são graves', () => {
  const c = Object.fromEntries(['bola', 'taco', 'tabela', 'cacapa'].map((n) => [n, centro(criarSom(n))]));
  assert.ok(c.bola > c.taco && c.taco > c.tabela && c.taco > c.cacapa, JSON.stringify(c));
});
test('a física avisa cada batida com a força, sem mudar o resultado', () => {
  const roda = (forca, comSom) => {
    const bs = [{ id: 0, x: 500, y: 500, vx: 0, vy: 0 }]; for (let c = 0, id = 1; c < 5; c++) for (let l = 0; l <= c; l++) bs.push({ id: id++, x: 1450 + c * R * 1.74, y: A / 2 + (l - c / 2) * (2 * R + 1), vx: 0, vy: 0 });
    bater(bs[0], { vx: velocidade(forca), vy: 6, ex: 0, ey: 0 });
    const ev = { ...novosEventos(), ...(comSom && { sons: [] }) }; let n = 0; while (!parado(bs) && n++ < 9000) passo(bs, ev);
    return { bs, ev };
  };
  const forte = roda(1, true), fraca = roda(0.3, true), muda = roda(1, false);
  assert.deepEqual(forte.bs, muda.bs); assert.deepEqual(forte.ev.caidas, muda.ev.caidas); assert.equal(muda.ev.sons, undefined);
  const maior = (r) => Math.max(...r.ev.sons.filter((s) => s.tipo === 'bola').map((s) => s.v));
  assert.ok(maior(forte) > maior(fraca) * 2); assert.ok(forte.ev.sons.some((s) => s.tipo === 'tabela' && s.v > 0));
  assert.ok(forte.ev.sons.every((s) => s.v > 0 && s.x >= 0 && s.x <= L));
});
test('vitória é mais longa e mais aguda que a derrota, que desce até o fim', () => {
  const v = criarSom('vitoria', 22050), d = criarSom('derrota', 22050), parte = (b, a, z) => b.subarray(Math.round(a * 22050), Math.round(z * 22050));
  assert.ok(centro(v, 22050) > centro(d, 22050)); assert.ok(centro(parte(d, 0, 0.3), 22050) > centro(parte(d, 2.3, 2.6), 22050));
});
