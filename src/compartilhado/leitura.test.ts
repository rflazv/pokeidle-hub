import { describe, expect, it } from 'vitest'
import { lerNumero } from './leitura'

describe('lerNumero', () => {
  it.each([
    ['0', 0],
    ['1234', 1234],
    ['1.234.567', 1234567],
    ['1,234,567', 1234567],
    ['12.3k', 12300],
    ['1,2M', 1200000],
    ['3.5 B', 3500000000],
    ['1 234', 1234],
    ['2.5', 3],
  ])('%s → %s', (texto, esperado) => {
    expect(lerNumero(texto)).toBe(esperado)
  })

  it.each(['', '—', 'abc', '12x'])('rejeita %j', (texto) => {
    expect(lerNumero(texto)).toBeNull()
  })
})
