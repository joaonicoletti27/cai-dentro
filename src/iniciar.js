import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { criarServidor } from './servidor.js';
import { criarCorreio } from './correio.js';
import { criarGoogle } from './google.js';
import { novoCodigo } from './admin.js';
const local = (n) => fileURLToPath(new URL('../' + n, import.meta.url));
mkdirSync(local('dados'), { recursive: true });
if (existsSync(local('chaves.env'))) process.loadEnvFile(local('chaves.env'));
const v = (n) => process.env[n]?.trim() || undefined;
const porta = Number(process.env.PORT ?? 3000), host = process.env.HOST ?? (process.argv.includes('--celular') ? '0.0.0.0' : '127.0.0.1'), site = (v('SITE') ?? `http://localhost:${porta}`).replace(/\/+$/, '');
// Sem a chave, os e-mails vão para um arquivo. Só vale com o site fechado neste computador.
const correio = criarCorreio({ chave: v('BREVO_CHAVE'), remetente: v('BREVO_REMETENTE'), arquivo: host === '127.0.0.1' ? local('dados/emails-de-teste.txt') : undefined });
const google = criarGoogle({ id: v('GOOGLE_ID'), segredo: v('GOOGLE_SEGREDO'), site });
const { servidor, admin } = criarServidor({ arquivo: local('dados/caidentro.db'), correio, google });
// Enquanto o site não tem dono, um código de uso único fica em um arquivo neste computador.
const arquivoDono = local('dados/codigo-do-dono.txt');
if (!admin.dono()) {
  admin.codigo = novoCodigo(); admin.aoAssumir = () => rmSync(arquivoDono, { force: true });
  writeFileSync(arquivoDono, `Código do dono do Cai Dentro: ${admin.codigo.match(/.{4}/g).join('-')}\n\nEntre na sua conta, abra ${site}/#admin e digite este código.\nEle vale uma vez só. Não mande para ninguém.\n`, { mode: 0o600 });
}
servidor.listen(porta, host, () => console.log(`Cai Dentro em ${site}. Google: ${google.ligado ? 'ligado' : 'desligado'}. E-mail: ${correio.modo}.`));
