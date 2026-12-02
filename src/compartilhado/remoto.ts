import type { ContaId, EstadoConta, Situacao } from './tipos'

export const PORTA_CELULAR = 47820

export interface PainelConta {
  id: ContaId
  apelido: string
  ligada: boolean
  estado: EstadoConta
  situacao: Situacao
  nivel: number | null
  hunt: string | null
  moedasPorHora: number | null
  taxaEstimada: boolean
  cpu: number
  ramMB: number
}

export interface Painel {
  momento: number
  pc: { cpu: number; ramMB: number }
  contas: PainelConta[]
}

export type MsgServidor =
  | { tipo: 'painel'; painel: Painel }
  | { tipo: 'auth-ok'; aparelho: string }
  | { tipo: 'auth-erro' }

export type MsgCliente =
  | { tipo: 'auth'; token: string }
  | { tipo: 'recarregar'; conta: ContaId }

export type RespostaPareamento =
  | { ok: true; token: string }
  | { ok: false; motivo: 'fechado' | 'invalido' | 'bloqueado' | 'requisicao' }
