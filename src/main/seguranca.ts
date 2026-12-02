export const URL_JOGO = 'https://pokeidle.io/app'

const HOSTS_JOGO = ['pokeidle.io']
const HOSTS_CAPTCHA = ['challenges.cloudflare.com']
const HOSTS_BLOQUEADOS = ['static.cloudflareinsights.com', 'cloudflareinsights.com']

function hostDe(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' ? u.hostname : null
  } catch {
    return null
  }
}

function casa(host: string, lista: string[]): boolean {
  return lista.some((h) => host === h || host.endsWith(`.${h}`))
}

const HOSTS_LOGIN_DISCORD = ['discord.com']
const CAMINHOS_LOGIN_DISCORD = ['/oauth2/', '/api/oauth2/', '/login']

const HOSTS_LOGIN_GOOGLE = ['accounts.google.com']

function loginExterno(url: string): boolean {
  const host = hostDe(url)
  if (host !== null && casa(host, HOSTS_LOGIN_GOOGLE)) return true
  if (host === null || !casa(host, HOSTS_LOGIN_DISCORD)) return false
  const caminho = new URL(url).pathname
  return CAMINHOS_LOGIN_DISCORD.some((c) => caminho === c || caminho.startsWith(c))
}

/** Páginas que podem abrir dentro da conta; o resto vai para o navegador padrão. */
export function navegacaoPermitida(url: string): boolean {
  const host = hostDe(url)
  return host !== null && (casa(host, HOSTS_JOGO) || loginExterno(url))
}

/** Requisições que não servem para jogar e podem ser bloqueadas sem afetar o jogo nem o captcha. */
export function requisicaoBloqueada(url: string): boolean {
  const host = hostDe(url)
  return host !== null && casa(host, HOSTS_BLOQUEADOS) && !casa(host, HOSTS_CAPTCHA)
}

export function linkExterno(url: string): boolean {
  const host = hostDe(url)
  return host !== null && !casa(host, HOSTS_JOGO) && !loginExterno(url)
}
