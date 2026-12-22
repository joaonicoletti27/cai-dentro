import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarServidor } from '../src/servidor.js';
import { criarGoogle } from '../src/google.js';
import { criarCorreio } from '../src/correio.js';
import { nivelDe } from '../src/config.js';

const pasta = () => join(mkdtempSync(join(tmpdir(), 'caidentro-')), 't.db');
async function abrir({ limites = false, arquivo = ':memory:', google } = {}) {
  const cartas = [], relogio = { t: Date.now() }, agora = () => relogio.t;
  const correio = { modo: 'real', enviar: async (c) => { cartas.push(c); } };
  const { servidor, banco } = criarServidor({ arquivo, correio, limites, agora, ...(google && { google: google(agora) }) });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const post = async (rota, d = {}, token, extra = {}) => { const r = await fetch(`${base}/api/${rota}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }), ...extra }, body: d instanceof Uint8Array ? d : JSON.stringify(d) }); return { status: r.status, cookie: r.headers.get('set-cookie'), ...(await r.json()) }; };
  const ver = async (rota, token) => { const r = await fetch(`${base}/api/${rota}`, { headers: { authorization: 'Bearer ' + token } }); return { status: r.status, ...(await r.json()) }; };
  const codigo = (para) => cartas.filter((c) => c.para === para && /^\d{6}/.test(c.assunto)).at(-1).assunto.slice(0, 6);
  return { base, banco, post, ver, cartas, codigo, relogio, fim: () => new Promise((ok) => { servidor.close(ok); servidor.closeAllConnections(); }) };
}
const com = (op, f) => async () => { const s = await abrir(op); try { await f(s); } finally { await s.fim(); } };
const ANA = { nome: 'Ana', email: 'Ana@Exemplo.com ', senha: 'cavalo-azul-9' };

test('conta: criar, confirmar e-mail, entrar em dois aparelhos e sair', com({}, async (s) => {
  const { token } = await s.post('criar-conta', ANA);
  let p = await s.ver('perfil', token);
  assert.equal(p.email, 'ana@exemplo.com'); assert.equal(p.verificado, false); assert.equal(p.saldo, 500000);
  const texto = JSON.stringify(s.banco.db.prepare('SELECT * FROM contas').all()) + JSON.stringify(s.banco.db.prepare('SELECT * FROM sessoes').all());
  assert.ok(!texto.includes(ANA.senha) && !texto.includes(token), 'senha ou token em texto puro'); assert.ok(!JSON.stringify(p).includes('scrypt'));
  assert.equal((await s.post('confirmar-email', { codigo: 'abc' }, token)).status, 400);
  await s.post('confirmar-email', { codigo: s.codigo('ana@exemplo.com') }, token);
  assert.equal((await s.ver('perfil', token)).verificado, true);
  const outro = (await s.post('login', { email: 'ANA@exemplo.com', senha: ANA.senha })).token;
  assert.equal((await s.ver('perfil', token)).aparelhos, 2);
  await s.post('sair', {}, outro);
  assert.equal((await s.ver('perfil', outro)).status, 401); assert.equal((await s.ver('perfil', token)).status, 200);
  const errada = await s.post('login', { email: 'ana@exemplo.com', senha: 'errada-errada' }), fantasma = await s.post('login', { email: 'nao@existe.com', senha: 'errada-errada' });
  assert.deepEqual(errada, fantasma);
}));
test('dados ruins, senha fraca e nick repetido são recusados', com({}, async (s) => {
  await s.post('criar-conta', ANA);
  const erro = async (d) => { const r = await s.post('criar-conta', { nome: 'Beto', email: 'b@b.com', senha: 'cavalo-azul-9', ...d }); assert.equal(r.status, 400, JSON.stringify(d)); return r.erro; };
  assert.match(await erro({ nome: 'á n a' }), /dono/); assert.match(await erro({ email: 'ana@exemplo.com' }), /já tem conta/); assert.match(await erro({ nome: 'Admin' }), /reservado/);
  for (const nome of ['x', 'x'.repeat(17), '<b>oi</b>', 'Аna', '\u202Eabc', null]) await erro({ nome });
  for (const email of ['x', 'a@b', 'a b@c.com', 'a@b.com\nBcc: x@y.com', null]) await erro({ email });
  for (const senha of ['curta', 'senha123', 'aaaaaaaaaa', 'x'.repeat(129), null]) await erro({ senha });
}));
test('tentar adivinhar senha trava, e a espera libera', com({ limites: true }, async (s) => {
  await s.post('criar-conta', ANA);
  for (let i = 0; i < 5; i++) assert.equal((await s.post('login', { email: 'ana@exemplo.com', senha: 'chute-numero-' + i })).status, 400);
  assert.equal((await s.post('login', { email: 'ana@exemplo.com', senha: ANA.senha })).status, 429);
  s.relogio.t += 16 * 60000;
  assert.ok((await s.post('login', { email: 'ana@exemplo.com', senha: ANA.senha })).token);
}));
test('recuperar senha: resposta igual para todos, código limitado, entradas antigas caem', com({}, async (s) => {
  const { token } = await s.post('criar-conta', ANA), email = 'ana@exemplo.com', senha = 'nova-senha-boa';
  assert.deepEqual(await s.post('esqueci', { email }), await s.post('esqueci', { email: 'nao@existe.com' }));
  assert.ok(!s.cartas.some((c) => c.para === 'nao@existe.com'));
  const certo = s.codigo(email), errado = certo === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await s.post('redefinir', { email, codigo: errado, senha })).status, 400);
  assert.equal((await s.post('redefinir', { email, codigo: certo, senha })).status, 400, 'código continua valendo depois de 5 erros');
  await s.post('esqueci', { email }); s.relogio.t += 16 * 60000;
  assert.equal((await s.post('redefinir', { email, codigo: s.codigo(email), senha })).status, 400, 'código vencido valeu');
  await s.post('esqueci', { email });
  const c = s.codigo(email), r = await s.post('redefinir', { email, codigo: c, senha });
  assert.ok(r.token); assert.equal((await s.ver('perfil', token)).status, 401);
  assert.equal((await s.post('redefinir', { email, codigo: c, senha })).status, 400, 'código usado duas vezes');
  assert.equal((await s.post('login', { email, senha: ANA.senha })).status, 400); assert.ok((await s.post('login', { email, senha })).token);
  assert.ok(s.cartas.some((x) => x.assunto === 'Mudança na sua conta'));
}));
test('trocar senha e e-mail exige a senha atual, avisa e derruba os outros aparelhos', com({}, async (s) => {
  const { token } = await s.post('criar-conta', ANA), outro = (await s.post('login', ANA)).token;
  assert.equal((await s.post('senha', { senha: 'outra-senha-boa' }, token)).status, 403);
  assert.equal((await s.post('email', { atual: 'errada-errada', email: 'nova@exemplo.com' }, token)).status, 403);
  assert.equal((await s.post('email', { atual: ANA.senha, email: 'nova@exemplo.com' }, token)).status, 200);
  assert.equal((await s.ver('perfil', token)).email, 'ana@exemplo.com', 'mudou antes de confirmar');
  // Um código de confirmação do endereço antigo não serve para a troca.
  assert.equal((await s.post('confirmar-email', { troca: true, codigo: s.codigo('ana@exemplo.com') }, token)).status, 400);
  assert.equal((await s.post('confirmar-email', { troca: true, codigo: s.codigo('nova@exemplo.com') }, token)).status, 200);
  assert.equal((await s.ver('perfil', token)).email, 'nova@exemplo.com'); assert.equal((await s.ver('perfil', outro)).status, 401);
  assert.ok(s.cartas.some((c) => c.para === 'ana@exemplo.com' && /e-mail da sua conta foi trocado/.test(c.texto)));
  assert.equal((await s.post('senha', { atual: ANA.senha, senha: 'outra-senha-boa' }, token)).status, 200);
  assert.ok((await s.post('login', { email: 'nova@exemplo.com', senha: 'outra-senha-boa' })).token);
}));
test('conta antiga só com apelido continua valendo, com nick sem repetição, e pode ser protegida', async () => {
  const arquivo = pasta(), { createHash } = await import('node:crypto'), t = 'a'.repeat(64), db = new DatabaseSync(arquivo);
  db.exec("CREATE TABLE contas (id TEXT PRIMARY KEY, nome TEXT NOT NULL, sessao TEXT UNIQUE, saldo INTEGER NOT NULL DEFAULT 0 CHECK (saldo >= 0 OR id = 'emissao'))");
  db.prepare("INSERT INTO contas VALUES ('1','Nico',?,777),('2','nico',NULL,5)").run(createHash('sha256').update(t).digest('hex')); db.close();
  const s = await abrir({ arquivo });
  try {
    const p = await s.ver('perfil', t); assert.equal(p.nome, 'Nico'); assert.equal(p.saldo, 777); assert.equal(s.banco.db.prepare("SELECT nome FROM contas WHERE id = '2'").get().nome, 'nico2');
    s.relogio.t += 90 * 86400000; assert.equal((await s.ver('perfil', t)).status, 200, 'conta sem e-mail não pode vencer');
    assert.equal((await s.post('sair', {}, t)).status, 400, 'sair perderia a conta');
    assert.equal((await s.post('proteger', { email: 'nico@exemplo.com', senha: 'cavalo-azul-9' }, t)).status, 200);
    const novo = (await s.post('login', { email: 'nico@exemplo.com', senha: 'cavalo-azul-9' })).token;
    assert.equal((await s.ver('perfil', novo)).saldo, 777);
    s.relogio.t += 61 * 86400000; assert.equal((await s.ver('perfil', novo)).status, 401, 'sessão parada venceu');
  } finally { await s.fim(); }
});

const bloco = (m, d) => Buffer.concat([Buffer.from([0xff, m, (d.length + 2) >> 8, (d.length + 2) & 255]), d]);
const jpeg = (lado = 256) => Buffer.concat([Buffer.from([0xff, 0xd8]), bloco(0xe1, Buffer.from('Exif GPS -23.55 casa')), bloco(0xc0, Buffer.from([8, lado >> 8, lado & 255, lado >> 8, lado & 255, 1, 1, 0x11, 0])), bloco(0xda, Buffer.from([1, 1, 0, 0, 63, 0])), Buffer.alloc(100, 7), Buffer.from([0xff, 0xd9])]);
test('foto: só JPEG pequeno, sem dados escondidos; três denúncias tiram do ar', com({}, async (s) => {
  const novo = (nome) => s.banco.criarJogador(nome).token, a = novo('Ana'), foto = { 'content-type': 'image/jpeg' };
  assert.equal((await s.post('foto', jpeg(), undefined, foto)).status, 401);
  for (const ruim of [Buffer.from('<svg onload=alert(1)>'.repeat(10)), jpeg(4000), Buffer.concat([jpeg().subarray(0, 40), Buffer.from('<script>')]), Buffer.alloc(0)]) assert.equal((await s.post('foto', ruim, a, foto)).status, 400);
  assert.equal((await s.post('foto', jpeg(), a, { 'content-type': 'image/svg+xml' })).status, 415);
  assert.equal((await s.post('foto', Buffer.alloc(200000), a, foto).catch(() => ({ status: 413 }))).status, 413);
  assert.equal((await s.post('foto', jpeg(), a, foto)).status, 200);
  const id = (await s.ver('perfil', a)).foto, r = await fetch(`${s.base}/foto/${id}`), b = Buffer.from(await r.arrayBuffer());
  assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.ok(!b.includes('GPS'));
  assert.equal((await s.post('denunciar', { nick: 'Ana', motivo: 'foto' }, a)).status, 400, 'denunciou a si mesmo');
  const [x, y, z] = ['Beto', 'Caio', 'Duda'].map(novo), d = (t) => s.post('denunciar', { nick: 'ana', motivo: 'foto' }, t);
  await d(x); await d(x); await d(x); assert.equal((await s.ver('perfil', a)).foto, id, 'uma pessoa sozinha derrubou a foto');
  await d(y); await d(z); assert.equal((await s.ver('perfil', a)).foto.slice(0, 3), 'av-'); assert.equal((await fetch(`${s.base}/foto/${id}`)).status, 404);
  assert.equal(s.banco.db.prepare('SELECT COUNT(*) AS n FROM fotos').get().n, 1, 'a prova da denúncia sumiu');
}));
test('perfil público não mostra dados privados; nick muda para todos', com({}, async (s) => {
  const { token } = await s.post('criar-conta', ANA), b = s.banco.criarJogador('Beto').token, { id: ib } = s.banco.porToken(b), { id: ia } = s.banco.porToken(token);
  const m = s.banco.abrir('paulista', 25, ia); s.banco.completar(m, ib); s.banco.pagar(m, ia);
  const p = await s.ver('jogador?nick=ana', b);
  assert.equal(p.vitorias, 1); assert.equal(p.xp, 5);
  for (const k of ['email', 'saldo', 'historico', 'id', 'google', 'atividade']) assert.ok(!(k in p), k);
  assert.equal((await s.ver('jogador?nick=casa', b)).status, 404);
  assert.deepEqual((await s.ver('perfil', b)).historico.lista.map((l) => [l.adversario, l.venceu, l.fichas, l.xp]), [['Ana', false, -28, 1]]);
  assert.equal((await s.ver('perfil', token)).historico.lista[0].fichas, 22);
  assert.equal((await s.post('nick', { nome: 'BETO' }, token)).status, 400);
  await s.post('nick', { nome: 'Aninha' }, token); assert.equal((await s.ver('perfil', b)).historico.lista[0].adversario, 'Aninha');
  assert.deepEqual([0, 49, 50, 149, 150].map((x) => nivelDe(x).n), [1, 1, 2, 2, 3]); assert.deepEqual(nivelDe(60), { n: 2, de: 50, ate: 150 });
}));

// Um Google de mentira: devolve a pessoa combinada, com o nonce que o site mandou.
function falso() {
  const g = { pessoa: null, muda: {}, url: null };
  g.criar = (agora) => criarGoogle({ id: 'meu-id', segredo: 'x', site: 'http://localhost:3000', agora, buscar: async () => ({ ok: true, json: async () => ({ id_token: 'x.' + Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'meu-id', exp: agora() / 1000 + 600, nonce: g.url.searchParams.get('nonce'), email_verified: true, ...g.pessoa, ...g.muda })).toString('base64url') + '.x' }) }) });
  g.ir = async (s, d, token, trocarCookie) => {
    const c = await s.post('google-comecar', d, token); if (!c.url) return c;
    g.url = new URL(c.url); const cookie = c.cookie.split(';')[0];
    const v = await fetch(`${s.base}/api/google/volta?code=abc&state=${g.url.searchParams.get('state')}`, { redirect: 'manual', headers: { cookie: trocarCookie ?? cookie } });
    g.local = v.headers.get('location');
    return s.post('google-terminar', { codigo: g.local.split('google=')[1] }, undefined, { cookie });
  };
  return g;
}
test('Google: cria conta, entra na mesma, recusa volta trocada e respostas adulteradas', async () => {
  const g = falso(); await com({ google: g.criar }, async (s) => {
    g.pessoa = { sub: '1', email: 'Rui@gmail.com', given_name: 'Rui' };
    const a = await g.ir(s, { para: 'entrar' }); assert.ok(a.token); assert.ok(!g.local.includes(a.token));
    const p = await s.ver('perfil', a.token); assert.equal(p.nome, 'Rui'); assert.equal(p.verificado, true); assert.equal(p.temSenha, false);
    const b = await g.ir(s, { para: 'entrar' }); assert.equal(s.banco.porToken(b.token).id, s.banco.porToken(a.token).id);
    assert.equal((await g.ir(s, { para: 'entrar' }, undefined, 'cd_g=' + 'x'.repeat(43))).token, undefined, 'outro navegador entrou');
    for (const muda of [{ aud: 'outro' }, { iss: 'https://mal.com' }, { exp: 1 }, { nonce: 'x' }, { sub: '' }]) { g.muda = muda; assert.equal((await g.ir(s, { para: 'entrar' })).token, undefined, JSON.stringify(muda)); }
    g.muda = {};
    // Sem senha, trocar algo importante pede confirmação no Google.
    assert.equal((await s.post('senha', { senha: 'cavalo-azul-9' }, a.token)).status, 403);
    g.pessoa = { sub: '2', email: 'x@gmail.com' }; assert.ok((await g.ir(s, { para: 'confirmar' }, a.token)).erro);
    g.pessoa = { sub: '1', email: 'rui@gmail.com' }; assert.equal((await g.ir(s, { para: 'confirmar' }, a.token)).erro, undefined);
    assert.equal((await s.post('senha', { senha: 'cavalo-azul-9' }, a.token)).status, 200);
  })();
});
test('Google: quem cadastrou o e-mail de outra pessoa antes perde o acesso quando o dono entra', async () => {
  const g = falso(); await com({ google: g.criar }, async (s) => {
    const invasor = (await s.post('criar-conta', { nome: 'Invasor', email: 'rui@gmail.com', senha: 'cavalo-azul-9' })).token;
    g.pessoa = { sub: '1', email: 'rui@gmail.com', given_name: 'Rui' };
    const dono = await g.ir(s, { para: 'entrar' });
    assert.ok(dono.token); assert.equal((await s.ver('perfil', invasor)).status, 401); assert.equal((await s.post('login', { email: 'rui@gmail.com', senha: 'cavalo-azul-9' })).status, 400);
    const { token } = await s.post('criar-conta', ANA); g.pessoa = { sub: '9', email: 'ana2@gmail.com' };
    assert.equal((await g.ir(s, { para: 'ligar' }, token)).status, 403, 'ligou sem a senha');
    assert.equal((await g.ir(s, { para: 'ligar', atual: ANA.senha }, token)).erro, undefined); assert.equal((await s.ver('perfil', token)).google, true);
  })();
});
test('e-mail pela Brevo vai com a chave no cabeçalho e o texto protegido', async () => {
  let pedido; const c = criarCorreio({ chave: 'k', remetente: 'oi@cai.com', buscar: async (url, o) => { pedido = { url, ...o }; return { ok: true }; } });
  await c.enviar({ para: 'a@b.com', assunto: 'Oi', texto: '<b>x</b>' });
  assert.equal(pedido.headers['api-key'], 'k'); assert.ok(JSON.parse(pedido.body).htmlContent.includes('&lt;b&gt;'));
  assert.equal(criarCorreio().modo, 'desligado');
});
