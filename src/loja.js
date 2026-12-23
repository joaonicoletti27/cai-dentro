import { randomBytes } from 'node:crypto';
import { Erro } from './conta.js';

// Só aparência: nada aqui muda regra, mira, força ou carta. Preços em centésimos de ficha.
export const CATEGORIAS = { taco: 'Tacos', cartas: 'Cartas de truco', mesa: 'Mesas', fundo: 'Fundos de jogo' };
export const ITENS = [
  ['taco-casa', 'taco', 'Clássico', 0, 'Madeira clara, cabo escuro e anel preto. O taco de todo começo.'],
  ['taco-premium', 'taco', 'Premium', 50000, 'Madeira nobre, punho de couro e anéis prateados.'],
  ['taco-shadow', 'taco', 'Black Shadow', 150000, 'Preto fosco, com lâminas discretas no cabo.'],
  ['taco-bone', 'taco', 'Bone', 400000, 'Cabo de osso entalhado, com faixa gravada.'],
  ['taco-royal', 'taco', 'Royal Lendário', 1000000, 'Coroa e espirais douradas, com uma pedra de fogo.'],
  ['taco-eclipse', 'taco', 'Eclipse Mítico', 2500000, 'Garras de metal escuro em volta de cristais roxos.'],
  ['cartas-casa', 'cartas', 'Raiz', 0, 'Azul e creme, como baralho de avô.'],
  ['cartas-faroeste', 'cartas', 'Faroeste', 50000, 'Couro, corda e ferradura da sorte.'],
  ['cartas-shogun', 'cartas', 'Shogun', 150000, 'Duas carpas entre ondas e o sol vermelho.'],
  ['cartas-reliquia', 'cartas', 'Relíquia', 400000, 'Caveiras em gravura antiga.'],
  ['cartas-imperial', 'cartas', 'Imperial', 1000000, 'Coroa e leões dourados sobre preto.'],
  ['cartas-draconica', 'cartas', 'Dracônica', 2500000, 'Dois dragões em volta de uma ametista.'],
  ['mesa-casa', 'mesa', 'Verde Clássico', 0, 'Pano verde e madeira avermelhada.'],
  ['mesa-boteco', 'mesa', 'Boteco Raiz', 50000, 'Incomum. Pano verde-água, madeira clara e azulejos na borda.'],
  ['mesa-rua', 'mesa', 'Rua Grafite', 150000, 'Rara. Pano cinza e borda de metal com faixas de rua.'],
  ['mesa-atlantida', 'mesa', 'Atlântida', 400000, 'Épica. Pano azul e ondas do mar em volta.'],
  ['mesa-imperial', 'mesa', 'Imperial', 1000000, 'Lendária. Pano vinho, com dourado e rubis na borda.'],
  ['mesa-eclipse', 'mesa', 'Eclipse', 2500000, 'Mítica. Pano da noite, com circuitos acesos na borda.'],
  ['fundo-casa', 'fundo', 'Sem fundo', 0, 'A tela limpa em volta da mesa.'],
  ['fundo-boteco', 'fundo', 'Boteco do Truco', 50000, 'Roda de truco no boteco, no fim da tarde.'],
  ['fundo-sinuca', 'fundo', 'Noite de Sinuca', 150000, 'O salão cheio e a bola quase caindo.'],
  ['fundo-praia', 'fundo', 'Truco na Praia', 400000, 'Mesa na areia, com o sol se pondo no mar.'],
  ['fundo-campo', 'fundo', 'Campo de Futebol', 1000000, 'Truco na beira do campo, com pelada rolando.'],
  ['fundo-quebrada', 'fundo', 'Quebrada Brasileira', 2500000, 'O bar da esquina com o morro ao fundo.'],
].map(([id, tipo, nome, preco, texto]) => ({ id, tipo, nome, preco, texto }));

// Tacos, versos, fundos e mesas da primeira coleção, apagados quando a nova chegou. Os grátis só trocaram de nome.
const ANTIGOS = ['taco-ipe', 'taco-azulao', 'taco-barao', 'cartas-azulejo', 'cartas-chita', 'cartas-noite', 'fundo-calcadao', 'fundo-azulejo', 'fundo-bandeirinhas', 'mesa-azul', 'mesa-vinho', 'mesa-grafite'], RENOMEADOS = [['taco-casa', 'Taco da Casa'], ['cartas-casa', 'Cai Dentro'], ['fundo-casa', 'Liso'], ['fundo-casa', 'Boteco do Truco']];

// Os itens criados no painel são desenhados a partir destas cores e escolhas.
export const VISUAIS = {
  taco: { cores: ['madeira', 'cabo', 'detalhe', 'ponta'], desenhos: ['liso', 'pontas', 'losangos', 'completo'] },
  cartas: { cores: ['fundo', 'traco'], desenhos: ['azulejo', 'losangos', 'listras', 'bolinhas'] },
  mesa: { cores: ['pano', 'madeira'] },
  fundo: { cores: ['traco'], desenhos: ['azulejo', 'losangos', 'listras', 'bolinhas'] },
};
// Distância entre cores como o olho vê (OKLab). Um pano parecido demais com uma bola atrapalha o jogo.
const lab = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const BOLAS = ['#fbf7ec', '#f5b400', '#1550b5', '#d8141c', '#5b2a8f', '#f56a00', '#0b6b38', '#7c2a16', '#17120f', '#0b7a34', '#83401a', '#ee84a5'];
const contraste = (pano) => Math.min(...BOLAS.map((b) => { const p = lab(pano); return Math.hypot(...lab(b).map((v, i) => v - p[i])); }));
const MINIMO = Math.min(0.09, contraste('#0f5a35')); // o da mesa grátis
const frase = (v, min, max, nome) => { const t = typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : ''; if (t.length < min || t.length > max) throw new Erro(`${nome}: escreva de ${min} a ${max} letras`); return t; };
const valor = (v) => { if (!Number.isInteger(v) || v < 100 || v > 100000000) throw new Erro('O preço vai de 1 a 1.000.000 de fichas'); return v; };

export class Loja {
  constructor({ banco, agora = Date.now }) {
    this.banco = banco; this.db = banco.db; this.agora = agora;
    this.db.exec("CREATE TABLE IF NOT EXISTS itens (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, nome TEXT NOT NULL, texto TEXT NOT NULL, preco INTEGER NOT NULL, ativo INTEGER NOT NULL DEFAULT 1, visual TEXT)");
    // Só na primeira vez com o Boteco à venda: os outros fundos sobem um degrau, se o preço ainda for o de fábrica.
    if (!this.db.prepare("SELECT 1 FROM itens WHERE id = 'fundo-boteco'").get()) for (const [id, de] of [['fundo-sinuca', 50000], ['fundo-praia', 150000], ['fundo-campo', 400000], ['fundo-quebrada', 1000000]]) this.db.prepare('UPDATE itens SET preco = ? WHERE id = ? AND preco = ?').run(ITENS.find((i) => i.id === id).preco, id, de);
    for (const i of ITENS) this.db.prepare('INSERT OR IGNORE INTO itens (id, tipo, nome, texto, preco) VALUES (?,?,?,?,?)').run(i.id, i.tipo, i.nome, i.texto, i.preco);
    for (const id of ANTIGOS) this.apagar(id);
    for (const [id, velho] of RENOMEADOS) { const i = ITENS.find((x) => x.id === id); this.db.prepare('UPDATE itens SET nome = ?, texto = ? WHERE id = ? AND nome = ?').run(i.nome, i.texto, id, velho); }
    this.carregar();
  }
  carregar() { this.itens = this.db.prepare('SELECT * FROM itens ORDER BY preco, rowid').all().map((i) => ({ ...i, ativo: !!i.ativo, visual: i.visual ? JSON.parse(i.visual) : null })); }
  // Tira o item do site inteiro e devolve o que cada pessoa pagou. Quem estava usando volta para o grátis.
  apagar(id) {
    if (!this.db.prepare('SELECT 1 FROM itens WHERE id = ?').get(id)) return;
    this.banco.transacao(() => {
      for (const { conta, preco } of this.db.prepare('SELECT conta, preco FROM compras WHERE item = ?').all(id)) this.banco.mover(this.banco.saldo('casa') >= preco ? 'casa' : 'emissao', conta, preco, 'ajuste');
      for (const t of ['compras', 'usos']) this.db.prepare(`DELETE FROM ${t} WHERE item = ?`).run(id);
      this.db.prepare('DELETE FROM itens WHERE id = ?').run(id);
    });
  }
  achar(id) { const i = this.itens.find((x) => x.id === id); if (!i) throw new Erro('Esse item não existe'); return i; }

  criar({ tipo, nome, texto, preco, visual }) {
    const v = typeof tipo === 'string' && Object.hasOwn(VISUAIS, tipo) && VISUAIS[tipo];
    if (!v || !visual || typeof visual !== 'object') throw new Erro('Escolha o tipo do item');
    const limpo = {};
    for (const c of v.cores) { if (!/^#[0-9a-f]{6}$/i.test(visual[c])) throw new Erro('Escolha todas as cores'); limpo[c] = visual[c].toLowerCase(); }
    if (v.desenhos) { if (!v.desenhos.includes(visual.desenho)) throw new Erro('Escolha o desenho'); limpo.desenho = visual.desenho; }
    if (tipo === 'mesa' && contraste(limpo.pano) < MINIMO) throw new Erro('Esse pano é parecido demais com uma das bolas. Escolha outra cor.');
    const i = { id: `${tipo}-${randomBytes(4).toString('hex')}`, nome: this.nomeLivre(nome), texto: frase(texto, 5, 90, 'Descrição'), preco: valor(preco) };
    this.db.prepare('INSERT INTO itens (id, tipo, nome, texto, preco, visual) VALUES (?,?,?,?,?,?)').run(i.id, tipo, i.nome, i.texto, i.preco, JSON.stringify(limpo));
    this.carregar(); return i;
  }
  nomeLivre(nome, eu) { const n = frase(nome, 2, 24, 'Nome'); if (this.itens.some((i) => i.id !== eu && i.nome.toLowerCase() === n.toLowerCase())) throw new Erro('Já existe um item com esse nome'); return n; }
  // Devolve a frase do que mudou, para o registro.
  editar({ id, nome, texto, preco, ativo }, fichas) {
    const i = this.achar(id), n = this.nomeLivre(nome, id), t = frase(texto, 5, 90, 'Descrição'), mudou = [];
    if (typeof ativo !== 'boolean') throw new Erro('Pedido inválido');
    if (!i.preco && (preco !== 0 || !ativo)) throw new Erro('O item grátis da categoria precisa continuar grátis e ligado');
    if (i.preco) valor(preco);
    if (n !== i.nome) mudou.push(`nome → ${n}`); if (t !== i.texto) mudou.push('descrição');
    if (preco !== i.preco) mudou.push(`preço ${fichas(i.preco)} → ${fichas(preco)}`); if (ativo !== i.ativo) mudou.push(ativo ? 'voltou à venda' : 'saiu da venda');
    if (!mudou.length) throw new Erro('Nada mudou');
    this.db.prepare('UPDATE itens SET nome = ?, texto = ?, preco = ?, ativo = ? WHERE id = ?').run(n, t, preco, ativo ? 1 : 0, id);
    this.carregar(); return `Item ${i.nome}: ${mudou.join('; ')}`;
  }

  // Tudo o que a pessoa tem e o que está usando em cada categoria.
  de(conta) {
    const comprados = new Set(this.db.prepare('SELECT item FROM compras WHERE conta = ?').all(conta).map((l) => l.item)), meus = this.itens.filter((i) => !i.preco || comprados.has(i.id));
    const usa = Object.fromEntries(Object.keys(CATEGORIAS).map((t) => [t, this.itens.find((i) => i.tipo === t && !i.preco).id]));
    for (const { item } of this.db.prepare('SELECT item FROM usos WHERE conta = ?').all(conta)) { const i = meus.find((x) => x.id === item); if (i) usa[i.tipo] = i.id; }
    return { itens: meus.map((i) => i.id), usa };
  }
  porEmUso(conta, i) { this.db.prepare('INSERT INTO usos (conta, tipo, item) VALUES (?,?,?) ON CONFLICT (conta, tipo) DO UPDATE SET item = excluded.item').run(conta, i.tipo, i.id); }

  // O item vai para o inventário; usar é um passo à parte. O preço vai junto para ninguém pagar um valor diferente do que viu.
  comprar(conta, { item, preco }) {
    const i = this.achar(item);
    this.banco.transacao(() => {
      if (this.de(conta).itens.includes(i.id)) throw new Erro('Você já tem esse item');
      if (!i.ativo) throw new Erro('Esse item não está mais à venda');
      if (preco !== i.preco) throw new Erro('O preço mudou. Atualize a página.');
      if (this.banco.saldo(conta) < i.preco) throw new Erro('Faltam fichas para este item');
      this.banco.mover(conta, 'casa', i.preco, 'loja');
      this.db.prepare('INSERT INTO compras (conta, item, preco, quando) VALUES (?,?,?,?)').run(conta, i.id, i.preco, this.agora());
    });
  }
  usar(conta, { item }) {
    const i = this.achar(item);
    if (!this.de(conta).itens.includes(i.id)) throw new Erro('Você ainda não tem esse item');
    this.porEmUso(conta, i);
  }
}
