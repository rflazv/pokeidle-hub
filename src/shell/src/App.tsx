import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ContaId, ContaView, EstadoApp, Layout, Retangulo } from '../../compartilhado/tipos'
import { COR_TOM, formatarMoedas, formatarRam, statusDe } from '../../compartilhado/apresentacao'
import { MAX_CONTAS } from '../../compartilhado/tipos'
import type { SessaoJogo } from '../../compartilhado/leitura'
import { calcularGrade } from './layout'
import { JanelaPareamento } from './Pareamento'

const hub = window.hub

const status = (c: ContaView) => {
  const st = statusDe(c)
  return { cor: COR_TOM[st.tom], texto: st.texto }
}

const LAYOUTS: { valor: Layout; nome: string }[] = [
  { valor: 'auto', nome: 'Automático' },
  { valor: 'lado-a-lado', nome: 'Lado a lado' },
  { valor: 'empilhadas', nome: 'Empilhadas' },
  { valor: 'grade', nome: 'Grade 2×2' },
]

export function App() {
  const [estado, setEstado] = useState<EstadoApp | null>(null)
  const [pareando, setPareando] = useState(false)

  useEffect(() => {
    void hub.estado().then(setEstado)
    return hub.aoMudar(setEstado)
  }, [])

  if (!estado) return null
  const visiveis = estado.contas.filter((c) => estado.grupoAtivo === null || c.grupo === estado.grupoAtivo)
  const grade = calcularGrade(
    visiveis.map((c) => c.id),
    estado.layout,
    estado.foco,
    estado.destaque,
  )
  const porId = new Map(estado.contas.map((c) => [c.id, c]))

  return (
    <div className="relative flex h-full flex-col">
      <BarraSuperior estado={estado} visiveis={visiveis} aoAbrirCelular={() => setPareando(true)} />
      {estado.grupos.length > 0 && <BarraGrupos estado={estado} />}
      {estado.contas.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-zinc-400">
          <p>Nenhuma conta. Adicione até {MAX_CONTAS} contas do pokeidle.io.</p>
          <Botao onClick={() => void hub.adicionarConta()}>Adicionar conta</Botao>
        </div>
      ) : visiveis.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center text-zinc-400">
          <p>Este grupo está vazio.</p>
          <p className="text-sm text-zinc-500">
            Para colocar uma conta aqui, abra o grupo <b>Todas</b> e use <b>⋯ → Grupo</b> no cabeçalho da conta.
          </p>
        </div>
      ) : (
        <Grade
          colunas={grade.colunas}
          linhas={grade.linhas}
          celulas={grade.celulas.map((c) => ({ conta: porId.get(c.id)!, area: c.area }))}
          destaque={estado.destaque}
          oculta={pareando}
        />
      )}
      {pareando && <JanelaPareamento erroServidor={estado.celular.erro} aoFechar={() => setPareando(false)} />}
    </div>
  )
}

function BarraGrupos({ estado }: { estado: EstadoApp }) {
  const [editando, setEditando] = useState<string | null>(null)
  const aba = (ativo: boolean) =>
    `rounded-t px-3 py-1 ${ativo ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}`
  const quantas = (g: string | null) => estado.contas.filter((c) => g === null || c.grupo === g).length

  return (
    <div className="flex h-8 shrink-0 items-end gap-1 border-b border-zinc-800 bg-zinc-950 px-3 text-xs" role="tablist">
      <button role="tab" aria-selected={estado.grupoAtivo === null} className={aba(estado.grupoAtivo === null)} onClick={() => void hub.ativarGrupo(null)}>
        Todas <span className="text-zinc-500">{quantas(null)}</span>
      </button>
      {estado.grupos.map((g) =>
        editando === g.id ? (
          <input
            key={g.id}
            autoFocus
            defaultValue={g.nome}
            maxLength={24}
            className="mb-0.5 w-28 rounded bg-zinc-800 px-2 py-0.5 text-zinc-100 outline-none"
            onBlur={(e) => {
              setEditando(null)
              void hub.renomearGrupo(g.id, e.target.value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') setEditando(null)
            }}
          />
        ) : (
          <button
            key={g.id}
            role="tab"
            aria-selected={estado.grupoAtivo === g.id}
            className={aba(estado.grupoAtivo === g.id)}
            title="Clique duas vezes para renomear · botão direito para remover"
            onClick={() => void hub.ativarGrupo(g.id)}
            onDoubleClick={() => setEditando(g.id)}
            onContextMenu={(e) => {
              e.preventDefault()
              hub.removerGrupo(g.id)
            }}
          >
            {g.nome} <span className="text-zinc-500">{quantas(g.id)}</span>
          </button>
        ),
      )}
      <button className="px-2 py-1 text-zinc-500 hover:text-white" onClick={() => void hub.criarGrupo()} title="Novo grupo">
        + Grupo
      </button>
    </div>
  )
}

function BarraSuperior({ estado, visiveis, aoAbrirCelular }: { estado: EstadoApp; visiveis: ContaView[]; aoAbrirCelular: () => void }) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-zinc-800 bg-zinc-950 px-3 text-sm">
      <span className="mr-2 font-semibold text-zinc-100">PokeIdle Hub</span>
      <nav className="flex gap-1">
        {visiveis.map((c, i) => (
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
        {estado.grupos.length === 0 && (
          <button
            onClick={() => void hub.criarGrupo()}
            className="rounded px-2 py-1 text-zinc-500 hover:bg-zinc-800 hover:text-white"
            title="Separar as contas em grupos"
          >
            + Grupo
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
        <button
          onClick={aoAbrirCelular}
          className="flex items-center gap-1.5 rounded px-2 py-1 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          title="Conectar e ver celulares"
        >
          <span className={`size-2 rounded-full ${estado.celular.erro ? 'bg-red-500' : estado.celular.conectados > 0 ? 'bg-emerald-500' : 'bg-zinc-600'}`} />
          Celular{estado.celular.conectados > 0 ? ` (${estado.celular.conectados})` : ''}
        </button>
        <button
          onClick={() => hub.abrirOpcoes()}
          className="flex items-center gap-1.5 rounded px-2 py-1 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          title="Economia de memória e de processamento"
        >
          {estado.memoria === 'reduzida' && <span className="size-2 rounded-full bg-emerald-500" />}
          Opções
        </button>
        <span title="Consumo total do app (todos os processos)">
          CPU {estado.total.cpu}% · RAM {formatarRam(estado.total.ramMB)}
        </span>
      </div>
    </header>
  )
}

function Grade({
  colunas,
  linhas,
  celulas,
  destaque,
  oculta,
}: {
  colunas: string
  linhas: string
  celulas: { conta: ContaView; area: string }[]
  destaque: ContaId | null
  oculta: boolean
}) {
  const refs = useRef(new Map<ContaId, HTMLDivElement>())
  const contas = celulas.map((c) => c.conta)
  useLayoutEffect(() => () => hub.informarAreas({}), [])
  const chave = celulas.map((c) => `${c.conta.id}:${c.conta.ligada}:${!!c.conta.resumo}:${c.area}`).join(',')

  useLayoutEffect(() => {
    const informar = () => {
      const areas: Partial<Record<ContaId, Retangulo>> = {}
      // Com um diálogo aberto, as contas saem da janela para não cobrirem o diálogo.
      if (oculta) return hub.informarAreas(areas)
      for (const c of contas) {
        const el = refs.current.get(c.id)
        if (!el || !c.ligada || c.resumo) continue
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
  }, [chave, colunas, linhas, oculta])

  return (
    <main
      className="grid min-h-0 flex-1 gap-px bg-zinc-800"
      style={{ gridTemplateColumns: colunas, gridTemplateRows: linhas }}
    >
      {celulas.map(({ conta: c, area }) => (
        <section key={c.id} className="flex min-h-0 min-w-0 flex-col bg-zinc-950" style={{ gridArea: area }}>
          <CabecalhoConta conta={c} emDestaque={destaque === c.id} podeDestacar={celulas.length > 1} />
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
            {c.ligada && c.resumo && <CartaoResumo conta={c} />}
          </div>
        </section>
      ))}
    </main>
  )
}

function formatarDuracao(ms: number): string {
  const min = Math.floor(ms / 60_000)
  const h = Math.floor(min / 60)
  return h > 0 ? `${h}h ${String(min % 60).padStart(2, '0')}min` : `${min}min`
}

function CartaoResumo({ conta }: { conta: ContaView }) {
  const st = status(conta)
  const xp = conta.xpPct === null ? null : Math.max(0, Math.min(100, conta.xpPct))

  return (
    <div className="h-full overflow-auto p-4">
      <div className="mx-auto flex max-w-md flex-col gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-lg font-semibold text-zinc-100">
              {conta.nick ?? conta.apelido}
              {conta.nivel !== null && <span className="text-zinc-400"> · Nv {conta.nivel.toLocaleString('pt-BR')}</span>}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 text-sm text-zinc-300">
              <span className={`size-2 rounded-full ${st.cor}`} />
              {st.texto}
            </span>
          </div>
          {xp !== null && (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full rounded-full bg-gradient-to-r from-pink-500 to-lime-400" style={{ width: `${xp}%` }} />
              </div>
              <p className="mt-1 text-xs text-zinc-500">XP do nível: {xp.toFixed(1).replace('.', ',')}%</p>
            </div>
          )}
        </div>

        {conta.sessaoJogo ? (
          <SessaoDoJogo s={conta.sessaoJogo} hunt={conta.hunt} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Numero rotulo="Moedas" valor={conta.moedas === null ? '—' : formatarMoedas(conta.moedas)} cor="text-amber-300"
                detalhe={conta.moedasPorHora === null ? 'medindo…' : `${conta.taxaEstimada ? '~' : ''}+${formatarMoedas(conta.moedasPorHora)}/h`} />
              <Numero rotulo="Sessão" valor={conta.sessaoMs === null ? '—' : formatarDuracao(conta.sessaoMs)} detalhe="desde que o app abriu a conta" />
              <Numero rotulo="Hunt" valor={conta.hunt ?? 'nenhuma'} detalhe={conta.hunt ? 'atual' : 'escolha uma hunt no jogo'} largo />
            </div>
            {conta.situacao !== 'login' && conta.situacao !== 'carregando' && conta.situacao !== 'sem-dados' && (
              <p className="rounded-lg border border-dashed border-zinc-700 p-3 text-xs text-zinc-400">
                Para ver XP/h, abates, capturas, gastos e lucro: mostre o jogo (botão ≡), abra o card <b>Sessão</b> e volte
                para o resumo. O jogo fecha esse card quando a página recarrega.
              </p>
            )}
          </>
        )}

        <p className="text-center text-xs text-zinc-500">
          Modo resumo: o jogo continua rodando, só não é desenhado.{' '}
          <button className="text-zinc-300 underline hover:text-white" onClick={() => void hub.definirResumo(conta.id, false)}>
            Mostrar o jogo
          </button>
        </p>
      </div>
    </div>
  )
}

function SessaoDoJogo({ s, hunt }: { s: SessaoJogo; hunt: string | null }) {
  const n = (v: number | null) => (v === null ? '—' : formatarMoedas(v))
  const h = (v: number | null) => (v === null ? '' : `${v >= 0 ? '+' : ''}${formatarMoedas(v)}/h`)
  const lucroNegativo = (s.lucro ?? 0) < 0

  return (
    <div className="grid grid-cols-2 gap-3">
      <Numero rotulo="Tempo da hunt" valor={s.tempoMs === null ? '—' : formatarDuracao(s.tempoMs)} detalhe={hunt ?? 'sem hunt'} />
      <Numero rotulo="Lucro líquido" valor={n(s.lucro)} detalhe={h(s.lucroH)} cor={lucroNegativo ? 'text-red-400' : 'text-emerald-400'} />
      <Numero rotulo="Gold" valor={n(s.gold)} detalhe={h(s.goldH)} cor="text-amber-300" />
      <Numero rotulo="Gold gasto" valor={s.gasto ? `−${n(Math.abs(s.gasto))}` : '0'} detalhe={h(s.gastoH)} cor="text-zinc-300" />
      <Numero rotulo="XP treinador" valor={n(s.xpTreinador)} detalhe={h(s.xpTreinadorH)} />
      <Numero rotulo="XP pokémon" valor={n(s.xpPokemon)} detalhe={h(s.xpPokemonH)} />
      <Numero rotulo="Abatidos" valor={n(s.abates)} detalhe={h(s.abatesH)} />
      <Numero rotulo="Capturas" valor={n(s.capturas)} detalhe={`shiny: ${s.shiniesVistos ?? 0} vistos · ${s.shinies ?? 0} capturados`} cor="text-emerald-300" />
    </div>
  )
}

function Numero({ rotulo, valor, detalhe, cor = 'text-zinc-100', largo }: { rotulo: string; valor: string; detalhe: string; cor?: string; largo?: boolean }) {
  return (
    <div className={`rounded-xl border border-zinc-800 bg-zinc-900 p-3 ${largo ? 'col-span-2' : ''}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{rotulo}</p>
      <p className={`truncate text-xl font-semibold tabular-nums ${cor}`}>{valor}</p>
      <p className="truncate text-xs text-zinc-500">{detalhe}</p>
    </div>
  )
}

function CabecalhoConta({ conta, emDestaque, podeDestacar }: { conta: ContaView; emDestaque: boolean; podeDestacar: boolean }) {
  const [editando, setEditando] = useState(false)

  return (
    <div
      className="@container flex h-8 shrink-0 cursor-grab items-center gap-2 border-b border-zinc-800 px-2 text-xs text-zinc-300"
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
      {conta.noCelular && (
        <span className="shrink-0 rounded bg-sky-500/15 px-1.5 text-sky-300" title="Esta conta está aberta no celular">
          no celular
        </span>
      )}
      {conta.ligada && (
        <span className="ml-auto whitespace-nowrap tabular-nums text-zinc-500">
          <span className="hidden @lg:inline">
            CPU {conta.cpu}% · {formatarRam(conta.ramMB)}
          </span>
        </span>
      )}
      {conta.ligada && (
        <button
          className={`rounded px-1.5 leading-none hover:bg-zinc-800 hover:text-white ${conta.resumo ? 'text-emerald-400' : 'text-zinc-400'}`}
          title={conta.resumo ? 'Mostrar o jogo' : 'Modo resumo: só os números, sem desenhar o jogo'}
          aria-pressed={!!conta.resumo}
          onClick={() => void hub.definirResumo(conta.id, !conta.resumo)}
        >
          ≡
        </button>
      )}
      {(podeDestacar || emDestaque) && (
        <button
          className={`rounded px-1.5 leading-none hover:bg-zinc-800 hover:text-white ${emDestaque ? 'text-emerald-400' : 'text-zinc-400'}`}
          title={emDestaque ? 'Voltar ao tamanho normal' : 'Deixar esta conta maior que as outras'}
          aria-pressed={emDestaque}
          onClick={() => void hub.definirDestaque(emDestaque ? null : conta.id)}
        >
          ⤢
        </button>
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
