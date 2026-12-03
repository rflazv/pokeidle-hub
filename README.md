# PokeIdle Hub

App para Windows que mantém até **4 contas do [pokeidle.io](https://pokeidle.io)** rodando ao mesmo tempo no PC, cada uma com login isolado.

## Para que serve

- **No PC:** ver e jogar todas as contas na mesma janela, como se fossem abas do Chrome.
- **No iPhone:** acompanhar o farm de todas as contas pela rede de casa e, se quiser, jogar uma delas pelo celular.
- **Economia:** gastar o mínimo de CPU, GPU e RAM quando ninguém está olhando.

> Projeto de fã, não oficial, sem vínculo com o Pokeidle.io, Nintendo, Game Freak, Creatures ou The Pokémon Company.

## Como instalar

Requisitos: Windows 10/11 e [Node.js](https://nodejs.org) 22 ou mais recente.

```powershell
git clone https://github.com/rflazv/pokeidle-hub.git
cd pokeidle-hub
corepack pnpm install
corepack pnpm dev        # abre o app
corepack pnpm dist:win   # gera o instalador e a versão portátil em dist/
```
