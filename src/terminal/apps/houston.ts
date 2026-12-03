import type { App, Gfx } from '../types'

/**
 * HOUSTON: recreación de nuestra prueba estática del motor de caramelo.
 * El motor enciende en el banco... y la tobera sale disparada.
 */
export function houstonApp(): App {
  let t = 0
  const sparks = Array.from({ length: 40 }, () => ({
    a: Math.random() * 1.2 - 0.6,
    s: 0.5 + Math.random(),
    o: Math.random(),
  }))
  return {
    name: 'HOUSTON',
    animated: true,
    update(dt) {
      t += dt
    },
    key: () => false,
    describe: () =>
      'Houston, tenemos un problema: la tobera del motor de caramelo sale disparada del banco de pruebas.',
    render(g: Gfx) {
      const { ctx, x, y, w, h, pal } = g
      const cy = y + h * 0.48
      const mx = x + w * 0.22
      const len = w * 0.3
      const r = h * 0.07
      // banco de pruebas
      ctx.strokeStyle = pal.dim
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x, cy + r * 2.2)
      ctx.lineTo(x + w, cy + r * 2.2)
      ctx.moveTo(mx - 20, cy + r * 2.2)
      ctx.lineTo(mx, cy + r)
      ctx.moveTo(mx + len - 30, cy + r * 2.2)
      ctx.lineTo(mx + len - 30, cy + r)
      ctx.stroke()
      // motor
      ctx.strokeStyle = pal.fg
      ctx.lineWidth = 3
      ctx.strokeRect(mx, cy - r, len, r * 2)
      ctx.beginPath()
      for (let i = 1; i < 6; i++) {
        ctx.moveTo(mx + (len * i) / 6, cy - r)
        ctx.lineTo(mx + (len * i) / 6, cy + r)
      }
      ctx.stroke()
      const fire = t > 1.0
      const pop = 2.6
      // tobera
      const nozzleX = mx + len + (t > pop ? Math.pow(t - pop, 1.6) * w * 0.55 : 0)
      const nozzleRot = t > pop ? (t - pop) * 9 : 0
      ctx.save()
      ctx.translate(nozzleX, cy)
      ctx.rotate(nozzleRot)
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.8)
      ctx.lineTo(r * 1.6, -r * 1.3)
      ctx.lineTo(r * 1.6, r * 1.3)
      ctx.lineTo(0, r * 0.8)
      ctx.closePath()
      ctx.stroke()
      ctx.restore()
      // llama
      if (fire) {
        const ex = t > pop ? mx + len : mx + len + r * 1.6
        const flick = 1 + Math.sin(t * 40) * 0.12
        const fl = (t > pop ? w * 0.42 : w * 0.25) * flick
        ctx.strokeStyle = pal.hi
        ctx.lineWidth = 2
        ctx.beginPath()
        for (const s of sparks) {
          const k = ((t * s.s + s.o) % 1) * fl
          const sx = ex + k
          const sy = cy + Math.sin(s.a) * k * (t > pop ? 0.6 : 0.25)
          ctx.moveTo(sx, sy)
          ctx.lineTo(sx + 14, sy + Math.sin(s.a) * 4)
        }
        ctx.stroke()
        ctx.fillStyle = pal.hi
        ctx.beginPath()
        ctx.moveTo(ex, cy - r * (t > pop ? 0.95 : 0.6))
        ctx.quadraticCurveTo(ex + fl * 0.6, cy, ex + fl, cy)
        ctx.quadraticCurveTo(ex + fl * 0.6, cy, ex, cy + r * (t > pop ? 0.95 : 0.6))
        ctx.fill()
      }
      g.text('BANCO DE PRUEBAS ESTÁTICAS · MOTOR KNSU', x, y, 'hi')
      g.text(`T+${Math.max(0, t - 1).toFixed(2)} s`, x + w - g.cw * 10, y, 'fg')
      if (t > pop + 0.3) {
        const s = 'HOUSTON, TENEMOS UN PROBLEMA'
        ctx.font = `${g.fontSize * 1.6}px VT323, monospace`
        const tw = ctx.measureText(s).width
        if (Math.floor(t * 3) % 2 === 0 || t > pop + 2) {
          ctx.fillStyle = pal.fg
          ctx.fillRect(x + (w - tw) / 2 - 14, y + h * 0.72, tw + 28, g.fontSize * 1.8)
          ctx.fillStyle = pal.bg
          ctx.fillText(s, x + (w - tw) / 2, y + h * 0.72 + g.fontSize * 0.15)
        }
      }
      if (t > pop + 2)
        g.text(
          'LA TOBERA SE SALIÓ DE LA ESTRUCTURA. PRÓXIMA VEZ: RETENCIÓN MECÁNICA.',
          x,
          y + h - g.lh * 2,
          'fg',
        )
      g.text('ESC CERRAR', x, y + h - g.lh, 'dim', g.fontSize * 0.8)
    },
  }
}
