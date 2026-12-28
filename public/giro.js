// Mesa deitada com o celular em pé: a página inteira gira um quarto de volta, e quem joga vira o aparelho.
// Funciona mesmo com a rotação automática do celular travada.
let ligado = false, regras = null;
export const girado = () => ligado;
export const janela = () => (ligado ? { l: innerHeight, a: innerWidth } : { l: innerWidth, a: innerHeight });
// De onde o dedo está na tela para onde ele está na página girada.
export const dedo = (e) => (ligado ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
export function caixa(n) {
  const r = n.getBoundingClientRect();
  return ligado ? { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width } : r;
}
// O estilo decide pelo tamanho da tela, que não muda quando só a página gira. Aqui cada regra de tamanho é refeita com largura e altura trocadas.
export function trocarMedidas(texto, l, a) {
  const partes = [];
  for (const parte of texto.split(',')) {
    let vale = true;
    const resto = parte.split(/\s+and\s+/).filter((c) => {
      const t = /\((min|max)-(width|height):\s*([\d.]+)px\)/.exec(c), o = /\(orientation:\s*(\w+)\)/.exec(c);
      if (t) { const v = t[2] === 'width' ? l : a; vale &&= t[1] === 'min' ? v >= +t[3] : v <= +t[3]; return false; }
      if (o) { vale &&= o[1] === (l >= a ? 'landscape' : 'portrait'); return false; }
      return true;
    });
    if (vale) partes.push(resto.join(' and ').trim() || 'all');
  }
  return partes.join(', ') || 'not all';
}
function acharRegras() {
  const achadas = [], ver = (lista) => { for (const r of lista) { if (r instanceof CSSMediaRule && /width|height|orientation/.test(r.media.mediaText)) achadas.push({ r, texto: r.media.mediaText }); if (r.cssRules) ver(r.cssRules); } };
  for (const f of document.styleSheets) ver(f.cssRules);
  return achadas;
}
export function girar(quer) {
  if (!quer && !ligado) return;
  regras ??= acharRegras();
  const mudou = quer !== ligado;
  ligado = quer;
  const { l, a } = janela();
  for (const { r, texto } of regras) { const novo = quer ? trocarMedidas(texto, l, a) : texto; if (r.media.mediaText !== novo) r.media.mediaText = novo; }
  document.documentElement.classList.toggle('girada', quer);
  if (mudou) dispatchEvent(new Event('resize'));
}
