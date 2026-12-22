# Prompt: Cai Dentro, segunda rodada de melhorias

Você vai melhorar o **Cai Dentro**, o site de truco e sinuca que já existe e funciona. As 10 etapas do [primeiro prompt](PROMPT-CAI-DENTRO.md) estão prontas. Leia o código antes de mexer e evolua o que está lá, sem recomeçar do zero.

Eu não sou programador. Fale comigo em português simples. Nas escolhas pequenas, decida você e me conte depois. Pergunte só o que mudar dinheiro, regra do jogo ou segurança.

## 1. O que eu quero sentir

O site funciona, mas partes dele ainda têm cara simples. Quero **visual de elite, de plataforma profissional**, com imagem, profundidade e movimento, sem virar bagunça.

- Laranja e branco continuam como cores principais.
- Tudo precisa ficar bonito e legível no tema claro, no escuro, no computador e no celular.
- Capricho no visual não pode deixar o site lento.

## 2. O que não muda

- Tudo o que está em "O que não muda" no primeiro prompt continua valendo: partida até 11 no truco, salas, taxa de 10% e **só fichas fictícias**, sem "R$".
- Quem decide o resultado é o servidor. A tela só mostra.
- Itens da loja são só visuais e nunca dão vantagem no jogo.

**Três coisas do primeiro prompt mudam aqui.** Vale o que está neste arquivo:

| Assunto | Antes | Agora |
|---|---|---|
| Força da tacada | Contador de 0 a 100 | Raio colorido, sem número (Etapa 15) |
| Itens comprados | Ficavam no perfil | Ficam na aba Inventário (Etapa 12) |
| Fundo da loja | Aparecia nas páginas e sumia no jogo | Aparece só dentro do jogo (Etapa 12) |

## 3. Como trabalhar

Faça **uma etapa por vez**, na ordem abaixo. Ao fim de cada uma:

1. rode os testes que já existem e crie testes para as regras novas;
2. abra o site e use de verdade, em tela de computador e de celular;
3. me mostre uma imagem de como ficou e diga em poucas linhas o que mudou e o que faltou;
4. espere o meu ok para começar a próxima.

Peça minha autorização antes de baixar arquivos, criar conta em serviço externo ou usar algo pago, inclusive gerador de imagem que gaste créditos.

---

## Etapa 11: início, logo e jogadores ao vivo (feita em 22/12/2026)

**Salas abertas**
- Essa parte da página inicial está feia, principalmente os ícones. Refaça do zero.
- Cada modalidade (Truco Paulista, Truco Mineiro, Bola 8, Bola 9 e Brasileira) ganha um card grande, com imagem própria, nome, quantas pessoas estão jogando e o botão Jogar.
- Nada de ícone genérico de linha fina. Os cinco cards precisam parecer da mesma família e ser reconhecidos sem ler o nome.

**Logo**
- Clicar no logo Cai Dentro, no topo, volta para o alto da página inicial, **de qualquer tela**. Hoje isso já funciona nas páginas comuns, mas não dentro da partida.
- Durante uma partida, o clique abre primeiro a confirmação de saída que já existe, para ninguém perder fichas sem querer.

**Jogadores ao vivo**
- Na página inicial e na aba Salas, mostre quantos jogadores estão na plataforma agora.
- Mostre também quantos estão em cada modalidade e, na aba Salas, em cada sala. Os números se atualizam sozinhos.
- **Só números reais**, contados pelo servidor. Nunca invente nem aumente. Quem abriu o site em duas abas conta uma vez, e o robô não conta.
- Quando não houver ninguém, use um convite, como "Seja o primeiro a cair dentro", em vez de um zero sem graça.

**Pronto quando:** eu entrar com duas contas, jogar uma partida e ver os números subirem e descerem certo nas duas telas.

## Etapa 12: avatares, inventário e fundo de jogo (feita em 22/12/2026)

**Avatares**
- Crie **6 avatares prontos**, com cara de Cai Dentro e bem diferentes entre si. Eles substituem a letra que aparece hoje para quem não tem foto.
- Conta nova já começa com um deles. As contas atuais sem foto também ganham um.
- No perfil, um botão abre a escolha: os 6 modelos e a opção **Enviar minha foto**, que já existe e continua com os mesmos limites de segurança.
- O avatar aparece em todo lugar: topo, partida, ranking, amigos e torneios.

**Inventário**
- Nova aba **Inventário** no menu, com tudo o que a pessoa tem, separado em tacos, cartas, mesas e fundos.
- É ali que se troca de skin. Mostre com clareza o que está em uso e deixe trocar com um clique, com prévia grande.
- Ao comprar, o item **sai da loja na hora** e vai para o inventário, com uma pequena animação e o botão "Usar agora".
- Os itens gratuitos ficam direto no inventário de todos, não na loja.
- Quando a pessoa já tiver tudo de uma categoria, a loja diz isso em vez de ficar vazia.
- Tire a parte "Meus itens" do perfil. Ninguém pode perder o que já comprou.

**Fundo de jogo**
- O fundo comprado aparece **somente dentro da partida**, em volta da mesa, no truco e na sinuca. Em qualquer outra tela, inclusive na de vitória ou derrota, ele não aparece.
- Troque o nome da categoria de "Fundo do site" para "Fundo de jogo" e refaça as prévias, mostrando a mesa com o fundo em volta.
- Como agora ele é visto só no jogo, pode ser mais forte e bonito, sem atrapalhar cartas, bolas, placar e botões. No celular, garanta que ele também seja visto.

**Pronto quando:** eu comprar um item de cada tipo, achar todos no inventário, trocar por lá e ver o fundo só durante a partida.

## Etapa 13: ranking de elite (feita em 22/12/2026)

- As informações e as regras estão boas e ficam como estão. O que muda é o **design**, que está feio.
- Atrás do pódio entra uma **capa grande e chamativa**, com clima de final de campeonato. Uma para o truco e outra para a sinuca.
- Pódio com profundidade, luz e materiais de verdade em ouro, prata e bronze. O primeiro lugar é a estrela, com coroa ou troféu. Fotos grandes e prêmio de cada um bem visível.
- A tabela abaixo segue o mesmo nível: mais respiro, foto maior e destaque para o top 10 e para a minha linha.
- Uma entrada animada curta ao abrir a aba, que respeita quem desligou animações no aparelho.
- Pense também no pódio com lugares vazios, no começo do mês. Ele precisa continuar bonito.

**Pronto quando:** a aba parecer a página de um campeonato profissional, com nomes curtos, longos e lugares vazios.

## Etapa 14: capas dos torneios (feita em 22/12/2026)

- Cada torneio ganha uma **imagem de capa própria, que representa o nome dele**. Exemplos: Rei da Mesa com uma coroa sobre a mesa de sinuca, Café com Truco com xícara e baralho, Coruja do Pano Verde com uma coruja à noite.
- As capas são da mesma família visual, para o conjunto parecer uma coleção.
- A capa aparece no card da lista e bem grande na página do torneio, com nome, horário e prêmio legíveis por cima.
- A situação (aberto, acontecendo, encerrado) continua fácil de ver.
- No Admin, ao criar ou editar um torneio, eu escolho uma capa da coleção ou envio a minha.
- Comece com artes criadas por você. Se achar que imagens de um gerador ficariam muito melhores, me mostre um exemplo e o custo antes.

**Pronto quando:** eu reconhecer cada torneio só pela imagem.

## Etapa 15: taco e força na sinuca (feita em 22/12/2026)

**Taco**
- Dá para pegar o taco **clicando direto em cima dele** e girar em volta da bola branca para mirar, com mouse ou dedo. Mirar arrastando na mesa continua funcionando.
- Puxar o taco para trás e soltar **dispara a tacada**. Girar o taco sem puxar só muda a mira, nunca dispara.
- Voltar o taco ao começo antes de soltar cancela.

**Força**
- Ao puxar o taco, um raio de força em volta da bola branca começa a **crescer e diminuir sem parar**, sozinho.
- **Sem nenhum número.** Quem mostra a força é o tamanho e a cor:
  - fraca: raio pequeno e verde;
  - média: raio médio e amarelo;
  - forte: raio grande e vermelho.
- A cor muda aos poucos de uma para a outra. A força da tacada é a do **momento em que eu solto**.
- A velocidade é igual para todos, em todas as salas, e fácil de ajustar depois. Dá para acertar uma tacada fraca de propósito, mas exige atenção.
- A barra de baixo, usada no celular e no teclado, segue a mesma lógica e também perde o número.
- Atualize o texto das regras.

**Pronto quando:** eu conseguir dar uma tacada fraca, uma média e uma forte de propósito, com mouse e com dedo, sem nenhuma sair sem querer.

---

## Novas ideias

_(Espaço para o que eu for adicionando. Encaixe cada ideia na etapa certa e me avise se ela contradiz algo acima.)_

---

**Continue pela primeira etapa ainda não feita.** Leia o código, me diga em até 5 linhas o que vai fazer e siga.
