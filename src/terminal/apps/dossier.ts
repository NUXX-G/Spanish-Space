import { crew, missions } from '../../lib/content'
import type { App, Gfx } from '../types'

/** Fichas del equipo de tierra (quienes construyen y lanzan): una por página. */
export function dossierApp(start: number): App {
  let idx = start
  let t = 0
  return {
    name: 'EQUIPO DE TIERRA',
    animated: true,
    update(dt) {
      t += dt
    },
    key(k) {
      if (k.key === 'ArrowRight' || k.key === 'ArrowDown') idx = (idx + 1) % crew.length
      else if (k.key === 'ArrowLeft' || k.key === 'ArrowUp')
        idx = (idx - 1 + crew.length) % crew.length
      else return false
      t = 0
      return true
    },
    pointer(type, x) {
      if (type === 'down')
        idx = x > 640 ? (idx + 1) % crew.length : (idx - 1 + crew.length) % crew.length
    },
    describe: () => {
      const c = crew[idx]!
      return `Ficha de ${c.name}, ${c.roleTitle}. ${c.specialty}. ${c.bio}`
    },
    render(g: Gfx) {
      const c = crew[idx]
      if (!c) return
      const { ctx, x, y, w, h, lh, pal } = g
      ctx.strokeStyle = pal.fg
      ctx.lineWidth = 3
      ctx.strokeRect(x, y, w, h - lh * 1.3)
      g.text(
        `FICHA DE OPERADOR ${String(idx + 1).padStart(2, '0')}/${String(crew.length).padStart(2, '0')}`,
        x + 16,
        y + 12,
        'inv',
      )
      g.text('EQUIPO DE TIERRA', x + w - 16 - 17 * g.cw, y + 12, 'dim')
      // foto: silueta vectorial con casco de radio
      const px = x + 24
      const py = y + lh * 2
      const pw = w * 0.24
      const ph = pw * 1.25
      ctx.strokeStyle = pal.dim
      ctx.lineWidth = 2
      ctx.strokeRect(px, py, pw, ph)
      ctx.strokeStyle = pal.fg
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(px + pw / 2, py + ph * 0.38, pw * 0.2, 0, Math.PI * 2)
      ctx.moveTo(px + pw * 0.12, py + ph)
      ctx.quadraticCurveTo(px + pw / 2, py + ph * 0.52, px + pw * 0.88, py + ph)
      ctx.moveTo(px + pw * 0.27, py + ph * 0.38)
      ctx.arc(px + pw / 2, py + ph * 0.38, pw * 0.25, Math.PI, 0)
      ctx.moveTo(px + pw * 0.28, py + ph * 0.42)
      ctx.lineTo(px + pw * 0.42, py + ph * 0.52)
      ctx.stroke()
      g.text(c.callsign, px, py + ph + 8, 'hi')
      // datos
      const dx = px + pw + 34
      const typed = (s: string, delay: number) =>
        s.slice(0, Math.max(0, Math.floor((t - delay) * 80)))
      const rows: [string, string][] = [
        ['NOMBRE', c.name.toUpperCase()],
        ['PUESTO', `${c.role} · ${c.roleTitle.toUpperCase()}`],
        ['PLACA', c.placard],
        ['ESPECIALIDAD', c.specialty.toUpperCase()],
        ['ESTADO', c.status],
      ]
      rows.forEach(([k, v], i) => {
        g.text(k, dx, py + i * lh * 1.1, 'dim', g.fontSize * 0.75)
        g.text(typed(v, i * 0.15), dx, py + i * lh * 1.1 + g.fontSize * 0.62, 'fg')
      })
      const by = py + rows.length * lh * 1.1 + lh * 0.6
      const cols = Math.floor((x + w - dx - 16) / g.cw)
      const words = typed(c.bio, 0.8).split(' ')
      let line = ''
      let row = 0
      for (const wd of words) {
        if ((line + wd).length > cols) {
          g.text(line, dx, by + row++ * lh, 'fg')
          line = ''
        }
        line += wd + ' '
      }
      g.text(line, dx, by + row * lh, 'fg')
      const sy = Math.max(py + ph + lh * 1.6, by + (row + 1.6) * lh)
      g.text('CUALIFICACIONES', x + 24, sy, 'inv')
      g.text(c.skills.join(' · ').toUpperCase(), x + 24, sy + lh * 1.1, 'fg')
      const assigned = c.assignments.map(
        (a) => missions.find((m) => m.name === a || m.id === a)?.id ?? a,
      )
      g.text('ASIGNACIONES', x + 24, sy + lh * 2.4, 'inv')
      g.text(assigned.join(' · ').toUpperCase(), x + 24, sy + lh * 3.5, 'fg')
      // sello
      if (t > 1.6) {
        ctx.save()
        ctx.translate(x + w - 170, y + h - lh * 4)
        ctx.rotate(-0.18)
        ctx.strokeStyle = pal.hi
        ctx.lineWidth = 4
        ctx.strokeRect(-130, -34, 260, 68)
        ctx.font = `${g.fontSize * 1.3}px VT323, monospace`
        ctx.fillStyle = pal.hi
        const s = 'LISTO PARA LANZAR'
        ctx.fillText(s, -ctx.measureText(s).width / 2, -g.fontSize * 0.55)
        ctx.restore()
      }
      g.text('FLECHAS CAMBIAR FICHA · ESC CERRAR', x, y + h - lh, 'dim', g.fontSize * 0.8)
    },
  }
}
