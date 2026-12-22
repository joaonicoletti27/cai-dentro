# Prompt: Cai Dentro, próxima versão

Você vai evoluir o **Cai Dentro**, um site brasileiro de truco (paulista e mineiro) e sinuca (bola 8, bola 9 e brasileira), 1 contra 1, em que os jogadores apostam fichas entre si e a casa fica com uma pequena taxa. O site já existe e funciona. Leia o código antes de mexer e evolua o que está lá, sem recomeçar do zero.

Eu não sou programador. Fale comigo em português simples. Nas escolhas pequenas, decida você e me conte depois. Pergunte só o que mudar dinheiro, regra do jogo ou segurança.

## 1. A sensação que eu quero

Truco e sinuca são os jogos do brasileiro que está fora de casa, no bar, com os amigos. O Cai Dentro leva isso para a tela com **cara de plataforma profissional, não de joguinho**.

- Referência de clima: Betano e Superbet. Use só como inspiração, sem copiar marca, tela ou texto.
- Laranja e branco como cores principais, com o design V2 atual como base.
- Fácil de entender de primeira: a pessoa bate o olho e sabe onde clicar.
- Movimento rápido e fluido, tanto no computador quanto no celular.

## 2. O que não muda

- Partida única até 11 pontos no truco. Sem melhor de 3.
- Salas de 0,25 / 1 / 2 / 5 / 10 / 25 / 50 / 100 / 200 / 500 / 1.000 / 2.000 fichas.
- Taxa de 10% somada à entrada (a sala de 0,25 custa 0,28). O vencedor leva o pote inteiro.
- **Tudo em fichas fictícias**, sem pagamento de verdade e sem mostrar "R$", até eu avisar que a parte legal está resolvida.
- Quem decide o resultado é o servidor. A tela só mostra. As cartas do adversário nunca são enviadas para o meu navegador.
- Treino contra o robô continua de graça.

## 3. Como trabalhar

Faça **uma etapa por vez**, na ordem abaixo. Ao fim de cada uma:

1. rode os testes que já existem e crie testes para as regras novas;
2. abra o site e jogue de verdade, em tela de computador e de celular;
3. me diga em poucas linhas o que mudou e o que ficou faltando;
4. espere o meu ok para começar a próxima.

Peça minha autorização antes de baixar arquivos, criar conta em serviço externo ou usar algo pago.

---

## Etapa 1: mesa de truco (feita em 22/12/2026)

**Cartas**
- Ao jogar, a carta sai da mão, voa até a mesa, gira um pouco e assenta, com sombra e um leve impacto. A do adversário faz o mesmo, vindo do lado dele.
- No começo da mão, as cartas são distribuídas uma a uma e a vira é virada por último.
- No fim da rodada, a carta vencedora ganha destaque antes de a mesa ser limpa.

**Placar de tentos**
- Um placar bonito e chamativo, com foto e nome de cada lado, para saber na hora quem é quem e quem está ganhando.
- Tentos marcados visualmente até 11, além do número grande. Quem está na frente fica em destaque.
- Quando alguém pontua, os tentos entram com animação.
- Mostrar também quanto vale a mão e quem ganhou cada rodada.

**Mesa com personalidade**
- Feltro verde e moldura de madeira continuam. O logo Cai Dentro entra no centro, como se fosse estampado no tecido, com escritos e detalhes da marca em volta.
- A estampa nunca pode atrapalhar a leitura das cartas.

**Pedido de truco**
- Abre uma janela bem grande no meio da tela, com "TRUCO!" em destaque, quem pediu, quanto a mão passa a valer e o tempo para responder.
- Três botões grandes: **Aceitar**, **Correr** e **Pedir seis**. Conforme o jogo sobe, o terceiro vira nove e depois doze, e some quando não houver mais aumento.
- Os valores vêm da regra de cada modalidade: paulista 1, 3, 6, 9, 12 e mineiro 2, 4, 8, 10, 12. Mostre sempre o valor em pontos, para ninguém se confundir.
- Minhas cartas e a vira continuam visíveis enquanto decido. Quem pediu vê "Esperando resposta".

**Pronto quando:** eu jogar uma partida inteira de cada modalidade e nenhuma animação travar, atrasar ou deixar clicar duas vezes.

## Etapa 2: mesa de sinuca (feita em 22/12/2026)

**Bolas de verdade**
- A bola **desliza** logo após a pancada e depois **rola**, perdendo velocidade bem devagar até parar.
- Quanto mais força, mais longe ela vai. Nenhuma bola pode parar de repente.
- A batida entre bolas passa a energia de forma natural, e a saída espalha o triângulo de verdade.
- As bolas giram na tela enquanto andam, com número e listra acompanhando.
- Servidor e tela usam a mesma física e precisam chegar ao mesmo resultado. Ajuste também o robô, a linha de mira e os limites de tempo. Uma tacada forte não deve passar de uns 12 segundos.

**Taco e força**
- Puxar o taco para trás escolhe a força. **Soltar dispara a tacada**, sem precisar de outro botão.
- Enquanto puxo, um contador de 0 a 100 sobe e desce junto com o taco, ao lado de uma barra que muda de cor.
- Voltar o taco ao zero cancela a tacada.
- O taco avança e bate na branca antes de ela sair. Tem que funcionar com mouse e com dedo. O efeito na bola continua.

**Bolas que caíram**
- Do lado direito da mesa fica uma canaleta. A bola some na caçapa, aparece no alto da canaleta, desce rolando e para encostada nas outras.
- As bolas ficam ali até o fim, mostrando o que já caiu e, na bola 8, de quem é cada grupo. No celular, adapte sem diminuir a mesa.

**Pronto quando:** tacadas fraca, média e forte parecerem reais, e o resultado for igual para os dois jogadores.

## Etapa 3: salas fáceis de diferenciar (feita em 22/12/2026)

- Hoje os cards são todos iguais. Cada uma das 12 salas ganha **ícone, nome e cor próprios**, com visual mais nobre conforme o valor sobe.
- Agrupe em faixas, como Iniciante, Intermediária, Alta e Lendária, com filtro para ir direto a cada uma.
- O card mostra: entrada, quanto pago, quanto o vencedor leva, XP da sala e gente esperando.
- Salas com alguém na fila aparecem primeiro e chamam atenção.
- Na fila, mostre com clareza em qual sala estou, há quanto tempo, e um botão para sair.
- Tema claro e escuro: segue o navegador e pode ser trocado no perfil. Tudo precisa ficar legível nos dois.

## Etapa 4: XP, ranking e tela final (feita em 22/12/2026)

**XP**
- Quanto mais cara a sala, mais XP. Use esta tabela, que eu poderei mudar depois no Admin:

| Sala | 0,25 | 1 | 2 | 5 | 10 | 25 | 50 | 100 | 200 | 500 | 1.000 | 2.000 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| XP do vencedor | 5 | 10 | 15 | 20 | 30 | 45 | 60 | 80 | 110 | 150 | 200 | 250 |

- Quem perde leva 20% desse XP. Treino não dá XP.
- Para evitar trapaça, partidas repetidas contra a mesma pessoa no mesmo dia rendem cada vez menos XP.

**Ranking**
- **Truco e sinuca nunca se misturam**: cada um tem o seu ranking.
- Visual de tabela de campeonato, com os 3 primeiros em um pódio de Fórmula 1 e o prêmio de cada um na frente. Abaixo, a tabela com posição, foto, nome, partidas, vitórias, aproveitamento e XP do mês. Minha posição fica sempre visível.
- A ordem é pelo XP do mês. Em caso de empate: mais vitórias, depois quem chegou primeiro àquele XP.
- Prêmios: **1º 100, 2º 75, 3º 50**, em cada ranking. Por enquanto, em fichas.
- O ranking zera todo mês, no horário de Brasília, com contador de dias na tela. Os campeões anteriores ficam guardados e o XP total do jogador não se perde.

**Tela final**
- Ao acabar a partida, a tela muda para uma página de vitória ou derrota com: resultado, fichas ganhas ou perdidas, XP ganho subindo em uma barra, posição no ranking e se subiu ou caiu.
- Botões: jogar de novo, trocar de sala e voltar ao início. O botão de adicionar o adversário como amigo entra na Etapa 7, junto com a lista de amigos.

## Etapa 5: sons (feita em 22/12/2026)

- **Sinuca:** taco na branca, bola com bola (mais alto quanto mais forte), tabela, bolas se espalhando e bola caindo na caçapa.
- **Truco:** cartas distribuídas, carta batendo na mesa, som marcante para pedir truco, outro para quem é trucado, aceitar e correr.
- **Geral:** vitória, derrota, partida encontrada, mensagem e convite.
- Os sons acompanham exatamente a animação. Volume e botão de mudo ficam sempre à mão, e a escolha é lembrada.
- Use sons criados no próprio código ou com licença livre para uso comercial.

## Etapa 6: conta e perfil (feita em 22/12/2026; falta colar as chaves do Google e da Brevo)

**Entrar**
- No topo da página inicial, "Entrar" e "Criar conta" abrem uma janela com **Continuar com Google** em destaque e a opção de e-mail e senha.
- Para o Google e para o envio de e-mails, deixe tudo preparado e me explique passo a passo o que eu preciso criar. As chaves ficam fora do código e nunca são escritas no chat.

**Perfil**
- Trocar foto, nick, e-mail e senha, e verificar a conta por e-mail.
- Mostrar nível, XP, vitórias, histórico de partidas e itens comprados.
- Preferências: tema, som e quem pode me chamar.

**Segurança**
- Senhas guardadas com criptografia própria para senha, limite de tentativas, recuperação por e-mail e aviso quando algo importante mudar.
- Trocar e-mail ou senha exige confirmar a identidade.
- Fotos: limite de tamanho, só formatos de imagem, e botão de denunciar.

## Etapa 7: amigos (feita em 22/12/2026)

- Aba na **lateral direita** que abre ali mesmo, sem sair da página. No celular, abre por cima da tela.
- Lista com foto, nome e situação: on-line, off-line ou em partida, dizendo qual jogo. On-line primeiro.
- Buscar pelo nick, mandar, aceitar e recusar pedido.
- Ao clicar no amigo: ver perfil, mandar mensagem e **chamar para partida**, escolhendo jogo e sala. O convite aparece na hora e expira sozinho.
- Incluir bloquear, denunciar e limite contra spam.

## Etapa 8: loja (feita em 22/12/2026)

- Categorias: **tacos, cartas de truco, mesas e fundo do site**.
- Cada item tem imagem, prévia grande, preço em fichas e botão de comprar e usar. Itens comprados ficam no perfil.
- Os itens são só visuais e **nunca dão vantagem no jogo**. Cartas e bolas continuam fáceis de ler com qualquer visual.
- Crie uma primeira coleção com 4 itens por categoria, um deles gratuito.

## Etapa 9: torneios (feita em 22/12/2026)

- Aba "Torneios" com os que estão abertos, acontecendo e encerrados, ao longo do dia, para truco e sinuca.
- Alguns custam fichas para entrar e outros são de graça. Mostre horário, vagas, inscrição, premiação e contagem regressiva.
- Nomes com cara de Brasil: **Rei da Mesa, Sinuca de Buteco, Truco do Meio-Dia**. Sugira mais 10 no mesmo estilo.
- Mata-mata com chave visível, avanço automático, aviso quando chegar a minha vez e derrota para quem não aparecer.
- Se não houver gente suficiente, o torneio é cancelado e a inscrição volta inteira.

## Etapa 10: Admin (feita em 22/12/2026)

Página só para mim, o dono. O bloqueio é feito no servidor, não apenas escondendo o link, e pede uma segunda confirmação de identidade.

- **Painel:** jogadores on-line, partidas ao vivo, movimento de fichas, taxa da casa e cadastros.
- **Jogadores:** buscar, ver histórico, suspender e ajustar fichas, sempre com motivo escrito.
- **Torneios:** criar, editar, cancelar e programar os que se repetem todo dia.
- **Loja:** criar itens, mudar preço, ligar e desligar.
- **Ajustes:** XP por sala e prêmios do ranking.
- **Denúncias e suspeitas:** mensagens denunciadas e duplas que jogam demais entre si.
- Toda ação fica em um registro que ninguém consegue apagar pelo painel.

---

## Decisões em aberto

1. **Prêmios em dinheiro.** Penso em pagar R$ 100, R$ 75 e R$ 50 aos três primeiros. Não implemente pagamento: deixe o prêmio configurável no Admin, em fichas, até eu consultar um advogado.
2. **Venda de fichas ou itens por dinheiro.** Mesma regra: nada de pagamento por enquanto.

## Novas ideias

_(Espaço para o que eu for adicionando. Encaixe cada ideia na etapa certa e me avise se ela contradiz algo acima.)_

---

**As 10 etapas estão feitas.** A continuação está em [PROMPT-CAI-DENTRO-2.md](PROMPT-CAI-DENTRO-2.md).
