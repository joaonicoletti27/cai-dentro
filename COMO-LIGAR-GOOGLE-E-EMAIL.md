# Como ligar o Google e o e-mail

O site já funciona sem isto: dá para criar conta com e-mail e senha, e os códigos caem no arquivo `dados/emails-de-teste.txt`. Estes passos ligam o botão do Google e o envio de e-mails de verdade.

**As chaves são como senhas.** Coloque-as só no arquivo `chaves.env`. Não cole no chat, nem para mim.

## Antes: crie o arquivo de chaves

1. Na pasta do site, copie `chaves.exemplo.env`.
2. Dê à cópia o nome `chaves.env`.
3. Abra com o Bloco de Notas. É aqui que você vai colar as chaves.

## Passo 1: Google

1. Abra <https://console.developers.google.com/auth/branding> e entre com a sua conta do Google.
2. Crie um projeto chamado `Cai Dentro`.
3. Preencha o formulário com o nome do site e o seu e-mail de contato. Em público, escolha **Externo** (External). Salve.
4. Abra <https://console.developers.google.com/auth/clients> e clique em **Criar cliente** (Create client).
5. No tipo, escolha **Aplicativo da Web** (Web application).
6. Em **URIs de redirecionamento autorizados** (Authorized redirect URIs), adicione exatamente este endereço, sem barra no fim:

   ```
   http://localhost:3000/api/google/volta
   ```

7. Crie. O Google mostra um **ID do cliente** e uma **chave secreta**.
8. No `chaves.env`, cole o ID depois de `GOOGLE_ID=` e a chave secreta depois de `GOOGLE_SEGREDO=`.

O site pede ao Google só nome e e-mail. Na página **Público** (Audience), use **Publicar app** quando for abrir para todo mundo.

## Passo 2: e-mail pela Brevo

1. Crie uma conta em <https://www.brevo.com>.
2. Na área de remetentes (**Senders**), adicione o e-mail que vai aparecer para os jogadores e confirme com o código de 6 números que chega nele.
3. Na área de **SMTP & API**, crie uma **chave de API**.
4. No `chaves.env`, cole a chave depois de `BREVO_CHAVE=` e o e-mail do remetente depois de `BREVO_REMETENTE=`.

Para testar, um Gmail serve, mas a Brevo troca o remetente por um endereço dela e a mensagem pode cair no spam. Para abrir o site ao público, use um endereço do seu próprio domínio, como `oi@seudominio.com.br`.

## Por fim

Salve o `chaves.env` e me peça para reiniciar o site. A tela de entrar passa a mostrar **Continuar com Google**.

## Quando o site for para a internet

- Troque `SITE=` pelo endereço de verdade, começando com `https://`.
- Volte ao passo 1 e adicione também o endereço novo, com `/api/google/volta` no fim.
- Me avise onde ele vai ficar: o limite de tentativas usa o endereço de cada visitante e pode precisar de ajuste.
