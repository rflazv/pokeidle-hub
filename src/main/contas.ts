import { IDS_CONTA, MAX_CONTAS, type Conta, type ContaId, type Economia, type Layout } from '../compartilhado/tipos'

export interface Config {
  contas: Conta[]
  layout: Layout
  economia: Economia
}

export const CONFIG_PADRAO: Config = {
  contas: [{ id: 'conta1', apelido: 'Conta 1', ligada: true, zoom: 1 }],
  layout: 'auto',
  economia: 'segura',
}

export class Contas {
  private config: Config

  constructor(
    inicial: Config | null,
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
    this.config.contas.push(conta)
    this.persistir()
    return conta
  }

  remover(id: ContaId): void {
    this.config.contas = this.config.contas.filter((c) => c.id !== id)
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

  private persistir(): void {
    this.salvar(structuredClone(this.config))
  }
}

function normalizar(c: Config): Config {
  const vistos = new Set<ContaId>()
  const contas = c.contas
    .filter((x) => IDS_CONTA.includes(x.id) && !vistos.has(x.id) && vistos.add(x.id))
    .slice(0, MAX_CONTAS)
    .map((x) => ({ ...x, zoom: x.zoom > 0 ? x.zoom : 1 }))
  return { contas, layout: c.layout ?? 'auto', economia: c.economia === 'maxima' ? 'maxima' : 'segura' }
}
