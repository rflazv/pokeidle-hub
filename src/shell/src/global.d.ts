import type { ApiShell } from '../../compartilhado/tipos'

declare global {
  interface Window {
    hub: ApiShell
  }
}
