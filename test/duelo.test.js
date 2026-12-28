import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { criarServidor } from '../src/servidor.js';
import { eloDe, nivelDe } from '../src/config.js';
import { ELOS } from '../public/avatar.js';
import { trocarMedidas } from '../public/giro.js';

const ate = async (f, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('demorou demais: ' + f); await new Promise((ok) => setTimeout(ok, 5)); } };
async function ambiente(tempos) {
  const { servidor, banco } = criarServidor({ arquivo: ':memory:', tempos }); await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + servidor.address().port;
  const cliente = async (nome) => {
    const { id, token } = banco.criarJogador(nome), h = { authorization: 'Bearer ' + token }, k = { id, estado: null, miras: [], ctl: new AbortController() };
    k.post = async (rota, d = {}) => (await fetch(`${base}/api/${rota}`, { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify(d) })).status;
    k.ver = async (rota) => (await fetch(`${base}/api/${rota}`, { headers: h })).json();
    const r = await fetch(base + '/api/eventos', { headers: h, signal: k.ctl.signal });
    (async () => { let s = ''; try { for await (const x of r.body.pipeThrough(new TextDecoderStream())) { const p = (s + x).split('\n\n'); s = p.pop(); for (const m of p) if (m.startsWith('data')) k.estado = JSON.parse(m.slice(6)); else if (m.startsWith('event: mira')) k.miras.push(JSON.parse(m.split('\ndata: ')[1])); } } catch {} })();
    await ate(() => k.estado); return k;
  };
  return { banco, cliente, fim: () => new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }) };
}

test('bordas: sete, na ordem, cada uma com desenho, e mudam no nível certo', () => {
  assert.deepEqual(ELOS.map((e) => e.nome), ['Bronze', 'Prata', 'Ouro', 'Platina', 'Diamante', 'Mestre', 'Challenger']);
  assert.equal(eloDe(0), 1);
  ELOS.forEach((e, i) => {
    assert.ok(existsSync(new URL(`../public/img/elo-${i + 1}.svg`, import.meta.url)));
    const xp = 25 * e.nivel * (e.nivel - 1); assert.equal(nivelDe(xp).n, e.nivel); assert.equal(eloDe(xp), i + 1); if (i) assert.equal(eloDe(xp - 1), i);
  });
});

test('duelo: os dois recebem nível, prêmio e o mesmo tempo, e o relógio da jogada só corre depois', async () => {
  const s = await ambiente({ duelo: 3000 });
  try {
    const a = await s.cliente('Ana'), b = await s.cliente('Beto');
    for (const k of [a, b]) await k.post('mesa', { modo: 'paulista', entrada: 100 });
    await ate(() => a.estado.jogo && b.estado.jogo); const j = a.estado.jogo;
    assert.ok(j.duelo > 2000 && j.duelo <= 3000); assert.ok(j.resta > j.total + 2000); assert.equal(j.premio, 200); assert.deepEqual(j.nivelDele, { nivel: 1, elo: 1 });
    a.ctl.abort(); b.ctl.abort();
  } finally { await s.fim(); }
});

test('taco ao vivo: só quem está na vez manda, só o adversário vê, e pedido ruim é recusado', async () => {
  const s = await ambiente({ duelo: 0 });
  try {
    const x = await s.cliente('Ana'), y = await s.cliente('Beto');
    for (const k of [x, y]) await k.post('mesa', { modo: 'bola8', entrada: 100 });
    await ate(() => x.estado.jogo && y.estado.jogo);
    const [vez, outro] = x.estado.jogo.minhaVez ? [x, y] : [y, x], seq = vez.estado.jogo.seq, antes = JSON.stringify(outro.estado.jogo.bolas);
    assert.equal(await outro.post('mira', { seq, a: 1, r: 0 }), 200); assert.equal(await vez.post('mira', { seq: seq + 5, a: 1, r: 0 }), 200);
    for (const ruim of [{ a: 'x', r: 0 }, { a: 1, r: 2 }, { a: 1 }, { a: 99, r: 0 }]) assert.equal(await vez.post('mira', { seq, ...ruim }), 400);
    assert.equal(await vez.post('mira', { seq, a: 0.5, r: 0.4, x: 300, y: 400 }), 200); assert.equal(await vez.post('mira', { seq, a: 0.6, r: 0, x: 1900, y: 400 }), 200);
    await ate(() => outro.miras.length === 2);
    assert.deepEqual(outro.miras, [{ seq, a: 0.5, r: 0.4, x: 300, y: 400 }, { seq, a: 0.6, r: 0 }], 'fora da área de saída a posição não passa');
    assert.equal(vez.miras.length, 0); assert.equal(JSON.stringify(outro.estado.jogo.bolas), antes);
    x.ctl.abort(); y.ctl.abort();
  } finally { await s.fim(); }
});

test('robô de sinuca mira e puxa o taco antes de tacar; fechar no meio não quebra', async () => {
  const s = await ambiente({ duelo: 0, robo: 20, animacao: 1 });
  try {
    const a = await s.cliente('Ana');
    for (let i = 0; i < 12 && !a.miras.length; i++) { await a.post('treino', { modo: 'bola9' }); await ate(() => a.estado.jogo); if (!a.estado.jogo.minhaVez) await ate(() => a.miras.length >= 4); await a.post('desistir'); await a.post('fechar'); }
    assert.ok(a.miras.length >= 4); assert.equal(a.miras[0].r, 0); assert.ok(a.miras[3].r > 0);
    a.ctl.abort();
  } finally { await s.fim(); }
});

test('fichas ganhas: soma só os prêmios, e aparece para os outros sem mostrar o saldo', async () => {
  const s = await ambiente({});
  try {
    const a = await s.cliente('Ana'), b = await s.cliente('Beto');
    for (let i = 0; i < 2; i++) { const m = s.banco.abrir('bola8', 100, a.id); s.banco.completar(m, b.id); s.banco.pagar(m, a.id); }
    const p = await b.ver('jogador?nick=Ana'); assert.equal(p.ganhas, 400); assert.equal(p.elo, 1); assert.ok(!('saldo' in p)); assert.equal((await a.ver('jogador?nick=Beto')).ganhas, 0);
    a.ctl.abort(); b.ctl.abort();
  } finally { await s.fim(); }
});

test('mesa deitada: as regras de tamanho trocam largura por altura e deixam as outras em paz', () => {
  const t = (m) => trocarMedidas(m, 844, 390);
  assert.equal(t('(max-width: 760px) and (orientation: portrait)'), 'not all'); assert.equal(t('(max-height: 520px) and (orientation: landscape)'), 'all');
  assert.equal(t('(max-width: 760px) and (orientation: portrait), (max-height: 520px) and (orientation: landscape)'), 'all');
  assert.equal(t('(min-width: 761px) and (max-width: 1100px)'), 'all'); assert.equal(t('(prefers-reduced-motion: reduce)'), '(prefers-reduced-motion: reduce)');
});
