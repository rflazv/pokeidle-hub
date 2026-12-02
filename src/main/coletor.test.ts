import { describe, expect, it } from 'vitest'
import type { Leitura } from '../compartilhado/leitura'
import { Coletor } from './coletor'

const MIN = 60_000

function leitura(momento: number, extra: Partial<Leitura> = {}): Leitura {
  return { momento, tela: 'jogo', nick: 'Ash', nivel: 10, moedas: 0, xpPct: 0, hunt: 'Rota 1', online: '1', sessao: null, ...extra }
}

describe('Coletor', () => {
  it('reconhece tela de login e conta aberta em outro lugar', () => {
    const c = new Coletor(5 * MIN)
    c.registrar(leitura(0, { tela: 'login' }))
    expect(c.resumo(0).situacao).toBe('login')
    c.registrar(leitura(1, { tela: 'outra-sessao' }))
    expect(c.resumo(1).situacao).toBe('outra-sessao')
  })

  it('caçando enquanto as moedas sobem; parada quando ficam iguais por 5 minutos', () => {
    const c = new Coletor(5 * MIN)
    c.registrar(leitura(0, { moedas: 100 }))
    c.registrar(leitura(1 * MIN, { moedas: 150 }))
    expect(c.resumo(1 * MIN).situacao).toBe('cacando')
    c.registrar(leitura(4 * MIN, { moedas: 150 }))
    expect(c.resumo(4 * MIN).situacao).toBe('cacando')
    c.registrar(leitura(6 * MIN, { moedas: 150 }))
    expect(c.resumo(6 * MIN)).toMatchObject({ situacao: 'parada', paradaHaMs: 5 * MIN })
  })

  it('XP subindo também conta como progresso', () => {
    const c = new Coletor(5 * MIN)
    c.registrar(leitura(0, { moedas: 100, xpPct: 10 }))
    c.registrar(leitura(5 * MIN, { moedas: 100, xpPct: 20 }))
    expect(c.resumo(5 * MIN).situacao).toBe('cacando')
  })

  it('sem hunt escolhida não é tratada como parada', () => {
    const c = new Coletor(5 * MIN)
    c.registrar(leitura(0, { hunt: null }))
    expect(c.resumo(30 * MIN).situacao).toBe('sem-hunt')
  })

  it('calcula moedas por hora ignorando gastos', () => {
    const c = new Coletor(5 * MIN)
    c.registrar(leitura(0, { moedas: 1000 }))
    c.registrar(leitura(10 * MIN, { moedas: 2000 }))
    c.registrar(leitura(20 * MIN, { moedas: 500 }))
    c.registrar(leitura(30 * MIN, { moedas: 1500 }))
    const r = c.resumo(30 * MIN)
    expect(r.moedasPorHora).toBe(4000)
    expect(r.taxaEstimada).toBe(true)
  })

  it('sem taxa nos dois primeiros minutos', () => {
    const c = new Coletor(5 * MIN)
    c.registrar(leitura(0, { moedas: 0 }))
    c.registrar(leitura(1 * MIN, { moedas: 50 }))
    expect(c.resumo(1 * MIN).moedasPorHora).toBeNull()
  })
})
