import { networkInterfaces } from 'node:os'

/** Endereços de rede local (e loopback) aceitos pelo servidor do celular. */
export function ipPrivado(endereco: string | undefined): boolean {
  if (!endereco) return false
  const ip = endereco.replace(/^::ffff:/, '')
  if (ip === '127.0.0.1' || ip === '::1') return true
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false
  return p[0] === 10 || (p[0] === 192 && p[1] === 168) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31)
}

/** IPv4 privados do PC, para montar o endereço do QR code. */
export function ipsDoPc(): string[] {
  const ips: string[] = []
  for (const lista of Object.values(networkInterfaces())) {
    for (const i of lista ?? []) {
      if (i.family === 'IPv4' && !i.internal && ipPrivado(i.address)) ips.push(i.address)
    }
  }
  return ips.sort((a, b) => Number(b.startsWith('192.168.')) - Number(a.startsWith('192.168.')))
}
