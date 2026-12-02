import { describe, expect, it } from 'vitest'
import { Pareamento } from './pareamento'

function novo() {
  let t = 1_000
  let salvo: unknown = null
  const p = new Pareamento([], (a) => (salvo = a), () => t)
  return { p, avancar: (ms: number) => (t += ms), salvo: () => salvo }
}

describe('Pareamento', () => {
  it('troca o código por um token que depois é aceito', () => {
    const { p } = novo()
    const { codigo } = p.abrir()
    const r = p.trocar(codigo.toLowerCase(), 'iPhone')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(p.validar(r.token)?.nome).toBe('iPhone')
    expect(p.validar('outro-token')).toBeNull()
  })

  it('não guarda o token em texto puro', () => {
    const { p, salvo } = novo()
    const r = p.trocar(p.abrir().codigo, 'x')
    expect(JSON.stringify(salvo())).not.toContain((r as { token: string }).token)
  })

  it('código vale uma vez só', () => {
    const { p } = novo()
    const { codigo } = p.abrir()
    expect(p.trocar(codigo, 'a').ok).toBe(true)
    expect(p.trocar(codigo, 'b')).toEqual({ ok: false, motivo: 'fechado' })
  })

  it('código expira em 2 minutos e some ao fechar a tela', () => {
    const a = novo()
    const c1 = a.p.abrir().codigo
    a.avancar(2 * 60_000 + 1)
    expect(a.p.trocar(c1, 'x')).toEqual({ ok: false, motivo: 'fechado' })
    const c2 = a.p.abrir().codigo
    a.p.fechar()
    expect(a.p.trocar(c2, 'x')).toEqual({ ok: false, motivo: 'fechado' })
  })

  it('bloqueia por 15 minutos depois de 5 códigos errados', () => {
    const { p, avancar } = novo()
    p.abrir()
    for (let i = 0; i < 5; i++) p.trocar('ERRADO', 'x')
    const { codigo } = p.abrir()
    expect(p.trocar(codigo, 'x')).toEqual({ ok: false, motivo: 'bloqueado' })
    avancar(15 * 60_000)
    expect(p.trocar(p.abrir().codigo, 'x').ok).toBe(true)
  })

  it('revogar invalida o token', () => {
    const { p } = novo()
    const r = p.trocar(p.abrir().codigo, 'x')
    if (!r.ok) throw new Error()
    p.revogar(r.aparelho.id)
    expect(p.validar(r.token)).toBeNull()
  })
})
