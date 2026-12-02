# 04 · Stack e linguagens

## Linguagem

**TypeScript em todas as partes** (processo principal, interface do PC, PWA do celular e scripts das contas).

- Um só idioma para o projeto inteiro e tipos compartilhados entre PC e celular: uma mensagem do WebSocket é definida uma vez e validada nos dois lados.
- O trabalho pesado (renderizar o jogo, codificar JPEG para o celular) é feito pelo Chromium, em C++. O código TypeScript só orquestra, então uma linguagem nativa como Rust ou C++ não traria ganho que justifique o custo.

## Ferramentas

| Camada | Escolha | Por quê |
|--------|---------|---------|
| Shell de desktop | **Electron** (versão estável mais recente no início da implementação) | Chromium embutido com partições isoladas, `WebContentsView`, controle fino de segundo plano, acesso ao DevTools Protocol e métricas por processo. É a base usada pelo PokeIdle Multi, que já mostrou funcionar com o login e o captcha do jogo. |
| Build | **electron-vite** | Vite para processo principal, preload e interfaces, com recarga rápida em desenvolvimento. |
| Interface do PC e PWA | **React + Tailwind CSS + shadcn/ui** | Componentes prontos e acessíveis (botões, menus, diálogos). As duas interfaces compartilham componentes. Sem animações por padrão. |
| Servidor do celular | **Node `http` + `ws`** | Mínimo possível: entrega arquivos estáticos e um WebSocket. Sem framework web. |
| Mensagens | **zod** | Valida tudo o que chega do celular antes de virar ação no PC. |
| Histórico | **`node:sqlite`** (SQLite embutido no Node) | Sem módulo nativo para compilar. Se a versão do Node do Electron não tiver, o plano B é um arquivo JSON Lines com rotação. |
| QR code | **qrcode** | Pareamento do celular. |
| Empacotamento | **electron-builder** | Instalador NSIS e versão portátil para Windows x64. |
| Testes | **Vitest** (unidade) e **Playwright** com suporte a Electron (ponta a ponta) | Playwright também testa a PWA em viewport de iPhone. |
| Qualidade | ESLint, Prettier, `tsc --noEmit` | Rodados antes de cada commit. |
| Gerenciador de pacotes | **pnpm** | Instalação rápida e `node_modules` menor. |

## Alternativas consideradas

### Tauri 2 + WebView2 (Edge do Windows)

- **A favor:** instalador bem menor, porque usa o runtime do Edge que já vem no Windows, e processo principal em Rust.
- **Contra:** suporte a várias páginas na mesma janela ainda é marcado como instável. Isolar 4 contas exige perfis do WebView2, e controlar segundo plano e captura exige chamar o DevTools Protocol pela API COM. Os renderers do jogo continuariam sendo Chromium, então o ganho de RAM em execução seria pequeno.
- **Decisão:** descartado para a v1. O que mais pesa é o jogo, e não a casca. O Electron oferece mais controle exatamente onde dá para economizar.

### Playwright/Puppeteer controlando o Chrome ou o Edge instalado

- **A favor:** não embute um Chromium.
- **Contra:** não dá para alternar entre headless e visível sem reabrir o navegador. As janelas ficam soltas, sem uma interface única. E o navegador controlado por automação expõe sinais de robô (`navigator.webdriver`) que o captcha da Cloudflare pode rejeitar.
- **Decisão:** descartado.

### Extensão de navegador + perfis do Chrome

- **Contra:** um perfil por conta, quatro janelas, sem bandeja e sem servidor local para o celular sem um programa nativo à parte.
- **Decisão:** descartado.

### Transmitir a tela inteira do PC (Parsec, Moonlight/Sunshine, Área de Trabalho Remota)

- **A favor:** pronto para usar.
- **Contra:** codifica vídeo da tela inteira o tempo todo (GPU e banda), não funciona com a janela minimizada e não dá números. Fica como plano B caso o controle remoto da v1 decepcione.

## Versões mínimas

- Windows 10 22H2 ou Windows 11, x64.
- iPhone com iOS 16.4 ou mais recente (PWA instalada com suporte a notificações, usadas na fase 5).
- Para desenvolver: Node.js LTS 22 ou mais recente e pnpm.
