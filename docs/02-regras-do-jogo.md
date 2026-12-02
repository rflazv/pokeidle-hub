# 02 · Regras do jogo

Resumo dos trechos dos [Termos do pokeidle.io](https://pokeidle.io/terms) que afetam este app, lidos em **02/12/2026** (versão dos termos de 12/10/2026, revisada em 30/11/2026). Os termos mudam com frequência: antes de cada release, conferir de novo no site e no Discord do jogo.

## O que os termos dizem

### Automação

> Automation is allowed, in the game and on the Market — including the PokeIdle automation extension, available on our Discord, in the #how-to-play channel. It follows the same rules as playing by hand and may not exploit flaws, bypass game limits — such as the per-person and per-network account limits and the Market's locks and holds — or overload the server.

Rodar várias sessões e recarregar uma conta travada é permitido. Burlar limites ou sobrecarregar o servidor é proibido.

### Múltiplas contas

- **Até 4 contas por pessoa**, somando todas as redes e aparelhos.
- **Cada rede:** até 4 contas criadas e até 4 conectadas ao mesmo tempo.
- **Detecção por rede e por aparelho** (identificador do navegador): mais de 4 contas no mesmo aparelho são tratadas como multiconta.
- **Punição:** ter mais de 4 contas leva a ban de **todas** as contas da pessoa e bloqueia saques de Gemas.

### VPN, VPS e proxy

> Creating an account, signing in (authenticating) or playing through a VPN (virtual private network), a VPS (virtual private server, or any server hosted in a datacenter), a proxy or any other tool meant to hide, mask or change the real IP address the connection comes from is strictly prohibited.

Só é permitido jogar por conexão residencial, Wi-Fi comum ou dados móveis de operadora. O iCloud Private Relay é uma exceção expressamente permitida.

### Transações entre as próprias contas

Só pelo Mercado da Comunidade. Qualquer transferência fora dele é proibida.

## Como o app respeita isso

| Regra | O que o app faz |
|-------|-----------------|
| Máximo de 4 contas | Limite fixo no código: o botão "adicionar conta" some na 4ª. Não existe configuração para aumentar. |
| 4 conectadas por rede | O app nunca passa de 4 sessões abertas. O README avisa que outras sessões na mesma rede (outro PC, celular logado direto no jogo) contam para o limite. |
| Sem VPS/nuvem | O app roda só no PC de casa. Não existe modo servidor para hospedar fora. |
| Sem VPN/proxy | O app não configura proxy em nenhuma sessão; todas usam a rede do Windows. O README avisa para não deixar VPN ligada no PC. |
| Acesso remoto do celular | O celular **nunca** se conecta ao jogo; ele só recebe imagens e números do PC. A conexão com o pokeidle.io sempre sai da internet residencial do PC. Ver a ressalva abaixo. |
| Não sobrecarregar o servidor | O app não faz requisições próprias à API do jogo. Ele só lê o que já está na tela de cada conta. Recarregamentos automáticos têm intervalo mínimo e limite por hora. |
| Captcha (Cloudflare Turnstile) | O app nunca interage com o captcha. Você resolve no PC ou pelo celular. |
| Transferências entre contas | O app não move itens nem moedas entre contas. |

## Ressalva sobre o acesso fora de casa

Para ver o painel fora do Wi-Fi de casa, o celular precisa alcançar o PC pela internet. As opções estão em [acesso pelo celular](07-acesso-celular.md#fora-de-casa). Em todas elas o tráfego **do jogo** continua saindo do PC, pela internet residencial. O que passa pelo túnel é só a conexão celular → PC.

Mesmo assim, uma das opções (Tailscale) instala um app classificado como "VPN" no iPhone. Pela leitura dos termos isso não é "jogar através de VPN", porque o iPhone não fala com o jogo. A decisão final fica com você, e por isso a v1 começa **só na rede local** (ver [decisões em aberto](10-roadmap-e-riscos.md#decisões-em-aberto)).

Regra que **nunca** pode ser violada: o PC não pode usar *exit node* do Tailscale, VPN ou proxy, porque aí o jogo veria um IP que não é residencial.
