# PokeIdle Hub (nome provisório)

App para Windows que mantém até **4 contas do [pokeidle.io](https://pokeidle.io)** rodando ao mesmo tempo no PC, cada uma com login isolado, e permite:

- **No PC:** abrir o app e ver/jogar o jogo normalmente, com a renderização nativa do navegador (sem compressão, sem stream), como se fosse uma aba do Chrome.
- **No iPhone:** acompanhar o farm de todas as contas (números e miniaturas) e, se quiser, assumir o controle de uma conta pela tela do celular.
- **Gastar o mínimo de CPU, GPU e RAM** quando ninguém está olhando.

> Projeto de fã, não oficial, sem vínculo com o Pokeidle.io, Nintendo, Game Freak, Creatures ou The Pokémon Company.

## Status

Fases 1 a 4 implementadas. Já funciona:

- **PC:** 1 a 4 contas na mesma janela, cada uma com login isolado e salvo em disco; layouts automático, lado a lado, empilhadas e grade 2×2; foco em uma conta; bandeja do Windows; menu de cada conta (recarregar, desligar, zoom, sair da conta, remover); CPU e RAM por conta.
- **Segundo plano:** a caçada continua com a janela minimizada ou na bandeja; contas fora da tela não são desenhadas.
- **Saúde:** o app lê nick, nível, moedas e hunt da tela de cada conta, mostra se ela está caçando, parada, aguardando login ou aberta em outro lugar, e recarrega sozinho uma conta parada há 5 minutos (até 3 vezes por hora).
- **Celular (rede de casa):** painel no iPhone com a situação de cada conta, moedas por hora, consumo do PC e botão para recarregar uma conta.
- **Jogar pelo celular:** "Abrir tela" mostra a conta no iPhone (até 12 quadros por segundo, ou 5 no modo economia), mesmo com o PC minimizado ou na bandeja. Toque vira clique, arrastar rola a página e o botão Teclado digita no jogo. No PC continua tudo nativo, sem compressão.

### Organizar a tela

- **Deixar uma conta maior:** botão `⤢` no cabeçalho da conta (ou `⋯ → Deixar maior que as outras`). Ela ocupa cerca de 3/4 da largura e as outras ficam empilhadas à direita.
- **Grupos:** `+ Grupo` na barra de cima cria uma aba. Para colocar uma conta num grupo, use `⋯ → Grupo`. Clique duas vezes na aba para renomear e use o botão direito para remover. As contas de outros grupos continuam farmando, só não aparecem na tela.
- **Modo resumo:** botão `≡` no cabeçalho da conta. Troca o jogo por um cartão com nick, nível, XP, moedas, moedas por hora, hunt e tempo de sessão. O jogo continua rodando, só não é desenhado. Se o card **Sessão** do jogo estiver aberto nessa conta, o resumo mostra também os números dele: tempo da hunt, XP de treinador e de pokémon, gold, abatidos, capturas, shinies, gasto e lucro líquido, com o ritmo por hora. O jogo só atualiza esse card enquanto ele está aberto e o fecha quando a página recarrega, então é preciso abri-lo de novo depois de uma recarga.

### Memória RAM

Em **Opções → Memória RAM → Reduzida**, o app pede ao Chromium, a cada 2 minutos, que libere caches e rode a coleta de lixo em cada conta, sem recarregar nada. As contas escondidas passam a ter uma área menor (800×600), e o motor JavaScript prioriza tamanho a partir da próxima abertura do app. O ponto verde em **Opções** indica que a memória reduzida está ligada.

### Contas fora da tela

No menu do ícone da bandeja, em **Contas fora da tela**:

- **Modo seguro (padrão):** a conta continua rodando igual a uma aba visível, só não é desenhada na tela.
- **Economia máxima:** pausa as animações da conta escondida e gasta menos. Teste com uma conta: se o app mostrar a conta como **parada** depois de alguns minutos escondida, volte para o modo seguro. Detalhes em [experimentos](docs/experimentos.md).

### Conectar o iPhone

1. No PC, clique em **Celular** na barra de cima.
2. Na primeira vez, o Windows pergunta se o app pode usar a rede: permita em **redes privadas**.
3. Leia o QR code com a câmera do iPhone, ou abra o endereço mostrado no Safari e digite o código de 6 letras.
4. No Safari, toque em **Compartilhar → Adicionar à Tela de Início**. O app instalado pede um código novo uma vez (o iOS separa os dados do Safari e do app instalado).

O celular precisa estar no mesmo Wi-Fi do PC. Aparelhos podem ser desconectados na mesma janela do PC.

Próximas fases no [roadmap](docs/10-roadmap-e-riscos.md).

## Como rodar

Requisitos: Windows 10/11, [Node.js](https://nodejs.org) 22 ou mais recente e [pnpm](https://pnpm.io) (`npm install -g pnpm`).

```bash
pnpm install
pnpm dev          # abre o app em modo desenvolvimento
pnpm test         # testes
pnpm typecheck    # checagem de tipos
pnpm dist:win     # gera o instalador e a versão portátil em dist/
```

Sem instalar nada: quando o projeto estiver no GitHub, cada envio para a `main` roda o workflow **CI**, que testa o código e gera o instalador e a versão portátil num Windows. Os `.exe` ficam em **Actions → CI → Artifacts → pokeidle-hub-windows**.

Os dados ficam em `%APPDATA%\pokeidle-hub` (configuração e logins de cada conta).

### Atalhos

| Atalho | Ação |
|--------|------|
| `Ctrl+1` … `Ctrl+4` | Focar uma conta |
| `Ctrl+0` | Voltar para a grade |
| `F5` / `Ctrl+F5` | Recarregar a conta focada / sem cache |
| `F11` | Tela cheia |

Fechar a janela (X) esconde o app na bandeja do Windows e as contas continuam caçando. Para sair de verdade, use **Sair** no menu do ícone da bandeja.

> Login com Google: o Google costuma bloquear login dentro de navegadores embutidos. Se isso acontecer, use usuário e senha ou o login com Discord.

## Especificação

| # | Documento | Conteúdo |
|---|-----------|----------|
| 01 | [Visão geral](docs/01-visao-geral.md) | Objetivo, público, escopo da v1 e o que fica de fora |
| 02 | [Regras do jogo](docs/02-regras-do-jogo.md) | O que os termos do pokeidle.io permitem e como o app respeita isso |
| 03 | [Arquitetura](docs/03-arquitetura.md) | Componentes, processos, fluxos e diagrama |
| 04 | [Stack e linguagens](docs/04-stack-e-linguagens.md) | Linguagem, frameworks, bibliotecas e alternativas descartadas |
| 05 | [Desempenho](docs/05-desempenho.md) | Estratégias de CPU/GPU/RAM, modos de energia e como medir |
| 06 | [App no PC](docs/06-app-pc.md) | Janela, layouts, atalhos, bandeja e ciclo de vida das contas |
| 07 | [Acesso pelo celular](docs/07-acesso-celular.md) | PWA no iPhone, stream de tela, controle remoto e rede |
| 08 | [Painel de farm](docs/08-painel-de-farm.md) | Quais números são coletados, como e onde ficam salvos |
| 09 | [Segurança e privacidade](docs/09-seguranca-e-privacidade.md) | Pareamento, senhas, dados locais e superfície de ataque |
| 10 | [Roadmap e riscos](docs/10-roadmap-e-riscos.md) | Fases, experimentos técnicos, riscos e decisões em aberto |
