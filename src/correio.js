import { appendFile } from 'node:fs/promises';
const seguro = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Três modos: 'real' (Brevo, com chave), 'teste' (grava em um arquivo local) e 'desligado'.
export function criarCorreio({ chave, remetente, arquivo, buscar = fetch } = {}) {
  if (chave && remetente) return {
    modo: 'real',
    async enviar({ para, assunto, texto }) {
      const r = await buscar('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', headers: { 'api-key': chave, 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ sender: { name: 'Cai Dentro', email: remetente }, to: [{ email: para }], subject: assunto, textContent: texto, htmlContent: `<p style="font:16px/1.5 sans-serif">${seguro(texto).replace(/\n/g, '<br>')}</p>` }),
      });
      if (!r.ok) throw new Error('O serviço de e-mail respondeu ' + r.status);
    },
  };
  if (arquivo) return { modo: 'teste', enviar: ({ para, assunto, texto }) => appendFile(arquivo, `Para: ${para}\nAssunto: ${assunto}\n\n${texto}\n\n----------\n`) };
  return { modo: 'desligado', enviar: async () => { throw new Error('E-mail desligado'); } };
}
