import { describe, expect, it } from 'vitest'
import { linkExterno, navegacaoPermitida, requisicaoBloqueada } from './seguranca'

describe('seguranca', () => {
  it('permite só o domínio do jogo via https', () => {
    expect(navegacaoPermitida('https://pokeidle.io/app')).toBe(true)
    expect(navegacaoPermitida('http://pokeidle.io/app')).toBe(false)
    expect(navegacaoPermitida('https://pokeidle.io.golpe.com/login')).toBe(false)
    expect(navegacaoPermitida('https://discord.gg/abc')).toBe(false)
  })

  it('permite o login com Discord dentro da conta, mas não o resto do Discord', () => {
    expect(navegacaoPermitida('https://discord.com/oauth2/authorize?client_id=1')).toBe(true)
    expect(navegacaoPermitida('https://discord.com/login?redirect_to=%2Foauth2')).toBe(true)
    expect(navegacaoPermitida('https://discord.com/channels/@me')).toBe(false)
    expect(linkExterno('https://discord.com/oauth2/authorize')).toBe(false)
    expect(linkExterno('https://discord.com/invite/x')).toBe(true)
    expect(navegacaoPermitida('https://accounts.google.com/o/oauth2/v2/auth?x=1')).toBe(true)
    expect(navegacaoPermitida('https://mail.google.com/')).toBe(false)
  })

  it('bloqueia estatísticas da Cloudflare mas nunca o captcha', () => {
    expect(requisicaoBloqueada('https://static.cloudflareinsights.com/beacon.min.js')).toBe(true)
    expect(requisicaoBloqueada('https://challenges.cloudflare.com/turnstile/v0/api.js')).toBe(false)
    expect(requisicaoBloqueada('https://pokeidle.io/app.js')).toBe(false)
  })

  it('manda links de fora para o navegador padrão', () => {
    expect(linkExterno('https://discord.gg/abc')).toBe(true)
    expect(linkExterno('https://pokeidle.io/terms')).toBe(false)
    expect(linkExterno('javascript:alert(1)')).toBe(false)
  })
})
