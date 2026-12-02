import { describe, expect, it } from 'vitest'
import { Contas, type Config } from './contas'

const nova = (inicial: Config | null = null) => new Contas(inicial, () => {})

describe('Contas', () => {
  it('começa com uma conta ligada', () => {
    const c = nova()
    expect(c.lista.map((x) => x.id)).toEqual(['conta1'])
  })

  it('nunca passa de 4 contas', () => {
    const c = nova()
    for (let i = 0; i < 10; i++) c.adicionar()
    expect(c.lista).toHaveLength(4)
    expect(c.adicionar()).toBeNull()
  })

  it('reaproveita o id de uma conta removida', () => {
    const c = nova()
    c.adicionar()
    c.adicionar()
    c.remover('conta2')
    expect(c.adicionar()?.id).toBe('conta2')
  })

  it('corta configs adulteradas com mais de 4 contas ou ids repetidos', () => {
    const conta = (id: string) => ({ id, apelido: id, ligada: true, zoom: 1 }) as never
    const c = nova({
      layout: 'grade',
      economia: 'segura',
      contas: [conta('conta1'), conta('conta1'), conta('conta2'), conta('conta3'), conta('conta4'), conta('conta5')],
    })
    expect(c.lista.map((x) => x.id)).toEqual(['conta1', 'conta2', 'conta3', 'conta4'])
  })

  it('troca a ordem e persiste', () => {
    let salvo: Config | null = null
    const c = new Contas(null, (x) => (salvo = x))
    c.adicionar()
    c.trocarOrdem('conta1', 'conta2')
    expect(salvo!.contas.map((x) => x.id)).toEqual(['conta2', 'conta1'])
  })
})
