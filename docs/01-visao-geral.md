# 01 · Visão geral

## Problema

O pokeidle.io é um MMO idle de Pokémon que roda numa aba do navegador. O pokémon só caça enquanto a aba está aberta: o jogo **não tem modo offline**. Isso cria três incômodos:

1. **Uma conta por navegador.** O navegador guarda um login por site, então quem tem mais de uma conta precisa de perfis, janelas anônimas ou navegadores diferentes.
2. **Abas em segundo plano param.** Chrome e Edge economizam recursos em abas escondidas (seguram timers, pausam animações e podem descartar a aba). A caçada para e você só descobre quando volta.
3. **Acompanhar fora do PC.** Para ver se o farm está andando é preciso estar na frente do computador.

Os apps da comunidade (PokeIdle Multi, PokeIdle Deck, ProfileDock) resolvem o item 1 e parte do item 2 no desktop, mas nenhum resolve o item 3.

## Objetivo

Um app de desktop para **Windows 10/11** que:

- Roda **até 4 contas** ao mesmo tempo, cada uma com sessão isolada (cookies, `localStorage` e cache separados) e login salvo em disco.
- Mostra o jogo **nativamente no PC**, com a mesma qualidade e fluidez de uma aba do navegador, sem compressão.
- Continua caçando com a janela **minimizada ou fechada na bandeja**, gastando o mínimo possível.
- Expõe um **painel no iPhone** (PWA instalável) com o andamento do farm e a opção de **ver e controlar** uma conta pelo celular.

## Público

Uma pessoa, dona das contas, usando o próprio PC na própria internet residencial. Não é um serviço para terceiros nem um app multiusuário.

## Escopo da v1

| Área | Inclui |
|------|--------|
| Contas | 1 a 4 contas, adicionar, renomear, reordenar, ligar/desligar, sair (logout) |
| PC | Grade 1×1, 2×1, 2×2; foco numa conta; tela cheia; atalhos de teclado; bandeja do Windows |
| Segundo plano | Caçada continua com a janela minimizada ou na bandeja; o PC não suspende enquanto o app roda |
| Celular | Painel de números, miniaturas sob demanda, tela de uma conta com toque, reconectar/recarregar conta |
| Saúde | Detecta conta travada, aba que caiu ou desconectou, e recarrega sozinho |
| Métricas | CPU e RAM por conta, visíveis no PC e no celular |

## Fora do escopo da v1

- **Automações de jogo** (recompra, auto-uso de itens, eco de ações entre contas). O jogo permite automação, mas a v1 foca em multilogin, desempenho e acesso remoto. Pode entrar numa fase futura (ver [roadmap](10-roadmap-e-riscos.md)).
- **Lives da Twitch/Kick** para bônus.
- **Servidor na nuvem.** É proibido pelos termos do jogo (ver [regras do jogo](02-regras-do-jogo.md)).
- **macOS e Linux.** A stack escolhida roda neles, mas a v1 só é testada e empacotada para Windows.
- **Mais de 4 contas.** Bloqueado de propósito no código.
- **Resolver captcha automaticamente.** O login sempre passa por você.

## Princípios

1. **O PC é o único lugar que conversa com o jogo.** O celular só conversa com o PC.
2. **Não gastar com quem não está olhando.** Nada é desenhado nem transmitido sem alguém vendo.
3. **Nativo quando você está no PC; comprimido só no celular.**
4. **Medir antes de otimizar.** Toda otimização tem uma medição de antes e depois (ver [desempenho](05-desempenho.md)).
5. **Dentro das regras.** Limites do jogo são aplicados pelo app, não deixados a cargo do usuário.
