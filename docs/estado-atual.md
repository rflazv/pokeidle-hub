# Estado atual do projeto

Leia este arquivo primeiro ao continuar o projeto num novo chat.

## Pronto

- **Fases 1 a 4 do [roadmap](10-roadmap-e-riscos.md):**
  - multilogin com até 4 contas;
  - grade e foco;
  - leitura da tela;
  - painel no iPhone pela rede de casa;
  - jogar pelo iPhone com toque e teclado.
- **Organização da tela:** grupos de contas, conta em destaque (`⤢`) e modo resumo (`≡`).
- **Card "Sessão" do jogo:** o modo resumo lê o card quando ele está aberto (`SELETORES_SESSAO` em `src/compartilhado/leitura.ts`).
- **Opções:** "Memória RAM reduzida" e "Contas fora da tela" (modo seguro ou economia máxima).
- **Automação:** CI no GitHub Actions (`.github/workflows/ci.yml`) com testes, build e `.exe` do Windows.
- **Experimentos:** resultados em [experimentos.md](experimentos.md).
- **Login no Windows:** login com captcha testado com conta real, sem erros.
- **Leitura da tela com conta real:** nick, nível, moedas por hora e status no cabeçalho; nick, nível, XP, moedas e hunt no modo resumo; e os números do card Sessão. Tudo conferido no Windows.

## Repositório e PRs

- Repositório público: [rflazv/pokeidle-hub](https://github.com/rflazv/pokeidle-hub).
- Cada mudança vai num PR. O GitHub Actions da conta está travado por uma pendência de cobrança, então antes de aprovar um PR rodamos no PC `corepack pnpm typecheck`, `corepack pnpm test` e `corepack pnpm build`. Se o Actions voltar a rodar, ele confere também.
- No Windows, use `corepack pnpm ...` (o `pnpm` não está no PATH).

## Ainda não testado com conta real (no Windows)

- Se a "economia máxima" mantém a caçada rodando.
- Quanto a "memória reduzida" economiza de fato.
## Próximos passos sugeridos

1. Testar no Windows a "economia máxima" e a "memória reduzida".
2. Miniaturas das contas no painel do celular.
3. Mostrar no celular os números do card de sessão.
4. Histórico de farm.
5. Fase 5: acesso fora de casa e notificações. Depende de decisão do usuário.

## Regras que o app precisa respeitar

No máximo 4 contas. Nada de VPS, VPN ou proxy. O captcha nunca é automatizado. O app nunca chama a API do jogo, só lê a tela. Detalhes em [02-regras-do-jogo.md](02-regras-do-jogo.md).
