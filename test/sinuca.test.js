import test from 'node:test';
import assert from 'node:assert/strict';
import { PartidaSinuca, SINUCAS } from '../src/sinuca.js';
import { tacadaDoRobo } from '../src/robo-sinuca.js';
import { cair, buracoDe } from '../public/queda.js';
import { R, L, A, DT, bater, novosEventos, parado, passo, velocidade, CICLO, forcaEm, gestoDoTaco, ganhoDaMira, voltaCurta, FINA } from '../public/fisica.js';

const nova = (modo, bolas) => { const p = new PartidaSinuca(modo, { primeiro: 0 }); if (bolas) { p.bolas = bolas.map(([id, x, y]) => ({ id, x, y, vx: 0, vy: 0 })); p.saida = false; p.naMao = null; } return p; };
const tacar = (p, angulo, forca) => { p.agir(p.vez, { tipo: 'tacar', angulo, forca }); p.avancar(); };
// Bola perto do canto (0,0), branca alinhada na diagonal.
const canto = (id, ...mais) => [[0, 400, 400], [id, 200, 200], ...mais];
const DIAG = -3 * Math.PI / 4;

test('a saída espalha as bolas e nada se sobrepõe ou sai da mesa', () => {
  for (const modo of ['bola8', 'bola9']) for (let i = 0; i < 10; i++) {
    const p = nova(modo), antes = p.bolas.map((b) => b.x).join();
    p.agir(0, { tipo: 'tacar', angulo: 0, forca: 1, x: 350, y: 500 });
    assert.equal(p.fase, 'tacada'); p.avancar();
    assert.notEqual(p.bolas.map((b) => b.x).join(), antes);
    for (const a of p.bolas) { assert.ok(a.x >= R && a.x <= L - R && a.y >= 0 && a.y <= A); for (const b of p.bolas) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 2 * R - 1.5); }
  }
});
test('bola 8: grupo, continuação, vitória e derrota', () => {
  let p = nova('bola8', canto(3, [8, 1500, 300], [5, 1500, 600], [9, 1500, 800]));
  tacar(p, DIAG, 0.3);
  assert.deepEqual(p.grupos, ['lisas', 'listradas']); assert.equal(p.vez, 0); assert.equal(p.ultima.falta, null);
  p = nova('bola8', canto(8, [9, 1500, 800])); p.grupos = ['lisas', 'listradas'];
  tacar(p, DIAG, 0.3); assert.equal(p.vencedor, 0); assert.equal(p.motivo, 'matou8');
  p = nova('bola8', canto(8, [5, 1500, 800])); p.grupos = ['lisas', 'listradas'];
  tacar(p, DIAG, 0.3); assert.equal(p.vencedor, 1); assert.equal(p.motivo, 'perdeu8');
});
test('falta dá bola na mão; sem bola na mão a posição enviada é ignorada', () => {
  const p = nova('bola8', canto(3, [8, 1500, 300], [9, 1500, 800])); p.grupos = ['listradas', 'lisas'];
  tacar(p, DIAG, 0.3);
  assert.equal(p.ultima.falta, 'acertou a bola errada'); assert.equal(p.vez, 1); assert.equal(p.naMao, 'livre');
  assert.throws(() => p.agir(1, { tipo: 'tacar', angulo: 0, forca: 0.5, x: 1500, y: 300 }), /branca/);
  const q = nova('bola8', canto(3));
  q.agir(0, { tipo: 'tacar', angulo: 0, forca: 0.5, x: 900, y: 900 });
  assert.equal(q.bolas[0].x, 400);
});
test('bola 9: menor primeiro e a 9 vence', () => {
  let p = nova('bola9', canto(9)); tacar(p, DIAG, 0.3); assert.equal(p.vencedor, 0);
  p = nova('bola9', canto(9, [2, 1500, 800])); tacar(p, DIAG, 0.3);
  assert.equal(p.vencedor, null); assert.ok(p.tem(9)); assert.equal(p.naMao, 'livre');
});
test('brasileira: pontos, falta de 7, bola que volta e fim', () => {
  let p = nova('brasileira', canto(1, [7, 1500, 800])); tacar(p, DIAG, 0.3);
  assert.deepEqual(p.pontos, [1, 0]); assert.equal(p.vez, 0); assert.ok(!p.tem(1));
  p = nova('brasileira', canto(5, [1, 1500, 800])); tacar(p, DIAG, 0.3);
  assert.deepEqual(p.pontos, [0, 7]); assert.ok(p.tem(5));
  p = nova('brasileira', canto(7)); tacar(p, DIAG, 0.3); assert.equal(p.vencedor, 0);
  p = nova('brasileira', canto(7)); p.pontos = [0, 7]; tacar(p, DIAG, 0.3); assert.equal(p.fase, 'jogar'); assert.ok(p.tem(7));
  p = nova('brasileira', [[0, 300, 300], [1, 1500, 800], [4, 900, 900]]);
  p.bolas = p.bolas.filter((b) => b.id !== 4);
  p.julgar(0, { ...novosEventos(), primeira: 1, caidas: [4] }, [1]);
  assert.deepEqual(p.pontos, [4, 0]); assert.ok(p.tem(4)); assert.equal(p.vez, 0);
});
test('tacadas inválidas e tempo esgotado', () => {
  const p = nova('bola8');
  for (const d of [{ angulo: NaN, forca: 1 }, { angulo: 0, forca: 9 }, { angulo: 0, forca: 1, x: 900, y: 500 }, { angulo: 0, forca: 1 }]) assert.throws(() => p.agir(0, { tipo: 'tacar', ...d }));
  assert.throws(() => p.agir(1, { tipo: 'tacar', angulo: 0, forca: 1, x: 350, y: 500 }));
  for (let i = 0; i < 5; i++) p.estourar(p.vez);
  assert.equal(p.fase, 'fim'); assert.equal(p.vencedor, 1); assert.equal(p.motivo, 'tempo');
});
for (const modo of Object.keys(SINUCAS)) test(`partidas inteiras de ${modo} terminam`, () => {
  let maior = 0, tacadas = 0;
  for (let i = 0; i < 8; i++) {
    const p = new PartidaSinuca(modo);
    let n = 0;
    while (p.fase !== 'fim' && n++ < 600) { const t = performance.now(); p.agir(p.vez, tacadaDoRobo(p.visao(p.vez))); maior = Math.max(maior, performance.now() - t); p.avancar(); assert.equal(p.bolas.filter((b) => b.id === 0).length, 1); }
    assert.equal(p.fase, 'fim'); tacadas += n;
  }
  console.log(modo, 'tacadas por partida:', tacadas / 8, 'cálculo mais lento (ms):', maior.toFixed(1));
});
test('efeito: puxar volta, seguir avança, lateral abre na tabela', () => {
  const rodar = (d, bolas = [[0, 600, 500], [1, 1000, 500], [2, 1500, 900]]) => { const p = nova('bola9', bolas); p.agir(0, { tipo: 'tacar', angulo: 0, forca: 0.33, ...d }); return p.resultado.bs.find((b) => b.id === 0); };
  const seco = rodar({}).x, puxa = rodar({ ey: -1 }).x, segue = rodar({ ey: 1 }).x;
  assert.ok(puxa < 900 && puxa < seco - 50 && segue > seco + 50, `${puxa} ${seco} ${segue}`);
  const so = [[0, 1200, 500], [1, 200, 900]];
  assert.ok(rodar({ ex: 1 }, so).y > 520); assert.ok(rodar({ ex: -1 }, so).y < 480); assert.equal(rodar({}, so).y, 500);
  assert.throws(() => rodar({ ex: 1, ey: 1 })); assert.throws(() => rodar({ ex: NaN }));
});
test('a bola desliza, rola e vai parando aos poucos', () => {
  let antes = 0;
  for (const forca of [0.1, 0.3, 0.5, 0.75, 1]) {
    const b = { id: 0, x: 300, y: 500 }, bs = [b], ev = novosEventos(), vs = [];
    bater(b, { vx: velocidade(forca), vy: 0, ex: 0, ey: 0 });
    let caminho = 0;
    while (!parado(bs)) { const x = b.x; passo(bs, ev); caminho += Math.abs(b.x - x); vs.push(Math.abs(b.vx)); }
    assert.ok(caminho > antes * 1.2, `${forca}: ${caminho}`); antes = caminho;
    // No último segundo ela só perde velocidade devagar, sem nenhum tranco.
    const fim = vs.slice(-Math.min(600, vs.length >> 1));
    for (let i = 1; i < fim.length; i++) assert.ok(fim[i] <= fim[i - 1] && fim[i - 1] - fim[i] < 0.5);
    assert.ok(vs.length * DT < 12);
  }
});
test('nenhuma tacada passa de 12 segundos e a tela chega ao mesmo resultado do servidor', () => {
  let maior = 0;
  for (let i = 0; i < 40; i++) {
    const modo = Object.keys(SINUCAS)[i % 3], p = nova(modo), y = modo === 'brasileira' ? 250 : 500;
    p.agir(0, { tipo: 'tacar', angulo: (i % 9 - 4) * 0.02, forca: i % 2 ? 1 : 0.6, x: 350, y, ex: (i % 5 - 2) * 0.3, ey: (i % 7 - 3) * 0.2 });
    maior = Math.max(maior, p.duracao);
    // O que o navegador faz: recebe a visão em JSON e anima a mesma tacada.
    const v = JSON.parse(JSON.stringify(p.visao(1))), bs = v.bolas.map((b) => ({ ...b, vx: 0, vy: 0 })), ev = novosEventos();
    bater(bs.find((b) => b.id === 0), v.tacada);
    while (!parado(bs)) passo(bs, ev);
    assert.deepEqual(bs.map((b) => [b.id, b.x, b.y]), p.resultado.bs.map((b) => [b.id, b.x, b.y]));
    assert.deepEqual(ev.caidas, p.resultado.ev.caidas);
  }
  console.log('tacada mais longa (s):', (maior / 1000).toFixed(1)); assert.ok(maior < 12700);
});
test('canaleta guarda a ordem e devolve o que volta para a mesa', () => {
  const p = nova('brasileira', canto(5, [1, 1500, 800])); tacar(p, DIAG, 0.3); assert.deepEqual(p.visao(0).canaleta, []);
  const q = nova('bola8', canto(3, [8, 1500, 300], [9, 1500, 800])); tacar(q, DIAG, 0.3); assert.deepEqual(q.visao(0).canaleta, [3]);
});

test('força: sobe da fraca à forte e volta, sem parar, e toda força que sai dali vale no servidor', () => {
  assert.equal(forcaEm(0), 0.05); assert.equal(forcaEm(-50), 0.05);
  assert.ok(Math.abs(forcaEm(CICLO / 2) - 1) < 1e-9); assert.ok(Math.abs(forcaEm(CICLO) - 0.05) < 1e-9);
  for (let t = 0; t < CICLO / 2; t += 10) { assert.ok(forcaEm(t + 10) > forcaEm(t)); assert.ok(Math.abs(forcaEm(t) - forcaEm(CICLO - t)) < 1e-9); assert.ok(Math.abs(forcaEm(t) - forcaEm(t + 7 * CICLO)) < 1e-9); }
  for (let t = 0; t <= CICLO; t += 100) { const p = nova('bola9'); p.agir(0, { tipo: 'tacar', angulo: 0, forca: Math.round(forcaEm(t) * 100) / 100, x: 350, y: 500 }); assert.equal(p.fase, 'tacada'); }
});
test('taco: só puxa quando o movimento é mais para trás do que para o lado', () => {
  assert.equal(gestoDoTaco(20, 3), 'puxar'); assert.equal(gestoDoTaco(20, -19), 'puxar');
  for (const [a, l] of [[3, 20], [3, -20], [-20, 0], [-20, 5], [0, 0], [10, 10]]) assert.equal(gestoDoTaco(a, l), 'girar');
});
test('tela de fim: tem o estilo do computador, e não só os ajustes de celular', async () => {
  const { readFileSync } = await import('node:fs');
  const base = readFileSync(new URL('../public/estilo.css', import.meta.url), 'utf8').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  for (const c of ['.fim', '.f-cartaz', '.f-placar', '.f-dados', '.f-botoes', '.barra']) assert.match(base, new RegExp('(^|[\\n}])\\' + c + '\\{'), c + ' sem estilo');
});

test('a queda na caçapa: a bola nunca volta para a mesa, sempre termina e bate conforme a força', () => {
  const casos = []; // bolas que a física de verdade derrubou, em muitas direções e forças
  for (let i = 0; i < 1500; i++) {
    const a = i * 2.399, f = 60 + (i % 25) * 180, bs = [{ id: 1, x: 200 + ((i * 397) % 1600), y: 150 + ((i * 211) % 700), vx: Math.cos(a) * f, vy: Math.sin(a) * f }], ev = novosEventos();
    for (let n = 0; n < 6000 && !parado(bs); n++) passo(bs, ev);
    casos.push(...ev.locais);
  }
  assert.ok(casos.length > 80, String(casos.length));
  for (const b of casos) for (const foto of [true, false]) {
    const c = buracoDe(b, foto), q = cair(b, c); let antes = Infinity, fundo = -1;
    assert.ok(q.dura > 250 && q.dura < 1000, `durou ${q.dura}`); assert.deepEqual(q, cair(b, c));
    for (const p of q.quadros) { const d = Math.hypot(p.x - c.x, p.y - c.y); assert.ok(d <= Math.max(antes, c.r) + 1e-6, `voltou: ${d}`); assert.ok(p.z >= fundo); antes = d; fundo = p.z; }
    assert.ok(q.batidas.every((x) => x.t <= q.dura + 10));
  }
  const de = (v) => cair({ x: 50, y: 50, vx: -v, vy: -v }, buracoDe({ x: 50, y: 50 }, true)).batidas;
  assert.ok(de(1500).length > de(40).length); assert.ok(de(1500)[0].v > de(40)[0].v * 2);
});

test('mira: devagar é ajuste fino, rápido acompanha o dedo, sem degraus', () => {
  assert.equal(ganhoDaMira(20, 400), FINA); assert.equal(ganhoDaMira(2000, 400), 1); assert.ok(ganhoDaMira(20, 60) < FINA / 2);
  for (let v = 0, antes = 0; v < 1200; v += 5) { const g = ganhoDaMira(v, 400); assert.ok(g >= antes && (!v || g - antes < 0.02)); antes = g; }
  assert.ok(Math.abs(voltaCurta(Math.PI - 0.1 - (-Math.PI + 0.1)) + 0.2) < 1e-9);
});
