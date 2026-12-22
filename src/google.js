import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
const sorteio = () => randomBytes(32).toString('base64url');
const resumo = (t) => createHash('sha256').update(t).digest();
const VOLTA = '/api/google/volta';

// Login com Google: o navegador vai ao Google e volta com um código, que só o servidor consegue trocar pela identidade.
// O cookie amarra a ida e a volta ao mesmo navegador.
export function criarGoogle({ id, segredo, site, buscar = fetch, agora = Date.now } = {}) {
  const idas = new Map(), voltas = new Map();
  const limpar = (m) => { for (const [k, v] of m) if (v.vence < agora()) m.delete(k); };
  const mesmo = (guardado, cookie) => !!cookie && timingSafeEqual(guardado, resumo(cookie));
  return {
    ligado: !!(id && segredo && site), caminho: VOLTA,
    comecar(dados) {
      limpar(idas);
      if (idas.size > 5000) throw new Error('Tente de novo em alguns minutos');
      const estado = sorteio(), prova = sorteio(), nonce = sorteio(), cookie = sorteio();
      idas.set(estado, { ...dados, prova, nonce, dono: resumo(cookie), vence: agora() + 600000 });
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: id, redirect_uri: site + VOLTA, response_type: 'code', scope: 'openid email profile', state: estado, nonce, code_challenge: createHash('sha256').update(prova).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account' });
      return { url, cookie: `cd_g=${cookie}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=600${site.startsWith('https:') ? '; Secure' : ''}` };
    },
    // Devolve { ida, pessoa }. Qualquer coisa fora do esperado é recusada.
    async voltar({ state, code }, cookie) {
      const ida = idas.get(state);
      if (!ida || ida.vence < agora() || !mesmo(ida.dono, cookie)) throw new Error('A entrada com o Google venceu. Tente de novo.');
      idas.delete(state);
      if (!code) throw new Error('A entrada com o Google foi cancelada.');
      const r = await buscar('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10000), body: new URLSearchParams({ code, client_id: id, client_secret: segredo, redirect_uri: site + VOLTA, grant_type: 'authorization_code', code_verifier: ida.prova }) });
      if (!r.ok) throw new Error('O Google não confirmou a entrada. Tente de novo.');
      let c;
      try { c = JSON.parse(Buffer.from((await r.json()).id_token.split('.')[1], 'base64url')); } catch { throw new Error('Resposta inesperada do Google.'); }
      // Veio direto do Google por conexão segura; ainda assim, confere para quem e de quem é.
      if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== id || !(c.exp * 1000 > agora()) || c.nonce !== ida.nonce || typeof c.sub !== 'string' || !c.sub) throw new Error('Resposta inesperada do Google.');
      return { ida, pessoa: { sub: c.sub, email: c.email_verified === true && typeof c.email === 'string' ? c.email.toLowerCase() : null, nome: typeof c.given_name === 'string' ? c.given_name : '' } };
    },
    // O resultado espera a página buscar, uma vez só, com o mesmo cookie. O token nunca passa pelo endereço.
    guardar(resultado, cookie) {
      limpar(voltas);
      const chave = sorteio();
      voltas.set(chave, { resultado, dono: resumo(cookie ?? ''), vence: agora() + 120000 });
      return chave;
    },
    buscarResultado(chave, cookie) {
      const v = typeof chave === 'string' && voltas.get(chave);
      if (!v || v.vence < agora() || !mesmo(v.dono, cookie)) throw new Error('A entrada com o Google venceu. Tente de novo.');
      voltas.delete(chave);
      return v.resultado;
    },
  };
}
