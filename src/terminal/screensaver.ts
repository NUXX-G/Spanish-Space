import { crew, logs, missions } from '../lib/content'
import type { Gfx } from './types'
import { drawWire, rocketWire } from './wire'
import { mdToTeletype, normalize } from './text'

export type Screensaver = (g: Gfx) => void

/** Actividad de reposo de cada ordenador según su programa por defecto. */
export function createScreensaver(program: string): Screensaver {
  switch (normalize(program)) {
    case 'HANGAR':
      return hangarSaver
    case 'TELEMETRIA':
      return scopeSaver()
    case 'BITACORA':
      return teletypeSaver()
    case 'EQUIPO':
    case 'TRIPULACION':
      return vitalsSaver
    default:
      return missionSaver
  }
}

const footer = (g: Gfx, s: string) => g.text(s, g.x, g.y + g.h - g.lh, 'dim')

const hangarSaver: Screensaver = (g) => {
  const model = rocketWire()
  g.text('BAHÍA DE MONTAJE 1', g.x, g.y, 'hi')
  g.text(model.name.toUpperCase(), g.x, g.y + g.lh, 'dim')
  drawWire(
    g.ctx,
    model,
    { x: g.x, y: g.y + g.lh, w: g.w, h: g.h - g.lh * 2.5 },
    {
      yaw: g.time * 0.6,
      pitch: 0.35,
      explode: (Math.sin(g.time * 0.4) + 1) * 0.35,
      color: g.pal.fg,
      dim: g.pal.faint,
    },
  )
  footer(g, 'PULSA PARA OPERAR')
}

function scopeSaver(): Screensaver {
  return (g) => {
    const { ctx, x, y, w, h, pal, time } = g
    g.text('TELEMETRÍA · CANAL 433.175 MHz', x, y, 'hi')
    const top = y + g.lh * 1.6
    const ch = (h - g.lh * 3.4) / 3
    const names = ['ALT', 'VEL', 'ACC Z']
    for (let c = 0; c < 3; c++) {
      const cy = top + c * ch
      ctx.strokeStyle = pal.faint
      ctx.lineWidth = 1
      for (let i = 0; i <= 8; i++) {
        ctx.beginPath()
        ctx.moveTo(x + (w * i) / 8, cy)
        ctx.lineTo(x + (w * i) / 8, cy + ch - 10)
        ctx.stroke()
      }
      ctx.strokeStyle = pal.fg
      ctx.lineWidth = 2.5
      ctx.beginPath()
      for (let i = 0; i <= 160; i++) {
        const u = i / 160
        const t = time * 1.3 + u * 6
        const v =
          c === 0
            ? Math.sin(t * 0.7) * 0.6 + Math.sin(t * 2.3) * 0.1
            : c === 1
              ? Math.sin(t * 1.4 + 1) * 0.5 * Math.cos(t * 0.3)
              : Math.sin(t * 7) * 0.2 +
                (Math.sin(t * 0.9) > 0.92 ? 0.7 : 0) +
                Math.sin(t * 13) * 0.08
        const px = x + u * w
        const py = cy + (ch - 10) / 2 - v * (ch / 2 - 10)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      g.text(names[c]!, x + 6, cy + 4, 'inv', g.fontSize * 0.7)
    }
    footer(
      g,
      `PAQUETES ${String(Math.floor(time * 20)).padStart(6, '0')} · RSSI -${92 + Math.floor(Math.sin(time) * 4)} dBm`,
    )
  }
}

function teletypeSaver(): Screensaver {
  const text = logs
    .map((l) => `${l.fecha} ${l.titulo.toUpperCase()}\n${mdToTeletype(l.body)}\n`)
    .join('\n')
  const lines = text.split('\n')
  return (g) => {
    const rows = Math.floor((g.h - g.lh) / g.lh)
    const cps = 26
    const total = Math.floor(g.time * cps)
    let rem = total % (text.length + 200)
    const shown: string[] = []
    for (const l of lines) {
      if (rem <= 0) break
      shown.push(l.slice(0, Math.min(l.length, rem)))
      rem -= l.length + 1
    }
    const start = Math.max(0, shown.length - rows)
    shown
      .slice(start)
      .forEach((l, i) =>
        g.text(
          l.slice(0, Math.floor(g.w / g.cw)),
          g.x,
          g.y + i * g.lh,
          i === shown.length - start - 1 ? 'hi' : 'fg',
        ),
      )
  }
}

const vitalsSaver: Screensaver = (g) => {
  const { ctx, x, y, w, h, pal, time } = g
  g.text('EQUIPO DE TIERRA · ESTADO DE CONSOLA', x, y, 'hi')
  const bandH = (h - g.lh * 2) / Math.max(1, crew.length)
  crew.forEach((c, k) => {
    const by = y + g.lh * 1.6 + k * bandH
    g.text(`${c.role} · ${c.name.toUpperCase()}`, x, by, 'fg')
    g.text(c.status, x + w - c.status.length * g.cw, by, 'inv')
    // nivel de café: baja despacio y se rellena
    const coffee = 1 - ((time * 0.02 + k * 0.37) % 1)
    const bw = w * 0.55
    g.text('CAFÉ', x, by + g.lh * 1.2, 'dim')
    ctx.strokeStyle = pal.dim
    ctx.lineWidth = 2
    ctx.strokeRect(x + g.cw * 6, by + g.lh * 1.25, bw, g.lh * 0.7)
    ctx.fillStyle = pal.fg
    ctx.fillRect(x + g.cw * 6 + 3, by + g.lh * 1.25 + 3, (bw - 6) * coffee, g.lh * 0.7 - 6)
    g.text(
      `${Math.round(coffee * 100)}%`,
      x + g.cw * 7 + bw,
      by + g.lh * 1.2,
      coffee < 0.2 ? 'blink' : 'fg',
    )
    // actividad de teclado
    ctx.strokeStyle = pal.fg
    ctx.beginPath()
    const mid = by + g.lh * 2.9
    for (let i = 0; i <= 120; i++) {
      const u = i / 120
      const tt = time * 2 - (1 - u) * 6 + k * 3
      const v =
        Math.max(0, Math.sin(tt * 1.3) + Math.sin(tt * 4.1) * 0.4) * (Math.sin(tt * 17) * 0.5 + 0.5)
      const px = x + u * w
      const py = mid - v * g.lh * 0.6
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
    g.text('TECLEO', x, mid + 4, 'dim', g.fontSize * 0.7)
  })
}

const missionSaver: Screensaver = (g) => {
  g.text('ESTADO DE MISIONES', g.x, g.y, 'hi')
  const idx = Math.floor(g.time / 4) % Math.max(1, missions.length)
  missions.forEach((m, i) => {
    const yy = g.y + g.lh * (1.6 + i * 1.2)
    const sel = i === idx
    g.text(`${sel ? '>' : ' '} ${m.name.toUpperCase()}`, g.x, yy, sel ? 'hi' : 'fg')
    g.text(m.status, g.x + g.w - m.status.length * g.cw, yy, sel ? 'inv' : 'dim')
  })
  const m = missions[idx]
  if (m) {
    const shown = Math.floor(((g.time % 4) / 4) * m.summary.length * 1.4)
    const words = m.summary.slice(0, shown)
    const cols = Math.floor(g.w / g.cw)
    const top = g.y + g.lh * (2.4 + missions.length * 1.2)
    const lines: string[] = []
    let cur = ''
    for (const wd of words.split(' ')) {
      if ((cur + wd).length > cols) {
        lines.push(cur)
        cur = ''
      }
      cur += wd + ' '
    }
    lines.push(cur)
    lines
      .slice(0, Math.floor((g.y + g.h - top) / g.lh) - 1)
      .forEach((l, i) => g.text(l, g.x, top + i * g.lh, 'dim'))
  }
}
