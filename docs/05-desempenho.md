# 05 · Desempenho (CPU, GPU e RAM)

## De onde vem o consumo

Inspecionando o cliente do jogo (versão `1.510.10`, em 02/12/2026):

- O mapa é desenhado num `<canvas>` com **WebGL**, cerca de 800×416 pixels, mais alguns canvas pequenos de sprites.
- A página tem perto de **6.900 elementos** de HTML (painéis, equipe, chat, mercado).
- O código vem dividido em dezenas de módulos (`campo.mjs`, `tabuleiro.mjs`, `sessao-hunt.mjs`…) e um script de estatísticas da Cloudflare.
- O login usa o captcha **Cloudflare Turnstile**.

O consumo, então, se divide em três partes:

| Parte | Recurso | Quando acontece |
|-------|---------|-----------------|
| Lógica do jogo (JS, WebSocket, timers) | CPU | **Sempre.** É o que faz a caçada andar; não dá para cortar. |
| Desenho (WebGL, animações, layout) | GPU e CPU | Só precisa acontecer **quando alguém está vendo**. |
| Memória da página | RAM | Proporcional ao número de contas ligadas. |

A estratégia é: **lógica sempre ligada, desenho só sob demanda, contas desligadas não ocupam nada.**

## Estados de cada conta

| Estado | Quando | O que roda | Custo esperado |
|--------|--------|------------|----------------|
| **Em foco** | Conta aberta em tela cheia no PC | Tudo, nativo, fps do monitor | Igual a uma aba do Chrome em primeiro plano |
| **Na grade** | Visível num quadrante do PC | Tudo, nativo, área menor | Pouco menos que em foco (menos pixels) |
| **Escondida** | Janela minimizada, na bandeja ou conta fora da grade | Lógica e rede; **sem desenho** | CPU da lógica, GPU perto de zero |
| **Assistida pelo celular** | Celular abriu a conta | Lógica + desenho + captura JPEG limitada | Escondida + captura no fps escolhido |
| **Desligada** | Você desligou a conta | Nada (sessão fica salva em disco) | Zero |

## Técnicas

### 1. Manter a caçada viva sem desenhar

- `backgroundThrottling: false` em cada conta: o Chromium não segura timers nem pausa a página quando ela some da tela. A Page Visibility API continua dizendo "visível" para o jogo.
- Opções de linha de comando do Chromium que impedem que a página seja tratada como fundo: `disable-background-timer-throttling`, `disable-renderer-backgrounding` e `disable-backgrounding-occluded-windows`.
- Quando a conta não aparece na janela, ela fica **anexada e invisível** (`setVisible(false)`) no modo seguro, que é o padrão: o jogo roda igual a uma aba visível e nada é enviado para a tela.
- O modo **economia máxima** remove a view da janela. O [experimento S1](experimentos.md) mostrou que isso reduz o `requestAnimationFrame` para cerca de 0,3 por segundo; se o laço do jogo depender dele, a caçada para. Por isso o modo é opcional e precisa ser validado com uma conta real.

### 2. Não adicionar peso por cima

- A interface do PC é estática: React só redesenha quando chega um evento, e números são atualizados no máximo uma vez por segundo. Sem animações, sombras borradas ou vídeos.
- O processo principal não faz trabalho por quadro: os JPEGs do celular já vêm codificados pelo Chromium e são só repassados.
- O script de leitura das contas consulta poucos elementos a cada 5 segundos, em vez de observar a página inteira.
- Requisições que não servem para jogar são bloqueadas por conta via `session.webRequest`, como o script de estatísticas da Cloudflare. **Nunca** bloquear nada do captcha ou do próprio jogo.
- Recursos que o jogo não usa ficam desligados: corretor ortográfico, notificações, câmera, microfone e localização.
- Contas que não estão em foco ficam **sem som** (`setAudioMuted`).
- Imagens animadas (GIF) de contas escondidas ficam paradas (`setImageAnimationPolicy('noAnimation')`), para economizar decodificação.

### 3. RAM

- Cada conta tem seu próprio renderer. Isso é inevitável, porque o isolamento de login exige partições separadas, e é também o que impede uma conta de derrubar outra.
- **Desligar conta** destrói a página e libera toda a memória dela; o login continua salvo.
- **Vigia de vazamento:** depois de 30 minutos de aquecimento, o app guarda a RAM "normal" de cada conta. Se ela passar do dobro, o app avisa. Recarregar sozinho fica como opção, desligada por padrão, porque recarregar no meio de uma captura pode perder o pokémon caído.
- Cache HTTP de cada partição com tamanho máximo, para o disco não crescer sem limite.

### 4. Celular

- **Nada é capturado sem alguém olhando.** A captura liga quando a PWA pede e desliga quando o celular sai da tela, bloqueia ou some.
- **Controle de fluxo:** o PC só tira a próxima captura (`Page.captureScreenshot`) depois que o celular confirma ter desenhado a anterior. Rede lenta significa menos quadros, nunca fila acumulada. O `Page.startScreencast` previsto antes não gera quadros com a conta invisível ([experimentos](experimentos.md)).
- **Perfis de captura:**

| Perfil | Uso | Largura máx. | fps máx. | Qualidade JPEG |
|--------|-----|--------------|----------|----------------|
| Miniatura | Grade de contas no celular | 360 px | 1 | 50 |
| Tela cheia | Jogar uma conta | Largura da tela do celular × densidade | 15 | 70 |
| Econômico | 4G ou bateria fraca | 50% da tela cheia | 5 | 50 |

- O **painel de números** não usa imagem nenhuma: são poucos bytes por conta a cada 5 segundos. É o modo padrão do celular.

## Como medir

### Métricas dentro do app

- `app.getAppMetrics()` a cada 2 segundos: CPU (%) e memória (*working set*) de cada processo. O renderer de cada conta é identificado por `webContents.getOSProcessId()`.
- Exibidas no cabeçalho de cada conta, na barra superior (total) e no painel do celular.

### Protocolo de benchmark

Rodado antes e depois de cada otimização, no mesmo PC, com as mesmas 4 contas na mesma hunt:

| Cenário | Descrição |
|---------|-----------|
| **Base** | 4 contas em 4 perfis do Chrome, janelas lado a lado |
| A | App com 4 contas em grade 2×2, janela em primeiro plano |
| B | App com a janela minimizada |
| C | App na bandeja + celular no painel de números |
| D | App na bandeja + celular assistindo 1 conta em tela cheia |

Para cada cenário, depois de 5 minutos de aquecimento:

- **CPU:** média de 10 minutos do total do app (`typeperf "\Process(*)\% Processor Time"` ou métricas internas).
- **GPU:** média de 10 minutos de `\GPU Engine(*engtype_3D)\Utilization Percentage` filtrado pelos PIDs do app.
- **RAM:** soma do *working set* de todos os processos do app, média e pico.
- **Farm:** XP e moedas ganhos nos 10 minutos. **Uma otimização só vale se o farm continuar igual.**

Os resultados ficam numa tabela em `docs/benchmarks.md`, com data, versão do jogo e versão do app.

### Metas

As metas são relativas, porque o consumo absoluto depende do PC e de versões futuras do jogo:

1. **B e C com GPU perto de zero.**
2. **B e C com CPU bem abaixo de A**, sobrando só a lógica do jogo.
3. **A não pior que a Base** na mesma resolução.
4. **D só um pouco acima de C**, com o custo da captura proporcional ao fps escolhido.
5. **Farm igual em todos os cenários.**
