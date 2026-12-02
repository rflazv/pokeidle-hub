import type { EntradaRemota, MsgCliente } from './remoto'
import { IDS_CONTA, type ContaId } from './tipos'

const ehNum01 = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
const ehDelta = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 5
const ehConta = (v: unknown): v is ContaId => IDS_CONTA.includes(v as ContaId)

function entradaValida(e: unknown): e is EntradaRemota {
  if (!e || typeof e !== 'object') return false
  const x = e as Record<string, unknown>
  switch (x.tipo) {
    case 'toque':
      return ehNum01(x.x) && ehNum01(x.y)
    case 'rolar':
      return ehNum01(x.x) && ehNum01(x.y) && ehDelta(x.dx) && ehDelta(x.dy)
    case 'texto':
      return typeof x.valor === 'string' && x.valor.length > 0 && x.valor.length <= 200
    case 'tecla':
      return x.tecla === 'Enter' || x.tecla === 'Backspace' || x.tecla === 'Escape'
    default:
      return false
  }
}

/** Tudo que chega do celular passa por aqui antes de virar ação no PC. */
export function lerMsgCliente(bruto: string): MsgCliente | null {
  let m: unknown
  try {
    m = JSON.parse(bruto)
  } catch {
    return null
  }
  if (!m || typeof m !== 'object') return null
  const x = m as Record<string, unknown>
  switch (x.tipo) {
    case 'auth':
      return typeof x.token === 'string' && x.token.length <= 100 ? { tipo: 'auth', token: x.token } : null
    case 'recarregar':
      return ehConta(x.conta) ? { tipo: 'recarregar', conta: x.conta } : null
    case 'assistir':
      return ehConta(x.conta) &&
        (x.perfil === 'tela' || x.perfil === 'economico' || x.perfil === 'miniatura') &&
        typeof x.largura === 'number' &&
        x.largura >= 100 &&
        x.largura <= 4000
        ? { tipo: 'assistir', conta: x.conta, perfil: x.perfil, largura: Math.round(x.largura) }
        : null
    case 'parar':
      return { tipo: 'parar' }
    case 'ack':
      return { tipo: 'ack' }
    case 'entrada':
      return entradaValida(x.entrada) ? { tipo: 'entrada', entrada: x.entrada } : null
    default:
      return null
  }
}
