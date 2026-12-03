import { PROJECT_NAME } from '../../config'
import type { App, Gfx } from '../types'
import type { Terminal } from '../Terminal'

/** Convierte el nombre del proyecto en un rótulo ASCII muestreando un canvas. */
function asciiBanner(text: string, cols: number): string[] {
  const rows = 7
  const c = document.createElement('canvas')
  c.width = cols * 6
  c.height = rows * 12
  const ctx = c.getContext('2d')
  if (!ctx) return [text]
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  let size = c.height * 1.05
  ctx.font = `900 ${size}px Michroma, Arial Black, sans-serif`
  while (ctx.measureText(text).width > c.width * 0.98 && size > 8) {
    size -= 2
    ctx.font = `900 ${size}px Michroma, Arial Black, sans-serif`
  }
  const tw = ctx.measureText(text).width
  ctx.fillText(text, (c.width - tw) / 2, c.height / 2)
  const data = ctx.getImageData(0, 0, c.width, c.height).data
  const out: string[] = []
  for (let r = 0; r < rows; r++) {
    let line = ''
    for (let col = 0; col < cols; col++) {
      let sum = 0
      for (let yy = 0; yy < 12; yy++)
        for (let xx = 0; xx < 6; xx++) sum += data[((r * 12 + yy) * c.width + col * 6 + xx) * 4]!
      const v = sum / (72 * 255)
      line += v > 0.55 ? '#' : v > 0.25 ? '+' : v > 0.08 ? '.' : ' '
    }
    out.push(line.replace(/\s+$/, ''))
  }
  return out
}

/** Secuencia de arranque tipo BIOS. Cualquier tecla la salta. */
export function bootApp(term: Terminal, done: () => void): App {
  let t = 0
  let finished = false
  const banner = asciiBanner(PROJECT_NAME, Math.min(term.cols - 2, 66))
  const script: [number, string, 'fg' | 'dim' | 'hi'][] = [
    [0.0, 'CK-OS BIOS REV 1.0   (C) 1966-2026 TALLER DE COHETERÍA', 'hi'],
    [0.25, `PUESTO ${term.station.placard}`, 'dim'],
    [0.5, 'PRUEBA DE MEMORIA DE NÚCLEOS DE FERRITA', 'fg'],
    [1.5, 'UNIDAD DE CINTA 0 ........................ LISTA', 'fg'],
    [1.7, 'LECTOR DE TARJETAS PERFORADAS ............ LISTO', 'fg'],
    [1.9, 'ENLACE LORA 433 MHz ...................... PORTADORA OK', 'fg'],
    [2.1, 'RELOJ DE MISIÓN (MET) .................... SINCRONIZADO', 'fg'],
    [2.3, 'CARGANDO CK-OS', 'hi'],
  ]
  const finish = () => {
    if (finished) return
    finished = true
    done()
  }
  return {
    name: 'ARRANQUE',
    animated: true,
    update(dt) {
      t += dt
      if (t > 4.4) finish()
    },
    key() {
      finish()
      return true
    },
    pointer(type) {
      if (type === 'down') finish()
    },
    describe: () => 'Arrancando CK-OS. Pulsa cualquier tecla para saltar.',
    render(g: Gfx) {
      let row = 0
      for (const [at, text, style] of script) {
        if (t < at) break
        let s = text
        if (text.startsWith('PRUEBA DE MEMORIA')) {
          const k = Math.min(64, Math.floor(((t - at) / 0.9) * 64))
          s = `${text} ${String(k).padStart(3, '0')}K${k >= 64 ? ' OK' : ''}`
        }
        if (text === 'CARGANDO CK-OS') s += ' ' + '.'.repeat(Math.min(12, Math.floor((t - at) * 10)))
        g.text(s, g.x, g.y + row * g.lh, style)
        row++
      }
      if (t > 2.9) {
        row++
        const bw = Math.max(...banner.map((b) => b.length)) * g.cw
        banner.forEach((b, i) => g.text(b, g.x + Math.max(0, (g.w - bw) / 2), g.y + (row + i) * g.lh * 0.82, 'hi'))
        row += banner.length
      }
      g.text('PULSA CUALQUIER TECLA PARA CONTINUAR', g.x, g.y + g.h - g.lh, 'blink')
    },
  }
}
