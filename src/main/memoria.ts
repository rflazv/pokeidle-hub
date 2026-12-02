import type { WebContents } from 'electron'
import { comando } from './captura'

export const INTERVALO_ALIVIO_MS = 2 * 60_000

/**
 * Pede ao Chromium para liberar caches (imagens decodificadas, fontes, recursos) como faria
 * com pouca memória no sistema, e roda a coleta de lixo do JavaScript. Não recarrega a página.
 */
export async function aliviarMemoria(wc: WebContents): Promise<void> {
  if (wc.isDestroyed() || wc.isLoading()) return
  try {
    await comando(wc, 'Memory.simulatePressureNotification', { level: 'critical' })
    await comando(wc, 'HeapProfiler.collectGarbage')
  } catch {
    // Conta recarregando ou fechada no meio do pedido: tenta de novo no próximo ciclo.
  }
}
