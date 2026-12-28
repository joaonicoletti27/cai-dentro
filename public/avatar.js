// Um dos avatares prontos (av-1 a av-6, av-robo) ou a foto enviada. A primeira letra do nick só aparece se a imagem não carregar.
export const AVATARES = ['Malandro', 'Onça', 'Coruja', 'Arara', 'Bola 8', 'Dama'];
// As sete bordas do avatar, da primeira à última, e o nível em que cada uma começa.
export const ELOS = [{ nome: 'Bronze', nivel: 1 }, { nome: 'Prata', nivel: 5 }, { nome: 'Ouro', nivel: 10 }, { nome: 'Platina', nivel: 18 }, { nome: 'Diamante', nivel: 28 }, { nome: 'Mestre', nivel: 40 }, { nome: 'Challenger', nivel: 55 }];
export const nomeDoElo = (elo) => ELOS[elo - 1]?.nome ?? '';
export const desenhoDe = (id) => `/img/${id}.${id === 'av-robo' ? 'svg' : 'webp'}`;
// `elo` (1 a 7) escolhe a borda. Sem ele, o avatar fica sem borda de nível.
export function porAvatar(n, nome, foto, elo) {
  if (elo) n.dataset.elo = elo; else delete n.dataset.elo;
  const chave = nome + '|' + (foto ?? '');
  if (n.dataset.de === chave) return n;
  n.dataset.de = chave;
  const letra = () => n.replaceChildren([...nome][0].toUpperCase());
  if (!foto) letra(); else { const i = new Image(); i.alt = ''; i.onerror = letra; i.src = foto.startsWith('av-') ? desenhoDe(foto) : '/foto/' + foto; n.replaceChildren(i); }
  return n;
}
