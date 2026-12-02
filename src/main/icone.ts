/** Ícone 16×16 da bandeja (pokébola), gerado em BGRA para não depender de arquivo de imagem. */
export function iconeBandeja(): Buffer {
  const t = 16
  const buf = Buffer.alloc(t * t * 4)
  const c = (t - 1) / 2
  for (let y = 0; y < t; y++) {
    for (let x = 0; x < t; x++) {
      const d = Math.hypot(x - c, y - c)
      if (d > 7.5) continue
      const i = (y * t + x) * 4
      let cor: [number, number, number]
      if (d > 6.5 || Math.abs(y - c) < 1 || d < 2.5) cor = d < 1.6 ? [240, 240, 240] : [30, 30, 30]
      else cor = y < c ? [60, 60, 230] : [240, 240, 240]
      buf[i] = cor[0]
      buf[i + 1] = cor[1]
      buf[i + 2] = cor[2]
      buf[i + 3] = 255
    }
  }
  return buf
}
