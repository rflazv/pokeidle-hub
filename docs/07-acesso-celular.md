# 07 · Acesso pelo celular (iPhone)

## Formato

Uma **PWA** (aplicação web instalável) servida pelo próprio app do PC. No Safari, você abre o endereço uma vez e usa **Compartilhar → Adicionar à Tela de Início**. Ela abre em tela cheia, com ícone próprio, como um app.

Por que não um app nativo de iOS: publicar na App Store ou instalar por fora exige conta de desenvolvedor da Apple e reassinar o app periodicamente. Uma PWA não exige nada disso e entrega o necessário: tela cheia, toque e, a partir do iOS 16.4, notificações.

## Telas

### 1. Painel (tela inicial)

Um cartão por conta, em lista:

```text
┌───────────────────────────────┐
│ ● Ash            Nv 312       │
│ Hunt: Rota 47                 │
│ 41,2k moedas/h · 88k XP/h     │
│ 12 capturas · 0 shiny hoje    │
│ Poções 140 · Revives 22       │
│ Online há 6h 12min            │
│ CPU 3% · RAM 410 MB      ›    │
└───────────────────────────────┘
```

- No topo, o resumo do dia (moedas, XP, capturas e shinies somados) e o estado do PC (online, CPU e RAM totais).
- Atualizações a cada 5 segundos, só com números, sem imagem.
- **Alternar para miniaturas:** mostra uma imagem de cada conta a 1 quadro por segundo (perfil "miniatura").
- Puxar para baixo: atualizar agora.

### 2. Conta (tela cheia)

- A imagem da conta ocupa a tela, no perfil "tela cheia" (até 15 fps).
- **Toque = clique** na posição correspondente da página. **Arrastar = rolar.** **Pinça = zoom** local na imagem, sem mudar o jogo.
- Botão de teclado: abre o teclado do iPhone e envia o texto para o campo focado no jogo (chat, busca do mercado).
- Barra inferior: voltar, recarregar conta, qualidade (automática, econômica, tela cheia) e o indicador de latência.
- Girar o celular para paisagem aproveita melhor a tela.

### 3. Eventos

Lista do que aconteceu: shiny capturado, conta parou, recarga automática, desconexão, conta precisa de você.

### 4. Ajustes

Qualidade padrão, desconectar este aparelho e informações do PC.

## Layout do jogo no celular

O jogo tem um layout próprio para celular (`mobile.css`). Quando você assume uma conta pelo iPhone, há duas formas de mostrar:

| Modo | Como funciona | Vantagem | Desvantagem |
|------|---------------|----------|-------------|
| **Espelho** | A página mantém o tamanho de PC; o celular vê a imagem reduzida | O que você vê no PC e no celular é igual | Botões pequenos no celular |
| **Layout de celular** | A página da conta passa a se comportar como um celular (`Emulation.setDeviceMetricsOverride` com a largura do iPhone e `mobile: true`) enquanto o celular estiver no controle | Interface do jogo pensada para toque | Se a conta estiver visível no PC, ela também fica com o layout de celular lá |

Proposta: usar **layout de celular automaticamente quando a conta não está visível no PC**, e espelho quando está. Isso está em [decisões em aberto](10-roadmap-e-riscos.md#decisões-em-aberto).

## Transporte

- **Um WebSocket** por aparelho, em `/ws`.
- **Mensagens de controle** em JSON, validadas com zod nos dois lados. Exemplos: `assinar-painel`, `assistir {conta, perfil}`, `parar`, `toque {x, y, tipo}`, `rolar {dx, dy}`, `texto {valor}`, `recarregar {conta}`, `ack {quadro}`.
- **Quadros** em binário: 1 byte de conta, 4 bytes de número do quadro e o JPEG em seguida. Sem base64.
- A PWA desenha cada quadro com `createImageBitmap` num `<canvas>` e confirma o recebimento (`ack`). Sem confirmação, o PC não manda o próximo.
- **Coordenadas:** o celular envia a posição normalizada (0 a 1) dentro da imagem; o PC converte para pixels CSS da página.
- **Batimento:** ping a cada 10 segundos. Sem resposta por 20 segundos, o PC derruba a conexão e desliga as capturas.
- **Página escondida:** quando a PWA vai para segundo plano (`visibilitychange`), ela pede `parar`. O iOS suspende a PWA de qualquer forma; o batimento cobre os casos em que a mensagem não chega.

## Captura no PC

- Feita pelo **Chrome DevTools Protocol** (`webContents.debugger`): `Page.startScreencast` com formato JPEG, qualidade, largura e altura máximas do perfil, e `Page.screencastFrameAck` para o controle de fluxo.
- O Chromium já entrega o JPEG pronto; o processo principal só repassa.
- **A validar no experimento S2:** se a conta está escondida (fora da janela), ela não gera quadros. Opções, em ordem de preferência:
  1. Reanexar a view fora da área visível enquanto o celular assiste.
  2. `webContents.capturePage(undefined, { stayHidden: true })` num laço com o fps do perfil, codificando com `NativeImage.toJPEG(qualidade)`.
- Toques e teclado são injetados com `Input.dispatchMouseEvent`, `Input.dispatchTouchEvent` e `Input.insertText`, também via CDP.

## Rede

### Em casa (v1)

- O servidor escuta na rede local, na porta **47 820** (configurável), só em interfaces privadas (192.168.x.x, 10.x.x.x, 172.16–31.x.x).
- Na primeira execução, o Windows pergunta se o app pode usar a rede: liberar **só em redes privadas**.
- Endereço: `http://<ip-do-pc>:47820`, que vem embutido no QR code de pareamento.
- Limitação: sem HTTPS, o iOS não ativa *service worker* nem notificações. O painel, as miniaturas e o controle funcionam normalmente.

### Fora de casa

Previsto para a fase 5. Opções:

| Opção | Como | Prós | Contras |
|-------|------|------|---------|
| **Tailscale** | App Tailscale no PC e no iPhone; `tailscale serve` publica a porta do app com HTTPS na rede privada | Grátis para uso pessoal, HTTPS válido, nada exposto na internet | O app do iPhone é classificado como VPN (ver [ressalva](02-regras-do-jogo.md#ressalva-sobre-o-acesso-fora-de-casa)). O PC **não pode** usar exit node. |
| **Cloudflare Tunnel + Access** | `cloudflared` no PC publica o app num domínio seu, protegido por login | Sem app de VPN no iPhone, HTTPS válido | Precisa de um domínio na Cloudflare; o painel fica acessível pela internet (atrás do login) |
| **Só rede local** | Nada a configurar | Mais simples e mais seguro | Só funciona no Wi-Fi de casa |

Em todas as opções, o tráfego do jogo continua saindo do PC pela internet residencial.

### Notificações (fase 5, com HTTPS)

Web Push para a PWA instalada (iOS 16.4+): shiny capturado, conta parada que não voltou sozinha e PC offline. O último aviso exige um serviço externo, porque o PC desligado não consegue avisar sozinho, então fica para depois da v1.
