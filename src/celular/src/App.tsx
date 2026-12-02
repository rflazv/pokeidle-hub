import { useEffect, useState } from 'react'
import { COR_TOM, formatarMoedas, formatarRam, statusDe } from '../../compartilhado/apresentacao'
import type { Painel, PainelConta } from '../../compartilhado/remoto'
import type { ContaId } from '../../compartilhado/tipos'
import { TelaConta } from './TelaConta'
import { lerToken, parear, useConexao, type StatusConexao } from './conexao'

const ATRASO_DADOS_VELHOS_MS = 20_000

export function App() {
  const [token, setToken] = useState(lerToken)

  if (!token) return <TelaParear aoParear={() => setToken(lerToken())} />
  return <TelaPainel token={token} aoSair={() => setToken(null)} />
}

const MENSAGEM_ERRO: Record<string, string> = {
  fechado: 'Código expirado. Abra "Conectar celular" no PC e use o código novo.',
  invalido: 'Código errado. Confira as letras no PC.',
  bloqueado: 'Muitas tentativas erradas. Espere 15 minutos.',
  requisicao: 'Não consegui falar com o PC. Confira se o celular está no mesmo Wi-Fi.',
}

function TelaParear({ aoParear }: { aoParear: () => void }) {
  const [codigo, setCodigo] = useState('')
  const [nome, setNome] = useState(() => (/iPhone/.test(navigator.userAgent) ? 'iPhone' : 'Celular'))
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (c: string) => {
    setEnviando(true)
    setErro(null)
    const r = await parear(c, nome)
    setEnviando(false)
    if (r.ok) aoParear()
    else setErro(MENSAGEM_ERRO[r.motivo])
  }

  // O QR code do PC abre /celular/#codigo=XXXXXX.
  useEffect(() => {
    const c = new URLSearchParams(location.hash.slice(1)).get('codigo')
    if (!c) return
    history.replaceState(null, '', location.pathname)
    setCodigo(c)
    void enviar(c)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-10">
      <div>
        <h1 className="text-2xl font-semibold text-white">Conectar ao PC</h1>
        <p className="mt-2 text-sm text-zinc-400">
          No PC, clique em <b className="text-zinc-200">Celular</b> na barra de cima. Leia o QR code com a câmera ou digite o código de 6 letras aqui.
        </p>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void enviar(codigo)
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm text-zinc-300">
          Código
          <input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="one-time-code"
            spellCheck={false}
            inputMode="text"
            placeholder="ABC234"
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-center font-mono text-2xl tracking-[0.4em] text-white outline-none focus:border-emerald-500"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-zinc-300">
          Nome deste aparelho
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={40}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-base text-white outline-none focus:border-emerald-500"
          />
        </label>
        {erro && <p className="rounded-lg bg-red-950 px-3 py-2 text-sm text-red-200">{erro}</p>}
        <button
          disabled={enviando || codigo.replace(/\s/g, '').length !== 6}
          className="rounded-lg bg-emerald-600 py-3 text-base font-semibold text-white active:bg-emerald-700 disabled:opacity-40"
        >
          {enviando ? 'Conectando…' : 'Conectar'}
        </button>
      </form>
      <p className="text-xs text-zinc-500">
        Para abrir como app: no Safari, toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>. O app instalado pede o código uma vez.
      </p>
    </main>
  )
}

function TelaPainel({ token, aoSair }: { token: string; aoSair: () => void }) {
  const { status, painel, recebidoEm, enviar, aoReceberQuadro } = useConexao(token)
  const [agora, setAgora] = useState(Date.now())
  const [aberta, setAberta] = useState<ContaId | null>(null)

  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (status === 'recusado') aoSair()
  }, [status, aoSair])

  const velho = painel !== null && agora - recebidoEm > ATRASO_DADOS_VELHOS_MS

  if (aberta) {
    return (
      <TelaConta
        conta={painel?.contas.find((c) => c.id === aberta)}
        status={status}
        enviar={enviar}
        aoReceberQuadro={aoReceberQuadro}
        aoVoltar={() => setAberta(null)}
      />
    )
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 px-4 pb-10 pt-4">
      <header className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-white">PokeIdle Hub</h1>
        <IndicadorConexao status={status} velho={velho} />
      </header>
      {!painel ? (
        <Carregando status={status} />
      ) : (
        <>
          <Resumo painel={painel} />
          {painel.contas.length === 0 ? (
            <p className="rounded-xl border border-zinc-800 p-6 text-center text-sm text-zinc-400">Nenhuma conta no PC ainda.</p>
          ) : (
            painel.contas.map((c) => (
              <CartaoConta
                key={c.id}
                conta={c}
                aoAbrir={() => setAberta(c.id)}
                aoRecarregar={() => {
                  if (confirm(`Recarregar "${c.apelido}"?`)) enviar({ tipo: 'recarregar', conta: c.id })
                }}
              />
            ))
          )}
          <p className="text-center text-xs text-zinc-500">
            Atualizado há {Math.max(0, Math.round((agora - recebidoEm) / 1000))} s
          </p>
        </>
      )}
    </main>
  )
}

function IndicadorConexao({ status, velho }: { status: StatusConexao; velho: boolean }) {
  const [cor, texto] =
    status === 'conectado' && !velho
      ? ['bg-emerald-500', 'PC online']
      : status === 'conectado'
        ? ['bg-amber-400', 'sem dados novos']
        : status === 'recusado'
          ? ['bg-red-500', 'acesso revogado']
          : ['bg-amber-400', 'reconectando…']
  return (
    <span className="flex items-center gap-1.5 text-xs text-zinc-400">
      <span className={`size-2 rounded-full ${cor}`} />
      {texto}
    </span>
  )
}

function Carregando({ status }: { status: StatusConexao }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <div className="h-20 animate-pulse rounded-xl bg-zinc-900" />
      <div className="h-28 animate-pulse rounded-xl bg-zinc-900" />
      <div className="h-28 animate-pulse rounded-xl bg-zinc-900" />
      {status === 'reconectando' && (
        <p className="text-center text-sm text-zinc-400">
          Não consegui falar com o PC. Confira se o app está aberto no PC e se o celular está no mesmo Wi-Fi.
        </p>
      )}
    </div>
  )
}

function Resumo({ painel }: { painel: Painel }) {
  const ligadas = painel.contas.filter((c) => c.ligada)
  const cacando = ligadas.filter((c) => c.estado === 'pronta' && c.situacao === 'cacando').length
  const total = ligadas.reduce((s, c) => s + (c.moedasPorHora ?? 0), 0)
  const algumaEstimada = ligadas.some((c) => c.moedasPorHora !== null && c.taxaEstimada)
  return (
    <section className="grid grid-cols-3 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-center">
      <Numero rotulo="caçando" valor={`${cacando}/${ligadas.length}`} />
      <Numero rotulo="moedas/h" valor={`${algumaEstimada ? '~' : ''}${formatarMoedas(total)}`} destaque />
      <Numero rotulo="PC" valor={`${painel.pc.cpu}% · ${formatarRam(painel.pc.ramMB)}`} pequeno />
    </section>
  )
}

function Numero({ rotulo, valor, destaque, pequeno }: { rotulo: string; valor: string; destaque?: boolean; pequeno?: boolean }) {
  return (
    <div className="flex flex-col justify-center">
      <span className={`${pequeno ? 'text-sm' : 'text-xl'} font-semibold tabular-nums ${destaque ? 'text-amber-300' : 'text-white'}`}>
        {valor}
      </span>
      <span className="text-[11px] uppercase tracking-wide text-zinc-500">{rotulo}</span>
    </div>
  )
}

function CartaoConta({
  conta,
  aoAbrir,
  aoRecarregar,
}: {
  conta: PainelConta
  aoAbrir: () => void
  aoRecarregar: () => void
}) {
  const st = statusDe(conta)
  return (
    <article className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="flex items-center gap-2">
        <span className={`size-2.5 shrink-0 rounded-full ${COR_TOM[st.tom]}`} />
        <h2 className="truncate font-semibold text-white">{conta.apelido}</h2>
        {conta.nivel !== null && <span className="text-sm text-zinc-400">Nv {conta.nivel}</span>}
        <span className="ml-auto shrink-0 text-xs text-zinc-400">{st.texto}</span>
      </div>
      {conta.ligada && (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-y-1 text-sm">
            <dt className="text-zinc-500">Hunt</dt>
            <dd className="truncate text-right text-zinc-200">{conta.hunt ?? '—'}</dd>
            <dt className="text-zinc-500">Moedas/h</dt>
            <dd className="text-right tabular-nums text-amber-300">
              {conta.moedasPorHora === null ? '—' : `${conta.taxaEstimada ? '~' : ''}${formatarMoedas(conta.moedasPorHora)}`}
            </dd>
            <dt className="text-zinc-500">Consumo</dt>
            <dd className="text-right tabular-nums text-zinc-400">
              CPU {conta.cpu}% · {formatarRam(conta.ramMB)}
            </dd>
          </dl>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={aoAbrir}
              className="rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white active:bg-emerald-700"
            >
              Abrir tela
            </button>
            <button
              onClick={aoRecarregar}
              className="rounded-lg border border-zinc-700 py-2 text-sm text-zinc-200 active:bg-zinc-800"
            >
              Recarregar
            </button>
          </div>
        </>
      )}
    </article>
  )
}
