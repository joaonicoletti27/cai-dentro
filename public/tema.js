// Roda antes de a página aparecer, para não piscar na cor errada.
(() => {
  const chave = 'caidentro:tema', escuro = matchMedia('(prefers-color-scheme:dark)');
  const aplicar = () => { const t = localStorage.getItem(chave); document.documentElement.dataset.tema = t === 'claro' || t === 'escuro' ? t : escuro.matches ? 'escuro' : 'claro'; };
  escuro.addEventListener('change', aplicar);
  addEventListener('storage', aplicar);
  window.tema = { atual: () => localStorage.getItem(chave) ?? 'auto', trocar(t) { if (t === 'auto') localStorage.removeItem(chave); else localStorage.setItem(chave, t); aplicar(); } };
  aplicar();
})();
