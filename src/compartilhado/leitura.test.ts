import { describe, expect, it } from 'vitest'
import { lerNumero, lerTempo } from './leitura'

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
    ['−9.340.140', -9340140],
    ['702.354.571', 702354571],
  ])('%s → %s', (texto, esperado) => {
    expect(lerNumero(texto)).toBe(esperado)
  })

  it.each(['', '—', 'abc', '12x'])('rejeita %j', (texto) => {
    expect(lerNumero(texto)).toBeNull()
  })
})

describe('lerTempo', () => {
  it.each([
    ['14:28:06', (14 * 3600 + 28 * 60 + 6) * 1000],
    ['5:07', (5 * 60 + 7) * 1000],
    ['35:32:00', 35 * 3600 * 1000 + 32 * 60 * 1000],
  ])('%s', (texto, esperado) => {
    expect(lerTempo(texto)).toBe(esperado)
  })

  it.each(['', '14h', '1:2:3:4', null])('rejeita %j', (texto) => {
    expect(lerTempo(texto)).toBeNull()
  })
})
