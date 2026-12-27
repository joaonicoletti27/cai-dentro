import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Banco } from '../src/banco.js';
import { Contas } from '../src/conta.js';
import { AVATARES } from '../src/config.js';
import { AVATARES as NOMES } from '../public/avatar.js';
import { criarServidor } from '../src/servidor.js';

test('cada avatar tem nome e desenho, e conta nova já nasce com um', () => {
  assert.equal(NOMES.length, AVATARES);
  for (let i = 1; i <= AVATARES; i++) assert.ok(existsSync(new URL(`../public/img/av-${i}.webp`, import.meta.url)));
  const b = new Banco(':memory:'), ids = 'ABCDEF'.split('').map((n) => b.criarJogador('Nome' + n).id);
  const fotos = ids.map((id) => b.db.prepare('SELECT foto FROM contas WHERE id = ?').get(id).foto);
  assert.equal(new Set(fotos).size, 6, 'contas seguidas ganham avatares diferentes'); for (const f of fotos) assert.match(f, /^av-[1-6]$/);
  assert.equal(b.db.prepare("SELECT foto FROM contas WHERE id = 'casa'").get().foto, null); b.fechar();
});

test('contas antigas: quem não tem foto ganha um avatar, quem tem foto continua com ela', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'cd-')), arq = join(pasta, 'x.db'), foto = 'a'.repeat(32);
  try {
    let b = new Banco(arq); const [x, y] = ['Ana', 'Beto'].map((n) => b.criarJogador(n).id);
    b.db.exec('ALTER TABLE contas DROP COLUMN avatar; UPDATE contas SET foto = NULL'); b.db.prepare('UPDATE contas SET foto = ? WHERE id = ?').run(foto, y); b.fechar();
    b = new Banco(arq); const le = (id) => b.db.prepare('SELECT foto, avatar FROM contas WHERE id = ?').get(id);
    assert.match(le(x).foto, /^av-[1-6]$/); assert.equal(le(y).foto, foto); assert.ok(le(y).avatar);
    new Contas({ banco: b }).largarFoto(y); assert.equal(le(y).foto, 'av-' + le(y).avatar); b.fechar();
  } finally { rmSync(pasta, { recursive: true, force: true }); }
});

test('pelo site: trocar de avatar, recusar valores ruins e não denunciar um modelo pronto', async () => {
  const { servidor, banco, parar } = criarServidor({ arquivo: ':memory:' }); await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + servidor.address().port, [a, b] = ['Ana', 'Beto'].map((n) => banco.criarJogador(n).token);
  const post = async (rota, dados, tk) => (await fetch(`${base}/api/${rota}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(tk && { authorization: 'Bearer ' + tk }) }, body: JSON.stringify(dados) })).status;
  const foto = async () => (await (await fetch(base + '/api/perfil', { headers: { authorization: 'Bearer ' + a } })).json()).foto;
  try {
    assert.equal(await post('avatar', { avatar: 4 }, a), 200); assert.equal(await foto(), 'av-4');
    for (const ruim of [0, 7, 1.5, '3', null, 'robo']) assert.equal(await post('avatar', { avatar: ruim }, a), 400);
    assert.equal(await post('avatar', { avatar: 1 }), 401); assert.equal(await foto(), 'av-4');
    assert.equal(await post('denunciar', { nick: 'Ana', motivo: 'foto' }, b), 400);
    for (const [n, tipo] of [['av-1.webp', 'image/webp'], ['av-6.webp', 'image/webp'], ['av-robo.svg', 'image/svg+xml']]) { const r = await fetch(`${base}/img/${n}`); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), tipo); }
  } finally { parar?.(); servidor.closeAllConnections(); servidor.close(); }
});
