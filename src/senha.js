import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derivar = promisify(scrypt), N = 65536, r = 8, p = 2; // cerca de 64 MB por tentativa: caro para quem tenta adivinhar
const calcular = (senha, sal, n = N, rr = r, pp = p) => derivar(senha.normalize('NFKC'), sal, 32, { N: n, r: rr, p: pp, maxmem: 256 * n * rr });
const COMUNS = new Set(['12345678', '123456789', '1234567890', 'password', 'password1', 'senha123', 'senha1234', 'senhasenha', 'qwertyui', 'qwerty123', 'abcd1234', '11111111', '00000000', '87654321', 'brasil123', 'flamengo', 'corinthians', 'palmeiras', 'caidentro', 'truco123', 'sinuca123', 'mudar123', 'iloveyou', 'teamomuito']);

export async function guardarSenha(senha) { const sal = randomBytes(16); return ['scrypt', N, r, p, sal.toString('base64'), (await calcular(senha, sal)).toString('base64')].join('$'); }
const FALSA = ['scrypt', N, r, p, Buffer.alloc(16).toString('base64'), Buffer.alloc(32).toString('base64')].join('$');
// Sem conta, faz a mesma conta demorada: o tempo de resposta não revela quais e-mails existem.
export async function conferirSenha(senha, guardada) {
  const [, n, rr, pp, sal, certo] = (guardada ?? FALSA).split('$');
  return timingSafeEqual(await calcular(senha, Buffer.from(sal, 'base64'), +n, +rr, +pp), Buffer.from(certo, 'base64')) && !!guardada;
}
export function problemaNaSenha(senha, ...pessoais) {
  if (typeof senha !== 'string' || [...senha].length < 8) return 'A senha precisa de pelo menos 8 caracteres';
  if (senha.length > 128) return 'A senha pode ter até 128 caracteres';
  const s = senha.toLowerCase();
  if (COMUNS.has(s) || new Set(s).size < 3 || pessoais.some((x) => x && s === x.toLowerCase())) return 'Essa senha é fácil de adivinhar. Escolha outra.';
  return null;
}
