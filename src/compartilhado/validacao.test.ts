import { describe, expect, it } from 'vitest'
import { lerMsgCliente } from './validacao'

const ler = (m: unknown) => lerMsgCliente(JSON.stringify(m))

describe('lerMsgCliente', () => {
  it('aceita mensagens válidas', () => {
    expect(ler({ tipo: 'assistir', conta: 'conta2', perfil: 'tela', largura: 1170.4 })).toEqual({
      tipo: 'assistir',
      conta: 'conta2',
      perfil: 'tela',
      largura: 1170,
    })
    expect(ler({ tipo: 'entrada', entrada: { tipo: 'toque', x: 0.5, y: 1 } })).not.toBeNull()
    expect(ler({ tipo: 'entrada', entrada: { tipo: 'tecla', tecla: 'Enter' } })).not.toBeNull()
  })

  it('recusa contas, coordenadas e teclas fora do permitido', () => {
    expect(ler({ tipo: 'recarregar', conta: 'conta9' })).toBeNull()
    expect(ler({ tipo: 'entrada', entrada: { tipo: 'toque', x: 1.5, y: 0 } })).toBeNull()
    expect(ler({ tipo: 'entrada', entrada: { tipo: 'tecla', tecla: 'F12' } })).toBeNull()
    expect(ler({ tipo: 'entrada', entrada: { tipo: 'texto', valor: 'x'.repeat(201) } })).toBeNull()
    expect(ler({ tipo: 'assistir', conta: 'conta1', perfil: 'tela', largura: 99999 })).toBeNull()
    expect(lerMsgCliente('não é json')).toBeNull()
    expect(ler({ tipo: 'qualquer' })).toBeNull()
  })
})
