# Resultados dos experimentos técnicos

Medições feitas em 02/12/2026 com Electron 45, em Linux com tela virtual (Xvfb). Os números absolutos podem mudar no Windows; as conclusões de comportamento devem ser revalidadas lá com uma conta real.

## S1 e S2 · Conta fora da tela: o jogo continua rodando? Dá para capturar?

Página de teste com um laço de `requestAnimationFrame` desenhando num canvas. Cada linha mede 3 segundos.

| Estado da conta | Quadros do jogo (rAF) | Quadros enviados à tela | `Page.captureScreenshot` |
|-----------------|----------------------|------------------------|--------------------------|
| Anexada e visível | 60/s | 60/s | 22/s |
| **Destacada da janela** (`removeChildView`) | **~0,3/s** | 0 | não testado (`capturePage` trava) |
| Anexada, `setVisible(false)` | 60/s | 0 | 10/s |
| Anexada, 1×1 pixel | 60/s | 0 | – |
| Anexada, fora da área visível | 60/s | 0 | – |
| Janela minimizada | 60/s | 60/s | 27/s (às vezes trava, ver abaixo) |
| Janela minimizada + conta invisível | – | – | 26/s |
| Janela escondida na bandeja | 60/s | 0 | 23/s |

### Conclusões

1. **Destacar a conta da janela quase para o `requestAnimationFrame`.** Se o laço do pokeidle.io depender dele, a caçada para. Por isso o padrão do app é o **modo seguro**: conta anexada e invisível, que roda igual a uma aba visível sem desenhar na tela.
2. O modo **economia máxima** (destacar) continua disponível no menu da bandeja, para testar com uma conta real: se a caçada continuar, ele gasta menos.
3. `Page.startScreencast` não gera quadros com a conta invisível ou com a janela escondida. O app usa **`Page.captureScreenshot` em laço** com controle de fluxo.
4. Dentro do app, com a janela minimizada, o `Page.captureScreenshot` às vezes não responde. O app espera no máximo 1,5 segundo e passa a usar `webContents.capturePage({ stayHidden: true })`, que respondeu em cerca de 20 ms nos testes com a conta anexada.

### Resultado de ponta a ponta

Com a janela do PC minimizada, um iPhone simulado (Playwright, paisagem 844×390) recebeu a conta a **11 quadros por segundo** no perfil "alta". Um toque no campo de usuário focou o campo, e o texto digitado apareceu no jogo.

## S4 · Login e captcha dentro do Electron

As 4 contas carregam a tela de login com o captcha da Cloudflare em partições separadas. O login de verdade ainda precisa ser testado no Windows.

## S3 · Onde estão os números

O HTML do jogo (versão 1.510.10) tem ids estáveis, mesmo antes do login: `tr-nick`, `tr-level`, `tr-gold`, `tr-xp-fill`, `hud-hunt`, `tr-online`, `login`, `entrar-2fa`, `carregando` e `sessao-tomada` (conta aberta em outro lugar). Estão em `src/compartilhado/leitura.ts`. Os valores reais depois do login ainda precisam ser conferidos com uma conta.

## S5 · Layout de celular via emulação

Ainda não testado.
