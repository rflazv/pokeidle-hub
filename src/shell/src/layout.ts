import type { ContaId, Layout } from '../../compartilhado/tipos'

export interface Celula {
  id: ContaId
  /** Valor de `grid-area`: linha-início / coluna-início / linha-fim / coluna-fim. */
  area: string
}

export interface Grade {
  colunas: string
  linhas: string
  celulas: Celula[]
}

function uniforme(ordem: ContaId[], colunas: number, linhas: number): Grade {
  return {
    colunas: `repeat(${colunas}, 1fr)`,
    linhas: `repeat(${linhas}, 1fr)`,
    celulas: ordem.map((id, i) => {
      const l = Math.floor(i / colunas) + 1
      const c = (i % colunas) + 1
      return { id, area: `${l} / ${c} / ${l + 1} / ${c + 1}` }
    }),
  }
}

/** A conta em destaque ocupa ~3/4 da largura; as outras ficam empilhadas à direita. */
function comDestaque(destaque: ContaId, outras: ContaId[]): Grade {
  return {
    colunas: '3fr 1fr',
    linhas: `repeat(${outras.length}, 1fr)`,
    celulas: [
      { id: destaque, area: `1 / 1 / ${outras.length + 1} / 2` },
      ...outras.map((id, i) => ({ id, area: `${i + 1} / 2 / ${i + 2} / 3` })),
    ],
  }
}

export function calcularGrade(ordem: ContaId[], layout: Layout, foco: ContaId | null, destaque: ContaId | null = null): Grade {
  if (foco && ordem.includes(foco)) return uniforme([foco], 1, 1)
  const n = ordem.length
  if (n <= 1) return uniforme(ordem, 1, 1)
  if (destaque && ordem.includes(destaque)) return comDestaque(destaque, ordem.filter((id) => id !== destaque))
  if (n === 2) return layout === 'empilhadas' ? uniforme(ordem, 1, 2) : uniforme(ordem, 2, 1)
  if (layout === 'lado-a-lado') return uniforme(ordem, n, 1)
  if (layout === 'empilhadas') return uniforme(ordem, 1, n)
  return uniforme(ordem, 2, 2)
}
