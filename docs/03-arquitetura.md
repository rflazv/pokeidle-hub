# 03 · Arquitetura

## Visão de cima

Um único app Electron no Windows. Ele é, ao mesmo tempo:

1. **O navegador das contas.** Cada conta é uma página do jogo, isolada das outras, renderizada nativamente pela GPU do PC.
2. **A janela do PC.** Uma interface fina em volta das contas: barra superior, cabeçalho de cada conta e grade.
3. **O servidor do celular.** Um servidor HTTP + WebSocket local que entrega o painel (PWA) e, sob demanda, imagens das contas.

```mermaid
flowchart LR
    subgraph PC["PC Windows (internet residencial)"]
        direction TB
        Main["Processo principal (Electron/Node)<br/>Gerente de contas · Monitor de saúde<br/>Coletor de números · Servidor do celular"]
        Shell["Interface do PC<br/>(React)"]
        A1["Conta 1<br/>partição persist:conta1"]
        A2["Conta 2<br/>persist:conta2"]
        A3["Conta 3<br/>persist:conta3"]
        A4["Conta 4<br/>persist:conta4"]
        DB[("Disco local<br/>config · sessões · histórico")]
        Main <--> Shell
        Main <-->|"IPC + CDP"| A1 & A2 & A3 & A4
        Main <--> DB
    end
    Game["pokeidle.io"]
    Phone["iPhone<br/>PWA no Safari"]
    A1 & A2 & A3 & A4 <-->|"HTTPS/WebSocket do jogo"| Game
    Phone <-->|"Wi-Fi de casa (v1)<br/>túnel opcional (fase 5)"| Main
```

A regra central do desenho: **só as páginas das contas falam com o pokeidle.io**, e todas saem pela rede do PC. O celular fala apenas com o processo principal.

## Componentes

### Processo principal (`src/main`)

| Módulo | Responsabilidade |
|--------|------------------|
| `contas` | Cria, liga, desliga e remove contas. Garante o limite de 4. Cada conta tem um id estável (`conta1`…`conta4`), um apelido e a partição `persist:<id>`. |
| `visoes` | Cria um `WebContentsView` por conta ligada, posiciona na janela conforme o layout e destaca da janela quando a conta não está na tela (ver [desempenho](05-desempenho.md)). |
| `saude` | Vigia cada conta: renderer que caiu (`render-process-gone`), página travada (`unresponsive`), jogo desconectado e farm parado. Recarrega com limite de tentativas por hora. |
| `coletor` | Recebe os números lidos pelo script de leitura de cada conta, calcula taxas por hora e grava o histórico. |
| `metricas` | Lê CPU e RAM por processo (`app.getAppMetrics()`) e associa cada processo à sua conta. |
| `remoto` | Servidor HTTP + WebSocket para o celular: entrega a PWA, autentica o aparelho, envia números, envia quadros sob demanda e repassa toques. |
| `captura` | Liga e desliga a captura de tela de uma conta via Chrome DevTools Protocol (`webContents.debugger`), com limite de quadros por segundo e qualidade. |
| `energia` | Mantém o Windows acordado enquanto houver conta caçando (`powerSaveBlocker`) e cuida da bandeja e do início com o Windows. |
| `armazenamento` | Configuração (JSON) e histórico (SQLite embutido do Node, `node:sqlite`), em `%APPDATA%\PokeIdleHub`. |

### Páginas das contas

- Uma `WebContentsView` por conta, carregando `https://pokeidle.io/app`.
- `session.fromPartition('persist:contaN')`: cookies, `localStorage`, IndexedDB e cache próprios, salvos em disco. Você loga uma vez por conta.
- **Script de leitura** (*preload*) num mundo isolado (`contextIsolation: true`): o jogo não enxerga o script, e o script só **lê** a tela e envia números ao processo principal. Ele não clica nem altera nada no jogo.
- Navegação travada no domínio do jogo e no domínio do captcha da Cloudflare. Links externos abrem no navegador padrão do Windows.

### Interface do PC (`src/shell`)

Uma `WebContentsView` própria, por cima ou ao redor das contas, com a barra superior e os cabeçalhos. Ela não desenha o jogo: o jogo é a própria página da conta, posicionada pelo processo principal. Detalhes em [App no PC](06-app-pc.md).

### PWA do celular (`src/celular`)

Aplicação web estática servida pelo processo principal. Conversa por um único WebSocket. Detalhes em [acesso pelo celular](07-acesso-celular.md).

## Processos do Windows

O Electron usa o modelo de processos do Chromium. Com 4 contas ligadas, o Gerenciador de Tarefas mostra aproximadamente:

| Processo | Quantidade | Observação |
|----------|-----------|------------|
| Principal (browser) | 1 | Node + gerência de janelas; deve ficar leve |
| GPU | 1 | Compartilhado por todas as contas |
| Serviço de rede e utilitários | 1–3 | Compartilhados |
| Renderer de conta | 1 por conta | Inevitável: partições diferentes não compartilham processo |
| Renderer da interface | 1 | Pequeno |

A maior parte do consumo vem dos renderers das contas, ou seja, do próprio jogo. A otimização foca em fazer esses renderers trabalharem o mínimo quando ninguém está olhando, e em não adicionar peso por cima (ver [desempenho](05-desempenho.md)).

## Fluxos principais

### Primeiro uso

1. O app abre com 1 conta e o botão "adicionar conta" (até 4).
2. Cada painel mostra a tela de login do jogo. Você loga e resolve o captcha.
3. O script de leitura detecta o nick e passa a usá-lo como apelido da conta.
4. Na barra superior, "Conectar celular" mostra um QR code (ver [segurança](09-seguranca-e-privacidade.md#pareamento)).

### Janela minimizada ou na bandeja

1. As páginas das contas são destacadas da janela: o Chromium para de desenhar quadros para elas.
2. Os timers e conexões continuam ativos (`backgroundThrottling: false`), então o jogo continua caçando.
3. O monitor de saúde segue vigiando cada conta.

### Celular abre uma conta

1. A PWA pede `assistir conta2`.
2. O processo principal liga a captura daquela conta com fps e qualidade do perfil "tela cheia".
3. Cada quadro é enviado por WebSocket como binário. A próxima captura só é liberada depois que o celular confirma o recebimento, então um celular lento recebe menos quadros em vez de acumular atraso.
4. Toques viram eventos de mouse/toque injetados na página via CDP.
5. Ao sair da tela, bloquear o celular ou perder a conexão por mais de alguns segundos, a captura é desligada.

### Conta travada

1. O coletor percebe que XP e moedas não mudam há N minutos (padrão: 5) com uma hunt selecionada, ou o jogo mostra desconexão.
2. O monitor recarrega a página. Se isso falhar 3 vezes na mesma hora, marca a conta como "precisa de você" e avisa no PC e no celular.

## Estrutura de pastas prevista

```text
src/
  main/          processo principal (contas, visoes, saude, coletor, remoto, ...)
  preload/       script de leitura das contas e ponte da interface do PC
  shell/         interface do PC (React)
  celular/       PWA do iPhone (React)
  compartilhado/ tipos e esquemas das mensagens (zod), usados pelos três lados
docs/            esta especificação
```
