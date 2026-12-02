# 08 · Painel de farm

## Objetivo

Saber pelo celular, sem abrir imagem nenhuma, se cada conta está caçando e quanto está rendendo.

## De onde vêm os números

O app **não chama a API do jogo**. Ele só lê o que o jogo já mostra na tela de cada conta:

- Um **script de leitura** (*preload*) roda em cada conta, num mundo isolado: o jogo não enxerga o script, e o script não enxerga as variáveis do jogo, só o HTML da página.
- A cada **5 segundos**, ele lê um conjunto fixo de elementos e envia um objeto pequeno ao processo principal.
- Ele **nunca** clica, digita ou altera a página.

Isso respeita a regra de não sobrecarregar o servidor e não depende de detalhes internos do jogo, só do que é visível.

## Dados coletados

| Campo | Exemplo | Uso |
|-------|---------|-----|
| `nick` | Ash | Nome da conta no app |
| `nivel` | 312 | Painel |
| `moedas` | 1 204 551 | Taxa por hora |
| `xp` | valor ou barra do nível | Taxa por hora |
| `hunt` | Rota 47 | Painel |
| `emCampo` | pokémon ativo e HP | Painel; HP zerado vira evento |
| `itens` | poções, revives, pokébolas | Alerta de estoque baixo |
| `capturasSessao` | 12 | Painel |
| `shinies` | anúncio de shiny da própria conta | Evento e notificação |
| `online` | conectado / desconectado | Saúde da conta |
| `telaLogin` | sim / não | Estado "aguardando login" |

A lista final depende do experimento **S3**: com uma conta logada, mapear onde cada número aparece. O jogo tem um "Hunt Analyser" e um painel de sessão de hunt (`sessao-hunt.mjs`), que provavelmente já mostram parte disso prontos.

## Seletores

- Todos os seletores de HTML ficam num único arquivo (`src/preload/seletores.ts`), cada campo com um seletor principal e alternativas.
- O jogo atualiza com frequência (a versão `1.510.10` aparece nos endereços dos scripts). Quando um campo deixa de ser encontrado, o app:
  1. mostra "—" no lugar do número, sem quebrar o painel;
  2. registra o campo que falhou e a versão do jogo;
  3. lista isso numa tela de **diagnóstico** no PC, para corrigir o seletor rapidamente.

## Cálculos

- **Taxa por hora** (moedas e XP): diferença entre a amostra atual e a de 60 minutos atrás, com janela deslizante. Nos primeiros 60 minutos, extrapola do tempo disponível e mostra "estimado".
- **Parada:** moedas e XP sem mudar por N minutos (padrão 5) com uma hunt selecionada.
- **Online há:** tempo desde a última recarga ou login.
- **Totais do dia:** soma das diferenças desde 00:00 no fuso do Windows.

Gastos (compras no mercado, por exemplo) fazem as moedas caírem. A taxa usa só os ganhos, ignorando quedas, para não mostrar rendimento negativo.

## Armazenamento

- `node:sqlite` em `%APPDATA%\PokeIdleHub\historico.db`.
- **Amostras:** 1 por minuto por conta (os dados de 5 em 5 segundos ficam só em memória). Guardadas por 30 dias.
- **Resumo diário** por conta: guardado sem prazo, porque ocupa poucos bytes.
- **Eventos:** shiny, parada, recarga, desconexão e login. Guardados por 90 dias.

| Tabela | Colunas principais |
|--------|-------------------|
| `amostras` | conta, momento, moedas, xp, nível, capturas |
| `resumo_diario` | conta, dia, moedas ganhas, xp ganho, capturas, shinies, minutos caçando |
| `eventos` | conta, momento, tipo, detalhe |

Nada disso sai do PC, a não ser para o celular pareado.
