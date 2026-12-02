import { describe, expect, it } from 'vitest'
import { Contas, type Config } from './contas'

const nova = (inicial: Partial<Config> | null = null) => new Contas(inicial, () => {})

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

  it('abre configs antigas sem grupos, destaque nem memória', () => {
    const c = nova({ layout: 'auto', economia: 'segura', contas: [{ id: 'conta1', apelido: 'A', ligada: true, zoom: 1 }] })
    expect(c.grupos).toEqual([])
    expect(c.destaque).toBeNull()
    expect(c.memoria).toBe('normal')
  })

  it('grupo ativo filtra as contas visíveis e novas contas entram nele', () => {
    const c = nova()
    c.adicionar()
    const g = c.criarGrupo()!
    c.moverParaGrupo('conta2', g.id)
    c.ativarGrupo(g.id)
    expect(c.visiveis.map((x) => x.id)).toEqual(['conta2'])
    expect(c.adicionar()?.grupo).toBe(g.id)
    c.ativarGrupo(null)
    expect(c.visiveis).toHaveLength(3)
  })

  it('remover um grupo deixa as contas sem grupo e volta para Todas', () => {
    const c = nova()
    const g = c.criarGrupo()!
    c.moverParaGrupo('conta1', g.id)
    c.ativarGrupo(g.id)
    c.removerGrupo(g.id)
    expect(c.obter('conta1')?.grupo).toBeUndefined()
    expect(c.grupoAtivo).toBeNull()
  })

  it('descarta destaque e grupo que apontam para o que não existe', () => {
    const c = nova({
      contas: [{ id: 'conta1', apelido: 'A', ligada: true, zoom: 1, grupo: 'sumiu' }],
      destaque: 'conta3',
      grupoAtivo: 'sumiu',
    })
    expect(c.obter('conta1')?.grupo).toBeUndefined()
    expect(c.destaque).toBeNull()
    expect(c.grupoAtivo).toBeNull()
  })

  it('remover a conta em destaque limpa o destaque', () => {
    const c = nova()
    c.adicionar()
    c.definirDestaque('conta2')
    c.remover('conta2')
    expect(c.destaque).toBeNull()
  })
})
