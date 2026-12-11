# Fodinha — a mesa tá posta

Jogo no navegador para uma pessoa e cinco bots: Cotoco, Oreiudo, Babão, Tartaro e Gordão. Interface em português, mesa de madeira, baralho espanhol ilustrado com acabamento gasto e pontuação em palitos. Funciona em computador e celular.

## Abrir sem servidor

Baixe `Fodinha.html` e abra o arquivo em um navegador comum. O jogo inteiro está embutido nesse arquivo e funciona offline, sem login, fontes remotas ou arquivos auxiliares. O visualizador de código do Codex pode restringir JavaScript; nesse caso use “Salvar como” e abra o arquivo salvo no navegador.

## Rodar

Requer Node.js 20 ou mais recente. Sem dependências de produção.

```sh
cd /workspace/fodinha
npm start
```

O servidor atende em `0.0.0.0:3000`. `npm start` recompila automaticamente o HTML portátil. Depois de editar os arquivos-fonte, rode `npm run build` para atualizar `index.html` e `Fodinha.html`. Para testar a lógica: `npm test`.

## Regras implementadas

- 40 cartas: 4, 5, 6, 7, 10, 11, 12, 1, 2, 3 em ordem crescente de força.
- A carta seguinte à vira é manilha; depois de 3 vem 4. Manilhas: paus > copas > espadas > ouros. Demais naipes não desempatarão cartas de mesmo valor.
- Cada participante chama quantas vazas vai ganhar antes da primeira jogada.
- Toda rodada de uma carta é cega: cada jogador vê as cartas dos outros e não vê a própria. Com duas ou mais cartas, só a própria mão é visível.
- Penalidade = diferença absoluta entre chamada e vazas ganhas. Com 5 pontos ou mais, o jogador sai. Qualquer eliminação reinicia a próxima rodada com uma carta cega.
- Escolhas antes da partida: proibir ou permitir fechar a soma das chamadas; segunda maior vence ou não em empate; após 6 cartas, diminuir até 1 ou voltar direto para 1.
- Se o segundo maior valor também empatar, a vaza fica sem vencedor. Nas vazas sem vencedor, quem abriu volta a abrir a seguinte.
- Quem ganha uma vaza abre a seguinte. A posição inicial das chamadas e da saída gira entre os jogadores vivos a cada rodada.
- Vence o último sobrevivente. Se todos atingirem 5 pontos na mesma rodada, a partida termina sem vencedor.
- Não há obrigação de seguir naipe. Essa interpretação e o empate do segundo maior valor estão descritos em “Como jogar”.

## Estrutura

`index.template.html` é o modelo da página; `build.mjs` embute os estilos e o JavaScript nos arquivos finais. `engine.mjs` é o motor independente da interface e aceita um gerador aleatório injetado para testes. `app.mjs` apresenta a mesa e agenda as ações dos bots. `style.css` contém as texturas e a adaptação para celular. As cartas usam a imagem do baralho espanhol fornecida pelo usuário, com os valores 8 e 9 excluídos do jogo; os retratos são SVGs em código. O baralho é embutido no HTML para funcionar offline. O HTML gerado usa fontes locais e não depende de requisições externas.

Os bots usam heurísticas simples. Nas chamadas cegas não consultam a própria carta; nas outras chamadas e jogadas não consultam mãos adversárias ocultas. As opções são salvas localmente, mas o progresso da partida não: atualizar a página começa uma nova mesa.

## Validação

`npm test` cobre a hierarquia, manilhas, empates, chamadas, penalidades, eliminação, sequência de cartas, rotação de saída, informação oculta e 120 partidas completas com sementes reproduzíveis nas oito combinações de opções.

`node browser-test.mjs` testa o fluxo no Chromium local, telas de computador e celular, chamadas e cartas cegas, transição entre rodadas, eliminação, revanche e diálogos. Instale as dependências de desenvolvimento com `npm ci` antes de rodá-lo.

## Próxima etapa

Salas online não estão implementadas nesta versão. Exigem um servidor que mantenha o estado autoritativo da partida, distribua apenas a informação permitida a cada jogador e gerencie reconexões. O motor separado permite reutilizar as regras nessa etapa.

Validação offline: `PORTABLE=1 OFFLINE=1 node browser-test.mjs`. Executa a partida inteira com o navegador offline, entregando apenas os bytes do HTML por uma rota de teste, e verifica que não há requisições de arquivos auxiliares.

## Marcadores e disposição da mesa

Os dois grupos CHAMOU e FEZ usam grãos de milho. Palitos aparecem somente no placar lateral, como penalidades. Quem vence uma disputa “ganhou a mão”; “tomou” indica apenas a diferença entre o palpite e o número de mãos feitas. O resumo final lista todos os penalizados e os respectivos pontos, ou “Ninguém tomou nada”.

Os bots aguardam de 1,4 a 2 segundos por ação. A última carta continua automática depois das chamadas e respeita a vez de cada jogador. O monte sobrepõe levemente a vira, sem legenda de manilha.

A mão local fica em leque na borda inferior, com corte parcial na base e cantos superiores visíveis. Ao passar o cursor ou focar uma carta, ela sobe para facilitar a escolha.

As chamadas são feitas na própria mesa, ao lado do monte e da vira. Durante essa fase o bloco inferior fica oculto. A frase é “chama direito dps ve se acerta”.

O monte e a vira mudam para baixo e para a esquerda depois das chamadas. As cartas mantêm a arte original, sem índices sobrepostos. Passar o mouse ou focar uma carta aberta da mão destaca a carta inteira, inclusive fora da vez. O destaque não autoriza jogadas fora da vez e nunca revela a carta cega. A carta virada no monte também pode ser destacada.

O rótulo do baralho é MONTE. Durante as jogadas, ele fica mais abaixo e à esquerda. Os marcadores pessoais CHAMOU e FEZ usam os mesmos grãos dos outros jogadores, com texto reforçado para leitura.

Depois da última mão, a rodada é contabilizada automaticamente após uma breve pausa. O resumo dos pontos fica visível por 3,5 segundos e a próxima rodada começa automaticamente, sem botão de avanço. A partida só para quando há um vencedor ou todos são eliminados. Todas as mãos da mesma rodada avançam automaticamente: o resultado fica visível por 1,6 segundo, as cartas são recolhidas com uma transição de 0,7 segundo, e a próxima mão começa. Quem prefere movimento reduzido recebe a mesma pausa sem animação.

A mesa tem bordas grossas de madeira e sombra de espessura. Os jogadores ficam nas extremidades, com as cartas apoiadas visualmente no retrato circular. O aviso adicional abaixo do placar foi removido.

Os retratos da mesa e as cartas do monte têm tamanhos maiores, adaptados à largura disponível. Nas telas estreitas, as posições das cartas laterais são ajustadas para deixar livre a área das cartas jogadas.
