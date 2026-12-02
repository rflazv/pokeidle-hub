import type { Leitura, SessaoJogo } from '../compartilhado/leitura'
import type { Situacao } from '../compartilhado/tipos'

export interface Resumo {
  situacao: Situacao
  nick: string | null
  nivel: number | null
  moedas: number | null
  xpPct: number | null
  /** Tempo desde a primeira leitura dentro do jogo. */
  sessaoMs: number | null
  sessaoJogo: SessaoJogo | null
  hunt: string | null
  moedasPorHora: number | null
  /** true enquanto a taxa usa menos de 60 minutos de dados. */
  taxaEstimada: boolean
  paradaHaMs: number
}

const JANELA_MS = 60 * 60_000
const MINIMO_PARA_TAXA_MS = 2 * 60_000

interface Amostra {
  momento: number
  ganho: number
}

/** Acompanha uma conta: guarda os ganhos de moedas da última hora e detecta quando a caçada para. */
export class Coletor {
  private ultima: Leitura | null = null
  private amostras: Amostra[] = []
  private inicio: number | null = null
  private ultimoGanho: number | null = null

  constructor(private readonly paradaAposMs: number) {}

  registrar(l: Leitura): void {
    const anterior = this.ultima
    this.ultima = l
    if (l.tela !== 'jogo' || l.moedas === null) {
      this.ultimoGanho = null
      return
    }
    if (this.inicio === null) this.inicio = l.momento
    if (this.ultimoGanho === null) this.ultimoGanho = l.momento

    const subiu = anterior?.moedas != null && anterior.tela === 'jogo' && l.moedas > anterior.moedas
    const nivelSubiu = anterior?.nivel != null && l.nivel != null && l.nivel > anterior.nivel
    const xpSubiu = anterior?.xpPct != null && l.xpPct != null && l.xpPct > anterior.xpPct
    if (subiu) this.amostras.push({ momento: l.momento, ganho: l.moedas - anterior!.moedas! })
    if (subiu || nivelSubiu || xpSubiu) this.ultimoGanho = l.momento
    this.amostras = this.amostras.filter((a) => l.momento - a.momento <= JANELA_MS)
  }

  /** Esquece o histórico (por exemplo, depois de recarregar a conta). */
  reiniciarParada(agora: number): void {
    if (this.ultimoGanho !== null) this.ultimoGanho = agora
  }

  resumo(agora: number): Resumo {
    const l = this.ultima
    const base = {
      nick: l?.nick ?? null,
      nivel: l?.nivel ?? null,
      moedas: l?.moedas ?? null,
      xpPct: l?.xpPct ?? null,
      sessaoMs: this.inicio === null ? null : agora - this.inicio,
      sessaoJogo: l?.sessao ?? null,
      hunt: l?.hunt ?? null,
      moedasPorHora: this.taxa(agora),
      taxaEstimada: this.inicio === null || agora - this.inicio < JANELA_MS,
      paradaHaMs: 0,
    }
    if (!l) return { ...base, situacao: 'sem-dados' }
    if (l.tela === 'carregando') return { ...base, situacao: 'carregando' }
    if (l.tela === 'login' || l.tela === '2fa') return { ...base, situacao: 'login' }
    if (l.tela === 'outra-sessao') return { ...base, situacao: 'outra-sessao' }
    if (!l.hunt) return { ...base, situacao: 'sem-hunt' }
    const parada = this.ultimoGanho === null ? 0 : agora - this.ultimoGanho
    if (parada >= this.paradaAposMs) return { ...base, situacao: 'parada', paradaHaMs: parada }
    return { ...base, situacao: 'cacando', paradaHaMs: parada }
  }

  private taxa(agora: number): number | null {
    if (this.inicio === null) return null
    const coberto = Math.min(JANELA_MS, agora - this.inicio)
    if (coberto < MINIMO_PARA_TAXA_MS) return null
    const soma = this.amostras.filter((a) => agora - a.momento <= JANELA_MS).reduce((s, a) => s + a.ganho, 0)
    return Math.round((soma * JANELA_MS) / coberto)
  }
}
