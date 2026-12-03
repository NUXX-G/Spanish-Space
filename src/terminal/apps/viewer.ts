import { archive, categoryLabel, type ArchiveItem } from '../../lib/archive'
import type { App, Gfx } from '../types'

/**
 * Visor del archivo en el CRT: imágenes y vídeos pasados a fósforo monocromo,
 * audio con su osciloscopio. O abre el original en una pestaña nueva.
 */
export function viewerApp(start: ArchiveItem): App {
  // se navega con ← → entre lo que se puede ver en pantalla de la misma categoría
  const list = archive.filter(
    (a) =>
      a.category === start.category &&
      (a.kind === 'imagen' || a.kind === 'video' || a.kind === 'audio'),
  )
  let idx = Math.max(
    0,
    list.findIndex((a) => a.n === start.n),
  )
  let img: HTMLImageElement | null = null
  let media: HTMLVideoElement | HTMLAudioElement | null = null
  let analyser: AnalyserNode | null = null
  let actx: AudioContext | null = null
  let wave: Uint8Array<ArrayBuffer> | null = null
  let failed = false
  let loadT = 0
  const off = document.createElement('canvas')
  const octx = off.getContext('2d')!

  const item = () => list[idx] ?? start

  function stop() {
    media?.pause()
    media?.removeAttribute('src')
    media?.load()
    media = null
    analyser = null
    void actx?.close()
    actx = null
    img = null
  }

  function load() {
    stop()
    failed = false
    loadT = 0
    const it = item()
    if (it.kind === 'imagen') {
      img = new Image()
      img.decoding = 'async'
      img.onerror = () => (failed = true)
      img.src = it.url
    } else {
      const el = document.createElement(it.kind === 'video' ? 'video' : 'audio')
      el.src = it.url
      el.loop = true
      if (el instanceof HTMLVideoElement) el.playsInline = true
      el.crossOrigin = 'anonymous'
      el.onerror = () => (failed = true)
      media = el
      if (it.kind === 'audio') {
        try {
          actx = new AudioContext()
          const src = actx.createMediaElementSource(el)
          analyser = actx.createAnalyser()
          analyser.fftSize = 1024
          wave = new Uint8Array(analyser.fftSize)
          src.connect(analyser).connect(actx.destination)
        } catch {
          analyser = null
        }
      }
      void el.play().catch(() => {})
    }
  }
  load()

  /** Dibuja una fuente (imagen o fotograma) teñida del color del fósforo, ajustada al recuadro. */
  function drawPhosphor(
    g: Gfx,
    src: CanvasImageSource,
    sw: number,
    sh: number,
    bx: number,
    by: number,
    bw: number,
    bh: number,
  ) {
    if (!sw || !sh) return
    const s = Math.min(bw / sw, bh / sh)
    const dw = Math.round(sw * s)
    const dh = Math.round(sh * s)
    if (off.width !== dw || off.height !== dh) {
      off.width = dw
      off.height = dh
    }
    octx.globalCompositeOperation = 'source-over'
    octx.filter = 'grayscale(1) contrast(1.15) brightness(1.1)'
    octx.clearRect(0, 0, dw, dh)
    octx.drawImage(src, 0, 0, dw, dh)
    octx.filter = 'none'
    octx.globalCompositeOperation = 'multiply'
    octx.fillStyle = g.pal.fg
    octx.fillRect(0, 0, dw, dh)
    // líneas de barrido
    octx.globalCompositeOperation = 'source-over'
    octx.fillStyle = 'rgba(0,0,0,0.22)'
    for (let yy = 0; yy < dh; yy += 4) octx.fillRect(0, yy, dw, 2)
    g.ctx.drawImage(off, bx + (bw - dw) / 2, by + (bh - dh) / 2)
  }

  const fmt = (t: number) =>
    Number.isFinite(t)
      ? `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`
      : '--:--'

  return {
    name: 'ARCHIVO',
    hint: '← → ANTERIOR/SIGUIENTE · ESPACIO PAUSA · O ORIGINAL · ESC SALIR',
    animated: true,
    update(dt) {
      loadT += dt
    },
    key(k) {
      if (k.key === 'ArrowRight' || k.key === 'ArrowDown') {
        if (list.length > 1) {
          idx = (idx + 1) % list.length
          load()
        }
      } else if (k.key === 'ArrowLeft' || k.key === 'ArrowUp') {
        if (list.length > 1) {
          idx = (idx - 1 + list.length) % list.length
          load()
        }
      } else if (k.key === ' ') {
        if (media) void (media.paused ? media.play() : media.pause())
      } else if (k.key === 'o' || k.key === 'O') {
        window.open(item().url, '_blank', 'noopener')
      } else return false
      return true
    },
    pointer(type, px, py) {
      if (type !== 'down' || !media) return
      void py
      void px
      void (media.paused ? media.play() : media.pause())
    },
    describe: () => {
      const it = item()
      return `${it.kind === 'imagen' ? 'Imagen' : it.kind === 'video' ? 'Vídeo' : 'Audio'}: ${it.title}${it.date ? `, ${it.date}` : ''}. Flechas para cambiar, O abre el original, Escape cierra.`
    },
    dispose: stop,
    render(g: Gfx) {
      const { ctx, x, y, w, h, lh, pal } = g
      const it = item()
      ctx.strokeStyle = pal.dim
      ctx.lineWidth = 2
      const boxH = h - lh * 2.6
      ctx.strokeRect(x, y, w, boxH)
      g.text(
        `${categoryLabel(it.category)} ${String(idx + 1).padStart(2, '0')}/${String(list.length).padStart(2, '0')}`,
        x + 12,
        y + 8,
        'inv',
      )
      const bx = x + 12
      const by = y + lh * 1.4
      const bw = w - 24
      const bh = boxH - lh * 1.4 - 12
      if (failed) {
        g.text('NO SE PUEDE LEER ESTE ARCHIVO · PULSA O PARA ABRIRLO', bx, by + bh / 2, 'hi')
      } else if (img) {
        if (img.complete && img.naturalWidth)
          drawPhosphor(g, img, img.naturalWidth, img.naturalHeight, bx, by, bw, bh)
        else
          g.text(`CARGANDO IMAGEN${'.'.repeat(Math.floor(loadT * 3) % 4)}`, bx, by + bh / 2, 'dim')
      } else if (media instanceof HTMLVideoElement) {
        if (media.readyState >= 2)
          drawPhosphor(g, media, media.videoWidth, media.videoHeight, bx, by, bw, bh)
        else
          g.text(`CARGANDO CINTA${'.'.repeat(Math.floor(loadT * 3) % 4)}`, bx, by + bh / 2, 'dim')
        if (media.paused && media.readyState >= 2) g.text('|| PAUSA', bx + 8, by + 8, 'inv')
      } else if (media) {
        // audio: osciloscopio
        ctx.strokeStyle = pal.fg
        ctx.lineWidth = 3
        ctx.beginPath()
        const mid = by + bh / 2
        if (analyser && wave) {
          analyser.getByteTimeDomainData(wave)
          for (let i = 0; i < wave.length; i++) {
            const xx = bx + (i / (wave.length - 1)) * bw
            const yy = mid + ((wave[i]! - 128) / 128) * bh * 0.4
            if (i) ctx.lineTo(xx, yy)
            else ctx.moveTo(xx, yy)
          }
        } else {
          ctx.moveTo(bx, mid)
          ctx.lineTo(bx + bw, mid)
        }
        ctx.stroke()
        if (media.paused) g.text('|| PAUSA', bx + 8, by + 8, 'inv')
      }
      // ficha
      const fy = y + boxH + lh * 0.4
      g.text(it.title, x, fy, 'hi')
      const meta = [
        it.date,
        it.ext.toUpperCase(),
        media ? `${fmt(media.currentTime)} / ${fmt(media.duration)}` : null,
      ]
        .filter(Boolean)
        .join('  ·  ')
      g.text(meta, x, fy + lh, 'dim')
      // barra de progreso del vídeo o audio
      if (media && Number.isFinite(media.duration) && media.duration > 0) {
        const pw = w * 0.4
        ctx.strokeStyle = pal.dim
        ctx.strokeRect(x + w - pw, fy + lh * 0.25, pw, lh * 0.5)
        ctx.fillStyle = pal.fg
        ctx.fillRect(
          x + w - pw,
          fy + lh * 0.25,
          pw * (media.currentTime / media.duration),
          lh * 0.5,
        )
      }
    },
  }
}
