import type { SessaoJogo } from './leitura'

export const MAX_CONTAS = 4

export type ContaId = 'conta1' | 'conta2' | 'conta3' | 'conta4'

export const IDS_CONTA: readonly ContaId[] = ['conta1', 'conta2', 'conta3', 'conta4']

export type EstadoConta =
  | 'desligada'
  | 'carregando'
  | 'pronta'
  | 'recuperando'
  | 'precisa-de-voce'

export interface Conta {
  id: ContaId
  apelido: string
  ligada: boolean
  zoom: number
  grupo?: string
  /** Mostra só um cartão com os números; o jogo segue rodando sem ser desenhado. */
  resumo?: boolean
}

export interface Grupo {
  id: string
  nome: string
}

export type Memoria = 'normal' | 'reduzida'

export type Situacao = 'sem-dados' | 'carregando' | 'login' | 'outra-sessao' | 'sem-hunt' | 'cacando' | 'parada'

export interface ContaView extends Conta {
  estado: EstadoConta
  cpu: number
  ramMB: number
  situacao: Situacao
  nick: string | null
  nivel: number | null
  moedas: number | null
  xpPct: number | null
  sessaoMs: number | null
  /** Números do card "Sessão" do jogo, quando o card está aberto na conta. */
  sessaoJogo: SessaoJogo | null
  hunt: string | null
  moedasPorHora: number | null
  taxaEstimada: boolean
  noCelular: boolean
}

export type Economia = 'segura' | 'maxima'

export type Layout = 'auto' | 'lado-a-lado' | 'empilhadas' | 'grade'

export interface Retangulo {
  x: number
  y: number
  width: number
  height: number
}

export interface EstadoApp {
  contas: ContaView[]
  layout: Layout
  foco: ContaId | null
  destaque: ContaId | null
  grupos: Grupo[]
  grupoAtivo: string | null
  memoria: Memoria
  total: { cpu: number; ramMB: number }
  celular: { conectados: number; erro: string | null }
}

export interface InfoPareamento {
  codigo: string
  expira: number
  enderecos: string[]
  qr: string | null
}

export interface AparelhoView {
  id: string
  nome: string
  ultimoAcesso: number
}

export interface ApiShell {
  estado(): Promise<EstadoApp>
  aoMudar(cb: (estado: EstadoApp) => void): () => void
  informarAreas(areas: Partial<Record<ContaId, Retangulo>>): void
  adicionarConta(): Promise<void>
  removerConta(id: ContaId): Promise<void>
  ligar(id: ContaId, ligada: boolean): Promise<void>
  renomear(id: ContaId, apelido: string): Promise<void>
  recarregar(id: ContaId, semCache?: boolean): Promise<void>
  sair(id: ContaId): Promise<void>
  focar(id: ContaId | null): Promise<void>
  definirLayout(layout: Layout): Promise<void>
  trocarOrdem(a: ContaId, b: ContaId): Promise<void>
  abrirMenu(id: ContaId): void
  abrirOpcoes(): void
  definirDestaque(id: ContaId | null): Promise<void>
  definirResumo(id: ContaId, resumo: boolean): Promise<void>
  criarGrupo(): Promise<void>
  renomearGrupo(id: string, nome: string): Promise<void>
  removerGrupo(id: string): void
  ativarGrupo(id: string | null): Promise<void>
  abrirPareamento(): Promise<InfoPareamento>
  fecharPareamento(): void
  aparelhos(): Promise<AparelhoView[]>
  revogarAparelho(id: string): Promise<void>
}
