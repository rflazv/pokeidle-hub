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

export type PerfilCaptura = 'tela' | 'economico' | 'miniatura'

export type EntradaRemota =
  | { tipo: 'toque'; x: number; y: number }
  | { tipo: 'rolar'; x: number; y: number; dx: number; dy: number }
  | { tipo: 'texto'; valor: string }
  | { tipo: 'tecla'; tecla: 'Enter' | 'Backspace' | 'Escape' }

export type MsgCliente =
  | { tipo: 'auth'; token: string }
  | { tipo: 'recarregar'; conta: ContaId }
  | { tipo: 'assistir'; conta: ContaId; perfil: PerfilCaptura; largura: number }
  | { tipo: 'parar' }
  | { tipo: 'ack' }
  | { tipo: 'entrada'; entrada: EntradaRemota }

/** Cabeçalho binário de cada quadro: largura e altura da página em pixels CSS (uint16 cada), seguido do JPEG. */
export const TAMANHO_CABECALHO_QUADRO = 4

export type RespostaPareamento =
  | { ok: true; token: string }
  | { ok: false; motivo: 'fechado' | 'invalido' | 'bloqueado' | 'requisicao' }
