# PokeIdle Hub (nome provisório)

App para Windows que mantém até **4 contas do [pokeidle.io](https://pokeidle.io)** rodando ao mesmo tempo no PC, cada uma com login isolado, e permite:

- **No PC:** abrir o app e ver/jogar o jogo normalmente, com a renderização nativa do navegador (sem compressão, sem stream), como se fosse uma aba do Chrome.
- **No iPhone:** acompanhar o farm de todas as contas (números e miniaturas) e, se quiser, assumir o controle de uma conta pela tela do celular.
- **Gastar o mínimo de CPU, GPU e RAM** quando ninguém está olhando.

> Projeto de fã, não oficial, sem vínculo com o Pokeidle.io, Nintendo, Game Freak, Creatures ou The Pokémon Company.

## Status

**Fase de especificação.** Ainda não há código. Os documentos abaixo descrevem o que será construído, como e com quais ferramentas. Assim que forem aprovados, começa a implementação (ver [roadmap](docs/10-roadmap-e-riscos.md)).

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
