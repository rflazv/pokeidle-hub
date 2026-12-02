# 10 · Roadmap, riscos e decisões em aberto

## Fases

Cada fase termina com algo usável. As fases 0 a 4 formam a v1.

### Fase 0 · Experimentos técnicos

Protótipos pequenos e descartáveis para responder às perguntas que podem mudar a arquitetura. Precisam do seu PC Windows e de uma conta real, porque o login exige captcha.

| # | Pergunta | Como responder | Se der errado |
|---|----------|----------------|---------------|
| S1 | A caçada continua com a view destacada da janela e `backgroundThrottling: false`? | 30 min minimizado, comparando XP/moedas com 30 min visível e medindo CPU/GPU | View 1×1 fora da área visível; medir de novo |
| S2 | Dá para capturar uma conta escondida? Quanto custa? | `Page.startScreencast` com a view destacada, depois `capturePage({ stayHidden: true })` | Reanexar fora da tela enquanto o celular assiste |
| S3 | Onde estão os números na tela do jogo? | Logar uma conta e mapear seletores de nick, nível, moedas, XP, hunt, itens e capturas | Usar só os campos estáveis e o Hunt Analyser |
| S4 | O login e o captcha funcionam dentro do Electron? | Logar 4 contas em partições diferentes | Ajustar o *user agent* para o do Chrome da mesma versão |
| S5 | O layout de celular do jogo funciona via emulação? | `Emulation.setDeviceMetricsOverride` com largura de iPhone | Ficar só com o modo espelho |

### Fase 1 · Multilogin no PC

- Projeto Electron + electron-vite + React + Tailwind + shadcn/ui.
- 1 a 4 contas em partições isoladas, grade e foco, cabeçalhos, atalhos e limite fixo de 4.
- Bandeja, instância única e `powerSaveBlocker`.
- Instalador e versão portátil para Windows.

### Fase 2 · Desempenho e saúde

- Estados das contas (em foco, na grade, escondida, desligada) aplicando as técnicas de [desempenho](05-desempenho.md).
- Métricas de CPU/RAM por conta.
- Monitor de saúde com recarga automática.
- Benchmark com o protocolo do doc 05, registrado em `docs/benchmarks.md`.

### Fase 3 · Painel no celular (rede local)

- Servidor HTTP + WebSocket, pareamento por QR code e PWA com painel de números.
- Script de leitura e histórico em SQLite.
- Miniaturas sob demanda.

### Fase 4 · Jogar pelo celular

- Tela cheia de uma conta com toque, rolagem e teclado.
- Perfis de qualidade e controle de fluxo.
- Layout de celular (se S5 der certo).

### Fase 5 · Fora de casa e notificações

- Acesso remoto pela opção escolhida (Tailscale ou Cloudflare Tunnel).
- HTTPS, *service worker* e Web Push.

### Fase 6 · Opcional

- Login automático com senha cifrada.
- Automações permitidas pelo jogo (por exemplo, recompra de poções), sempre desligadas por padrão e só depois de reler os termos.

## Riscos

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| O jogo muda o HTML e quebra a leitura dos números | Alta | Médio | Seletores centralizados, alternativas, tela de diagnóstico e painel tolerante a campo faltando |
| O jogo passa a proibir ferramentas multilogin ou detectar o Electron | Baixa | Alto | Reler os termos a cada release e não alterar a identidade do navegador além do necessário |
| O laço do jogo para fora da tela (S1) | Média | Alto | Plano B da view 1×1, com custo medido |
| A captura de uma conta escondida não funciona (S2) | Média | Médio | `capturePage` com `stayHidden` ou reanexar fora da tela |
| A Cloudflare passa a desafiar o Electron com mais frequência | Média | Médio | Sessões persistentes reduzem logins; o captcha é sempre resolvido por você |
| Vazamento de memória em sessões longas | Média | Baixo | Vigia de RAM e recarga opcional |
| O iOS limita a PWA sem HTTPS | Certa na rede local | Baixo | O núcleo funciona sem HTTPS; notificações ficam para a fase 5 |
| O acesso remoto ser interpretado como VPN pelo jogo | Baixa | Alto | O jogo nunca passa pelo túnel; começar só na rede local; decisão sua na fase 5 |

## Decisões em aberto

Precisam de resposta sua antes da fase indicada:

1. **Nome do app** (fase 1). "PokeIdle Hub" é provisório.
2. **Fechar no X esconde na bandeja?** (fase 1). Proposta: sim.
3. **Layout de celular automático quando a conta não está visível no PC?** (fase 4). Proposta: sim.
4. **Acesso fora de casa** (fase 5): Tailscale, Cloudflare Tunnel ou só rede local.
5. **Automações no futuro?** (fase 6). Proposta: só depois da v1 estável.
