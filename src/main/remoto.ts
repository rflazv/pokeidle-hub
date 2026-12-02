import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { WebSocketServer, type WebSocket } from 'ws'
import type { MsgServidor, Painel, PerfilCaptura, RespostaPareamento } from '../compartilhado/remoto'
import { lerMsgCliente } from '../compartilhado/validacao'
import type { Quadro, Transmissao } from './captura'
import type { ContaId } from '../compartilhado/tipos'
import type { Pareamento } from './pareamento'
import { ipPrivado } from './rede'

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/manifest+json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}

const CSP = "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'"
const PRAZO_AUTH_MS = 5_000
const BATIMENTO_MS = 10_000

interface Cliente {
  ws: WebSocket
  aparelho: string | null
  vivo: boolean
  transmissao: { conta: ContaId; t: Transmissao } | null
}

export interface OpcoesRemoto {
  porta: number
  raizArquivos: string
  pareamento: Pareamento
  aoRecarregar: (id: ContaId) => void
  aoMudarConexoes: () => void
  transmitir: (id: ContaId, perfil: PerfilCaptura, largura: number, enviar: (q: Quadro) => void) => Transmissao | null
  aoPararTransmissao: (id: ContaId) => void
}

export class ServidorCelular {
  private http: Server
  private wss: WebSocketServer
  private clientes = new Set<Cliente>()
  private ultimoPainel: Painel | null = null

  constructor(private readonly op: OpcoesRemoto) {
    this.http = createServer((req, res) => void this.atender(req, res))
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 })
    this.http.on('upgrade', (req, socket, cabeca) => {
      if (!this.origemConfiavel(req) || new URL(req.url ?? '/', 'http://x').pathname !== '/ws') {
        socket.destroy()
        return
      }
      this.wss.handleUpgrade(req, socket, cabeca, (ws) => this.conectar(ws))
    })
    setInterval(() => this.batimento(), BATIMENTO_MS).unref()
  }

  iniciar(): Promise<void> {
    return new Promise((ok, falha) => {
      this.http.once('error', falha)
      this.http.listen(this.op.porta, '0.0.0.0', () => ok())
    })
  }

  get conectados(): number {
    let n = 0
    for (const c of this.clientes) if (c.aparelho) n++
    return n
  }

  publicar(painel: Painel): void {
    this.ultimoPainel = painel
    const msg = JSON.stringify({ tipo: 'painel', painel } satisfies MsgServidor)
    for (const c of this.clientes) if (c.aparelho && c.ws.bufferedAmount < 256 * 1024) c.ws.send(msg)
  }

  /** Derruba as conexões de um aparelho revogado. */
  desconectarAparelho(id: string): void {
    for (const c of this.clientes) if (c.aparelho === id) c.ws.close(4001, 'revogado')
  }

  private origemConfiavel(req: IncomingMessage): boolean {
    if (!ipPrivado(req.socket.remoteAddress)) return false
    const origem = req.headers.origin
    return !origem || origem === `http://${req.headers.host}`
  }

  private conectar(ws: WebSocket): void {
    const c: Cliente = { ws, aparelho: null, vivo: true, transmissao: null }
    this.clientes.add(c)
    const prazo = setTimeout(() => c.aparelho || ws.close(4000, 'sem autenticação'), PRAZO_AUTH_MS)
    ws.on('pong', () => (c.vivo = true))
    ws.on('close', () => {
      clearTimeout(prazo)
      this.pararTransmissao(c)
      this.clientes.delete(c)
      if (c.aparelho) this.op.aoMudarConexoes()
    })
    ws.on('message', (dados, binario) => {
      if (binario) return
      const msg = lerMsgCliente(dados.toString())
      if (!msg) return
      if (!c.aparelho) {
        if (msg.tipo !== 'auth') return
        const ap = this.op.pareamento.validar(msg.token)
        if (!ap) {
          this.enviar(ws, { tipo: 'auth-erro' })
          ws.close(4001, 'token inválido')
          return
        }
        c.aparelho = ap.id
        this.op.pareamento.persistir()
        this.enviar(ws, { tipo: 'auth-ok', aparelho: ap.nome })
        if (this.ultimoPainel) this.enviar(ws, { tipo: 'painel', painel: this.ultimoPainel })
        this.op.aoMudarConexoes()
        return
      }
      switch (msg.tipo) {
        case 'recarregar':
          this.op.aoRecarregar(msg.conta)
          break
        case 'assistir': {
          this.pararTransmissao(c)
          const t = this.op.transmitir(msg.conta, msg.perfil, msg.largura, (q) => this.enviarQuadro(ws, q))
          if (t) c.transmissao = { conta: msg.conta, t }
          break
        }
        case 'parar':
          this.pararTransmissao(c)
          break
        case 'ack':
          c.transmissao?.t.confirmar()
          break
        case 'entrada':
          void c.transmissao?.t.entrada(msg.entrada)
          break
      }
    })
  }

  private pararTransmissao(c: Cliente): void {
    if (!c.transmissao) return
    c.transmissao.t.parar()
    const conta = c.transmissao.conta
    c.transmissao = null
    const outro = [...this.clientes].some((x) => x.transmissao?.conta === conta)
    if (!outro) this.op.aoPararTransmissao(conta)
  }

  private enviarQuadro(ws: WebSocket, q: Quadro): void {
    if (ws.readyState !== ws.OPEN) return
    const cab = Buffer.alloc(4)
    cab.writeUInt16BE(Math.min(65535, q.larguraCss), 0)
    cab.writeUInt16BE(Math.min(65535, q.alturaCss), 2)
    ws.send(Buffer.concat([cab, q.jpeg]), { binary: true })
  }

  private enviar(ws: WebSocket, msg: MsgServidor): void {
    ws.send(JSON.stringify(msg))
  }

  private batimento(): void {
    for (const c of this.clientes) {
      if (!c.vivo) {
        c.ws.terminate()
        continue
      }
      c.vivo = false
      c.ws.ping()
    }
  }

  private async atender(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!ipPrivado(req.socket.remoteAddress)) {
      res.writeHead(403).end()
      return
    }
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Content-Security-Policy', CSP)
    const url = new URL(req.url ?? '/', 'http://x')

    if (url.pathname === '/api/parear' && req.method === 'POST') {
      await this.parear(req, res)
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end()
      return
    }
    if (url.pathname === '/' || url.pathname === '/celular') {
      res.writeHead(302, { Location: '/celular/' }).end()
      return
    }
    await this.arquivo(url.pathname, res)
  }

  private async parear(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const responder = (r: RespostaPareamento, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(r))
    }
    if (!this.origemConfiavel(req)) return responder({ ok: false, motivo: 'requisicao' }, 403)
    let corpo = ''
    for await (const parte of req) {
      corpo += parte
      if (corpo.length > 1024) return responder({ ok: false, motivo: 'requisicao' }, 413)
    }
    let dados: { codigo?: unknown; nome?: unknown }
    try {
      dados = JSON.parse(corpo)
    } catch {
      return responder({ ok: false, motivo: 'requisicao' }, 400)
    }
    if (typeof dados.codigo !== 'string') return responder({ ok: false, motivo: 'requisicao' }, 400)
    const r = this.op.pareamento.trocar(dados.codigo, typeof dados.nome === 'string' ? dados.nome : '')
    responder(r.ok ? { ok: true, token: r.token } : r, r.ok ? 200 : 401)
  }

  private async arquivo(caminho: string, res: ServerResponse): Promise<void> {
    let relativo = decodeURIComponent(caminho)
    if (!relativo.startsWith('/celular/') && !relativo.startsWith('/assets/')) {
      res.writeHead(404).end()
      return
    }
    if (relativo.endsWith('/')) relativo += 'index.html'
    const alvo = normalize(join(this.op.raizArquivos, relativo))
    if (!alvo.startsWith(this.op.raizArquivos + sep)) {
      res.writeHead(404).end()
      return
    }
    try {
      const conteudo = await readFile(alvo)
      const tipo = TIPOS[extname(alvo)] ?? 'application/octet-stream'
      const cache = alvo.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache'
      res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': cache }).end(conteudo)
    } catch {
      res.writeHead(404).end()
    }
  }
}
