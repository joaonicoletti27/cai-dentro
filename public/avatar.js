// Um dos avatares prontos (av-1 a av-6, av-robo) ou a foto enviada. A primeira letra do nick só aparece se a imagem não carregar.
export const AVATARES = ['Malandro', 'Onça', 'Coruja', 'Arara', 'Bola 8', 'Dama'];
export const desenhoDe = (id) => `/img/${id}.${id === 'av-robo' ? 'svg' : 'webp'}`;
export function porAvatar(n, nome, foto) {
  const chave = nome + '|' + (foto ?? '');
  if (n.dataset.de === chave) return n;
  n.dataset.de = chave;
  const letra = () => n.replaceChildren([...nome][0].toUpperCase());
  if (!foto) letra(); else { const i = new Image(); i.alt = ''; i.onerror = letra; i.src = foto.startsWith('av-') ? desenhoDe(foto) : '/foto/' + foto; n.replaceChildren(i); }
  return n;
}
