import type { EstadoConta, Situacao } from './tipos'

export type Tom = 'ok' | 'atencao' | 'erro' | 'info' | 'desligado'
export interface Status {
  tom: Tom
  texto: string
}

const STATUS_PAGINA: Record<Exclude<EstadoConta, 'pronta'>, Status> = {
  carregando: { tom: 'atencao', texto: 'carregando' },
  recuperando: { tom: 'atencao', texto: 'recarregando' },
  'precisa-de-voce': { tom: 'erro', texto: 'precisa de você' },
  desligada: { tom: 'desligado', texto: 'desligada' },
}

const STATUS_JOGO: Record<Situacao, Status> = {
  'sem-dados': { tom: 'atencao', texto: 'abrindo' },
  carregando: { tom: 'atencao', texto: 'carregando o jogo' },
  login: { tom: 'atencao', texto: 'aguardando login' },
  'outra-sessao': { tom: 'erro', texto: 'aberta em outro lugar' },
  'sem-hunt': { tom: 'info', texto: 'sem hunt' },
  cacando: { tom: 'ok', texto: 'caçando' },
  parada: { tom: 'erro', texto: 'parada' },
}

export function statusDe(c: { estado: EstadoConta; situacao: Situacao }): Status {
  return c.estado === 'pronta' ? STATUS_JOGO[c.situacao] : STATUS_PAGINA[c.estado]
}

export const COR_TOM: Record<Tom, string> = {
  ok: 'bg-emerald-500',
  atencao: 'bg-amber-400',
  erro: 'bg-red-500',
  info: 'bg-sky-400',
  desligado: 'bg-zinc-600',
}

export function formatarMoedas(n: number): string {
  if (n < 0) return `−${formatarMoedas(-n)}`
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace('.', ',')}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace('.', ',')}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace('.', ',')}k`
  return String(n)
}

export function formatarRam(mb: number): string {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${mb} MB`
}
