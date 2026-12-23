import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Banco } from '../src/banco.js';
import { Loja, ITENS, CATEGORIAS } from '../src/loja.js';
import { criarServidor } from '../src/servidor.js';
import { TACOS, MESAS, VERSOS, FUNDOS } from '../public/visual.js';
import { DIA_MS, SALDO_INICIAL } from '../src/config.js';

const soma = (b) => b.db.prepare('SELECT SUM(saldo) AS s FROM contas').get().s;
function preparar() { const r = { t: Date.now() }, b = new Banco(':memory:', () => r.t); return { r, b, l: new Loja({ banco: b, agora: () => r.t }), eu: b.criarJogador('Ana').id }; }

test('seis tacos, seis versos, seis mesas e cinco fundos à venda, um grátis, e todos têm desenho', () => {
  for (const [t, desenhos] of [['taco', TACOS], ['mesa', MESAS], ['cartas', VERSOS], ['fundo', FUNDOS]]) {
    const is = ITENS.filter((i) => i.tipo === t);
    assert.equal(is.length, { taco: 6, cartas: 6, mesa: 6, fundo: 6 }[t]); assert.equal(is.filter((i) => !i.preco).length, 1);
    for (const i of is) assert.ok(i.id in desenhos, i.id);
  }
  assert.equal(Object.keys(CATEGORIAS).length, 4);
  for (const f of [...Object.values(VERSOS), ...Object.values(FUNDOS), ...[...Object.values(TACOS), ...Object.values(MESAS)].map((x) => x.foto)]) if (f) assert.ok(existsSync(new URL('../public' + f, import.meta.url)), f);
});

test('comprar cobra uma vez, guarda no inventário sem trocar o que está em uso e as fichas vão para a casa', () => {
  const { b, l, eu } = preparar();
  assert.deepEqual(l.de(eu).usa, { taco: 'taco-casa', cartas: 'cartas-casa', mesa: 'mesa-casa', fundo: 'fundo-casa' });
  assert.throws(() => l.usar(eu, { item: 'taco-premium' }), /ainda não tem/);
  assert.throws(() => l.comprar(eu, { item: 'taco-premium', preco: 1 }), /preço mudou/);
  l.comprar(eu, { item: 'taco-premium', preco: 50000 });
  assert.equal(l.de(eu).usa.taco, 'taco-casa'); assert.ok(l.de(eu).itens.includes('taco-premium'));
  l.usar(eu, { item: 'taco-premium' }); assert.equal(l.de(eu).usa.taco, 'taco-premium'); assert.equal(b.saldo(eu), SALDO_INICIAL - 50000); assert.equal(b.saldo('casa'), 50000); assert.equal(soma(b), 0);
  assert.throws(() => l.comprar(eu, { item: 'taco-premium', preco: 50000 }), /já tem/);
  assert.throws(() => l.comprar(eu, { item: 'taco-casa', preco: 0 }), /já tem/);
  l.comprar(eu, { item: 'taco-bone', preco: 400000 });
  assert.throws(() => l.comprar(eu, { item: 'mesa-rua', preco: 150000 }), /Faltam fichas/);
  for (const item of ['x', null, '__proto__']) assert.throws(() => l.comprar(eu, { item, preco: 0 }), /não existe/);
  l.usar(eu, { item: 'taco-casa' });
  assert.equal(l.de(eu).usa.taco, 'taco-casa'); assert.equal(b.saldo(eu), 50000); b.fechar();
});

test('a recarga grátis não paga a loja: o que foi gasto só volta depois de sete dias', () => {
  const { r, b, l, eu } = preparar();
  l.comprar(eu, { item: 'mesa-rua', preco: 150000 });
  assert.throws(() => b.recarregar(eu), /fichas suficientes/);
  l.comprar(eu, { item: 'taco-shadow', preco: 150000 }); l.comprar(eu, { item: 'cartas-shogun', preco: 150000 }); l.comprar(eu, { item: 'fundo-boteco', preco: 50000 });
  assert.equal(b.saldo(eu), 0); b.recarregar(eu); assert.equal(b.saldo(eu), 10000);
  r.t += 7 * DIA_MS + 1; b.recarregar(eu); assert.equal(b.saldo(eu), SALDO_INICIAL); assert.equal(soma(b), 0); b.fechar();
});

// Distância entre cores (OKLab): nenhuma mesa da loja pode esconder uma bola mais do que a mesa grátis.
const lab = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
test('as bolas aparecem tão bem em cada mesa quanto na mesa grátis', () => {
  const bolas = ['#fbf7ec', '#f5b400', '#1550b5', '#d8141c', '#5b2a8f', '#f56a00', '#0b6b38', '#7c2a16', '#17120f', '#0b7a34', '#83401a', '#ee84a5'];
  const pior = (pano) => Math.min(...bolas.map((b) => Math.hypot(...lab(b).map((v, i) => v - lab(pano)[i]))));
  for (const [id, m] of Object.entries(MESAS)) assert.ok(pior(m.pano) >= Math.min(0.09, pior(MESAS['mesa-casa'].pano)), id);
});

test('pelo site: comprar, usar e o adversário ver o meu taco', async () => {
  const { servidor, banco } = criarServidor({ arquivo: ':memory:' });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}/api/`, estado = {};
  const pessoa = async (nome) => {
    const { token } = banco.criarJogador(nome), authorization = 'Bearer ' + token;
    const r = await fetch(base + 'eventos', { headers: { authorization } });
    (async () => { let s = ''; try { for await (const x of r.body.pipeThrough(new TextDecoderStream())) { const p = (s + x).split('\n\n'); s = p.pop(); for (const m of p) if (m.startsWith('data: ')) estado[nome] = JSON.parse(m.slice(6)); } } catch { /* fechou */ } })();
    return async (rota, d) => { const q = await fetch(base + rota, { method: 'POST', headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify(d) }); return q.status; };
  };
  const ate = async (f) => { for (let i = 0; !f(); i++) { assert.ok(i < 400, String(f)); await new Promise((ok) => setTimeout(ok, 5)); } };
  try {
    const a = await pessoa('Ana'), b = await pessoa('Beto');
    assert.equal((await (await fetch(base + 'publico')).json()).loja.itens.length, 24);
    assert.equal(await a('comprar', { item: 'taco-shadow', preco: 150000 }), 200);
    assert.equal(await a('comprar', { item: 'taco-shadow', preco: 150000 }), 400);
    assert.equal(await b('usar', { item: 'taco-shadow' }), 400);
    assert.equal(await a('usar', { item: 'taco-shadow' }), 200);
    await ate(() => estado.Ana?.eu.usa.taco === 'taco-shadow');
    assert.equal(estado.Ana.eu.recarga, SALDO_INICIAL - 150000);
    await a('mesa', { modo: 'bola8', entrada: 25 }); await b('mesa', { modo: 'bola8', entrada: 25 });
    await ate(() => estado.Beto?.jogo && estado.Ana.jogo);
    assert.deepEqual(estado.Beto.jogo.usaDele, { taco: 'taco-shadow' }); assert.deepEqual(estado.Ana.jogo.usaDele, { taco: 'taco-casa' }); // verso, mesa e fundo não saem para o outro
    // Durante a tacada, cada lado sabe de quem é o taco que aparece.
    const quem = estado.Ana.jogo.minhaVez ? 'Ana' : 'Beto', outro = quem === 'Ana' ? 'Beto' : 'Ana', g = estado[quem].jogo, branca = g.bolas.find((x) => x.id === 0);
    assert.equal(await (quem === 'Ana' ? a : b)('jogada', { seq: g.seq, tipo: 'tacar', angulo: 0, forca: 0.3, x: branca.x, y: branca.y, ex: 0, ey: 0 }), 200);
    await ate(() => estado.Ana.jogo.tacada && estado.Beto.jogo.tacada);
    assert.equal(estado[quem].jogo.tacada.por, 'eu'); assert.equal(estado[outro].jogo.tacada.por, 'ele');
  } finally { await new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }); }
});

test('o item grátis antigo ganha o nome novo, mas o nome que o dono escreveu fica', () => {
  const { b } = preparar(), le = (id) => b.db.prepare('SELECT nome FROM itens WHERE id = ?').get(id).nome, por = (id, x) => b.db.prepare('UPDATE itens SET nome = ? WHERE id = ?').run(x, id);
  por('fundo-casa', 'Liso'); por('cartas-casa', 'Nome do dono'); new Loja({ banco: b });
  assert.equal(le('fundo-casa'), 'Sem fundo'); assert.equal(le('cartas-casa'), 'Nome do dono');
  assert.equal(FUNDOS['fundo-casa'], null); // quem não comprou joga sem fundo
  // Preço de fábrica antigo sobe uma vez só; o que o dono escolheu fica.
  const preco = (id) => b.db.prepare('SELECT preco FROM itens WHERE id = ?').get(id).preco, muda = (id, p) => b.db.prepare('UPDATE itens SET preco = ? WHERE id = ?').run(p, id);
  b.db.exec("DELETE FROM itens WHERE id = 'fundo-boteco'"); por('fundo-casa', 'Boteco do Truco'); muda('fundo-sinuca', 50000); muda('fundo-praia', 77700); new Loja({ banco: b });
  assert.equal(le('fundo-casa'), 'Sem fundo'); assert.equal(preco('fundo-boteco'), 50000); assert.equal(preco('fundo-sinuca'), 150000); assert.equal(preco('fundo-praia'), 77700);
  muda('fundo-sinuca', 50000); new Loja({ banco: b }); assert.equal(preco('fundo-sinuca'), 50000); b.fechar();
});

test('tacos, versos, fundos e mesas antigos são apagados, quem pagou recebe de volta e quem usava volta para o grátis', () => {
  const { b, l, eu } = preparar(), outro = b.criarJogador('Beto').id;
  b.db.prepare("INSERT INTO itens (id, tipo, nome, texto, preco) VALUES ('taco-ipe', 'taco', 'Ipê Amarelo', 'Madeira dourada.', 50000), ('cartas-noite', 'cartas', 'Noite de Ouro', 'Preto e dourado.', 400000), ('fundo-calcadao', 'fundo', 'Calçadão', 'Ondas.', 40000), ('mesa-vinho', 'mesa', 'Vinho da Casa', 'Pano vinho.', 10000)").run(); b.db.prepare("UPDATE itens SET nome = 'Cai Dentro' WHERE id = 'cartas-casa'").run(); b.db.prepare("UPDATE itens SET nome = 'Taco da Casa' WHERE id = 'taco-casa'").run(); l.carregar();
  l.comprar(eu, { item: 'taco-ipe', preco: 50000 }); l.usar(eu, { item: 'taco-ipe' }); l.comprar(eu, { item: 'cartas-noite', preco: 400000 }); l.usar(eu, { item: 'cartas-noite' }); l.comprar(eu, { item: 'fundo-calcadao', preco: 40000 }); l.usar(eu, { item: 'fundo-calcadao' }); l.comprar(eu, { item: 'mesa-vinho', preco: 10000 }); l.usar(eu, { item: 'mesa-vinho' }); l.comprar(outro, { item: 'taco-premium', preco: 50000 });
  for (let i = 0; i < 2; i++) { // a segunda vez não pode devolver de novo
    const n = new Loja({ banco: b });
    assert.deepEqual(n.itens.filter((x) => x.tipo === 'taco').map((x) => x.nome), ['Clássico', 'Premium', 'Black Shadow', 'Bone', 'Royal Lendário', 'Eclipse Mítico']);
    assert.deepEqual(n.itens.filter((x) => x.tipo === 'cartas').map((x) => x.nome), ['Raiz', 'Faroeste', 'Shogun', 'Relíquia', 'Imperial', 'Dracônica']); assert.equal(n.de(eu).usa.cartas, 'cartas-casa');
    assert.deepEqual(n.itens.filter((x) => x.tipo === 'fundo').map((x) => x.nome), ['Sem fundo', 'Boteco do Truco', 'Noite de Sinuca', 'Truco na Praia', 'Campo de Futebol', 'Quebrada Brasileira']); assert.equal(n.de(eu).usa.fundo, 'fundo-casa');
    assert.deepEqual(n.itens.filter((x) => x.tipo === 'mesa').map((x) => x.nome), ['Verde Clássico', 'Boteco Raiz', 'Rua Grafite', 'Atlântida', 'Imperial', 'Eclipse']); assert.equal(n.de(eu).usa.mesa, 'mesa-casa');
    assert.equal(n.de(eu).usa.taco, 'taco-casa'); assert.ok(!n.de(eu).itens.includes('taco-ipe')); assert.ok(n.de(outro).itens.includes('taco-premium'));
    assert.equal(b.saldo(eu), SALDO_INICIAL); assert.equal(b.saldo(outro), SALDO_INICIAL - 50000); assert.equal(soma(b), 0);
  }
  b.fechar();
});
