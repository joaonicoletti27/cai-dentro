// Roda antes de a página aparecer, para não piscar na cor errada.
(() => {
  const chave = 'caidentro:tema', escuro = matchMedia('(prefers-color-scheme:dark)');
  // Branco é o padrão. Preto ou automático (igual ao aparelho) só para quem escolher em Ajustes.
  const atual = () => { const t = localStorage.getItem(chave); return t === 'escuro' || t === 'auto' ? t : 'claro'; };
  const aplicar = () => { const t = atual(); document.documentElement.dataset.tema = t === 'auto' ? (escuro.matches ? 'escuro' : 'claro') : t; };
  escuro.addEventListener('change', aplicar);
  addEventListener('storage', aplicar);
  window.tema = { atual, trocar(t) { localStorage.setItem(chave, t); aplicar(); } };
  aplicar();
})();
