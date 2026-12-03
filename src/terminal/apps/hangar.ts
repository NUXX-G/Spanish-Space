import { asset } from '../../config'
import type { ModelEntry } from '../../lib/schemas'
import type { App, Gfx, KeyInput } from '../types'
import { drawWire, gltfWire, rocketWire, type WireModel } from '../wire'
import { hangarState } from './hangarState'

const BP = { bg: '#0b2a66', grid: '#1d4790', line: '#8fe9ff', dim: '#3f7fc0', text: '#c8f4ff' }

/** Visor de modelos dentro del monitor: wireframe girando, plano técnico y despiece. */
export function hangarApp(entry: ModelEntry | null): App {
  hangarState.last = entry
  let model: WireModel | null = entry ? null : rocketWire()
  let error: string | null = null
  let progress = 0
  let yaw = 0.6
  let pitch = 0.3
  let auto = true
  let explode = hangarState.exploded ? 1 : 0
  let drag: { x: number; y: number } | null = null
  let lastRect = { x: 0, y: 0, w: 1, h: 1 }

  if (entry) {
    const tick = window.setInterval(() => (progress = Math.min(95, progress + 7)), 90)
    gltfWire(entry.id, entry.name, asset(`models/${entry.file}`))
      .then((m) => (model = m))
      .catch((e: unknown) => {
        console.error(`[CK-OS] No se pudo cargar models/${entry.file}:`, e)
        error = `NO SE PUDO CARGAR models/${entry.file}`
        model = rocketWire()
      })
      .finally(() => window.clearInterval(tick))
  }

  const named = () => (model?.parts.filter((p) => p.name && p.name !== 'pieza').length ?? 0) > 1

  return {
    name: 'HANGAR',
    animated: true,
    update(dt) {
      if (auto && !drag) yaw += dt * 0.5
      const target = hangarState.exploded && named() ? 1 : 0
      explode += (target - explode) * Math.min(1, dt * 4)
    },
    key(k: KeyInput) {
      const key = k.key.toLowerCase()
      if (k.key === 'ArrowLeft') yaw -= 0.15
      else if (k.key === 'ArrowRight') yaw += 0.15
      else if (k.key === 'ArrowUp') pitch = Math.min(1.4, pitch + 0.1)
      else if (k.key === 'ArrowDown') pitch = Math.max(-1.4, pitch - 0.1)
      else if (key === 'b') hangarState.blueprint = !hangarState.blueprint
      else if (key === 'e') hangarState.exploded = !hangarState.exploded
      else if (key === ' ' || key === 'r') auto = !auto
      else return false
      if (k.key.startsWith('Arrow')) auto = false
      return true
    },
    pointer(type, x, y) {
      if (type === 'down') {
        const r = lastRect
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
          drag = { x, y }
          auto = false
        }
      } else if (type === 'move' && drag) {
        yaw += (x - drag.x) * 0.008
        pitch = Math.max(-1.4, Math.min(1.4, pitch + (y - drag.y) * 0.008))
        drag = { x, y }
      } else if (type === 'up') drag = null
    },
    describe: () =>
      `Hangar: ${entry?.name ?? 'cohete procedural'} en wireframe. Flechas o arrastrar para girar, B plano técnico, E despiece, R rotación automática, ESC cerrar.`,
    render(g: Gfx) {
      const { ctx, x, y, w, h } = g
      const bp = hangarState.blueprint
      const lh = g.lh
      const view = { x, y: y + lh * 1.3, w: w * 0.7, h: h - lh * 2.6 }
      lastRect = view
      if (bp) {
        ctx.fillStyle = BP.bg
        ctx.fillRect(x - 6, y - 6, w + 12, h + 12)
        ctx.strokeStyle = BP.grid
        ctx.lineWidth = 1
        const step = 32
        ctx.beginPath()
        for (let gx = x; gx <= x + w; gx += step) {
          ctx.moveTo(gx, y)
          ctx.lineTo(gx, y + h)
        }
        for (let gy = y; gy <= y + h; gy += step) {
          ctx.moveTo(x, gy)
          ctx.lineTo(x + w, gy)
        }
        ctx.stroke()
      }
      const title = (model?.name ?? entry?.name ?? 'MODELO').toUpperCase()
      if (bp) {
        ctx.fillStyle = BP.text
        ctx.font = `${g.fontSize}px VT323, monospace`
        ctx.fillText(`PLANO Nº 4K-${(entry?.id ?? 'PROC').toUpperCase()}  ${title}`, x, y)
      } else g.text(title, x, y, 'hi')

      if (!model) {
        const bar = Math.floor(progress / 5)
        g.text(
          `CARGANDO CINTA [${'#'.repeat(bar)}${'.'.repeat(20 - bar)}] ${progress}%`,
          x,
          y + h / 2,
          'fg',
        )
        return
      }
      drawWire(ctx, model, view, {
        yaw,
        pitch: bp ? 0 : pitch,
        explode,
        color: bp ? BP.line : g.pal.fg,
        dim: bp ? BP.dim : g.pal.faint,
        lineWidth: bp ? 1.6 : 2.2,
        ortho: bp,
      })
      // panel lateral: piezas
      const px = x + w * 0.72
      const col = bp ? BP.text : g.pal.fg
      ctx.strokeStyle = bp ? BP.dim : g.pal.dim
      ctx.lineWidth = 2
      ctx.strokeRect(px, view.y, w * 0.28, view.h)
      const small = g.fontSize * 0.78
      ctx.font = `${small}px VT323, monospace`
      ctx.fillStyle = col
      ctx.fillText('PIEZAS', px + 12, view.y + 10)
      model.parts.slice(0, Math.floor(view.h / (small * 1.05)) - 4).forEach((p, i) => {
        ctx.fillStyle = bp ? BP.text : g.pal.dim
        ctx.fillText(
          `${String(i + 1).padStart(2, '0')} ${p.name.toUpperCase()}`.slice(0, 20),
          px + 12,
          view.y + 14 + small * 1.05 * (i + 1.2),
        )
      })
      ctx.fillStyle = col
      const flags = `${bp ? '[B] PLANO' : '[B] WIRE '}  ${hangarState.exploded ? '[E] DESPIECE' : '[E] MONTADO'}`
      ctx.fillText(flags, px + 12, view.y + view.h - small * 1.4)
      if (bp) {
        // cota de altura
        ctx.strokeStyle = BP.line
        ctx.lineWidth = 1
        const cx = view.x + view.w * 0.12
        ctx.beginPath()
        ctx.moveTo(cx, view.y + view.h * 0.08)
        ctx.lineTo(cx, view.y + view.h * 0.92)
        ctx.stroke()
        ctx.fillStyle = BP.text
        ctx.fillText('ESCALA 1:8', cx - 30, view.y + view.h * 0.95)
      }
      if (error) g.text(error, x, y + h - lh * 2.2, 'blink')
      const hint = 'FLECHAS/ARRASTRAR GIRAR · B PLANO · E DESPIECE · R AUTO · ESC'
      if (bp) {
        ctx.fillStyle = BP.text
        ctx.font = `${g.fontSize * 0.8}px VT323, monospace`
        ctx.fillText(hint, x, y + h - lh)
      } else g.text(hint, x, y + h - lh, 'dim', g.fontSize * 0.8)
      if (!named() && hangarState.exploded)
        g.text(
          'ESTE MODELO NO TIENE PIEZAS CON NOMBRE',
          x,
          y + h - lh * 2.2,
          'dim',
          g.fontSize * 0.8,
        )
    },
  }
}
