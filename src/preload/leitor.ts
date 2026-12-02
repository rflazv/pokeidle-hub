import { ipcRenderer } from 'electron'
import {
  SELETORES,
  SELETORES_SESSAO,
  lerNumero,
  lerTempo,
  type Leitura,
  type SessaoJogo,
} from '../compartilhado/leitura'

// Só lê a tela: nunca clica, digita ou altera a página do jogo.

const INTERVALO_MS = 5_000

function el(seletor: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(seletor)
}

function visivel(seletor: string): boolean {
  const e = el(seletor)
  if (!e) return false
  const estilo = getComputedStyle(e)
  return estilo.display !== 'none' && estilo.visibility !== 'hidden' && e.getClientRects().length > 0
}

function texto(seletor: string): string | null {
  const t = el(seletor)?.textContent?.trim()
  return t && t !== '—' && t !== '–' ? t : null
}

function larguraPct(seletor: string): number | null {
  const w = el(seletor)?.style.width
  if (!w?.endsWith('%')) return null
  const n = Number(w.slice(0, -1))
  return Number.isFinite(n) ? n : null
}

function lerSessao(): SessaoJogo | null {
  const painel = el(SELETORES.sessaoPainel)
  if (!painel || painel.classList.contains('hidden') || !painel.firstElementChild) return null
  const sessao = { tempoMs: lerTempo(texto(SELETORES.sessaoTempo)) } as SessaoJogo
  for (const [campo, seletor] of Object.entries(SELETORES_SESSAO)) {
    sessao[campo as keyof SessaoJogo] = lerNumero(painel.querySelector(seletor)?.textContent)
  }
  return sessao
}

function ler(): Leitura {
  let tela: Leitura['tela'] = 'jogo'
  if (visivel(SELETORES.outraSessao)) tela = 'outra-sessao'
  else if (visivel(SELETORES.duasEtapas)) tela = '2fa'
  else if (visivel(SELETORES.login)) tela = 'login'
  else if (visivel(SELETORES.carregando)) tela = 'carregando'

  // Antes do login o HTML do jogo já existe com valores de exemplo (Nv 1, 0 moedas).
  if (tela !== 'jogo') {
    return { momento: Date.now(), tela, nick: null, nivel: null, moedas: null, xpPct: null, hunt: null, online: null, sessao: null }
  }
  const hunt = texto(SELETORES.hunt)
  return {
    momento: Date.now(),
    tela,
    nick: texto(SELETORES.nick),
    nivel: lerNumero(texto(SELETORES.nivel)),
    moedas: lerNumero(texto(SELETORES.moedas)),
    xpPct: larguraPct(SELETORES.xpBarra),
    hunt: hunt && !hunt.includes('→') ? hunt : null,
    online: texto(SELETORES.online),
    sessao: lerSessao(),
  }
}

function enviar(): void {
  try {
    ipcRenderer.send('leitura', ler())
  } catch {
    // Página ainda montando; tenta no próximo ciclo.
  }
}

window.addEventListener('DOMContentLoaded', () => {
  enviar()
  setInterval(enviar, INTERVALO_MS)
})
