import { join } from 'node:path'
import { BrowserWindow, WebContentsView, session, shell, type Session } from 'electron'
import type { ContaId, Economia, EstadoConta, Retangulo } from '../compartilhado/tipos'
import { URL_JOGO, linkExterno, navegacaoPermitida, requisicaoBloqueada } from './seguranca'

const MAX_RECARGAS_POR_HORA = 3
const TAMANHO_ESCONDIDA: Retangulo = { x: 0, y: 0, width: 800, height: 600 }

interface Visao {
  view: WebContentsView
  anexada: boolean
  estado: EstadoConta
  recargas: number[]
}

const sessoesPreparadas = new WeakSet<Session>()

function prepararSessao(ses: Session): void {
  if (sessoesPreparadas.has(ses)) return
  sessoesPreparadas.add(ses)
  ses.setSpellCheckerEnabled(false)
  ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false))
  ses.setPermissionCheckHandler(() => false)
  ses.webRequest.onBeforeRequest((det, cb) => cb({ cancel: requisicaoBloqueada(det.url) }))
}

export class Visoes {
  private visoes = new Map<ContaId, Visao>()
  private foco: ContaId | null = null
  private economia: Economia = 'segura'
  private assistidas = new Map<ContaId, number>()
  private ultimasAreas: Partial<Record<ContaId, Retangulo>> = {}
  private janelaVisivel = true
  private memoriaReduzida = false

  constructor(
    private readonly janela: BrowserWindow,
    private readonly aoMudar: () => void,
    private readonly aoTeclar: (e: Electron.Event, input: Electron.Input) => void,
  ) {}

  estado(id: ContaId): EstadoConta {
    return this.visoes.get(id)?.estado ?? 'desligada'
  }

  idDe(webContentsId: number): ContaId | null {
    for (const [id, v] of this.visoes) if (v.view.webContents.id === webContentsId) return id
    return null
  }

  /** Recarga pedida pelo monitor de saúde; respeita o limite de recargas por hora. */
  recarregarPorSaude(id: ContaId): void {
    this.recuperar(id)
  }

  pidDe(id: ContaId): number | null {
    const v = this.visoes.get(id)
    if (!v || v.view.webContents.isDestroyed()) return null
    return v.view.webContents.getOSProcessId()
  }

  ligar(id: ContaId, zoom: number): void {
    if (this.visoes.has(id)) return
    const ses = session.fromPartition(`persist:${id}`)
    prepararSessao(ses)
    const view = new WebContentsView({
      webPreferences: {
        session: ses,
        preload: join(__dirname, '../preload/leitor.js'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        backgroundThrottling: false,
        spellcheck: false,
      },
    })
    view.setBounds({ x: 0, y: 0, width: 1280, height: 800 })
    const v: Visao = { view, anexada: false, estado: 'carregando', recargas: [] }
    this.visoes.set(id, v)
    const wc = view.webContents

    wc.setWindowOpenHandler(({ url }) => {
      if (linkExterno(url)) void shell.openExternal(url)
      return navegacaoPermitida(url) ? { action: 'allow' } : { action: 'deny' }
    })
    wc.on('will-navigate', (e, url) => {
      if (navegacaoPermitida(url)) return
      e.preventDefault()
      if (linkExterno(url)) void shell.openExternal(url)
    })
    wc.on('did-start-navigation', (det) => {
      if (det.isMainFrame && !det.isSameDocument && v.estado !== 'recuperando') this.mudarEstado(id, 'carregando')
    })
    wc.on('dom-ready', () => {
      wc.setZoomFactor(zoom)
      this.mudarEstado(id, 'pronta')
    })
    wc.on('before-input-event', this.aoTeclar)
    wc.on('render-process-gone', () => this.recuperar(id))
    wc.on('unresponsive', () => {
      setTimeout(() => {
        if (!wc.isDestroyed() && this.visoes.get(id) === v && wc.isCrashed() === false) {
          wc.forcefullyCrashRenderer()
          this.recuperar(id)
        }
      }, 30_000)
    })

    this.aplicarSom(id)
    void wc.loadURL(URL_JOGO)
    this.reposicionar()
  }

  desligar(id: ContaId): void {
    const v = this.visoes.get(id)
    if (!v) return
    this.desanexar(v)
    v.view.webContents.close()
    this.visoes.delete(id)
    this.aoMudar()
  }

  recarregar(id: ContaId, semCache = false): void {
    const v = this.visoes.get(id)
    if (!v) return
    if (v.estado === 'precisa-de-voce') v.recargas = []
    if (semCache) v.view.webContents.reloadIgnoringCache()
    else v.view.webContents.reload()
  }

  async sair(id: ContaId): Promise<void> {
    this.desligar(id)
    await session.fromPartition(`persist:${id}`).clearStorageData()
  }

  definirZoom(id: ContaId, zoom: number): void {
    this.visoes.get(id)?.view.webContents.setZoomFactor(zoom)
  }

  focar(id: ContaId | null): void {
    this.foco = id
    for (const conta of this.visoes.keys()) this.aplicarSom(conta)
    const alvo = id ? this.visoes.get(id)?.view.webContents : undefined
    if (alvo && !alvo.isDestroyed()) alvo.focus()
    else this.janela.webContents.focus()
  }

  /**
   * Contas fora da tela ficam anexadas e invisíveis no modo seguro: o jogo continua rodando
   * igual a uma aba visível, mas nada é desenhado. No modo máximo são destacadas da janela,
   * o que para o requestAnimationFrame e pode parar a caçada se o jogo depender dele.
   */
  posicionar(areas: Partial<Record<ContaId, Retangulo>>, janelaVisivel: boolean): void {
    this.ultimasAreas = areas
    this.janelaVisivel = janelaVisivel
    for (const [id, v] of this.visoes) {
      const area = areas[id]
      if (janelaVisivel && area && area.width > 0 && area.height > 0) {
        this.anexar(v)
        v.view.setBounds(arredondar(area))
        v.view.setVisible(true)
      } else if (this.economia === 'segura' || this.assistidas.has(id)) {
        this.anexar(v)
        v.view.setVisible(false)
        // A memória de pintura cresce com a área da página; o celular precisa do tamanho real.
        if (this.memoriaReduzida && !this.assistidas.has(id)) v.view.setBounds(TAMANHO_ESCONDIDA)
      } else {
        this.desanexar(v)
      }
    }
  }

  definirMemoriaReduzida(ativa: boolean): void {
    this.memoriaReduzida = ativa
    this.reposicionar()
  }

  definirEconomia(modo: Economia): void {
    this.economia = modo
    this.reposicionar()
  }

  /** Conta sendo transmitida para o celular: precisa continuar anexada mesmo no modo máximo. */
  definirAssistida(id: ContaId, assistida: boolean): void {
    const n = (this.assistidas.get(id) ?? 0) + (assistida ? 1 : -1)
    if (n > 0) this.assistidas.set(id, n)
    else this.assistidas.delete(id)
    this.reposicionar()
  }

  assistida(id: ContaId): boolean {
    return this.assistidas.has(id)
  }

  webContentsDe(id: ContaId): Electron.WebContents | null {
    const wc = this.visoes.get(id)?.view.webContents
    return wc && !wc.isDestroyed() ? wc : null
  }

  private reposicionar(): void {
    this.posicionar(this.ultimasAreas, this.janelaVisivel)
  }

  private anexar(v: Visao): void {
    if (v.anexada) return
    this.janela.contentView.addChildView(v.view)
    v.anexada = true
    v.view.webContents.setImageAnimationPolicy('animate')
  }

  private desanexar(v: Visao): void {
    if (!v.anexada) return
    const tinhaFoco = !v.view.webContents.isDestroyed() && v.view.webContents.isFocused()
    this.janela.contentView.removeChildView(v.view)
    if (tinhaFoco) this.janela.webContents.focus()
    v.anexada = false
    if (!v.view.webContents.isDestroyed()) v.view.webContents.setImageAnimationPolicy('noAnimation')
  }

  private aplicarSom(id: ContaId): void {
    this.visoes.get(id)?.view.webContents.setAudioMuted(this.foco !== id)
  }

  private recuperar(id: ContaId): void {
    const v = this.visoes.get(id)
    if (!v || v.view.webContents.isDestroyed()) return
    const agora = Date.now()
    v.recargas = v.recargas.filter((t) => agora - t < 3_600_000)
    if (v.recargas.length >= MAX_RECARGAS_POR_HORA) {
      this.mudarEstado(id, 'precisa-de-voce')
      return
    }
    v.recargas.push(agora)
    this.mudarEstado(id, 'recuperando')
    setTimeout(() => {
      if (!v.view.webContents.isDestroyed()) v.view.webContents.reload()
    }, 3_000)
  }

  private mudarEstado(id: ContaId, estado: EstadoConta): void {
    const v = this.visoes.get(id)
    if (!v || v.estado === estado) return
    v.estado = estado
    this.aoMudar()
  }
}

function arredondar(r: Retangulo): Retangulo {
  return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }
}
