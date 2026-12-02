import { useCallback, useEffect, useRef, useState } from 'react'
import type { MsgCliente, MsgServidor, Painel, RespostaPareamento } from '../../compartilhado/remoto'

const CHAVE_TOKEN = 'pokeidle-hub-token'

export const lerToken = () => localStorage.getItem(CHAVE_TOKEN)
export const esquecerToken = () => localStorage.removeItem(CHAVE_TOKEN)

export async function parear(codigo: string, nome: string): Promise<RespostaPareamento> {
  try {
    const r = await fetch('/api/parear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo, nome }),
    })
    const dados = (await r.json()) as RespostaPareamento
    if (dados.ok) localStorage.setItem(CHAVE_TOKEN, dados.token)
    return dados
  } catch {
    return { ok: false, motivo: 'requisicao' }
  }
}

export type StatusConexao = 'conectando' | 'conectado' | 'reconectando' | 'recusado'

export function useConexao(token: string | null) {
  const [status, setStatus] = useState<StatusConexao>('conectando')
  const [painel, setPainel] = useState<Painel | null>(null)
  const [recebidoEm, setRecebidoEm] = useState(0)
  const wsRef = useRef<WebSocket | null>(null)
  const ouvinteQuadro = useRef<((dados: ArrayBuffer) => void) | null>(null)

  useEffect(() => {
    if (!token) return
    let espera = 1_000
    let timer: ReturnType<typeof setTimeout> | undefined
    let encerrado = false

    const abrir = () => {
      clearTimeout(timer)
      if (encerrado || wsRef.current) return
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
      wsRef.current = ws
      ws.binaryType = 'arraybuffer'
      ws.onopen = () => ws.send(JSON.stringify({ tipo: 'auth', token } satisfies MsgCliente))
      ws.onmessage = (e) => {
        if (e.data instanceof ArrayBuffer) {
          ouvinteQuadro.current?.(e.data)
          return
        }
        const msg = JSON.parse(e.data as string) as MsgServidor
        if (msg.tipo === 'auth-ok') {
          espera = 1_000
          setStatus('conectado')
        } else if (msg.tipo === 'auth-erro') {
          encerrado = true
          esquecerToken()
          setStatus('recusado')
        } else if (msg.tipo === 'painel') {
          setPainel(msg.painel)
          setRecebidoEm(Date.now())
        }
      }
      ws.onclose = (e) => {
        wsRef.current = null
        if (e.code === 4001) {
          encerrado = true
          esquecerToken()
          setStatus('recusado')
        }
        if (encerrado) return
        setStatus('reconectando')
        timer = setTimeout(abrir, espera)
        espera = Math.min(espera * 2, 15_000)
      }
    }

    // O iOS congela a página em segundo plano; ao voltar, reconecta na hora.
    const aoVoltar = () => {
      if (document.visibilityState !== 'visible') return
      espera = 1_000
      abrir()
    }

    abrir()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      encerrado = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', aoVoltar)
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [token])

  const enviar = useCallback((msg: MsgCliente) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(msg))
  }, [])

  const aoReceberQuadro = useCallback((cb: ((dados: ArrayBuffer) => void) | null) => {
    ouvinteQuadro.current = cb
  }, [])

  return { status, painel, recebidoEm, enviar, aoReceberQuadro }
}
