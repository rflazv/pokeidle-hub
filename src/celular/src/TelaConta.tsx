import { useEffect, useRef, useState } from 'react'
import { COR_TOM, statusDe } from '../../compartilhado/apresentacao'
import type { MsgCliente, PainelConta, PerfilCaptura } from '../../compartilhado/remoto'
import { TAMANHO_CABECALHO_QUADRO } from '../../compartilhado/remoto'
import type { StatusConexao } from './conexao'

const LIMIAR_ARRASTO_PX = 10
const DURACAO_MAX_TOQUE_MS = 600

interface Props {
  conta: PainelConta | undefined
  status: StatusConexao
  enviar: (m: MsgCliente) => void
  aoReceberQuadro: (cb: ((dados: ArrayBuffer) => void) | null) => void
  aoVoltar: () => void
}

export function TelaConta({ conta, status, enviar, aoReceberQuadro, aoVoltar }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const teclado = useRef<HTMLInputElement>(null)
  const [perfil, setPerfil] = useState<PerfilCaptura>('tela')
  const [fps, setFps] = useState(0)
  const [temQuadro, setTemQuadro] = useState(false)
  const id = conta?.id

  useEffect(() => {
    if (!id || status !== 'conectado') return
    const largura = Math.round(Math.max(screen.width, screen.height) * (devicePixelRatio || 1))
    const assistir = () => enviar({ tipo: 'assistir', conta: id, perfil, largura })
    const aoMudarVisibilidade = () => (document.visibilityState === 'visible' ? assistir() : enviar({ tipo: 'parar' }))

    let quadros = 0
    const contador = setInterval(() => {
      setFps(quadros)
      quadros = 0
    }, 1_000)

    aoReceberQuadro((dados) => {
      const jpeg = new Blob([dados.slice(TAMANHO_CABECALHO_QUADRO)], { type: 'image/jpeg' })
      void createImageBitmap(jpeg)
        .then((img) => {
          const c = canvas.current
          if (!c) return
          if (c.width !== img.width || c.height !== img.height) {
            c.width = img.width
            c.height = img.height
          }
          c.getContext('2d')?.drawImage(img, 0, 0)
          img.close()
          quadros++
          setTemQuadro(true)
        })
        .finally(() => enviar({ tipo: 'ack' }))
    })
    assistir()
    document.addEventListener('visibilitychange', aoMudarVisibilidade)
    return () => {
      clearInterval(contador)
      document.removeEventListener('visibilitychange', aoMudarVisibilidade)
      aoReceberQuadro(null)
      enviar({ tipo: 'parar' })
    }
  }, [id, status, perfil, enviar, aoReceberQuadro])

  const toque = useRef<{ x: number; y: number; t: number; arrastando: boolean; ultimoY: number; ultimoX: number } | null>(null)

  const posicao = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
      r,
    }
  }

  if (!conta) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center text-zinc-400">
        <p>Esta conta não está mais no PC.</p>
        <button onClick={aoVoltar} className="rounded-lg border border-zinc-700 px-4 py-2 text-zinc-200">
          Voltar
        </button>
      </main>
    )
  }

  const st = statusDe(conta)
  return (
    <main className="flex h-dvh flex-col bg-black">
      <header className="flex h-11 shrink-0 items-center gap-2 px-3 text-sm">
        <button onClick={aoVoltar} className="-ml-1 rounded px-2 py-1 text-zinc-200 active:bg-zinc-800" aria-label="Voltar">
          ‹ Contas
        </button>
        <span className={`ml-1 size-2 rounded-full ${COR_TOM[st.tom]}`} />
        <span className="truncate font-medium text-white">{conta.apelido}</span>
        <span className="ml-auto text-xs tabular-nums text-zinc-500">{status === 'conectado' ? `${fps} qps` : 'reconectando…'}</span>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {!conta.ligada ? (
          <p className="p-6 text-center text-zinc-400">Conta desligada no PC.</p>
        ) : (
          <>
            {!temQuadro && <p className="absolute text-sm text-zinc-500">Carregando a tela da conta…</p>}
            <canvas
              ref={canvas}
              className="max-h-full max-w-full touch-none select-none"
              onPointerDown={(e) => {
                toque.current = { x: e.clientX, y: e.clientY, t: Date.now(), arrastando: false, ultimoX: e.clientX, ultimoY: e.clientY }
              }}
              onPointerMove={(e) => {
                const t = toque.current
                if (!t) return
                if (!t.arrastando && Math.hypot(e.clientX - t.x, e.clientY - t.y) < LIMIAR_ARRASTO_PX) return
                t.arrastando = true
                const { x, y, r } = posicao(e)
                const dx = (t.ultimoX - e.clientX) / r.width
                const dy = (t.ultimoY - e.clientY) / r.height
                t.ultimoX = e.clientX
                t.ultimoY = e.clientY
                if (Math.abs(dy) > 0.005 || Math.abs(dx) > 0.005) enviar({ tipo: 'entrada', entrada: { tipo: 'rolar', x, y, dx, dy } })
              }}
              onPointerUp={(e) => {
                const t = toque.current
                toque.current = null
                if (!t || t.arrastando || Date.now() - t.t > DURACAO_MAX_TOQUE_MS) return
                const { x, y } = posicao(e)
                enviar({ tipo: 'entrada', entrada: { tipo: 'toque', x, y } })
              }}
              onPointerCancel={() => (toque.current = null)}
            />
          </>
        )}
      </div>

      <footer className="flex shrink-0 items-center justify-around gap-2 border-t border-zinc-800 px-2 py-2 text-xs text-zinc-300">
        <BotaoBarra onClick={() => teclado.current?.focus()}>Teclado</BotaoBarra>
        <BotaoBarra onClick={() => setPerfil((p) => (p === 'tela' ? 'economico' : 'tela'))}>
          {perfil === 'tela' ? 'Qualidade: alta' : 'Qualidade: economia'}
        </BotaoBarra>
        <BotaoBarra
          onClick={() => {
            if (confirm(`Recarregar "${conta.apelido}"?`)) enviar({ tipo: 'recarregar', conta: conta.id })
          }}
        >
          Recarregar
        </BotaoBarra>
        <input
          ref={teclado}
          aria-label="Digitar no jogo"
          className="absolute -left-[9999px] size-px opacity-0"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          onInput={(e) => {
            const valor = e.currentTarget.value
            e.currentTarget.value = ''
            if (valor) enviar({ tipo: 'entrada', entrada: { tipo: 'texto', valor } })
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Escape') {
              e.preventDefault()
              enviar({ tipo: 'entrada', entrada: { tipo: 'tecla', tecla: e.key } })
            }
          }}
        />
      </footer>
    </main>
  )
}

function BotaoBarra(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className="flex-1 rounded-lg border border-zinc-700 px-2 py-2.5 active:bg-zinc-800" />
}
