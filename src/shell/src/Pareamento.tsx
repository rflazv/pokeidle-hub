import { useEffect, useRef, useState } from 'react'
import type { AparelhoView, InfoPareamento } from '../../compartilhado/tipos'

const hub = window.hub

export function JanelaPareamento({ erroServidor, aoFechar }: { erroServidor: string | null; aoFechar: () => void }) {
  const [info, setInfo] = useState<InfoPareamento | null>(null)
  const [aparelhos, setAparelhos] = useState<AparelhoView[]>([])
  const [agora, setAgora] = useState(Date.now())

  const gerar = () => void hub.abrirPareamento().then(setInfo)
  const quantos = useRef<number | null>(null)
  // O código vale uma vez só; quando um aparelho novo entra, mostra outro código.
  const listar = () =>
    void hub.aparelhos().then((lista) => {
      if (quantos.current !== null && lista.length > quantos.current) gerar()
      quantos.current = lista.length
      setAparelhos(lista)
    })

  useEffect(() => {
    gerar()
    listar()
    const t = setInterval(() => {
      setAgora(Date.now())
      listar()
    }, 1_000)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', esc)
    return () => {
      clearInterval(t)
      window.removeEventListener('keydown', esc)
      hub.fecharPareamento()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const restante = info ? Math.max(0, Math.ceil((info.expira - agora) / 1000)) : 0
  useEffect(() => {
    if (info && restante === 0) gerar()
  }, [info, restante])

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-6" onClick={aoFechar}>
      <div
        role="dialog"
        aria-label="Conectar celular"
        className="flex max-h-full w-full max-w-2xl flex-col gap-5 overflow-auto rounded-xl border border-zinc-700 bg-zinc-900 p-6 text-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Conectar celular</h2>
            <p className="mt-1 text-zinc-400">O celular precisa estar no mesmo Wi-Fi que este PC.</p>
          </div>
          <button onClick={aoFechar} className="rounded px-2 py-1 text-zinc-400 hover:bg-zinc-800 hover:text-white" aria-label="Fechar">
            ✕
          </button>
        </div>

        {erroServidor ? (
          <p className="rounded-lg bg-red-950 p-3 text-red-200">{erroServidor}</p>
        ) : !info ? (
          <p className="text-zinc-400">Gerando código…</p>
        ) : info.enderecos.length === 0 ? (
          <p className="rounded-lg bg-amber-950 p-3 text-amber-200">
            Este PC não está conectado a uma rede local. Conecte-o ao Wi-Fi ou cabo de casa e abra esta janela de novo.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-6">
            {info.qr && <img src={info.qr} alt="QR code para conectar o celular" className="size-48 rounded-lg bg-white p-2" />}
            <ol className="flex min-w-64 flex-1 list-decimal flex-col gap-2 pl-5 text-zinc-300">
              <li>Abra a câmera do iPhone e aponte para o QR code.</li>
              <li>
                Ou abra <b className="select-all font-mono text-white">{info.enderecos[0]}</b> no Safari e digite o código:
                <div className="mt-2 font-mono text-3xl tracking-[0.3em] text-emerald-300 select-all">{info.codigo}</div>
                <div className="text-xs text-zinc-500">Vale por {restante} s e uma única vez.</div>
              </li>
              <li>
                No Safari, toque em Compartilhar e em <b>Adicionar à Tela de Início</b>. O app instalado pede o código uma vez.
              </li>
            </ol>
          </div>
        )}

        <div>
          <h3 className="mb-2 font-medium text-zinc-200">Aparelhos conectados</h3>
          {aparelhos.length === 0 ? (
            <p className="text-zinc-500">Nenhum aparelho pareado ainda.</p>
          ) : (
            <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
              {aparelhos.map((a) => (
                <li key={a.id} className="flex items-center justify-between px-3 py-2">
                  <span className="text-zinc-200">{a.nome}</span>
                  <span className="ml-auto mr-4 text-xs text-zinc-500">último acesso {new Date(a.ultimoAcesso).toLocaleString('pt-BR')}</span>
                  <button
                    onClick={() => void hub.revogarAparelho(a.id).then(listar)}
                    className="rounded px-2 py-1 text-red-300 hover:bg-red-950"
                  >
                    Desconectar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
