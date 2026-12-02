import { describe, expect, it } from 'vitest'
import { ipPrivado } from './rede'

describe('ipPrivado', () => {
  it.each(['192.168.0.10', '10.0.0.5', '172.16.1.1', '172.31.255.255', '127.0.0.1', '::1', '::ffff:192.168.1.2'])(
    'aceita %s',
    (ip) => expect(ipPrivado(ip)).toBe(true),
  )
  it.each(['8.8.8.8', '172.32.0.1', '100.64.0.1', '192.169.0.1', '', undefined, 'abc'])('recusa %s', (ip) =>
    expect(ipPrivado(ip)).toBe(false),
  )
})
