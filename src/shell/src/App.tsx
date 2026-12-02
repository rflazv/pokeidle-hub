import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ContaId, ContaView, EstadoApp, EstadoConta, Layout, Retangulo, Situacao } from '../../compartilhado/tipos'
import { MAX_CONTAS } from '../../compartilhado/tipos'
import { calcularGrade } from './layout'

const hub = window.hub

type Status = { cor: string; texto: string }

const STATUS_PAGINA: Record<Exclude<EstadoConta, 'pronta'>, Status> = {
  carregando: { cor: 'bg-amber-400', texto: 'carregando' },
  recuperando: { cor: 'bg-amber-400', texto: 'recarregando' },
  'precisa-de-voce': { cor: 'bg-red-500', texto: 'precisa de você' },
  desligada: { cor: 'bg-zinc-600', texto: 'desligada' },
}

const STATUS_JOGO: Record<Situacao, Status> = {
  'sem-dados': { cor: 'bg-amber-400', texto: 'abrindo' },
  carregando: { cor: 'bg-amber-400', texto: 'carregando o jogo' },
  login: { cor: 'bg-amber-400', texto: 'aguardando login' },
  'outra-sessao': { cor: 'bg-red-500', texto: 'aberta em outro lugar' },
  'sem-hunt': { cor: 'bg-sky-400', texto: 'sem hunt' },
  cacando: { cor: 'bg-emerald-500', texto: 'caçando' },
  parada: { cor: 'bg-red-500', texto: 'parada' },
}

function status(c: ContaView): Status {
  return c.estado === 'pronta' ? STATUS_JOGO[c.situacao] : STATUS_PAGINA[c.estado]
}

function formatarMoedas(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace('.', ',')}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace('.', ',')}k`
  return String(n)
}

const LAYOUTS: { valor: Layout; nome: string }[] = [
  { valor: 'auto', nome: 'Automático' },
  { valor: 'lado-a-lado', nome: 'Lado a lado' },
  { valor: 'empilhadas', nome: 'Empilhadas' },
  { valor: 'grade', nome: 'Grade 2×2' },
]

export function App() {
  const [estado, setEstado] = useState<EstadoApp | null>(null)

  useEffect(() => {
    void hub.estado().then(setEstado)
    return hub.aoMudar(setEstado)
  }, [])

  if (!estado) return null
  const grade = calcularGrade(
    estado.contas.map((c) => c.id),
    estado.layout,
    estado.foco,
  )
  const porId = new Map(estado.contas.map((c) => [c.id, c]))

  return (
    <div className="flex h-full flex-col">
      <BarraSuperior estado={estado} />
      {estado.contas.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-zinc-400">
          <p>Nenhuma conta. Adicione até {MAX_CONTAS} contas do pokeidle.io.</p>
          <Botao onClick={() => void hub.adicionarConta()}>Adicionar conta</Botao>
        </div>
      ) : (
        <Grade colunas={grade.colunas} linhas={grade.linhas} contas={grade.contas.map((id) => porId.get(id)!)} />
      )}
    </div>
  )
}

function BarraSuperior({ estado }: { estado: EstadoApp }) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-zinc-800 bg-zinc-950 px-3 text-sm">
      <span className="mr-2 font-semibold text-zinc-100">PokeIdle Hub</span>
      <nav className="flex gap-1">
        {estado.contas.map((c, i) => (
          <button
            key={c.id}
            title={`Ctrl+${i + 1}`}
            onClick={() => void hub.focar(estado.foco === c.id ? null : c.id)}
            className={`flex items-center gap-1.5 rounded px-2 py-1 ${
              estado.foco === c.id ? 'bg-zinc-700 text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <span className={`size-2 rounded-full ${status(c).cor}`} />
            {c.apelido}
          </button>
        ))}
        {estado.contas.length < MAX_CONTAS && (
          <button
            onClick={() => void hub.adicionarConta()}
            className="rounded px-2 py-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            title="Adicionar conta"
          >
            + Conta
          </button>
        )}
      </nav>
      <div className="ml-auto flex items-center gap-3 text-zinc-400">
        <select
          value={estado.layout}
          onChange={(e) => void hub.definirLayout(e.target.value as Layout)}
          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-200"
          aria-label="Layout"
        >
          {LAYOUTS.map((l) => (
            <option key={l.valor} value={l.valor}>
              {l.nome}
            </option>
          ))}
        </select>
        <span title="Consumo total do app (todos os processos)">
          CPU {estado.total.cpu}% · RAM {formatarRam(estado.total.ramMB)}
        </span>
      </div>
    </header>
  )
}

function Grade({ colunas, linhas, contas }: { colunas: number; linhas: number; contas: ContaView[] }) {
  const refs = useRef(new Map<ContaId, HTMLDivElement>())
  const chave = contas.map((c) => `${c.id}:${c.ligada}`).join(',')

  useLayoutEffect(() => {
    const informar = () => {
      const areas: Partial<Record<ContaId, Retangulo>> = {}
      for (const c of contas) {
        const el = refs.current.get(c.id)
        if (!el || !c.ligada) continue
        const r = el.getBoundingClientRect()
        areas[c.id] = { x: r.x, y: r.y, width: r.width, height: r.height }
      }
      hub.informarAreas(areas)
    }
    informar()
    const obs = new ResizeObserver(informar)
    refs.current.forEach((el) => obs.observe(el))
    window.addEventListener('resize', informar)
    return () => {
      obs.disconnect()
      window.removeEventListener('resize', informar)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, colunas, linhas])

  return (
    <main
      className="grid min-h-0 flex-1 gap-px bg-zinc-800"
      style={{ gridTemplateColumns: `repeat(${colunas}, 1fr)`, gridTemplateRows: `repeat(${linhas}, 1fr)` }}
    >
      {contas.map((c) => (
        <section key={c.id} className="flex min-h-0 min-w-0 flex-col bg-zinc-950">
          <CabecalhoConta conta={c} />
          <div
            ref={(el) => {
              if (el) refs.current.set(c.id, el)
              else refs.current.delete(c.id)
            }}
            className="relative min-h-0 flex-1"
          >
            {!c.ligada && (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-zinc-500">
                <p>Conta desligada. O login continua salvo.</p>
                <Botao onClick={() => void hub.ligar(c.id, true)}>Ligar</Botao>
              </div>
            )}
          </div>
        </section>
      ))}
    </main>
  )
}

function CabecalhoConta({ conta }: { conta: ContaView }) {
  const [editando, setEditando] = useState(false)

  return (
    <div
      className="flex h-8 shrink-0 cursor-grab items-center gap-2 border-b border-zinc-800 px-2 text-xs text-zinc-300"
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/conta', conta.id)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const outra = e.dataTransfer.getData('text/conta') as ContaId
        if (outra && outra !== conta.id) void hub.trocarOrdem(outra, conta.id)
      }}
    >
      <span className={`size-2 shrink-0 rounded-full ${status(conta).cor}`} title={status(conta).texto} />
      {editando ? (
        <input
          autoFocus
          defaultValue={conta.apelido}
          maxLength={32}
          className="w-32 rounded bg-zinc-800 px-1 text-zinc-100 outline-none"
          onBlur={(e) => {
            setEditando(false)
            void hub.renomear(conta.id, e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') setEditando(false)
          }}
        />
      ) : (
        <span className="truncate font-medium text-zinc-100" onDoubleClick={() => setEditando(true)} title="Clique duas vezes para renomear">
          {conta.apelido}
        </span>
      )}
      <span className="shrink-0 text-zinc-500">{status(conta).texto}</span>
      {conta.nivel !== null && <span className="shrink-0 text-zinc-400">Nv {conta.nivel}</span>}
      {conta.moedasPorHora !== null && (
        <span className="shrink-0 text-amber-300" title={conta.taxaEstimada ? 'Estimativa com menos de 1 hora de dados' : 'Última hora'}>
          {conta.taxaEstimada ? '~' : ''}
          {formatarMoedas(conta.moedasPorHora)}/h
        </span>
      )}
      {conta.hunt && <span className="truncate text-zinc-500">{conta.hunt}</span>}
      {conta.ligada && (
        <span className="ml-auto tabular-nums text-zinc-500">
          CPU {conta.cpu}% · {formatarRam(conta.ramMB)}
        </span>
      )}
      <button
        className={`${conta.ligada ? '' : 'ml-auto'} rounded px-1.5 text-base leading-none text-zinc-400 hover:bg-zinc-800 hover:text-white`}
        aria-label={`Opções de ${conta.apelido}`}
        onClick={() => hub.abrirMenu(conta.id)}
      >
        ⋯
      </button>
    </div>
  )
}

function Botao(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-emerald-300"
    />
  )
}

function formatarRam(mb: number): string {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${mb} MB`
}
