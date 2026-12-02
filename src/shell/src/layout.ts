import type { ContaId, Layout } from '../../compartilhado/tipos'

export interface Grade {
  colunas: number
  linhas: number
  contas: ContaId[]
}

export function calcularGrade(ordem: ContaId[], layout: Layout, foco: ContaId | null): Grade {
  if (foco && ordem.includes(foco)) return { colunas: 1, linhas: 1, contas: [foco] }
  const n = ordem.length
  if (n <= 1) return { colunas: 1, linhas: 1, contas: ordem }
  if (n === 2) {
    const empilhar = layout === 'empilhadas'
    return { colunas: empilhar ? 1 : 2, linhas: empilhar ? 2 : 1, contas: ordem }
  }
  if (layout === 'lado-a-lado') return { colunas: n, linhas: 1, contas: ordem }
  if (layout === 'empilhadas') return { colunas: 1, linhas: n, contas: ordem }
  return { colunas: 2, linhas: 2, contas: ordem }
}
