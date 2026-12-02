import { randomUUID } from 'node:crypto'
import {
  IDS_CONTA,
  MAX_CONTAS,
  type Conta,
  type ContaId,
  type Economia,
  type Grupo,
  type Layout,
  type Memoria,
} from '../compartilhado/tipos'

export interface Config {
  contas: Conta[]
  layout: Layout
  economia: Economia
  memoria: Memoria
  destaque: ContaId | null
  grupos: Grupo[]
  grupoAtivo: string | null
}

export const CONFIG_PADRAO: Config = {
  contas: [{ id: 'conta1', apelido: 'Conta 1', ligada: true, zoom: 1 }],
  layout: 'auto',
  economia: 'segura',
  memoria: 'normal',
  destaque: null,
  grupos: [],
  grupoAtivo: null,
}

export class Contas {
  private config: Config

  constructor(
    inicial: Partial<Config> | null,
    private readonly salvar: (c: Config) => void,
  ) {
    this.config = normalizar(inicial ?? CONFIG_PADRAO)
  }

  get lista(): readonly Conta[] {
    return this.config.contas
  }

  get layout(): Layout {
    return this.config.layout
  }

  obter(id: ContaId): Conta | undefined {
    return this.config.contas.find((c) => c.id === id)
  }

  adicionar(): Conta | null {
    if (this.config.contas.length >= MAX_CONTAS) return null
    const usados = new Set(this.config.contas.map((c) => c.id))
    const id = IDS_CONTA.find((i) => !usados.has(i))
    if (!id) return null
    const conta: Conta = { id, apelido: `Conta ${id.slice(-1)}`, ligada: true, zoom: 1 }
    if (this.config.grupoAtivo) conta.grupo = this.config.grupoAtivo
    this.config.contas.push(conta)
    this.persistir()
    return conta
  }

  remover(id: ContaId): void {
    this.config.contas = this.config.contas.filter((c) => c.id !== id)
    if (this.config.destaque === id) this.config.destaque = null
    this.persistir()
  }

  atualizar(id: ContaId, mudanca: Partial<Omit<Conta, 'id'>>): void {
    const conta = this.obter(id)
    if (!conta) return
    Object.assign(conta, mudanca)
    this.persistir()
  }

  trocarOrdem(a: ContaId, b: ContaId): void {
    const lista = this.config.contas
    const ia = lista.findIndex((c) => c.id === a)
    const ib = lista.findIndex((c) => c.id === b)
    if (ia < 0 || ib < 0) return
    ;[lista[ia], lista[ib]] = [lista[ib], lista[ia]]
    this.persistir()
  }

  get economia(): Economia {
    return this.config.economia
  }

  definirEconomia(economia: Economia): void {
    this.config.economia = economia
    this.persistir()
  }

  definirLayout(layout: Layout): void {
    this.config.layout = layout
    this.persistir()
  }

  get memoria(): Memoria {
    return this.config.memoria
  }

  definirMemoria(memoria: Memoria): void {
    this.config.memoria = memoria
    this.persistir()
  }

  get destaque(): ContaId | null {
    const d = this.config.destaque
    return d && this.obter(d) ? d : null
  }

  definirDestaque(id: ContaId | null): void {
    this.config.destaque = id && this.obter(id) ? id : null
    this.persistir()
  }

  get grupos(): readonly Grupo[] {
    return this.config.grupos
  }

  get grupoAtivo(): string | null {
    return this.config.grupoAtivo
  }

  /** Contas exibidas na grade: as do grupo ativo, ou todas. */
  get visiveis(): Conta[] {
    const g = this.config.grupoAtivo
    return this.config.contas.filter((c) => g === null || c.grupo === g)
  }

  criarGrupo(): Grupo | null {
    if (this.config.grupos.length >= MAX_GRUPOS) return null
    let n = this.config.grupos.length + 1
    while (this.config.grupos.some((g) => g.nome === `Grupo ${n}`)) n++
    const grupo = { id: randomUUID().slice(0, 8), nome: `Grupo ${n}` }
    this.config.grupos.push(grupo)
    this.persistir()
    return grupo
  }

  renomearGrupo(id: string, nome: string): void {
    const g = this.config.grupos.find((x) => x.id === id)
    if (!g) return
    g.nome = nome.trim().slice(0, 24) || g.nome
    this.persistir()
  }

  removerGrupo(id: string): void {
    this.config.grupos = this.config.grupos.filter((g) => g.id !== id)
    for (const c of this.config.contas) if (c.grupo === id) delete c.grupo
    if (this.config.grupoAtivo === id) this.config.grupoAtivo = null
    this.persistir()
  }

  ativarGrupo(id: string | null): void {
    this.config.grupoAtivo = id && this.config.grupos.some((g) => g.id === id) ? id : null
    this.persistir()
  }

  moverParaGrupo(conta: ContaId, grupo: string | null): void {
    const c = this.obter(conta)
    if (!c) return
    if (grupo && this.config.grupos.some((g) => g.id === grupo)) c.grupo = grupo
    else delete c.grupo
    this.persistir()
  }

  private persistir(): void {
    this.salvar(structuredClone(this.config))
  }
}

export const MAX_GRUPOS = 8

function normalizar(c: Partial<Config>): Config {
  const vistos = new Set<ContaId>()
  const grupos = (Array.isArray(c.grupos) ? c.grupos : [])
    .filter((g) => typeof g?.id === 'string' && typeof g.nome === 'string')
    .slice(0, MAX_GRUPOS)
  const idsGrupo = new Set(grupos.map((g) => g.id))
  const contas = (c.contas ?? [])
    .filter((x) => IDS_CONTA.includes(x.id) && !vistos.has(x.id) && vistos.add(x.id))
    .slice(0, MAX_CONTAS)
    .map((x) => {
      const conta: Conta = { ...x, zoom: x.zoom > 0 ? x.zoom : 1 }
      if (!conta.grupo || !idsGrupo.has(conta.grupo)) delete conta.grupo
      return conta
    })
  return {
    contas,
    layout: c.layout ?? 'auto',
    economia: c.economia === 'maxima' ? 'maxima' : 'segura',
    memoria: c.memoria === 'reduzida' ? 'reduzida' : 'normal',
    destaque: c.destaque && vistos.has(c.destaque) ? c.destaque : null,
    grupos,
    grupoAtivo: c.grupoAtivo && idsGrupo.has(c.grupoAtivo) ? c.grupoAtivo : null,
  }
}
