import { describe, expect, it } from 'vitest'
import { calcularGrade } from './layout'

describe('calcularGrade', () => {
  it('foco mostra só uma conta', () => {
    expect(calcularGrade(['conta1', 'conta2'], 'grade', 'conta2')).toEqual({ colunas: 1, linhas: 1, contas: ['conta2'] })
  })

  it('duas contas ficam lado a lado no automático', () => {
    expect(calcularGrade(['conta1', 'conta2'], 'auto', null)).toMatchObject({ colunas: 2, linhas: 1 })
  })

  it('duas contas empilhadas', () => {
    expect(calcularGrade(['conta1', 'conta2'], 'empilhadas', null)).toMatchObject({ colunas: 1, linhas: 2 })
  })

  it('três ou quatro contas vão para a grade 2×2', () => {
    expect(calcularGrade(['conta1', 'conta2', 'conta3'], 'auto', null)).toMatchObject({ colunas: 2, linhas: 2 })
  })

  it('ignora foco numa conta que não existe', () => {
    expect(calcularGrade(['conta1'], 'auto', 'conta3').contas).toEqual(['conta1'])
  })
})
