import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { conferirSenha, guardarSenha, problemaNaSenha } from './senha.js';
import { limparFoto } from './foto.js';
import { chaveNick, eloDe, nivelDe, AVATARES } from './config.js';

export class Erro extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;
const resumo = (t) => createHash('sha256').update(t).digest();
const RESERVADOS = ['casa', 'emissao', 'reserva', 'admin', 'administrador', 'moderador', 'suporte', 'caidentro', 'robo', 'robodoboteco', 'voce', 'google'];

export function validarNick(nome) {
  const n = typeof nome === 'string' ? nome.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  if (n.length < 2 || n.length > 16) throw new Erro('O nick precisa ter de 2 a 16 letras');
  if (!/^[\p{Script=Latin}0-9 ._-]+$/u.test(n) || chaveNick(n).length < 2) throw new Erro('Use letras, números, espaço, ponto, traço ou _ no nick');
  if (RESERVADOS.some((r) => chaveNick(n) === r)) throw new Erro('Esse nick é reservado');
  return n;
}
function validarEmail(email) {
  const e = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (e.length > 254 || !/^[^\s@<>"',;:\\()[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e)) throw new Erro('Confira o e-mail');
  return e;
}
function senhaBoa(senha, ...pessoais) { const p = problemaNaSenha(senha, ...pessoais); if (p) throw new Erro(p); }

export class Contas {
  constructor({ banco, correio, agora = Date.now, limites = true }) { Object.assign(this, { banco, db: banco.db, correio, agora, limites, baldes: new Map() }); }

  // Conta pedidos por assunto. Devolve uma função que perdoa este pedido (usada quando a senha estava certa).
  freio(chave, max, janela) {
    if (!this.limites) return () => {};
    const agora = this.agora(), b = this.baldes.get(chave) ?? { vezes: [], janela };
    b.vezes = b.vezes.filter((t) => t > agora - janela);
    if (b.vezes.length >= max) { const m = Math.ceil((b.vezes[0] + janela - agora) / MIN); throw new Erro(`Muitas tentativas. Tente de novo em ${m} ${m === 1 ? 'minuto' : 'minutos'}.`, 429); }
    b.vezes.push(agora); this.baldes.set(chave, b);
    return () => { const i = b.vezes.indexOf(agora); if (i >= 0) b.vezes.splice(i, 1); };
  }
  faxina() {
    const agora = this.agora();
    for (const [k, b] of this.baldes) if (!b.vezes.some((t) => t > agora - b.janela)) this.baldes.delete(k);
    this.db.prepare('DELETE FROM codigos WHERE vence < ?').run(agora);
  }

  conta(id) { return this.db.prepare('SELECT * FROM contas WHERE id = ?').get(id); }
  porEmail(email) { return this.db.prepare('SELECT * FROM contas WHERE email = ?').get(email); }
  anotar(conta, texto) {
    this.db.prepare('INSERT INTO atividade (conta, texto, quando) VALUES (?,?,?)').run(conta, texto, this.agora());
    this.db.prepare('DELETE FROM atividade WHERE conta = ? AND id NOT IN (SELECT id FROM atividade WHERE conta = ? ORDER BY id DESC LIMIT 30)').run(conta, conta);
  }
  // Avisos não seguram a resposta nem derrubam o pedido se o e-mail falhar.
  mandar(para, assunto, texto) { if (para && this.correio.modo !== 'desligado') this.correio.enviar({ para, assunto, texto }).catch((e) => console.error('E-mail não enviado:', e.message)); }
  avisar(c, texto, email = c.email) {
    this.anotar(c.id, texto);
    this.mandar(email, 'Mudança na sua conta', `Oi, ${c.nome}.\n\n${texto}.\n\nSe foi você, está tudo certo. Se não foi, abra o Cai Dentro, toque em "Esqueci a senha" e crie uma nova agora.`);
  }

  codigo(c, tipo, email, assunto, motivo) {
    if (this.correio.modo === 'desligado') throw new Erro('O envio de e-mails ainda não está ligado neste site');
    this.freio('correio:' + email, 5, HORA);
    const codigo = String(randomInt(1000000)).padStart(6, '0');
    this.db.prepare('INSERT OR REPLACE INTO codigos (conta, tipo, email, hash, vence, tentativas) VALUES (?,?,?,?,?,0)').run(c.id, tipo, email, resumo(c.id + tipo + codigo).toString('hex'), this.agora() + 15 * MIN);
    this.mandar(email, `${codigo} é o seu código do Cai Dentro`, `Oi, ${c.nome}.\n\n${motivo}\n\nCódigo: ${codigo}\n\nEle vale por 15 minutos. Ninguém do Cai Dentro pede esse código. Se não foi você, ignore este e-mail.\n\n${assunto}`);
  }
  usarCodigo(conta, tipo, codigo) {
    const ruim = new Erro('Código errado ou vencido'), l = conta && this.db.prepare('SELECT * FROM codigos WHERE conta = ? AND tipo = ?').get(conta, tipo);
    if (!l || l.vence < this.agora() || l.tentativas >= 5 || typeof codigo !== 'string') throw ruim;
    this.db.prepare('UPDATE codigos SET tentativas = tentativas + 1 WHERE conta = ? AND tipo = ?').run(conta, tipo);
    if (!timingSafeEqual(Buffer.from(l.hash, 'hex'), resumo(conta + tipo + codigo.replace(/\D/g, '')))) throw ruim;
    this.db.prepare('DELETE FROM codigos WHERE conta = ? AND tipo = ?').run(conta, tipo);
    return l.email;
  }

  nickLivre(nick, eu = null) { const d = this.db.prepare('SELECT id FROM contas WHERE nick = ?').get(chaveNick(nick)); return !d || d.id === eu; }
  exigirNick(nome, eu) { const n = validarNick(nome); if (!this.nickLivre(n, eu)) throw new Erro('Esse nick já tem dono. Tente outro.'); return n; }
  sugerirNick(base) {
    let n; try { n = validarNick([...String(base)].slice(0, 12).join('')); } catch { n = 'Jogador'; }
    if (this.nickLivre(n) && n !== 'Jogador') return n;
    for (;;) { const t = n + randomInt(1000, 10000); if (this.nickLivre(t)) return t; }
  }

  async criar({ nome, email, senha }, ip, aparelho) {
    const n = this.exigirNick(nome), e = validarEmail(email);
    senhaBoa(senha, n, e, e.split('@')[0]);
    this.freio('criar:' + ip, 10, HORA);
    if (this.porEmail(e)) throw new Erro('Esse e-mail já tem conta. Entre ou recupere a senha.');
    const guardada = await guardarSenha(senha);
    const { id, token } = this.unico(() => this.banco.criarJogador(n, { email: e, senha: guardada, aparelho }));
    this.anotar(id, 'Conta criada');
    this.confirmarDepois(id);
    return token;
  }
  unico(f) { try { return f(); } catch (e) { if (/UNIQUE/.test(e.message)) throw new Erro('Esse nick ou e-mail acabou de ser usado. Tente outro.'); throw e; } }
  confirmarDepois(id) { const c = this.conta(id); try { this.codigo(c, 'verificar', c.email, 'Bem-vindo à mesa!', 'Use este código para confirmar seu e-mail.'); } catch { /* dá para pedir de novo no perfil */ } }

  async entrar({ email, senha }, ip, aparelho) {
    const e = typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : '', s = typeof senha === 'string' ? senha.slice(0, 200) : '';
    const perdoes = [this.freio('ip:' + ip, 30, 15 * MIN), this.freio(`senha:${e}:${ip}`, 5, 15 * MIN), this.freio('senha:' + e, 50, 15 * MIN)];
    const c = this.porEmail(e);
    if (!(await conferirSenha(s, c?.senha))) throw new Erro('E-mail ou senha errados');
    perdoes.forEach((f) => f());
    if (this.conta(c.id)?.senha !== c.senha) throw new Erro('E-mail ou senha errados'); // trocada enquanto conferia
    this.anotar(c.id, `Entrada em ${aparelho}`);
    return this.banco.criarSessao(c.id, aparelho);
  }

  // Trocar algo importante pede a senha atual; quem só usa Google confirma no Google (vale 10 minutos).
  async identidade(s, senha) {
    const c = this.conta(s.id);
    if (c.senha) {
      const perdao = this.freio('confirma:' + c.id, 5, 15 * MIN);
      if (typeof senha !== 'string' || !(await conferirSenha(senha.slice(0, 200), c.senha))) throw new Erro('A senha atual não confere', 403);
      perdao();
    } else if (c.google && !(s.confirmada > this.agora() - 10 * MIN)) throw new Erro('Confirme no Google que é você', 403);
    return this.conta(s.id);
  }
  async proteger(s, { email, senha }) {
    const c = this.conta(s.id);
    if (c.email || c.google) throw new Erro('Sua conta já está protegida');
    const e = validarEmail(email);
    senhaBoa(senha, c.nome, e, e.split('@')[0]);
    this.freio('proteger:' + c.id, 10, HORA);
    if (this.porEmail(e)) throw new Erro('Esse e-mail já tem conta');
    const guardada = await guardarSenha(senha);
    const r = this.unico(() => this.db.prepare('UPDATE contas SET email = ?, senha = ?, verificado = 0 WHERE id = ? AND email IS NULL AND google IS NULL').run(e, guardada, c.id));
    if (!r.changes) throw new Erro('Sua conta já está protegida');
    this.anotar(c.id, 'E-mail e senha criados');
    this.confirmarDepois(c.id);
  }
  async trocarSenha(s, { atual, senha }) {
    const c = this.conta(s.id);
    if (!c.email) throw new Erro('Cadastre um e-mail primeiro');
    senhaBoa(senha, c.nome, c.email, c.email.split('@')[0]);
    await this.identidade(s, atual);
    const guardada = await guardarSenha(senha);
    this.db.prepare('UPDATE contas SET senha = ? WHERE id = ?').run(guardada, c.id);
    this.db.prepare("DELETE FROM codigos WHERE conta = ? AND tipo = 'senha'").run(c.id);
    this.avisar(c, c.senha ? 'A senha da sua conta foi trocada' : 'Uma senha foi criada para a sua conta');
    return this.banco.encerrarSessoes(c.id, s.sessao);
  }
  async trocarEmail(s, { atual, email }) {
    const e = validarEmail(email), c = await this.identidade(s, atual);
    if (!c.email) throw new Erro('Cadastre e-mail e senha primeiro');
    if (e === c.email) throw new Erro('Esse já é o seu e-mail');
    // Não revela se o endereço tem conta: isso só aparece para quem provar que o endereço é seu.
    this.codigo(c, 'trocar', e, 'O endereço só muda depois da confirmação.', 'Use este código para passar sua conta para este e-mail.');
  }
  pedirConfirmacao(s) {
    const c = this.conta(s.id);
    if (!c.email || c.verificado) throw new Erro('Não há nada para confirmar');
    this.codigo(c, 'verificar', c.email, 'Bem-vindo à mesa!', 'Use este código para confirmar seu e-mail.');
  }
  confirmarEmail(s, { codigo, troca }) {
    this.freio('codigo:' + s.id, 20, HORA);
    const c = this.conta(s.id), e = this.usarCodigo(c.id, troca ? 'trocar' : 'verificar', codigo);
    if (!troca) { if (e !== c.email) throw new Erro('Código errado ou vencido'); this.db.prepare('UPDATE contas SET verificado = 1 WHERE id = ?').run(c.id); this.anotar(c.id, 'E-mail confirmado'); return []; }
    if (this.porEmail(e)) throw new Erro('Esse e-mail já está em outra conta');
    this.unico(() => this.db.prepare('UPDATE contas SET email = ?, verificado = 1 WHERE id = ?').run(e, c.id));
    this.db.prepare('DELETE FROM codigos WHERE conta = ?').run(c.id); // códigos mandados ao endereço antigo não valem mais
    this.avisar(c, 'O e-mail da sua conta foi trocado', c.email);
    return this.banco.encerrarSessoes(c.id, s.sessao);
  }
  // A resposta é a mesma exista a conta ou não.
  esqueci({ email }, ip) {
    if (this.correio.modo === 'desligado') throw new Erro('A recuperação por e-mail ainda não está ligada neste site');
    const e = validarEmail(email);
    this.freio('esqueci:' + ip, 10, HORA); this.freio('esqueci:' + e, 4, HORA);
    const c = this.porEmail(e);
    if (c) try { this.codigo(c, 'senha', e, 'Sua senha só muda depois que você criar a nova.', 'Use este código para criar uma senha nova.'); } catch { /* limite do endereço */ }
  }
  async redefinir({ email, codigo, senha }, ip, aparelho) {
    const e = validarEmail(email);
    this.freio('redefinir:' + ip, 20, HORA);
    senhaBoa(senha, e, e.split('@')[0]);
    const c = this.porEmail(e);
    if (this.usarCodigo(c?.id, 'senha', codigo) !== e) throw new Erro('Código errado ou vencido');
    const guardada = await guardarSenha(senha);
    // Quem recebeu o código é dono do e-mail: a conta fica confirmada e todas as entradas antigas caem.
    const r = this.db.prepare('UPDATE contas SET senha = ?, verificado = 1 WHERE id = ? AND email = ?').run(guardada, c.id, e);
    if (!r.changes) throw new Erro('Código errado ou vencido');
    const caidas = this.banco.encerrarSessoes(c.id);
    this.avisar(c, 'Uma senha nova foi criada pela recuperação de conta');
    return { token: this.banco.criarSessao(c.id, aparelho), caidas };
  }

  // Devolve { conta, caidas }: em qual conta a pessoa do Google entra.
  entrarComGoogle({ sub, email, nome }, ip) {
    const dono = this.db.prepare('SELECT * FROM contas WHERE google = ?').get(sub);
    if (dono) return { conta: dono.id, caidas: [] };
    const c = email && this.porEmail(email);
    if (c) {
      if (c.google) throw new Erro('Esse e-mail já está ligado a outra conta do Google');
      // Se ninguém tinha provado ser dono do e-mail, a senha antiga pode ser de outra pessoa: cai fora.
      const limpa = !c.verificado;
      this.db.prepare(`UPDATE contas SET google = ?, verificado = 1${limpa ? ', senha = NULL' : ''} WHERE id = ?`).run(sub, c.id);
      this.avisar(c, 'O Google foi ligado à sua conta');
      return { conta: c.id, caidas: limpa ? this.banco.encerrarSessoes(c.id) : [] };
    }
    this.freio('criar:' + ip, 10, HORA);
    const { id } = this.unico(() => this.banco.criarJogador(this.sugerirNick(nome), { email, google: sub, verificado: email ? 1 : 0, semSessao: true }));
    this.anotar(id, 'Conta criada com o Google');
    return { conta: id, caidas: [], nova: true };
  }
  ligarGoogle(id, { sub, email }) {
    const c = this.conta(id);
    if (c.google) throw new Erro('Sua conta já está ligada ao Google');
    if (this.db.prepare('SELECT 1 FROM contas WHERE google = ?').get(sub)) throw new Erro('Esse Google já está em outra conta');
    const usar = !c.email && email && !this.porEmail(email);
    this.unico(() => this.db.prepare('UPDATE contas SET google = ? WHERE id = ?').run(sub, id));
    if (usar) this.db.prepare('UPDATE contas SET email = ?, verificado = 1 WHERE id = ?').run(email, id);
    else if (email && email === c.email) this.db.prepare('UPDATE contas SET verificado = 1 WHERE id = ?').run(id);
    this.avisar(this.conta(id), 'O Google foi ligado à sua conta');
  }
  confirmarGoogle(id, sessao, { sub }) {
    if (this.conta(id).google !== sub) throw new Erro('Esse não é o Google da sua conta');
    this.db.prepare('UPDATE sessoes SET confirmada = ? WHERE hash = ?').run(this.agora(), sessao);
  }

  trocarNick(id, nome) {
    const n = this.exigirNick(nome, id);
    if (n === this.conta(id).nome) return n;
    this.freio('nick:' + id, 3, DIA);
    this.unico(() => this.db.prepare('UPDATE contas SET nome = ?, nick = ? WHERE id = ?').run(n, chaveNick(n), id));
    this.anotar(id, `Nick trocado para ${n}`);
    this.banco.tabelas.clear();
    return n;
  }
  chamar(id, quem) { if (!['todos', 'amigos', 'ninguem'].includes(quem)) throw new Erro('Opção inválida'); this.db.prepare('UPDATE contas SET chamar = ? WHERE id = ?').run(quem, id); }

  // Foto denunciada fica guardada para a análise do dono do site, mesmo que o jogador troque.
  largarFoto(id) {
    const { foto } = this.conta(id);
    this.db.prepare("UPDATE contas SET foto = 'av-' || avatar WHERE id = ?").run(id);
    if (foto && !this.db.prepare('SELECT 1 FROM denuncias WHERE foto = ?').get(foto)) this.db.prepare('DELETE FROM fotos WHERE id = ?').run(foto);
    this.banco.tabelas.clear();
  }
  porAvatar(id, avatar) {
    if (!Number.isInteger(avatar) || avatar < 1 || avatar > AVATARES) throw new Erro('Escolha um dos avatares');
    this.banco.transacao(() => { this.db.prepare('UPDATE contas SET avatar = ? WHERE id = ?').run(avatar, id); this.largarFoto(id); });
  }
  porFoto(id, bytes) {
    this.freio('foto:' + id, 10, HORA);
    const limpa = limparFoto(bytes);
    if (!limpa) throw new Erro('Essa imagem não serve. Use uma foto JPG, PNG ou WebP.');
    const foto = randomBytes(16).toString('hex');
    this.banco.transacao(() => {
      this.largarFoto(id);
      this.db.prepare('INSERT INTO fotos (id, conta, dados, quando) VALUES (?,?,?,?)').run(foto, id, limpa, this.agora());
      this.db.prepare('UPDATE contas SET foto = ? WHERE id = ?').run(foto, id);
    });
    return foto;
  }
  foto(id) { return this.db.prepare('SELECT f.dados FROM fotos f JOIN contas c ON c.foto = f.id WHERE f.id = ?').get(id)?.dados; }
  // Três pessoas diferentes denunciando a mesma foto tiram ela do ar até a análise.
  denunciar(quem, { nick, motivo }, provas) {
    if (!['foto', 'nick', 'mensagem', 'outro'].includes(motivo)) throw new Erro('Escolha o motivo');
    const a = typeof nick === 'string' && this.db.prepare('SELECT * FROM contas WHERE nick = ?').get(chaveNick(nick));
    if (!a) throw new Erro('Jogador não encontrado', 404);
    if (a.id === quem) throw new Erro('Esse perfil é seu');
    if (motivo === 'foto' && (!a.foto || a.foto.startsWith('av-'))) throw new Erro('Esse jogador está sem foto');
    const textos = motivo === 'mensagem' ? provas(quem, a.id) : null;
    if (textos && !textos.length) throw new Erro('Essa pessoa não mandou mensagens para você');
    this.freio('denuncia:' + quem, 10, DIA);
    const foto = motivo === 'foto' ? a.foto : null, alvo = foto ?? (textos ? JSON.stringify(textos) : a.nome);
    this.db.prepare('INSERT OR IGNORE INTO denuncias (quem, conta, motivo, alvo, foto, quando) VALUES (?,?,?,?,?,?)').run(quem, a.id, motivo, alvo, foto, this.agora());
    if (foto && this.db.prepare('SELECT COUNT(*) AS n FROM denuncias WHERE foto = ? AND situacao = \'aberta\'').get(foto).n >= 3) { this.largarFoto(a.id); this.anotar(a.id, 'Sua foto saiu do ar por denúncias e será analisada'); return a.id; }
    return null;
  }

  resumoDoJogador(c) {
    const n = this.db.prepare("SELECT COUNT(*) AS partidas, COALESCE(SUM(venceu),0) AS vitorias, COALESCE(SUM(xp),0) AS xp, COALESCE(SUM(jogo='truco'),0) AS truco, COALESCE(SUM(jogo='truco' AND venceu),0) AS vtruco FROM pontos WHERE conta = ?").get(c.id);
    return { nome: c.nome, foto: c.foto, nivel: nivelDe(n.xp), elo: eloDe(n.xp), xp: n.xp, ganhas: this.banco.ganhas(c.id), partidas: n.partidas, vitorias: n.vitorias, truco: { partidas: n.truco, vitorias: n.vtruco }, sinuca: { partidas: n.partidas - n.truco, vitorias: n.vitorias - n.vtruco } };
  }
  publico(nick) {
    const c = typeof nick === 'string' && this.db.prepare("SELECT * FROM contas WHERE nick = ? AND id NOT IN ('emissao','reserva','casa')").get(chaveNick(nick));
    if (!c) throw new Erro('Jogador não encontrado', 404);
    return this.resumoDoJogador(c);
  }
  perfil(s) {
    const c = this.conta(s.id), codigo = this.db.prepare("SELECT email FROM codigos WHERE conta = ? AND tipo = 'trocar' AND vence > ?").get(c.id, this.agora());
    return {
      ...this.resumoDoJogador(c), saldo: c.saldo, email: c.email, verificado: !!c.verificado, trocando: codigo?.email ?? null, temSenha: !!c.senha, google: !!c.google, chamar: c.chamar,
      confirmado: s.confirmada > this.agora() - 9 * MIN, desde: c.criada, historico: this.historico(c.id), itens: [],
      aparelhos: this.db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE conta = ?').get(c.id).n,
      atividade: this.db.prepare('SELECT texto, quando FROM atividade WHERE conta = ? ORDER BY id DESC LIMIT 6').all(c.id),
    };
  }
  historico(id, antes = Infinity) {
    const l = this.db.prepare(`SELECT p.modo, p.entrada, p.taxa, o.venceu, o.xp, o.quando, a.nome AS adversario FROM pontos o JOIN partidas p ON p.id = o.partida JOIN contas a ON a.id = o.adversario
      WHERE o.conta = ? AND o.quando < ? ORDER BY o.quando DESC LIMIT 11`).all(id, Number.isFinite(antes) ? antes : Number.MAX_SAFE_INTEGER);
    return { mais: l.length > 10, lista: l.slice(0, 10).map(({ taxa, ...x }) => ({ ...x, venceu: !!x.venceu, fichas: x.venceu ? x.entrada - taxa : -(x.entrada + taxa) })) };
  }
}
