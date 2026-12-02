# 09 · Segurança e privacidade

## O que está em jogo

O app tem sessões logadas de até 4 contas, e algumas podem ter Gemas, que valem dinheiro. O servidor do celular permite **clicar nessas contas remotamente**. Quem conseguir acesso a ele controla as contas. Por isso o desenho parte do princípio de que ninguém além dos seus aparelhos pareados deve conseguir falar com o servidor.

## Ameaças e respostas

| Ameaça | Resposta |
|--------|----------|
| Alguém no mesmo Wi-Fi abre o endereço do PC | Sem pareamento, o servidor só entrega a tela de "parear". Todo WebSocket exige um token de aparelho válido. |
| Token de aparelho vazado | Tokens podem ser revogados no PC; cada aparelho tem o seu. No disco fica só o hash (SHA-256) do token. |
| Força bruta no pareamento | O código de pareamento vale por 2 minutos e uma única vez, e é aceito só enquanto a tela de pareamento estiver aberta no PC. Erros repetidos bloqueiam o pareamento por 15 minutos. |
| Site malicioso no iPhone tenta falar com o PC | O WebSocket confere o `Origin` e recusa origens diferentes da própria PWA. |
| Página do jogo (ou injeção nela) tenta acessar o PC | Contas com `contextIsolation`, `sandbox` e `nodeIntegration: false`. A ponte do script de leitura só expõe "enviar números" e não recebe comandos. |
| Navegação para site falso de login | Contas travadas no domínio do jogo e do captcha; o resto abre no navegador padrão, fora do app. |
| Servidor exposto na internet sem querer | Escuta só em IPs privados. O acesso de fora exige configurar Tailscale ou Cloudflare Tunnel de propósito (fase 5). |

## Pareamento

1. No PC: **Conectar celular** mostra um QR code com o endereço do PC e um código de uso único.
2. No iPhone: a câmera lê o QR e abre a PWA, que troca o código por um **token de aparelho** (aleatório, 256 bits).
3. A PWA guarda o token e o envia ao abrir o WebSocket.
4. O PC lista os aparelhos pareados, com nome e último acesso, e permite revogar cada um.

## Senhas

- **A v1 não guarda senha nenhuma.** O login é feito por você, na tela do jogo, e a sessão fica nos cookies da partição de cada conta, como num navegador.
- Login automático (salvar senha e preencher sozinho quando a sessão expirar) fica para depois da v1. Se entrar, a senha será cifrada com `safeStorage` do Electron (DPAPI do Windows) e preenchida só na página oficial de login, sem tocar no captcha.

## Dados locais

Tudo fica em `%APPDATA%\PokeIdleHub`:

- `Partitions\` (sessões das contas, geridas pelo Electron);
- `config.json`;
- `historico.db`;
- `aparelhos.json` (hashes dos tokens).

"Sair da conta" apaga a partição daquela conta. "Remover conta" apaga a partição e o histórico.

## Privacidade

- **Sem telemetria e sem servidor próprio.** O app só conversa com o pokeidle.io (pelas contas) e com os seus aparelhos pareados.
- Atualizações do app são manuais na v1, sem verificação automática.

## Distribuição

- Executáveis sem assinatura de código na v1: o Windows SmartScreen mostra um aviso na primeira execução.
- O código-fonte fica no repositório para quem quiser auditar ou compilar.
