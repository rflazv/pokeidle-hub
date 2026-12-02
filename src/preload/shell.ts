import { contextBridge, ipcRenderer } from 'electron'
import type { ApiShell, EstadoApp } from '../compartilhado/tipos'

const api: ApiShell = {
  estado: () => ipcRenderer.invoke('estado'),
  aoMudar: (cb) => {
    const ouvinte = (_e: unknown, estado: EstadoApp) => cb(estado)
    ipcRenderer.on('estado', ouvinte)
    return () => ipcRenderer.removeListener('estado', ouvinte)
  },
  informarAreas: (areas) => ipcRenderer.send('areas', areas),
  adicionarConta: () => ipcRenderer.invoke('adicionar'),
  removerConta: (id) => ipcRenderer.invoke('remover', id),
  ligar: (id, ligada) => ipcRenderer.invoke('ligar', id, ligada),
  renomear: (id, apelido) => ipcRenderer.invoke('renomear', id, apelido),
  recarregar: (id, semCache) => ipcRenderer.invoke('recarregar', id, semCache),
  sair: (id) => ipcRenderer.invoke('sair', id),
  focar: (id) => ipcRenderer.invoke('focar', id),
  definirLayout: (layout) => ipcRenderer.invoke('layout', layout),
  trocarOrdem: (a, b) => ipcRenderer.invoke('trocar', a, b),
  abrirMenu: (id) => ipcRenderer.send('menu-conta', id),
  abrirPareamento: () => ipcRenderer.invoke('pareamento-abrir'),
  fecharPareamento: () => ipcRenderer.send('pareamento-fechar'),
  aparelhos: () => ipcRenderer.invoke('aparelhos'),
  revogarAparelho: (id) => ipcRenderer.invoke('aparelho-revogar', id),
}

contextBridge.exposeInMainWorld('hub', api)
