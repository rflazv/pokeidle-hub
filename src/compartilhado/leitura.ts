/** O que o leitor encontra na tela de uma conta a cada ciclo. Campos ausentes viram null. */
export interface Leitura {
  momento: number
  tela: 'carregando' | 'login' | '2fa' | 'outra-sessao' | 'jogo'
  nick: string | null
  nivel: number | null
  moedas: number | null
  xpPct: number | null
  hunt: string | null
  online: string | null
}

/** Ids do HTML do pokeidle.io (versão 1.510.x). Centralizados aqui para corrigir rápido quando o jogo mudar. */
export const SELETORES = {
  carregando: '#carregando',
  login: '#login',
  duasEtapas: '#entrar-2fa',
  outraSessao: '#sessao-tomada',
  nick: '#tr-nick',
  nivel: '#tr-level',
  moedas: '#tr-gold',
  xpBarra: '#tr-xp-fill',
  hunt: '#hud-hunt',
  online: '#tr-online',
} as const

const SUFIXOS: Record<string, number> = { k: 1e3, m: 1e6, mi: 1e6, b: 1e9, bi: 1e9, t: 1e12, kk: 1e6 }

/** Lê números como "1.234.567", "1,234,567", "12.3k", "1,2M" ou "1 234". */
export function lerNumero(texto: string | null | undefined): number | null {
  if (!texto) return null
  const limpo = texto.trim().toLowerCase().replace(/\s+/g, '')
  const m = limpo.match(/^(-?[\d.,]+)([a-z]*)$/)
  if (!m) return null
  const [, corpo, sufixo] = m
  if (sufixo && !(sufixo in SUFIXOS)) return null
  let n: number
  if (sufixo) {
    n = Number(corpo.replace(',', '.')) * SUFIXOS[sufixo]
  } else if (/^-?\d{1,3}([.,]\d{3})+$/.test(corpo)) {
    n = Number(corpo.replace(/[.,]/g, ''))
  } else {
    n = Number(corpo.replace(',', '.'))
  }
  return Number.isFinite(n) ? Math.round(n) : null
}
