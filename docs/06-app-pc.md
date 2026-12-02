# 06 · App no PC

## Janela

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ PokeIdle Hub   [1][2][3][4]  Grade ▾   CPU 12% · RAM 1,9 GB  Cel: 1  ⚙  │  ← barra superior
├─────────────────────────────────┬────────────────────────────────────────┤
│ ● Ash · Nv 312 · 41k/h  ⋯       │ ● Misty · Nv 280 · 37k/h  ⋯            │  ← cabeçalho da conta
│                                 │                                        │
│      (jogo, renderização        │      (jogo, renderização               │
│       nativa do Chromium)       │       nativa do Chromium)              │
│                                 │                                        │
├─────────────────────────────────┼────────────────────────────────────────┤
│ ● Brock ...                     │ ○ Conta 4 · desligada   [Ligar]        │
│                                 │                                        │
└─────────────────────────────────┴────────────────────────────────────────┘
```

O jogo em cada quadrante **é a própria página**, desenhada pela GPU como numa aba do navegador. Não há captura nem compressão no PC.

### Barra superior

- **Abas das contas** (1 a 4): clicar foca a conta em tela cheia; clicar de novo volta para a grade.
- **Layout:** 1 conta, 2 lado a lado, 2 empilhadas, grade 2×2. O layout se ajusta ao número de contas ligadas.
- **Consumo total** de CPU e RAM do app. Ao clicar, abre o detalhe por processo.
- **Celular:** quantos aparelhos estão conectados agora; clicar abre o pareamento com QR code.
- **Ajustes.**

### Cabeçalho de cada conta

- **Status:**
  - verde: caçando;
  - amarelo: parado há mais de N minutos ou aguardando login;
  - vermelho: desconectado, travou ou precisa de você;
  - cinza: desligada.
- Nick e nível (lidos do jogo), moedas por hora e o selo "no celular" quando o celular está assistindo essa conta.
- **Menu ⋯:** recarregar, recarregar sem cache, desligar/ligar, renomear, sair da conta (apaga a sessão), remover conta, abrir DevTools (só em modo desenvolvedor).
- Arrastar o cabeçalho de uma conta sobre outra troca a ordem.

## Atalhos

| Atalho | Ação |
|--------|------|
| `Ctrl+1` … `Ctrl+4` | Focar conta |
| `Ctrl+0` | Voltar para a grade |
| `F5` / `Ctrl+F5` | Recarregar / recarregar sem cache a conta focada |
| `Ctrl+M` | Mostrar/ocultar consumo por conta |
| `F11` | Tela cheia |
| `F1` | Lista de atalhos |

Os atalhos são capturados pela janela antes de chegar ao jogo, mas só os da tabela. O resto do teclado vai para a conta focada normalmente.

## Bandeja e ciclo de vida

- **Fechar a janela (X)** esconde o app na bandeja do Windows; as contas continuam caçando. Na primeira vez, um aviso explica isso. Dá para trocar o comportamento nos ajustes.
- **Menu da bandeja:** abrir, conectar celular, desligar todas as contas, sair.
- **Sair** pelo menu da bandeja fecha tudo.
- **Iniciar com o Windows:** opcional, desligado por padrão. Quando ligado, abre direto na bandeja.
- **Não deixar o PC dormir:** enquanto houver conta ligada, o app pede ao Windows para não suspender (`powerSaveBlocker('prevent-app-suspension')`). O monitor pode apagar normalmente.
- **Uma instância só:** abrir o app de novo traz a janela existente para frente.

## Estados de uma conta

```mermaid
stateDiagram-v2
    [*] --> Desligada
    Desligada --> Carregando: ligar
    Carregando --> AguardandoLogin: tela de login
    Carregando --> Caçando: sessão salva válida
    AguardandoLogin --> Caçando: você loga
    Caçando --> Parada: sem XP/moedas por N min
    Caçando --> Recuperando: renderer caiu / travou / desconectou
    Parada --> Recuperando: recarga automática
    Recuperando --> Caçando: voltou
    Recuperando --> PrecisaDeVocê: 3 falhas na hora
    PrecisaDeVocê --> Carregando: você recarrega
    Caçando --> Desligada: desligar
```

## Comportamento das páginas das contas

- Abrem `https://pokeidle.io/app`.
- Navegação permitida: `pokeidle.io` e o domínio do captcha da Cloudflare. Qualquer outro link (Discord, redes sociais) abre no navegador padrão.
- Pop-ups do próprio jogo abrem dentro da mesma partição. Pop-ups externos vão para o navegador padrão.
- Permissões negadas: câmera, microfone, localização, notificações, MIDI, USB, área de transferência de leitura.
- O zoom de cada conta é salvo separadamente, para quem quiser deixar a grade 2×2 mais legível.

## Ajustes

| Ajuste | Padrão |
|--------|--------|
| Fechar (X) esconde na bandeja | Sim |
| Iniciar com o Windows | Não |
| Minutos sem progresso para "parado" | 5 |
| Recarregar conta parada sozinho | Sim (máx. 3 por hora) |
| Recarregar quando a RAM dobrar | Não |
| Som só da conta em foco | Sim |
| Servidor do celular ligado | Sim, só na rede local |
| Porta do servidor do celular | 47 820 |
