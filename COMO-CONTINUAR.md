# Como continuar o Cai Dentro

**Para mexer no site com o Claude:** abra esta conversa de novo, ou comece uma nova escolhendo esta pasta. Diga: "Leia o COMO-CONTINUAR.md e ligue o site".

**Para abrir o site sem o Claude:** abra um terminal nesta pasta, digite `npm start` e entre em http://localhost:3000. Deixe o terminal aberto enquanto usa. Precisa do Node 24, que já está neste computador.

## Onde estamos (22/12/2026)

As 15 etapas dos dois prompts estão prontas. O anel de força da sinuca leva 3 segundos (`CICLO`, em `public/fisica.js`).

## O que falta

- Testar em um celular de verdade.
- Criar as chaves do Google e do e-mail: `COMO-LIGAR-GOOGLE-E-EMAIL.md`.
- Antes de abrir ao público: hospedagem, política de privacidade e botão de apagar conta.

## O que tem em cada pasta

- `public`: o que aparece na tela.
- `src`: as regras e o servidor.
- `test`: os testes. Rode com `npm test`.
- `dados`: as contas, os saldos e o histórico. **Não mande esta pasta para ninguém nem para a internet.**

## Regras do projeto

- Só fichas fictícias. Nada de dinheiro de verdade nem de "R$" na tela.
- Quem decide o resultado é o servidor. As cartas do adversário nunca vão para a tela do outro.
- As chaves ficam em `chaves.env`, fora do código.
