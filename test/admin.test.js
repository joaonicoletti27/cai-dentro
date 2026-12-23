import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarServidor } from '../src/servidor.js';
import { novoCodigo, PARADO } from '../src/admin.js';
import { DIA_MS, SALDO_INICIAL, XP_SALAS } from '../src/config.js';
import { CAPAS } from '../src/torneios.js';

const SENHA = 'mesa-verde-7391', correio = () => { const cartas = []; return { cartas, modo: 'teste', enviar: async (c) => { cartas.push(c); } }; };
async function site(extra = {}) {
  const r = { t: Date.now() }, s = criarServidor({ arquivo: ':memory:', limites: false, agora: () => r.t, correio: correio(), tempos: { aviso: 1, torneios: 1e6 }, ...extra });
  await new Promise((ok) => s.servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${s.servidor.address().port}/api/`;
  const falar = async (token, metodo, rota, d) => { const q = await fetch(base + rota, { method: metodo, headers: { ...(token && { authorization: 'Bearer ' + token }), ...(d && { 'content-type': 'application/json' }) }, ...(d && { body: JSON.stringify(d) }) }); return { status: q.status, ...(await q.json()) }; };
  const conta = async (nome) => {
    const { token } = await falar(null, 'POST', 'criar-conta', { nome, email: nome.toLowerCase() + '@teste.com', senha: SENHA }), id = s.banco.porToken(token).id, p = { id, nome, token };
    p.get = (rota) => falar(token, 'GET', rota); p.post = (rota, d = {}) => falar(token, 'POST', rota, d);
    p.ligar = async () => { const e = await fetch(base + 'eventos', { headers: { authorization: 'Bearer ' + token } }); (async () => { let x = ''; try { for await (const c of e.body.pipeThrough(new TextDecoderStream())) { const m = (x + c).split('\n\n'); x = m.pop(); for (const y of m) { const [, tipo, d] = /^(?:event: (\w+)\n)?data: (.*)$/.exec(y) ?? []; if (d) p[tipo ?? 'estado'] = JSON.parse(d); } } } catch { /* caiu */ } p.caiu = true; })(); };
    return p;
  };
  const dono = async () => { const p = await conta('Chefe'); s.admin.codigo = novoCodigo(); assert.equal((await p.post('admin/assumir', { codigo: s.admin.codigo, atual: SENHA })).status, 200); return p; };
  return { r, ...s, base, falar, conta, dono, soma: () => s.banco.db.prepare('SELECT SUM(saldo) AS s FROM contas').get().s, fim: () => new Promise((ok) => { s.servidor.close(ok); s.servidor.closeAllConnections(); }) };
}
const ate = async (f) => { for (let i = 0; !f(); i++) { assert.ok(i < 600, String(f)); await new Promise((ok) => setTimeout(ok, 5)); } };
const MOTIVO = 'motivo de teste';

test('só quem tem o código vira dono, uma vez, e os outros nem veem que o painel existe', async () => {
  const s = await site();
  try {
    const a = await s.conta('Ana'), b = await s.conta('Beto'), solto = s.banco.criarJogador('Solto');
    s.admin.codigo = novoCodigo(); const codigo = s.admin.codigo; assert.match(codigo, /^[A-Z2-9]{12}$/);
    assert.equal((await s.falar(solto.token, 'POST', 'admin/assumir', { codigo })).status, 400);
    assert.match((await a.post('admin/assumir', { codigo: 'errado', atual: SENHA })).erro, /Código do dono errado/);
    assert.equal((await a.post('admin/assumir', { codigo, atual: 'senha-errada' })).status, 403);
    assert.equal((await a.post('admin/assumir', { codigo: codigo.toLowerCase().match(/.{4}/g).join('-'), atual: SENHA })).status, 200);
    assert.equal((await b.post('admin/assumir', { codigo, atual: SENHA })).status, 404);
    s.admin.codigo = codigo; assert.equal((await b.post('admin/assumir', { codigo, atual: SENHA })).status, 404);
    for (const rota of ['estado', 'painel', 'jogadores', 'registro', 'nada']) { assert.equal((await b.get('admin/' + rota)).status, 404); assert.equal((await s.falar(null, 'GET', 'admin/' + rota)).status, 401); }
    assert.equal((await b.post('admin/abrir', { atual: SENHA })).status, 404); assert.equal((await b.post('admin/ajustar', { id: b.id, valor: 100, motivo: MOTIVO })).status, 404);
    assert.equal(s.banco.saldo(b.id), SALDO_INICIAL);
    await a.ligar(); await b.ligar(); await ate(() => a.estado && b.estado); assert.equal(a.estado.eu.dono, true); assert.ok(!('dono' in b.estado.eu));
  } finally { await s.fim(); }
});

test('o painel pede a senha de novo, fecha parado e vale só na sessão que confirmou', async () => {
  const s = await site();
  try {
    const a = await s.dono(); assert.equal((await a.get('admin/painel')).status, 200);
    const { token } = await s.falar(null, 'POST', 'login', { email: 'chefe@teste.com', senha: SENHA });
    assert.equal((await s.falar(token, 'GET', 'admin/painel')).status, 423); assert.equal((await s.falar(token, 'POST', 'admin/ajustar', { id: a.id, valor: 100, motivo: MOTIVO })).status, 423);
    // Atualizar o painel sozinho não conta como uso.
    s.r.t += PARADO - 1000; assert.equal((await a.get('admin/painel')).status, 200); s.r.t += 2000; assert.equal((await a.get('admin/painel')).status, 423);
    assert.equal((await a.post('admin/abrir', { atual: 'errada-mesmo' })).status, 403); assert.equal((await a.post('admin/abrir', { atual: SENHA })).status, 200);
    const l = (await a.get('admin/registro')).lista.map((x) => x.texto); assert.match(l[0], /Painel aberto/); assert.match(l[1], /Senha errada/);
    await a.post('admin/fechar'); assert.equal((await a.get('admin/painel')).status, 423);
  } finally { await s.fim(); }
});

test('com o envio de e-mails ligado, abrir o painel pede também um código', async () => {
  const c = correio(); c.modo = 'real'; const s = await site({ correio: c });
  try {
    const a = await s.dono(); await a.post('admin/fechar');
    assert.match((await a.post('admin/abrir', { atual: SENHA })).erro, /Confirme seu e-mail/);
    s.banco.db.prepare('UPDATE contas SET verificado = 1').run();
    assert.equal((await a.post('admin/abrir', { atual: SENHA })).codigo, true); assert.equal((await a.get('admin/painel')).status, 423);
    assert.equal((await a.post('admin/abrir', { atual: SENHA, codigo: '000000x' })).status, 400);
    assert.equal((await a.post('admin/abrir', { atual: SENHA, codigo: c.cartas.at(-1).assunto.slice(0, 6) })).ok, true); assert.equal((await a.get('admin/painel')).status, 200);
  } finally { await s.fim(); }
});

test('ajustar fichas pede motivo, fecha a conta e aparece para o jogador e no registro', async () => {
  const s = await site();
  try {
    const a = await s.dono(), b = await s.conta('Beto');
    for (const d of [{ valor: 1000 }, { valor: 1000, motivo: 'oi' }, { valor: 0, motivo: MOTIVO }, { valor: 1.5, motivo: MOTIVO }, { valor: '10', motivo: MOTIVO }, { valor: 1e12, motivo: MOTIVO }, { valor: -SALDO_INICIAL - 1, motivo: MOTIVO }]) assert.equal((await a.post('admin/ajustar', { id: b.id, ...d })).status, 400);
    for (const id of ['casa', 'emissao', 'reserva', null, 'x']) assert.equal((await a.post('admin/ajustar', { id, valor: 100, motivo: MOTIVO })).status, 404);
    await a.post('admin/ajustar', { id: b.id, valor: 12550, motivo: 'Prêmio do sorteio.' }); await a.post('admin/ajustar', { id: b.id, valor: -50, motivo: MOTIVO });
    assert.equal(s.banco.saldo(b.id), SALDO_INICIAL + 12500); assert.equal(s.soma(), 0);
    assert.match((await b.get('perfil')).atividade[1].texto, /\+125,50 fichas pela casa: Prêmio do sorteio$/);
    const j = await a.get('admin/jogador?id=' + b.id); assert.equal(j.movimentos[0].valor, -50); assert.match(j.registro[1].texto, /Deu 125,50 fichas para Beto/); assert.ok(!JSON.stringify(j).includes('senha'));
    assert.equal((await a.get('admin/jogadores?q=beto@tes')).lista[0].nome, 'Beto'); assert.equal((await a.get('admin/jogadores?q=%25')).lista.length, 0);
    const p = await a.get('admin/painel'); assert.equal(p.jogadores.n, 2); assert.equal(p.periodos.hoje.novas, SALDO_INICIAL * 2 + 12500);
  } finally { await s.fim(); }
});

test('suspender tira do site na hora, dá a vitória ao adversário e devolve inscrições; depois do prazo volta', async () => {
  const s = await site();
  try {
    const a = await s.dono(), b = await s.conta('Beto'), c = await s.conta('Caio'); await b.ligar(); await c.ligar();
    await b.post('mesa', { modo: 'paulista', entrada: 1000 }); await c.post('mesa', { modo: 'paulista', entrada: 1000 }); await ate(() => b.estado?.jogo && c.estado?.jogo);
    const pago = (await s.falar(null, 'GET', 'torneios')).lista.find((t) => t.custo); assert.equal((await b.post('inscrever', { id: pago.id })).status, 200);
    assert.equal((await a.get('admin/painel')).partidas.length, 1);
    assert.equal((await a.post('admin/suspender', { id: a.id, dias: 1, motivo: MOTIVO })).status, 400); assert.equal((await a.post('admin/suspender', { id: b.id, dias: 2, motivo: MOTIVO })).status, 400);
    assert.equal((await a.post('admin/suspender', { id: b.id, dias: 3, motivo: 'Xingou no chat' })).status, 200);
    await ate(() => b.caiu && c.estado.jogo.fase === 'fim'); assert.equal(c.estado.jogo.vencedor, 'eu');
    assert.equal(s.banco.saldo(b.id), SALDO_INICIAL - 1100); assert.equal(s.banco.saldo('reserva'), 0); assert.equal(s.soma(), 0);
    const x = await b.get('perfil'); assert.equal(x.status, 451); assert.match(x.erro, /suspensa até .* Motivo: Xingou no chat\./); assert.equal((await b.post('treino', { modo: 'bola8' })).status, 451);
    assert.equal((await a.get('admin/jogadores?q=!suspensos')).lista.length, 1);
    s.r.t += 3 * DIA_MS + 1; assert.equal((await b.get('perfil')).status, 200);
    await a.post('admin/abrir', { atual: SENHA }); assert.equal((await a.post('admin/reativar', { id: b.id, motivo: MOTIVO })).status, 400);
    await a.post('admin/suspender', { id: b.id, dias: 0, motivo: MOTIVO }); s.r.t += 50 * DIA_MS; assert.match((await b.get('perfil')).erro, /sem prazo/);
    await a.post('admin/abrir', { atual: SENHA }); await a.post('admin/reativar', { id: b.id, motivo: MOTIVO }); assert.equal((await b.get('perfil')).status, 200);
  } finally { await s.fim(); }
});

test('torneios: criar, editar, programar todo dia e cancelar no meio de uma partida', async () => {
  const s = await site({ tempos: { aviso: 1, torneios: 5 } });
  try {
    const a = await s.dono(), gente = []; for (const n of ['Beto', 'Caio', 'Duda', 'Edu']) { const p = await s.conta(n); await p.ligar(); gente.push(p); }
    const br = (ms) => { const t = new Date(ms - 3 * 3600000).toISOString(); return { dia: t.slice(0, 10), hora: t.slice(11, 16) }; }, em = br(s.r.t + 3600000), novo = { nome: 'Taça do Bairro', modo: 'bola8', vagas: 4, entrada: 1000, p1: 0, p2: 0, ...em };
    for (const d of [{ nome: 'x' }, { modo: 'xadrez' }, { modo: '__proto__' }, { vagas: 5 }, { entrada: -1 }, { entrada: 1 }, { hora: '25:00' }, br(s.r.t), br(s.r.t + 40 * DIA_MS), { entrada: 0, p1: 100, p2: 200 }]) assert.equal((await a.post('admin/torneio-criar', { ...novo, ...d })).status, 400, JSON.stringify(d));
    assert.equal((await a.post('admin/torneio-criar', novo)).status, 200);
    const achar = async (nome) => (await s.falar(null, 'GET', 'torneios')).lista.find((t) => t.nome === nome && t.situacao !== 'cancelado'), t = await achar('Taça do Bairro'); assert.equal(t.custo, 1100);
    assert.equal((await a.post('admin/torneio-editar', { ...novo, id: t.id, entrada: 2000 })).status, 200);
    for (const p of gente) assert.equal((await p.post('inscrever', { id: t.id })).status, 200);
    assert.match((await a.post('admin/torneio-editar', { ...novo, id: t.id, entrada: 500 })).erro, /gente inscrita/); assert.equal((await a.post('admin/torneio-editar', { ...novo, id: t.id, entrada: 2000, vagas: 8, nome: 'Copa do Bairro' })).status, 200);
    s.r.t = t.inicio + 1; await ate(() => gente.every((p) => p.torneio?.chamada)); for (const p of gente) await p.post('entrar-torneio', { id: t.id }); await ate(() => gente.every((p) => p.estado.jogo));
    await a.post('admin/abrir', { atual: SENHA }); assert.equal((await a.post('admin/torneio-cancelar', { id: t.id })).status, 400);
    assert.equal((await a.post('admin/torneio-cancelar', { id: t.id, motivo: 'Faltou luz no bairro.' })).status, 200); await ate(() => gente.every((p) => !p.estado.jogo && /Faltou luz no bairro\. Sua/.test(p.torneio.aviso)));
    for (const p of gente) { assert.equal(s.banco.saldo(p.id), SALDO_INICIAL); assert.equal((await p.post('treino', { modo: 'bola8' })).status, 200); }
    assert.equal((await a.post('admin/torneio-cancelar', { id: t.id, motivo: MOTIVO })).status, 400);
    // Todo dia: a mudança já vale para o próximo que está vazio, e desligar tira da lista.
    const m = (await a.get('admin/torneios')).agenda.find((x) => x.nome === 'Rei da Mesa');
    assert.equal((await a.post('admin/agenda-salvar', { ...m, nome: 'Rei do Bairro', entrada: 0, p1: 7000, p2: 100 })).status, 200); assert.deepEqual((await achar('Rei do Bairro')).premios.agora, [7000, 100]); assert.ok(!(await achar('Rei da Mesa')));
    await a.post('admin/agenda-salvar', { ...m, ativo: false }); assert.ok(!(await achar('Rei da Mesa'))); assert.ok(!(await achar('Rei do Bairro')));
    assert.equal((await a.post('admin/agenda-salvar', { ...m, chave: 'nada' })).status, 400); assert.equal((await a.post('admin/agenda-salvar', { ...m, chave: null, nome: 'Diário Novo', ativo: true })).status, 200); assert.ok(await achar('Diário Novo'));
    assert.equal(s.soma(), 0);
  } finally { await s.fim(); }
});

test('loja: criar item, mudar preço e tirar da venda sem tirar de quem comprou', async () => {
  const s = await site();
  try {
    const a = await s.dono(), b = await s.conta('Beto'), novo = { tipo: 'taco', nome: 'Pau-Brasil', texto: 'Madeira vermelha.', preco: 20000, visual: { madeira: '#a03020', cabo: '#301008', detalhe: '#F0D080', ponta: '#203040', desenho: 'completo', extra: '<svg>' } };
    for (const d of [{ tipo: 'constructor' }, { nome: 'Premium' }, { preco: 0 }, { preco: 1.5 }, { visual: null }, { visual: { ...novo.visual, cabo: 'red;}' } }, { visual: { ...novo.visual, desenho: 'x' } }, { tipo: 'mesa', visual: { pano: '#d8141c', madeira: '#301008' } }]) assert.equal((await a.post('admin/item-criar', { ...novo, ...d })).status, 400, JSON.stringify(d));
    assert.equal((await a.post('admin/item-criar', novo)).status, 200);
    const loja = async () => (await s.falar(null, 'GET', 'publico')).loja.itens, i = (await loja()).find((x) => x.nome === 'Pau-Brasil'); assert.ok(!('extra' in i.visual)); assert.equal((await loja()).length, 19);
    assert.equal((await a.post('admin/item-editar', { id: i.id, nome: i.nome, texto: i.texto, preco: 30000, ativo: true })).status, 200); assert.equal((await b.post('comprar', { item: i.id, preco: 20000 })).status, 400); assert.equal((await b.post('comprar', { item: i.id, preco: 30000 })).status, 200);
    await a.post('admin/item-editar', { id: i.id, nome: i.nome, texto: i.texto, preco: 30000, ativo: false }); assert.match((await a.post('comprar', { item: i.id, preco: 30000 })).erro, /não está mais à venda/);
    assert.equal((await b.post('usar', { item: 'taco-casa' })).status, 200); assert.equal((await b.post('usar', { item: i.id })).status, 200);
    assert.equal((await a.post('admin/item-editar', { id: 'taco-casa', nome: 'Taco', texto: 'Taco da casa', preco: 100, ativo: true })).status, 400); assert.equal((await a.get('admin/loja')).itens.find((x) => x.id === i.id).vendidos, 1);
  } finally { await s.fim(); }
});

test('ajustes de XP e prêmios valem na partida seguinte e na virada do mês', async () => {
  const s = await site();
  try {
    const a = await s.dono(), b = await s.conta('Beto'), xp = XP_SALAS.map((v) => v * 2), jogar = () => { const id = s.banco.abrir('paulista', 25, a.id); s.banco.completar(id, b.id); return s.banco.pagar(id, a.id)[a.id].xp; };
    assert.equal(jogar(), 5);
    for (const d of [{ xp: [1], premios: [1, 2, 3] }, { xp: xp.with(0, -1), premios: [1, 2, 3] }, { xp, premios: [1, 2, null] }, {}]) assert.equal((await a.post('admin/ajustes-salvar', d)).status, 400);
    assert.equal((await a.post('admin/ajustes-salvar', { xp, premios: [20000, 0, 300] })).status, 200); assert.equal((await s.falar(null, 'GET', 'publico')).mesas[0].xp, 10); assert.deepEqual((await b.get('ranking')).premios, [20000, 0, 300]);
    assert.equal(jogar(), 7); // 70% de 10: segunda partida do dia contra a mesma pessoa
    const antes = s.banco.saldo(a.id); s.r.t += 32 * DIA_MS; s.banco.fecharMeses(); assert.equal(s.banco.saldo(a.id), antes + 20000); assert.equal(s.soma(), 0);
  } finally { await s.fim(); }
});

test('denúncias e duplas suspeitas', async () => {
  const s = await site();
  try {
    const a = await s.dono(), b = await s.conta('Beto'), c = await s.conta('Caio');
    await a.post('denunciar', { nick: 'Beto', motivo: 'nick' }); await c.post('denunciar', { nick: 'Beto', motivo: 'nick' }); await c.post('denunciar', { nick: 'Beto', motivo: 'outro' });
    let d = (await a.get('admin/denuncias')).denuncias; assert.equal(d.length, 2); assert.equal(d[0].vezes, 2); assert.equal(d[0].quem, 'Chefe, Caio');
    assert.equal((await a.post('admin/resolver', { id: d[0].id, procede: true })).status, 200); assert.match(s.banco.db.prepare('SELECT nome FROM contas WHERE id = ?').get(b.id).nome, /^Jogador\d+$/);
    assert.equal((await a.post('admin/resolver', { id: d[0].id, procede: true })).status, 400); await a.post('admin/resolver', { id: d[1].id, procede: false }); assert.equal((await a.get('admin/denuncias')).denuncias.length, 0);
    for (let i = 0; i < 9; i++) { const id = s.banco.abrir('bola8', 25, b.id); s.banco.completar(id, c.id); s.banco.pagar(id, b.id); }
    d = (await a.get('admin/denuncias')).duplas; assert.equal(d.length, 1); assert.ok(d[0].sinais.some((x) => /9 partidas no mesmo dia/.test(x)) && d[0].sinais.some((x) => /^Jogador\d+ ganhou 100%/.test(x)));
  } finally { await s.fim(); }
});

test('o registro não pode ser apagado nem mudado, e o site religa depois de cair no meio de um torneio', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'caidentro-')), arquivo = join(pasta, 'b.db'), s = await site({ arquivo });
  try {
    const a = await s.dono();
    for (const sql of ['DELETE FROM registro', "UPDATE registro SET texto = 'x'"]) assert.throws(() => s.banco.db.exec(sql), /registro não pode/);
    for (const rota of ['registro-apagar', 'registro', 'constructor', '__proto__', 'fazer', 'registrar', 'exigir']) assert.equal((await a.post('admin/' + rota, {})).status, 404);
    // Se a mudança falha no meio, nem ela nem a linha ficam.
    const n = (await a.get('admin/registro')).lista.length; assert.throws(() => s.admin.fazer('x', null, () => { s.banco.mover('emissao', a.id, 100, 'ajuste'); throw new Error('falhou'); })); assert.equal((await a.get('admin/registro')).lista.length, n); assert.equal(s.banco.saldo(a.id), SALDO_INICIAL);
    const t = s.torneios.lista(null).find((x) => x.custo && x.vagas >= 4), ids = [a.id, ...['Beto', 'Caio', 'Duda'].map((x) => s.banco.criarJogador(x).id)]; for (const id of ids) s.torneios.inscrever(id, { id: t.id });
    s.r.t = t.inicio; s.torneios.tique(); assert.equal(s.torneios.t(t.id).situacao, 'andamento');
    await s.fim();
    const s2 = await site({ arquivo }); try { assert.equal(s2.torneios.t(t.id).situacao, 'cancelado'); for (const id of ids) assert.equal(s2.banco.saldo(id), SALDO_INICIAL); assert.equal(s2.admin.dono(), a.id); } finally { await s2.fim(); }
  } finally { rmSync(pasta, { recursive: true, force: true }); }
});

// JPEG mínimo com medida e um comentário escondido
const jpeg = (largo = 1600, alto = 1000) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xfe, 0, 9]), Buffer.from('SEGREDO'), Buffer.from([0xff, 0xc0, 0, 11, 8, alto >> 8, alto & 255, largo >> 8, largo & 255, 1, 1, 0x11, 0]), Buffer.from([0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0]), Buffer.alloc(120, 7), Buffer.from([0xff, 0xd9])]);
test('capas: cada torneio tem a sua, e só o dono troca ou envia', async () => {
  const s = await site();
  try {
    const a = await s.dono(), b = await s.conta('Beto'), manda = async (token, corpo, tipo = 'image/jpeg') => { const q = await fetch(s.base + 'admin/capa', { method: 'POST', headers: { 'content-type': tipo, ...(token && { authorization: 'Bearer ' + token }) }, body: corpo }); return { status: q.status, ...(await q.json()) }; };
    const lista = async () => (await s.falar(null, 'GET', 'torneios')).lista; for (const t of await lista()) assert.equal(t.id.endsWith('-' + t.capa), true, t.id);
    assert.equal((await manda(null, jpeg())).status, 401); assert.equal((await manda(b.token, jpeg())).status, 404);
    for (const ruim of [Buffer.from('<svg onload=alert(1)>'.repeat(10)), jpeg(4000), jpeg(1600, 2000)]) assert.equal((await manda(a.token, ruim)).status, 400);
    assert.equal((await manda(a.token, jpeg(), 'image/svg+xml')).status, 415);
    const { id, status } = await manda(a.token, jpeg()); assert.equal(status, 200); assert.match(id, /^[a-f0-9]{32}$/); assert.deepEqual((await a.get('admin/torneios')).capas, [id]);
    const q = await fetch(s.base.replace('api/', 'capa/') + id), bytes = Buffer.from(await q.arrayBuffer()); assert.equal(q.headers.get('content-type'), 'image/jpeg'); assert.ok(!bytes.includes('SEGREDO')); assert.equal((await fetch(s.base.replace('api/', 'capa/') + 'a'.repeat(32))).status, 404);
    const d = new Date(s.r.t + 3600000 - 3 * 3600000).toISOString(), novo = { nome: 'Taça', modo: 'mineiro', vagas: 4, entrada: 0, p1: 100, p2: 0, dia: d.slice(0, 10), hora: d.slice(11, 16) }, achar = async (n) => (await lista()).find((t) => t.nome === n);
    for (const capa of ['nada', '../segredo', '__proto__', 7, null, 'b'.repeat(32)]) assert.equal((await a.post('admin/torneio-criar', { ...novo, capa })).status, 400, String(capa));
    await a.post('admin/torneio-criar', novo); await a.post('admin/torneio-criar', { ...novo, nome: 'Copa', modo: 'bola9' }); const t = await achar('Taça'); assert.equal(t.capa, 'baralho'); assert.equal((await achar('Copa')).capa, 'bolas');
    await b.post('inscrever', { id: t.id }); assert.equal((await a.post('admin/torneio-editar', { ...novo, id: t.id, capa: id })).status, 200, 'capa muda com gente inscrita'); assert.equal((await achar('Taça')).capa, id);
    const m = (await a.get('admin/torneios')).agenda.find((x) => x.nome === 'Saideira'); await a.post('admin/agenda-salvar', { ...m, capa: 'coruja' }); assert.equal((await achar('Saideira')).capa, 'coruja');
    for (const c of CAPAS) for (const n of ['', '-p']) { const i = await fetch(s.base.replace('api/', '') + `img/torneio-${c}${n}.jpg`); assert.equal(i.status, 200, c + n); await i.arrayBuffer(); }
  } finally { await s.fim(); }
});
test('capas: guarda até 40 e só apaga a mais antiga que ninguém usa; banco antigo ganha capas', async () => {
  const s = await site();
  try {
    const t = s.torneios, primeira = t.guardarCapa(jpeg()); s.banco.db.prepare("UPDATE agenda SET capa = ? WHERE chave = 'rei'").run(primeira); const segunda = t.guardarCapa(jpeg());
    for (let i = 0; i < 39; i++) t.guardarCapa(jpeg()); assert.equal(t.capas().length, 40); assert.ok(t.capa(primeira)); assert.equal(t.capa(segunda), undefined);
    s.banco.db.exec("UPDATE torneios SET capa = NULL; UPDATE agenda SET capa = NULL; UPDATE torneios SET chave = 'avulso', modo = 'bola8' WHERE chave = 'zap'");
    const { Torneios } = await import('../src/torneios.js'); new Torneios({ banco: s.banco, ao: { saldo() {}, mudou() {}, chamar() {}, aviso() {} } });
    for (const x of s.banco.db.prepare('SELECT chave, capa FROM torneios').all()) assert.equal(x.capa, x.chave === 'avulso' ? 'bolas' : x.chave);
  } finally { await s.fim(); }
});
