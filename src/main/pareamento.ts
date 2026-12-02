import { createHash, randomBytes, randomInt } from 'node:crypto'

export interface Aparelho {
  id: string
  nome: string
  hashToken: string
  criadoEm: number
  ultimoAcesso: number
}

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const VALIDADE_CODIGO_MS = 2 * 60_000
const MAX_ERROS = 5
const BLOQUEIO_MS = 15 * 60_000
const MAX_APARELHOS = 10

export type ResultadoTroca =
  | { ok: true; token: string; aparelho: Aparelho }
  | { ok: false; motivo: 'fechado' | 'invalido' | 'bloqueado' }

const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export class Pareamento {
  private codigo: { valor: string; expira: number } | null = null
  private erros = 0
  private bloqueadoAte = 0

  constructor(
    private aparelhos: Aparelho[],
    private readonly salvar: (a: Aparelho[]) => void,
    private readonly agora: () => number = Date.now,
  ) {}

  get lista(): readonly Aparelho[] {
    return this.aparelhos
  }

  /** Gera um código de uso único; só vale enquanto a tela de pareamento estiver aberta no PC. */
  abrir(): { codigo: string; expira: number } {
    let valor = ''
    for (let i = 0; i < 6; i++) valor += ALFABETO[randomInt(ALFABETO.length)]
    this.codigo = { valor, expira: this.agora() + VALIDADE_CODIGO_MS }
    return { codigo: valor, expira: this.codigo.expira }
  }

  fechar(): void {
    this.codigo = null
  }

  trocar(codigo: string, nome: string): ResultadoTroca {
    const agora = this.agora()
    if (agora < this.bloqueadoAte) return { ok: false, motivo: 'bloqueado' }
    if (!this.codigo || agora > this.codigo.expira) return { ok: false, motivo: 'fechado' }
    const digitado = codigo.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (digitado !== this.codigo.valor) {
      if (++this.erros >= MAX_ERROS) {
        this.erros = 0
        this.bloqueadoAte = agora + BLOQUEIO_MS
        this.codigo = null
      }
      return { ok: false, motivo: 'invalido' }
    }
    this.codigo = null
    this.erros = 0
    const token = randomBytes(32).toString('base64url')
    const aparelho: Aparelho = {
      id: randomBytes(8).toString('hex'),
      nome: nome.trim().slice(0, 40) || 'Celular',
      hashToken: hash(token),
      criadoEm: agora,
      ultimoAcesso: agora,
    }
    this.aparelhos = [...this.aparelhos, aparelho].slice(-MAX_APARELHOS)
    this.salvar(this.aparelhos)
    return { ok: true, token, aparelho }
  }

  validar(token: string): Aparelho | null {
    const h = hash(token)
    const a = this.aparelhos.find((x) => x.hashToken === h)
    if (!a) return null
    a.ultimoAcesso = this.agora()
    return a
  }

  /** Grava o último acesso sem escrever no disco a cada mensagem. */
  persistir(): void {
    this.salvar(this.aparelhos)
  }

  revogar(id: string): void {
    this.aparelhos = this.aparelhos.filter((a) => a.id !== id)
    this.salvar(this.aparelhos)
  }
}
