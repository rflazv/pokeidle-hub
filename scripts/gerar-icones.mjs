// Gera os ícones PNG da PWA (pokébola) sem dependências: node scripts/gerar-icones.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const crcTabela = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTabela[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const bloco = (tipo, dados) => {
  const t = Buffer.from(tipo)
  const tam = Buffer.alloc(4)
  tam.writeUInt32BE(dados.length)
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(Buffer.concat([t, dados])))
  return Buffer.concat([tam, t, dados, c])
}

function pokebola(t) {
  const linhas = []
  const c = t / 2
  const r = t * 0.42
  for (let y = 0; y < t; y++) {
    const linha = [0]
    for (let x = 0; x < t; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c)
      let cor = [11, 13, 18]
      if (d <= r) {
        const borda = d > r - t * 0.035
        const faixa = Math.abs(y + 0.5 - c) < t * 0.035
        const botaoBorda = d < t * 0.12
        const botao = d < t * 0.075
        if (botao) cor = [245, 245, 245]
        else if (borda || faixa || botaoBorda) cor = [24, 24, 27]
        else cor = y < c ? [220, 38, 38] : [245, 245, 245]
      }
      linha.push(...cor)
    }
    linhas.push(Buffer.from(linha))
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(t, 0)
  ihdr.writeUInt32BE(t, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco('IHDR', ihdr),
    bloco('IDAT', deflateSync(Buffer.concat(linhas))),
    bloco('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('src/publico/celular', { recursive: true })
for (const t of [180, 192, 512]) writeFileSync(`src/publico/celular/icone-${t}.png`, pokebola(t))
console.log('ícones gerados')
