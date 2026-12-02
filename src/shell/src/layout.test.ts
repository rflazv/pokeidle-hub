import { describe, expect, it } from 'vitest'
import { calcularGrade } from './layout'

const ids = (g: ReturnType<typeof calcularGrade>) => g.celulas.map((c) => c.id)

describe('calcularGrade', () => {
  it('foco mostra só uma conta', () => {
    const g = calcularGrade(['conta1', 'conta2'], 'grade', 'conta2')
    expect(ids(g)).toEqual(['conta2'])
    expect(g.colunas).toBe('repeat(1, 1fr)')
  })

  it('duas contas ficam lado a lado no automático', () => {
    expect(calcularGrade(['conta1', 'conta2'], 'auto', null)).toMatchObject({ colunas: 'repeat(2, 1fr)', linhas: 'repeat(1, 1fr)' })
  })

  it('duas contas empilhadas', () => {
    expect(calcularGrade(['conta1', 'conta2'], 'empilhadas', null)).toMatchObject({ colunas: 'repeat(1, 1fr)', linhas: 'repeat(2, 1fr)' })
  })

  it('três ou quatro contas vão para a grade 2×2', () => {
    const g = calcularGrade(['conta1', 'conta2', 'conta3'], 'auto', null)
    expect(g.colunas).toBe('repeat(2, 1fr)')
    expect(g.celulas[2].area).toBe('2 / 1 / 3 / 2')
  })

  it('ignora foco numa conta que não existe', () => {
    expect(ids(calcularGrade(['conta1'], 'auto', 'conta3'))).toEqual(['conta1'])
  })

  it('conta em destaque ocupa a coluna grande e as outras ficam à direita', () => {
    const g = calcularGrade(['conta1', 'conta2', 'conta3', 'conta4'], 'grade', null, 'conta3')
    expect(g.colunas).toBe('3fr 1fr')
    expect(g.celulas[0]).toEqual({ id: 'conta3', area: '1 / 1 / 4 / 2' })
    expect(g.celulas.slice(1).map((c) => c.area)).toEqual(['1 / 2 / 2 / 3', '2 / 2 / 3 / 3', '3 / 2 / 4 / 3'])
  })

  it('foco vence o destaque, e destaque fora da lista é ignorado', () => {
    expect(ids(calcularGrade(['conta1', 'conta2'], 'auto', 'conta1', 'conta2'))).toEqual(['conta1'])
    expect(calcularGrade(['conta1', 'conta2'], 'auto', null, 'conta4').colunas).toBe('repeat(2, 1fr)')
  })
})
