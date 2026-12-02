import type { WebContents } from 'electron'
import type { EntradaRemota, PerfilCaptura } from '../compartilhado/remoto'

interface Parametros {
  qualidade: number
  fps: number
  fatorLargura: number
}

const PERFIS: Record<PerfilCaptura, Parametros> = {
  tela: { qualidade: 70, fps: 12, fatorLargura: 1 },
  economico: { qualidade: 45, fps: 5, fatorLargura: 0.5 },
  miniatura: { qualidade: 50, fps: 1, fatorLargura: 1 },
}

const LARGURA_MAX = 1600
const ESPERA_ACK_MAX_MS = 3_000
const PRAZO_CAPTURA_MS = 1_500

function comPrazo<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, falha) => setTimeout(() => falha(new Error('prazo')), ms))])
}

const anexados = new WeakSet<WebContents>()

export async function comando<T = unknown>(wc: WebContents, metodo: string, params?: object): Promise<T> {
  if (!anexados.has(wc)) {
    if (!wc.debugger.isAttached()) wc.debugger.attach('1.3')
    anexados.add(wc)
  }
  return (await wc.debugger.sendCommand(metodo, params)) as T
}

export interface Quadro {
  jpeg: Buffer
  larguraCss: number
  alturaCss: number
}

/**
 * Tira capturas da página em laço, uma de cada vez: a próxima só sai depois que o celular
 * confirma a anterior e o intervalo do fps passou. Funciona com a conta invisível ou com a
 * janela na bandeja, ao contrário do Page.startScreencast.
 */
export class Transmissao {
  private ativa = true
  private aguardandoAck = false
  private ultimoEnvio = 0
  private timer: ReturnType<typeof setTimeout> | null = null
  private tamanhoCss = { largura: 0, altura: 0, lidoEm: 0 }
  /** Com a janela minimizada o Page.captureScreenshot às vezes não responde; aí usamos capturePage. */
  private usarCapturePage = false

  constructor(
    private readonly wc: WebContents,
    private readonly perfil: PerfilCaptura,
    private readonly larguraTela: number,
    private readonly enviar: (q: Quadro) => void,
  ) {
    this.agendar(0)
  }

  confirmar(): void {
    this.aguardandoAck = false
    this.agendar(this.espera())
  }

  parar(): void {
    this.ativa = false
    if (this.timer) clearTimeout(this.timer)
  }

  /** Converte coordenadas normalizadas (0 a 1) vindas do celular em pixels CSS da página. */
  async entrada(e: EntradaRemota): Promise<void> {
    if (this.wc.isDestroyed()) return
    const { largura, altura } = this.tamanhoCss
    const x = Math.round(e.tipo === 'texto' || e.tipo === 'tecla' ? 0 : e.x * largura)
    const y = Math.round(e.tipo === 'texto' || e.tipo === 'tecla' ? 0 : e.y * altura)
    try {
      if (e.tipo === 'toque') {
        await comando(this.wc, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
        await comando(this.wc, 'Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
        await comando(this.wc, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
      } else if (e.tipo === 'rolar') {
        await comando(this.wc, 'Input.dispatchMouseEvent', {
          type: 'mouseWheel',
          x,
          y,
          deltaX: Math.max(-2000, Math.min(2000, e.dx * largura)),
          deltaY: Math.max(-2000, Math.min(2000, e.dy * altura)),
        })
      } else if (e.tipo === 'texto') {
        await comando(this.wc, 'Input.insertText', { text: e.valor.slice(0, 200) })
      } else if (e.tipo === 'tecla') {
        const codigos = { Enter: 13, Backspace: 8, Escape: 27 } as const
        const base = { key: e.tecla, code: e.tecla, windowsVirtualKeyCode: codigos[e.tecla] }
        await comando(this.wc, 'Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
        if (e.tecla === 'Enter') await comando(this.wc, 'Input.dispatchKeyEvent', { type: 'char', text: '\r', ...base })
        await comando(this.wc, 'Input.dispatchKeyEvent', { type: 'keyUp', ...base })
      }
      this.agendar(this.espera())
    } catch {
      // Página recarregando; o próximo toque tenta de novo.
    }
  }

  private espera(): number {
    return Math.max(0, 1000 / PERFIS[this.perfil].fps - (Date.now() - this.ultimoEnvio))
  }

  private agendar(ms: number): void {
    if (!this.ativa) return
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.capturar(), ms)
  }

  private async capturar(): Promise<void> {
    this.timer = null
    if (!this.ativa || this.wc.isDestroyed()) return
    if (this.aguardandoAck) {
      if (Date.now() - this.ultimoEnvio < ESPERA_ACK_MAX_MS) return
      this.aguardandoAck = false
    }
    try {
      await this.lerTamanho()
      const p = PERFIS[this.perfil]
      const { largura, altura } = this.tamanhoCss
      const alvo = this.perfil === 'miniatura' ? 360 : Math.min(LARGURA_MAX, this.larguraTela) * p.fatorLargura
      const escala = Math.min(1, alvo / largura)
      const jpeg = await this.tirarFoto(largura, altura, escala, p.qualidade)
      if (!this.ativa) return
      this.ultimoEnvio = Date.now()
      this.aguardandoAck = true
      this.enviar({ jpeg, larguraCss: largura, alturaCss: altura })
      this.agendar(ESPERA_ACK_MAX_MS)
    } catch {
      this.agendar(1_000)
    }
  }

  private async tirarFoto(largura: number, altura: number, escala: number, qualidade: number): Promise<Buffer> {
    if (!this.usarCapturePage) {
      try {
        const { data } = await comPrazo(
          comando<{ data: string }>(this.wc, 'Page.captureScreenshot', {
            format: 'jpeg',
            quality: qualidade,
            optimizeForSpeed: true,
            clip: { x: 0, y: 0, width: largura, height: altura, scale: escala },
          }),
          PRAZO_CAPTURA_MS,
        )
        return Buffer.from(data, 'base64')
      } catch (e) {
        if ((e as Error).message !== 'prazo') throw e
        this.usarCapturePage = true
      }
    }
    const img = await comPrazo(this.wc.capturePage(undefined, { stayHidden: true }), PRAZO_CAPTURA_MS)
    const larguraAlvo = Math.round(img.getSize().width * escala)
    const final = escala < 1 ? img.resize({ width: larguraAlvo, quality: 'good' }) : img
    return final.toJPEG(qualidade)
  }

  private async lerTamanho(): Promise<void> {
    if (Date.now() - this.tamanhoCss.lidoEm < 2_000 && this.tamanhoCss.largura > 0) return
    const m = await comPrazo(
      comando<{ cssLayoutViewport: { clientWidth: number; clientHeight: number } }>(this.wc, 'Page.getLayoutMetrics'),
      PRAZO_CAPTURA_MS,
    )
    this.tamanhoCss = {
      largura: m.cssLayoutViewport.clientWidth,
      altura: m.cssLayoutViewport.clientHeight,
      lidoEm: Date.now(),
    }
  }
}
