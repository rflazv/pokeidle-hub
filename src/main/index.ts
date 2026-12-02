import { join } from 'node:path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import {
  BrowserWindow,
  Menu,
  dialog,
  Tray,
  app,
  ipcMain,
  nativeImage,
  powerSaveBlocker,
  shell,
} from 'electron'
import type {
  AparelhoView,
  ContaId,
  Economia,
  EstadoApp,
  InfoPareamento,
  Layout,
  Memoria,
  Retangulo,
} from '../compartilhado/tipos'
import { IDS_CONTA } from '../compartilhado/tipos'
import { Contas, type Config } from './contas'
import { Visoes } from './visoes'
import { iconeBandeja } from './icone'
import { Coletor } from './coletor'
import { CAMPOS_SESSAO, type Leitura, type SessaoJogo } from '../compartilhado/leitura'
import { PORTA_CELULAR, type Painel } from '../compartilhado/remoto'
import { Pareamento, type Aparelho } from './pareamento'
import { ServidorCelular } from './remoto'
import { Transmissao } from './captura'
import { ipsDoPc } from './rede'
import QRCode from 'qrcode'
import { INTERVALO_ALIVIO_MS, aliviarMemoria } from './memoria'

// A caçada precisa continuar com a janela escondida ou coberta por outras.
app.commandLine.appendSwitch('disable-background-timer-throttling')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
// Lido antes do app iniciar porque as opções do V8 só valem na abertura.
if (lerJson<Partial<Config>>('config.json')?.memoria === 'reduzida') {
  app.commandLine.appendSwitch('js-flags', '--optimize-for-size')
}

if (!app.requestSingleInstanceLock()) app.quit()

function lerJson<T>(arquivo: string): T | null {
  try {
    return JSON.parse(readFileSync(join(app.getPath('userData'), arquivo), 'utf8')) as T
  } catch {
    return null
  }
}

function salvarJson(arquivo: string, dados: unknown): void {
  const dir = app.getPath('userData')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, arquivo), JSON.stringify(dados, null, 2))
}

let janela: BrowserWindow
let visoes: Visoes
let contas: Contas
let tray: Tray | null = null
let saindo = false
let foco: ContaId | null = null
let areas: Partial<Record<ContaId, Retangulo>> = {}
let bloqueio: number | null = null
const metricas = new Map<ContaId, { cpu: number; ramMB: number }>()
let total = { cpu: 0, ramMB: 0 }
let pareamento: Pareamento
let servidor: ServidorCelular | null = null
let erroServidor: string | null = null

const ehIdConta = (x: unknown): x is ContaId => IDS_CONTA.includes(x as ContaId)

const PARADA_APOS_MS = 5 * 60_000
const coletores = new Map<ContaId, Coletor>()

function coletorDe(id: ContaId): Coletor {
  let c = coletores.get(id)
  if (!c) coletores.set(id, (c = new Coletor(PARADA_APOS_MS)))
  return c
}

function leituraValida(l: unknown): l is Leitura {
  if (!l || typeof l !== 'object') return false
  const x = l as Record<string, unknown>
  const numOuNulo = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v))
  const txtOuNulo = (v: unknown) => v === null || (typeof v === 'string' && v.length <= 200)
  return (
    ['carregando', 'login', '2fa', 'outra-sessao', 'jogo'].includes(x.tela as string) &&
    numOuNulo(x.nivel) &&
    numOuNulo(x.moedas) &&
    numOuNulo(x.xpPct) &&
    txtOuNulo(x.nick) &&
    txtOuNulo(x.hunt) &&
    txtOuNulo(x.online) &&
    (x.sessao === null ||
      (typeof x.sessao === 'object' && CAMPOS_SESSAO.every((k) => numOuNulo((x.sessao as Record<string, unknown>)[k]))))
  )
}

/** Copia só os campos conhecidos, para nada inesperado vindo da página chegar à interface. */
function limparSessao(s: SessaoJogo | null): SessaoJogo | null {
  if (!s) return null
  return Object.fromEntries(CAMPOS_SESSAO.map((k) => [k, s[k]])) as SessaoJogo
}

/** Recarrega uma vez por episódio de conta parada; o limite por hora fica com as visões. */
function vigiarSaude(): void {
  const agora = Date.now()
  for (const id of coletores.keys()) if (!contas.obter(id)?.ligada) coletores.delete(id)
  for (const c of contas.lista) {
    const col = coletores.get(c.id)
    if (!col) continue
    const r = col.resumo(agora)
    if (r.nick && /^Conta \d$/.test(c.apelido)) contas.atualizar(c.id, { apelido: r.nick })
    if (r.situacao === 'parada') {
      col.reiniciarParada(agora)
      visoes.recarregarPorSaude(c.id)
    }
  }
}

function estado(): EstadoApp {
  const agora = Date.now()
  return {
    contas: contas.lista.map((c) => {
      const r = c.ligada ? coletorDe(c.id).resumo(agora) : null
      return {
        ...c,
        estado: c.ligada ? visoes.estado(c.id) : 'desligada',
        cpu: metricas.get(c.id)?.cpu ?? 0,
        ramMB: metricas.get(c.id)?.ramMB ?? 0,
        situacao: r?.situacao ?? 'sem-dados',
        nick: r?.nick ?? null,
        nivel: r?.nivel ?? null,
        moedas: r?.moedas ?? null,
        xpPct: r?.xpPct ?? null,
        sessaoMs: r?.sessaoMs ?? null,
        sessaoJogo: r?.sessaoJogo ?? null,
        hunt: r?.hunt ?? null,
        moedasPorHora: r?.moedasPorHora ?? null,
        taxaEstimada: r?.taxaEstimada ?? true,
        noCelular: visoes.assistida(c.id),
      }
    }),
    layout: contas.layout,
    foco,
    destaque: contas.destaque,
    grupos: [...contas.grupos],
    grupoAtivo: contas.grupoAtivo,
    memoria: contas.memoria,
    total,
    celular: { conectados: servidor?.conectados ?? 0, erro: erroServidor },
  }
}

let publicacaoPendente: ReturnType<typeof setTimeout> | null = null

function notificar(): void {
  const e = estado()
  if (!janela.isDestroyed()) janela.webContents.send('estado', e)
  if (servidor && !publicacaoPendente) {
    publicacaoPendente = setTimeout(() => {
      publicacaoPendente = null
      publicarPainel()
    }, 4_000)
  }
}

function publicarPainel(): void {
  if (!servidor || servidor.conectados === 0) return
  const e = estado()
  const painel: Painel = {
    momento: Date.now(),
    pc: e.total,
    contas: e.contas.map((c) => ({
      id: c.id,
      apelido: c.apelido,
      ligada: c.ligada,
      estado: c.estado,
      situacao: c.situacao,
      nivel: c.nivel,
      hunt: c.hunt,
      moedasPorHora: c.moedasPorHora,
      taxaEstimada: c.taxaEstimada,
      cpu: c.cpu,
      ramMB: c.ramMB,
    })),
  }
  servidor.publicar(painel)
}

async function iniciarServidorCelular(): Promise<void> {
  pareamento = new Pareamento(lerJson<Aparelho[]>('aparelhos.json') ?? [], (a) => salvarJson('aparelhos.json', a))
  const s = new ServidorCelular({
    porta: PORTA_CELULAR,
    raizArquivos: join(__dirname, '../renderer'),
    pareamento,
    aoRecarregar: (id) => visoes.recarregar(id),
    transmitir: (id, perfil, largura, enviar) => {
      const wc = visoes.webContentsDe(id)
      if (!wc) return null
      visoes.definirAssistida(id, true)
      notificar()
      return new Transmissao(wc, perfil, largura, enviar)
    },
    aoPararTransmissao: (id) => {
      visoes.definirAssistida(id, false)
      notificar()
    },
    aoMudarConexoes: () => {
      notificar()
      publicarPainel()
    },
  })
  try {
    await s.iniciar()
    servidor = s
  } catch (e) {
    erroServidor =
      (e as NodeJS.ErrnoException).code === 'EADDRINUSE'
        ? `A porta ${PORTA_CELULAR} já está em uso por outro programa.`
        : 'Não foi possível iniciar o servidor do celular.'
  }
  notificar()
}

function janelaVisivel(): boolean {
  return janela.isVisible() && !janela.isMinimized()
}

function reposicionar(): void {
  visoes.posicionar(areas, janelaVisivel())
}

function atualizarBloqueio(): void {
  const algumaLigada = contas.lista.some((c) => c.ligada)
  if (algumaLigada && bloqueio === null) bloqueio = powerSaveBlocker.start('prevent-app-suspension')
  if (!algumaLigada && bloqueio !== null) {
    powerSaveBlocker.stop(bloqueio)
    bloqueio = null
  }
}

function coletarMetricas(): void {
  const porPid = new Map(app.getAppMetrics().map((m) => [m.pid, m]))
  let cpu = 0
  let ram = 0
  for (const m of porPid.values()) {
    cpu += m.cpu.percentCPUUsage
    ram += m.memory.workingSetSize / 1024
  }
  total = { cpu: Math.round(cpu), ramMB: Math.round(ram) }
  for (const c of contas.lista) {
    const pid = visoes.pidDe(c.id)
    const m = pid ? porPid.get(pid) : undefined
    if (m) metricas.set(c.id, { cpu: Math.round(m.cpu.percentCPUUsage), ramMB: Math.round(m.memory.workingSetSize / 1024) })
    else metricas.delete(c.id)
  }
  notificar()
}

function criarJanela(): void {
  janela = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 500,
    backgroundColor: '#0b0d12',
    title: 'PokeIdle Hub',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/shell.js'),
      contextIsolation: true,
      sandbox: true,
    },
  })
  janela.once('ready-to-show', () => janela.show())
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  for (const ev of ['minimize', 'restore', 'show', 'hide'] as const) janela.on(ev as 'show', reposicionar)
  janela.on('close', (e) => {
    if (saindo) return
    e.preventDefault()
    janela.hide()
  })

  if (process.env.ELECTRON_RENDERER_URL) void janela.loadURL(`${process.env.ELECTRON_RENDERER_URL}/shell/index.html`)
  else void janela.loadFile(join(__dirname, '../renderer/shell/index.html'))
}

function itensOpcoes(): Electron.MenuItemConstructorOptions[] {
  const economia = (modo: Economia) => {
    contas.definirEconomia(modo)
    visoes.definirEconomia(modo)
    tray?.setContextMenu(menuBandeja())
  }
  const memoria = (modo: Memoria) => {
    contas.definirMemoria(modo)
    visoes.definirMemoriaReduzida(modo === 'reduzida')
    if (modo === 'reduzida') aliviarTodas()
    tray?.setContextMenu(menuBandeja())
    notificar()
  }
  return [
    {
      label: 'Contas fora da tela',
      submenu: [
        {
          label: 'Modo seguro: o jogo roda igual, sem desenhar na tela',
          type: 'radio',
          checked: contas.economia === 'segura',
          click: () => economia('segura'),
        },
        {
          label: 'Economia máxima: pausa as animações (teste se a caçada continua)',
          type: 'radio',
          checked: contas.economia === 'maxima',
          click: () => economia('maxima'),
        },
      ],
    },
    {
      label: 'Memória RAM',
      submenu: [
        { label: 'Normal', type: 'radio', checked: contas.memoria === 'normal', click: () => memoria('normal') },
        {
          label: 'Reduzida: libera caches a cada 2 min (efeito completo ao reabrir o app)',
          type: 'radio',
          checked: contas.memoria === 'reduzida',
          click: () => memoria('reduzida'),
        },
      ],
    },
  ]
}

function aliviarTodas(): void {
  for (const c of contas.lista) {
    const wc = visoes.webContentsDe(c.id)
    if (wc) void aliviarMemoria(wc)
  }
}

function menuBandeja(): Menu {
  const mostrar = () => {
    janela.show()
    janela.focus()
  }
  return Menu.buildFromTemplate([
    { label: 'Abrir', click: mostrar },
    ...itensOpcoes(),
    {
      label: 'Desligar todas as contas',
      click: () => {
        for (const c of contas.lista) {
          contas.atualizar(c.id, { ligada: false })
          visoes.desligar(c.id)
        }
        atualizarBloqueio()
        notificar()
      },
    },
    { type: 'separator' },
    {
      label: 'Sair',
      click: () => {
        saindo = true
        app.quit()
      },
    },
  ])
}

function criarBandeja(): void {
  tray = new Tray(nativeImage.createFromBuffer(iconeBandeja(), { width: 16, height: 16 }))
  tray.setToolTip('PokeIdle Hub')
  tray.on('click', () => {
    janela.show()
    janela.focus()
  })
  tray.setContextMenu(menuBandeja())
}

function focar(id: ContaId | null): void {
  foco = id
  visoes.focar(foco)
  notificar()
}

function definirDestaque(id: ContaId | null): void {
  contas.definirDestaque(id)
  notificar()
}

function definirResumo(id: ContaId, resumo: boolean): void {
  contas.atualizar(id, { resumo })
  notificar()
}

function aoTeclar(e: Electron.Event, input: Electron.Input): void {
  if (input.type !== 'keyDown') return
  const ctrl = input.control || input.meta
  if (ctrl && /^[0-4]$/.test(input.key)) {
    const n = Number(input.key)
    focar(n === 0 ? null : (contas.visiveis[n - 1]?.id ?? foco))
  } else if (input.key === 'F5') {
    const alvo = foco ?? contas.lista.find((c) => c.ligada)?.id
    if (alvo) visoes.recarregar(alvo, ctrl)
  } else if (input.key === 'F11') {
    janela.setFullScreen(!janela.isFullScreen())
  } else {
    return
  }
  e.preventDefault()
}

function menuConta(id: ContaId): void {
  const c = contas.obter(id)
  if (!c) return
  const ligar = (ligada: boolean) => {
    contas.atualizar(id, { ligada })
    if (ligada) visoes.ligar(id, c.zoom)
    else visoes.desligar(id)
    atualizarBloqueio()
    notificar()
  }
  const zoom = (z: number) => {
    contas.atualizar(id, { zoom: z })
    visoes.definirZoom(id, z)
  }
  const grupo = (g: string | null) => {
    contas.moverParaGrupo(id, g)
    notificar()
  }
  Menu.buildFromTemplate([
    { label: foco === id ? 'Voltar para a grade' : 'Focar', click: () => focar(foco === id ? null : id) },
    {
      label: 'Deixar maior que as outras',
      type: 'checkbox',
      checked: contas.destaque === id,
      click: () => definirDestaque(contas.destaque === id ? null : id),
    },
    {
      label: 'Modo resumo (só os números, sem desenhar o jogo)',
      type: 'checkbox',
      checked: !!c.resumo,
      click: () => definirResumo(id, !c.resumo),
    },
    {
      label: 'Grupo',
      submenu: [
        { label: 'Sem grupo', type: 'radio' as const, checked: !c.grupo, click: () => grupo(null) },
        ...contas.grupos.map((g) => ({
          label: g.nome,
          type: 'radio' as const,
          checked: c.grupo === g.id,
          click: () => grupo(g.id),
        })),
        { type: 'separator' as const },
        {
          label: 'Novo grupo com esta conta',
          click: () => {
            const g = contas.criarGrupo()
            if (g) grupo(g.id)
          },
        },
      ],
    },
    { type: 'separator' },
    { label: 'Recarregar', enabled: c.ligada, click: () => visoes.recarregar(id) },
    { label: 'Recarregar sem cache', enabled: c.ligada, click: () => visoes.recarregar(id, true) },
    c.ligada ? { label: 'Desligar (mantém o login)', click: () => ligar(false) } : { label: 'Ligar', click: () => ligar(true) },
    {
      label: 'Zoom',
      submenu: [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25].map((z) => ({
        label: `${Math.round(z * 100)}%`,
        type: 'radio' as const,
        checked: Math.abs(c.zoom - z) < 0.01,
        click: () => zoom(z),
      })),
    },
    { type: 'separator' },
    {
      label: 'Sair da conta (apaga o login salvo)',
      click: async () => {
        const { response } = await dialog.showMessageBox(janela, {
          type: 'warning',
          buttons: ['Cancelar', 'Sair da conta'],
          defaultId: 0,
          message: `Sair de "${c.apelido}"?`,
          detail: 'O login salvo desta conta será apagado. Você vai precisar entrar de novo.',
        })
        if (response !== 1) return
        await visoes.sair(id)
        contas.atualizar(id, { ligada: false })
        atualizarBloqueio()
        notificar()
      },
    },
    {
      label: 'Remover conta',
      click: async () => {
        const { response } = await dialog.showMessageBox(janela, {
          type: 'warning',
          buttons: ['Cancelar', 'Remover'],
          defaultId: 0,
          message: `Remover "${c.apelido}" do app?`,
          detail: 'O login salvo desta conta será apagado. A conta no jogo não é afetada.',
        })
        if (response !== 1) return
        await visoes.sair(id)
        contas.remover(id)
        if (foco === id) foco = null
        atualizarBloqueio()
        notificar()
      },
    },
  ]).popup({ window: janela })
}

function registrarIpc(): void {
  ipcMain.handle('pareamento-abrir', async (): Promise<InfoPareamento> => {
    const { codigo, expira } = pareamento.abrir()
    const enderecos = ipsDoPc().map((ip) => `http://${ip}:${PORTA_CELULAR}/celular/`)
    const qr = enderecos[0] ? await QRCode.toDataURL(`${enderecos[0]}#codigo=${codigo}`, { margin: 1, width: 320 }) : null
    return { codigo, expira, enderecos, qr }
  })
  ipcMain.on('pareamento-fechar', () => pareamento.fechar())
  ipcMain.handle('aparelhos', (): AparelhoView[] =>
    pareamento.lista.map((a) => ({ id: a.id, nome: a.nome, ultimoAcesso: a.ultimoAcesso })),
  )
  ipcMain.handle('aparelho-revogar', (_e, id: unknown) => {
    if (typeof id !== 'string') return
    pareamento.revogar(id)
    servidor?.desconectarAparelho(id)
  })
  ipcMain.on('leitura', (e, l: unknown) => {
    const id = visoes.idDe(e.sender.id)
    if (id && leituraValida(l)) coletorDe(id).registrar({ ...l, sessao: limparSessao(l.sessao), momento: Date.now() })
  })
  ipcMain.on('menu-conta', (_e, id: unknown) => {
    if (ehIdConta(id)) menuConta(id)
  })
  ipcMain.handle('estado', () => estado())
  ipcMain.on('areas', (_e, novas: Partial<Record<ContaId, Retangulo>>) => {
    areas = {}
    for (const [id, r] of Object.entries(novas ?? {})) if (ehIdConta(id) && r) areas[id] = r
    reposicionar()
  })
  ipcMain.handle('adicionar', () => {
    const c = contas.adicionar()
    if (c) visoes.ligar(c.id, c.zoom)
    atualizarBloqueio()
    notificar()
  })
  ipcMain.handle('remover', async (_e, id: unknown) => {
    if (!ehIdConta(id)) return
    await visoes.sair(id)
    contas.remover(id)
    if (foco === id) foco = null
    atualizarBloqueio()
    notificar()
  })
  ipcMain.handle('ligar', (_e, id: unknown, ligada: unknown) => {
    const c = ehIdConta(id) ? contas.obter(id) : undefined
    if (!c) return
    contas.atualizar(c.id, { ligada: !!ligada })
    if (ligada) visoes.ligar(c.id, c.zoom)
    else visoes.desligar(c.id)
    atualizarBloqueio()
    notificar()
  })
  ipcMain.handle('renomear', (_e, id: unknown, apelido: unknown) => {
    if (!ehIdConta(id) || typeof apelido !== 'string') return
    contas.atualizar(id, { apelido: apelido.trim().slice(0, 32) || id })
    notificar()
  })
  ipcMain.handle('recarregar', (_e, id: unknown, semCache: unknown) => {
    if (ehIdConta(id)) visoes.recarregar(id, !!semCache)
  })
  ipcMain.handle('sair', async (_e, id: unknown) => {
    if (!ehIdConta(id)) return
    await visoes.sair(id)
    contas.atualizar(id, { ligada: false })
    atualizarBloqueio()
    notificar()
  })
  ipcMain.handle('focar', (_e, id: unknown) => focar(ehIdConta(id) ? id : null))
  ipcMain.handle('layout', (_e, layout: Layout) => {
    if (['auto', 'lado-a-lado', 'empilhadas', 'grade'].includes(layout)) contas.definirLayout(layout)
    notificar()
  })
  ipcMain.on('menu-opcoes', () => Menu.buildFromTemplate(itensOpcoes()).popup({ window: janela }))
  ipcMain.handle('destaque', (_e, id: unknown) => definirDestaque(ehIdConta(id) ? id : null))
  ipcMain.handle('resumo', (_e, id: unknown, resumo: unknown) => {
    if (ehIdConta(id)) definirResumo(id, !!resumo)
  })
  ipcMain.handle('grupo-criar', () => {
    const g = contas.criarGrupo()
    if (g) contas.ativarGrupo(g.id)
    notificar()
  })
  ipcMain.handle('grupo-renomear', (_e, id: unknown, nome: unknown) => {
    if (typeof id === 'string' && typeof nome === 'string') contas.renomearGrupo(id, nome)
    notificar()
  })
  ipcMain.handle('grupo-ativar', (_e, id: unknown) => {
    contas.ativarGrupo(typeof id === 'string' ? id : null)
    if (foco && !contas.visiveis.some((c) => c.id === foco)) focar(null)
    notificar()
  })
  ipcMain.on('grupo-remover', async (_e, id: unknown) => {
    const g = contas.grupos.find((x) => x.id === id)
    if (!g) return
    const { response } = await dialog.showMessageBox(janela, {
      type: 'question',
      buttons: ['Cancelar', 'Remover grupo'],
      defaultId: 0,
      message: `Remover o grupo "${g.nome}"?`,
      detail: 'As contas do grupo continuam no app, só ficam sem grupo.',
    })
    if (response !== 1) return
    contas.removerGrupo(g.id)
    notificar()
  })
  ipcMain.handle('trocar', (_e, a: unknown, b: unknown) => {
    if (ehIdConta(a) && ehIdConta(b)) contas.trocarOrdem(a, b)
    notificar()
  })
}

app.on('second-instance', () => {
  janela?.show()
  janela?.focus()
})

app.on('before-quit', () => {
  saindo = true
})

app.whenReady().then(() => {
  contas = new Contas(lerJson<Config>('config.json'), (c) => salvarJson('config.json', c))
  criarJanela()
  visoes = new Visoes(janela, notificar, aoTeclar)
  visoes.definirEconomia(contas.economia)
  visoes.definirMemoriaReduzida(contas.memoria === 'reduzida')
  janela.webContents.on('before-input-event', aoTeclar)
  registrarIpc()
  criarBandeja()
  for (const c of contas.lista) if (c.ligada) visoes.ligar(c.id, c.zoom)
  atualizarBloqueio()
  void iniciarServidorCelular()
  setInterval(coletarMetricas, 2_000)
  setInterval(publicarPainel, 5_000)
  setInterval(vigiarSaude, 15_000)
  setInterval(() => {
    if (contas.memoria === 'reduzida') aliviarTodas()
  }, INTERVALO_ALIVIO_MS)
})
