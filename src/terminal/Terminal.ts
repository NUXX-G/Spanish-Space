import { PROJECT_NAME } from '../config'
import type { Station } from '../lib/schemas'
import { formatMET, useMission } from '../store/useMission'
import { commandNames, findCommand } from './registry'
import { PALETTES } from './palette'
import { createScreensaver, type Screensaver } from './screensaver'
import type { App, CommandContext, Gfx, KeyInput, Line, Palette, Style } from './types'
import { normalize, wrap } from './text'
import { bootApp } from './apps/boot'

export type OptionItem = { key: string; label: string; command: string }

/** Barra de opciones inferior. Las teclas F ejecutan el mismo comando. */
export const OPTIONS: OptionItem[] = [
  { key: 'F1', label: 'MISIONES', command: 'MISIONES' },
  { key: 'F2', label: 'HANGAR', command: 'HANGAR' },
  { key: 'F3', label: 'TELEMETRÍA', command: 'TELEMETRIA' },
  { key: 'F4', label: 'BITÁCORA', command: 'BITACORA' },
  { key: 'F5', label: 'EQUIPO', command: 'EQUIPO' },
  { key: 'F6', label: 'LAUNCH', command: 'LAUNCH' },
  { key: 'F9', label: 'AYUDA', command: 'HELP' },
  { key: 'F10', label: 'SALIR', command: 'EXIT' },
]

type Pending = { line: Line; cps: number; shown: number }

export type TerminalOptions = {
  station: Station
  /** Muestra la barra de opciones dentro del canvas (en móvil va en HTML). */
  optionBar?: boolean
  onExit?: () => void
  onAnnounce?: (text: string) => void
}

const MAX_LINES = 400

/**
 * Motor de CK-OS: estado de la terminal (texto, entrada, historial, apps) y
 * renderizado a un canvas 2D. No depende de React ni de Three: lo usan igual
 * el monitor 3D (como CanvasTexture) y la versión móvil (canvas a pantalla completa).
 */
export class Terminal {
  readonly station: Station
  pal: Palette
  lines: Line[] = []
  input = ''
  history: string[] = []
  private histIdx = -1
  private queue: Pending[] = []
  private app: App | null = null
  private confirmResolve: ((ok: boolean) => void) | null = null
  private confirmQuestion = ''
  private busy = false
  private scroll = 0
  private ghostFrames = 0
  private dirty = true
  private lastSecond = -1
  private lastBlink = false
  booted = false
  focused = false
  time = 0
  private saver: Screensaver
  private opts: TerminalOptions
  /** Zonas clicables de la barra de opciones, en píxeles del canvas. */
  private hitZones: { x: number; y: number; w: number; h: number; command: string }[] = []
  // métricas
  W = 1280
  H = 960
  fontSize = 34
  cw = 17
  lh = 34
  cols = 70
  rows = 24
  private pad = 30
  private headerH = 50
  private barH = 52

  constructor(opts: TerminalOptions) {
    this.opts = opts
    this.station = opts.station
    this.pal = PALETTES[opts.station.phosphor]
    this.saver = createScreensaver(opts.station.defaultProgram)
  }

  // ───────────────────────── tamaño y métricas ─────────────────────────
  resize(ctx: CanvasRenderingContext2D, W: number, H: number, fontSize: number) {
    this.W = W
    this.H = H
    this.fontSize = fontSize
    ctx.font = `${fontSize}px VT323, monospace`
    this.cw = ctx.measureText('M').width
    this.lh = Math.round(fontSize * 1.02)
    this.pad = Math.round(fontSize * 0.9)
    this.headerH = Math.round(fontSize * 1.45)
    this.barH = this.opts.optionBar === false ? 0 : Math.round(fontSize * 1.5)
    this.cols = Math.max(20, Math.floor((W - this.pad * 2) / this.cw))
    this.rows = Math.max(6, Math.floor(this.contentRect().h / this.lh))
    this.dirty = true
  }

  contentRect() {
    const top = this.headerH + Math.round(this.fontSize * 0.5)
    return {
      x: this.pad,
      y: top,
      w: this.W - this.pad * 2,
      h: this.H - top - this.barH - Math.round(this.fontSize * 0.5),
    }
  }

  // ───────────────────────── salida ─────────────────────────
  print(text = '', style: Style = 'fg', cps = 2400) {
    for (const raw of text.split('\n')) {
      this.queue.push({ line: { text: raw, style }, cps, shown: 0 })
    }
    this.opts.onAnnounce?.(text)
    this.dirty = true
  }

  teletype(text: string, cps = 55, style: Style = 'fg') {
    this.print(text, style, cps)
  }

  clear() {
    this.lines = []
    this.queue = []
    this.scroll = 0
    this.dirty = true
  }

  private flushQueue() {
    for (const p of this.queue) this.pushLine(p.line)
    this.queue = []
    this.dirty = true
  }

  private pushLine(line: Line) {
    this.lines.push(line)
    if (this.lines.length > MAX_LINES) this.lines.splice(0, this.lines.length - MAX_LINES)
  }

  // ───────────────────────── apps ─────────────────────────
  openApp(app: App) {
    this.app?.dispose?.()
    this.app = app
    this.dirty = true
    this.opts.onAnnounce?.(app.describe?.() ?? `Programa ${app.name} abierto. ESC para cerrar.`)
  }

  closeApp() {
    if (!this.app) return
    this.app.dispose?.()
    this.app = null
    this.dirty = true
  }

  get currentApp() {
    return this.app
  }

  // ───────────────────────── foco ─────────────────────────
  focus() {
    this.focused = true
    this.dirty = true
    if (!this.booted) {
      this.booted = true
      this.openApp(
        bootApp(this, () => {
          this.closeApp()
          this.print(`CK-OS 1.0 · ${this.station.placard}`, 'hi')
          this.print(
            'Escribe HELP para ver los comandos. F1–F10 o clic en la barra inferior.',
            'dim',
          )
          this.print('')
          void this.exec(this.station.defaultProgram, false)
        }),
      )
    }
  }

  blur() {
    this.focused = false
    this.dirty = true
  }

  // ───────────────────────── comandos ─────────────────────────
  private context(): CommandContext {
    return {
      term: this,
      station: this.station,
      print: (t, s) => this.print(t, s),
      teletype: (t, c, s) => this.teletype(t, c, s),
      clear: () => this.clear(),
      openApp: (a) => this.openApp(a),
      confirm: (q) =>
        new Promise<boolean>((resolve) => {
          this.confirmQuestion = q
          this.confirmResolve = resolve
          this.dirty = true
        }),
      exit: () => this.opts.onExit?.(),
    }
  }

  async exec(line: string, echo = true) {
    const trimmed = line.trim()
    if (echo) this.pushLine({ text: `${this.promptText()}${trimmed}`, style: 'dim' })
    if (!trimmed) return
    const [rawName, ...args] = trimmed.split(/\s+/)
    const cmd = findCommand(normalize(rawName!))
    if (!cmd) {
      this.print(`?COMANDO DESCONOCIDO: ${rawName!.toUpperCase()}`, 'hi')
      this.print('Escribe HELP para ver la lista.', 'dim')
      return
    }
    this.busy = true
    try {
      await cmd.run(this.context(), args)
    } catch (e) {
      console.error(`[CK-OS] Error en ${cmd.name}:`, e)
      this.print(`ERROR DE SISTEMA EN ${cmd.name}. Revisa la consola del navegador.`, 'blink')
    } finally {
      this.busy = false
      this.dirty = true
    }
  }

  runOption(command: string) {
    if (command === 'EXIT') {
      this.opts.onExit?.()
      return
    }
    this.closeApp()
    this.flushQueue()
    void this.exec(command)
  }

  private promptText() {
    return `${this.station.id.toUpperCase()}> `
  }

  // ───────────────────────── teclado ─────────────────────────
  /** Devuelve true si la tecla se ha usado (para hacer preventDefault). */
  key(k: KeyInput): boolean {
    this.dirty = true
    const fn = /^F(\d{1,2})$/.exec(k.key)
    if (fn) {
      const opt = OPTIONS.find((o) => o.key === k.key)
      if (opt) this.runOption(opt.command)
      return true
    }
    if (this.app) {
      if (this.app.key?.(k)) return true
      if (k.key === 'Escape') {
        this.closeApp()
        return true
      }
      return true
    }
    if (this.queue.length) {
      // cualquier tecla salta la salida en curso (teletipo)
      this.flushQueue()
      if (k.key.length > 1 && k.key !== 'Enter') return true
    }
    switch (k.key) {
      case 'Escape':
        this.opts.onExit?.()
        return true
      case 'Enter': {
        const line = this.input
        this.input = ''
        this.histIdx = -1
        this.scroll = 0
        if (this.confirmResolve) {
          const r = this.confirmResolve
          this.confirmResolve = null
          this.pushLine({ text: `${this.confirmQuestion} ${line}`, style: 'dim' })
          r(/^(s|si|sí|y|yes)$/i.test(line.trim()))
          return true
        }
        if (line.trim()) {
          this.history.push(line)
          if (this.history.length > 50) this.history.shift()
        }
        void this.exec(line)
        return true
      }
      case 'Backspace':
        this.input = this.input.slice(0, -1)
        return true
      case 'ArrowUp':
        if (!this.history.length) return true
        this.histIdx = this.histIdx < 0 ? this.history.length - 1 : Math.max(0, this.histIdx - 1)
        this.input = this.history[this.histIdx] ?? ''
        return true
      case 'ArrowDown':
        if (this.histIdx < 0) return true
        this.histIdx++
        if (this.histIdx >= this.history.length) {
          this.histIdx = -1
          this.input = ''
        } else this.input = this.history[this.histIdx] ?? ''
        return true
      case 'PageUp':
        this.scroll = Math.min(this.scroll + this.rows - 2, Math.max(0, this.lines.length - 3))
        return true
      case 'PageDown':
        this.scroll = Math.max(0, this.scroll - (this.rows - 2))
        return true
      case 'Tab':
        void this.complete()
        return true
    }
    if (k.ctrl && k.key.toLowerCase() === 'l') {
      this.clear()
      return true
    }
    if (k.key.length === 1 && !k.ctrl && !k.alt) {
      if (this.input.length < this.cols - 12) this.input += k.key.toUpperCase()
      return true
    }
    return false
  }

  /** Para la versión móvil: sustituye la línea de entrada entera. */
  setInput(v: string) {
    this.input = v.toUpperCase().slice(0, this.cols - 12)
    this.dirty = true
  }

  scrollBy(lines: number) {
    this.scroll = Math.min(Math.max(0, this.scroll + lines), Math.max(0, this.lines.length - 3))
    this.dirty = true
  }

  private async complete() {
    const parts = this.input.split(/\s+/)
    if (parts.length <= 1) {
      const pre = normalize(parts[0] ?? '')
      const hits = commandNames().filter((n) => n.startsWith(pre))
      if (hits.length === 1) this.input = `${hits[0]} `
      else if (hits.length > 1) {
        this.pushLine({ text: `${this.promptText()}${this.input}`, style: 'dim' })
        this.print(hits.join('   '), 'dim')
        this.input = commonPrefix(hits)
      }
    } else {
      const cmd = findCommand(normalize(parts[0]!))
      if (!cmd?.complete) return
      const pre = normalize(parts[parts.length - 1] ?? '')
      const cands = (await cmd.complete()).map((c) => c.toUpperCase())
      const hits = cands.filter((c) => normalize(c).startsWith(pre))
      const head = parts.slice(0, -1).join(' ')
      if (hits.length === 1) this.input = `${head} ${hits[0]}`
      else if (hits.length > 1) {
        this.pushLine({ text: `${this.promptText()}${this.input}`, style: 'dim' })
        this.print(hits.join('   '), 'dim')
        this.input = `${head} ${commonPrefix(hits)}`
      }
    }
    this.dirty = true
  }

  // ───────────────────────── ratón / toque ─────────────────────────
  /** Coordenadas en píxeles del canvas. */
  pointer(type: 'down' | 'move' | 'up', x: number, y: number): boolean {
    if (type === 'down') {
      for (const z of this.hitZones) {
        if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
          this.runOption(z.command)
          return true
        }
      }
    }
    if (this.app?.pointer) {
      this.app.pointer(type, x, y)
      this.dirty = true
      return true
    }
    return false
  }

  // ───────────────────────── bucle ─────────────────────────
  update(dt: number) {
    this.time += dt
    if (this.queue.length) {
      let budget = dt
      while (this.queue.length && budget > 0) {
        const p = this.queue[0]!
        const need = p.line.text.length - p.shown
        const can = p.cps * budget
        if (can >= need) {
          budget -= need / p.cps
          this.pushLine(p.line)
          this.queue.shift()
        } else {
          p.shown += can
          budget = 0
        }
      }
      this.dirty = true
    }
    this.app?.update?.(dt)
    const sec = Math.floor(this.time)
    if (sec !== this.lastSecond) {
      this.lastSecond = sec
      this.dirty = true
    }
    const blink = Math.floor(this.time * 2.2) % 2 === 0
    if (blink !== this.lastBlink) {
      this.lastBlink = blink
      if (this.focused) this.dirty = true
    }
  }

  needsRender(): boolean {
    const launch = useMission.getState().launch
    return (
      this.dirty ||
      this.ghostFrames > 0 ||
      (!!this.app?.animated && this.focused) ||
      !this.focused ||
      launch !== 'idle'
    )
  }

  // ───────────────────────── render ─────────────────────────
  render(ctx: CanvasRenderingContext2D) {
    const { W, H, pal } = this
    if (this.dirty) this.ghostFrames = 6
    else this.ghostFrames = Math.max(-1, this.ghostFrames - 1)
    this.dirty = false
    // persistencia del fósforo: no se borra del todo, se funde con el fondo
    ctx.fillStyle = this.ghostFrames === 0 ? pal.bg : pal.ghost
    ctx.fillRect(0, 0, W, H)
    ctx.textBaseline = 'top'

    const g = this.gfx(ctx)
    const st = useMission.getState()
    this.drawHeader(g, st.metEpoch)
    const r = this.contentRect()
    const cg: Gfx = { ...g, ...r }

    if (st.launch !== 'idle') {
      this.drawLaunch(cg, st.launch, st.countdown)
    } else if (!this.focused && !this.app?.animated) {
      this.saver(cg)
    } else if (!this.focused && this.app?.animated) {
      this.app.update?.(0)
      this.app.render(cg)
    } else if (this.app) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(r.x - 4, r.y - 4, r.w + 8, r.h + 8)
      ctx.clip()
      this.app.render(cg)
      ctx.restore()
    } else {
      this.drawShell(cg)
    }
    if (this.barH) this.drawBar(g)
  }

  private gfx(ctx: CanvasRenderingContext2D): Gfx {
    const { pal } = this
    const colorOf = (s: Style) =>
      s === 'dim' ? pal.dim : s === 'hi' ? pal.hi : s === 'inv' ? pal.bg : pal.fg
    const text = (s: string, x: number, y: number, style: Style = 'fg', size = this.fontSize) => {
      ctx.font = `${size}px VT323, monospace`
      if (style === 'blink' && Math.floor(this.time * 2.5) % 2 === 1) return
      if (style === 'inv' || style === 'blink') {
        const w = ctx.measureText(s).width
        ctx.fillStyle = style === 'blink' ? pal.hi : pal.fg
        ctx.fillRect(x - 3, y - 1, w + 6, size * 1.0)
        ctx.fillStyle = pal.bg
      } else ctx.fillStyle = colorOf(style)
      ctx.fillText(s, x, y + size * 0.04)
    }
    return {
      ctx,
      x: 0,
      y: 0,
      w: this.W,
      h: this.H,
      cw: this.cw,
      lh: this.lh,
      fontSize: this.fontSize,
      pal,
      time: this.time,
      text,
    }
  }

  private drawHeader(g: Gfx, metEpoch: number) {
    const { ctx, pal } = g
    const h = this.headerH
    ctx.fillStyle = pal.fg
    ctx.fillRect(this.pad - 8, 10, this.W - this.pad * 2 + 16, h - 14)
    const fs = Math.round(this.fontSize * 0.82)
    const left = `CK-OS 1.0  ${this.station.placard}`
    const met = `MET ${formatMET(performance.now() - metEpoch)}`
    const mid = this.app ? this.app.name : this.focused ? 'LÍNEA' : 'EN ESPERA'
    ctx.font = `${fs}px VT323, monospace`
    ctx.fillStyle = pal.bg
    const y = 10 + (h - 14 - fs) / 2 + 1
    ctx.fillText(left, this.pad, y)
    const mw = ctx.measureText(met).width
    ctx.fillText(met, this.W - this.pad - mw, y)
    const midW = ctx.measureText(mid).width
    const leftW = ctx.measureText(left).width
    const midX = Math.max(this.pad + leftW + 20, (this.W - midW) / 2 + 60)
    if (midX + midW < this.W - this.pad - mw - 20) ctx.fillText(mid, midX, y)
  }

  private drawShell(g: Gfx) {
    const { ctx, x, y, w, h, lh } = g
    const rowsAvail = Math.floor(h / lh)
    // construir filas visuales: líneas + línea en curso + prompt
    const visual: Line[] = []
    const pushWrapped = (l: Line) => {
      for (const t of wrap(l.text, this.cols)) visual.push({ text: t, style: l.style })
    }
    for (const l of this.lines) pushWrapped(l)
    const typing = this.queue[0]
    if (typing)
      pushWrapped({
        text: typing.line.text.slice(0, Math.floor(typing.shown)),
        style: typing.line.style,
      })
    const showPrompt = !this.queue.length && !this.busy
    const blinkOn = Math.floor(this.time * 2.2) % 2 === 0
    if (showPrompt) {
      const pre = this.confirmResolve ? `${this.confirmQuestion} ` : this.promptText()
      pushWrapped({ text: pre + this.input, style: this.confirmResolve ? 'hi' : 'fg' })
    }
    const end = visual.length - this.scroll
    const start = Math.max(0, end - rowsAvail)
    for (let i = start; i < end; i++) {
      const l = visual[i]!
      g.text(l.text, x, y + (i - start) * lh, l.style)
    }
    if (showPrompt && this.scroll === 0 && this.focused && blinkOn) {
      const last = visual[visual.length - 1]!
      const row = end - 1 - start
      ctx.fillStyle = this.pal.hi
      ctx.fillRect(
        x + last.text.length * this.cw + 2,
        y + row * lh + lh * 0.12,
        this.cw * 0.9,
        lh * 0.78,
      )
    }
    if (this.scroll > 0) {
      g.text(
        `+${this.scroll} LÍNEAS ABAJO (AV PÁG)`,
        x + w - 520,
        y + h - lh,
        'inv',
        this.fontSize * 0.7,
      )
    }
  }

  private drawBar(g: Gfx) {
    const { ctx, pal } = g
    const fs = Math.round(this.fontSize * 0.66)
    const y = this.H - this.barH + 4
    const hgt = this.barH - 16
    let x = this.pad - 8
    const gap = 8
    ctx.font = `${fs}px VT323, monospace`
    const widths = OPTIONS.map((o) => ctx.measureText(`${o.key} ${o.label}`).width + 18)
    const total = widths.reduce((a, b) => a + b, 0) + gap * (OPTIONS.length - 1)
    const avail = this.W - this.pad * 2 + 16
    const scale = Math.min(1, avail / total)
    this.hitZones = []
    OPTIONS.forEach((o, i) => {
      const w = widths[i]! * scale
      const ty = y + (hgt - fs) / 2 + 1
      ctx.strokeStyle = pal.dim
      ctx.lineWidth = 2
      ctx.strokeRect(x, y, w, hgt)
      const kw = ctx.measureText(o.key).width + 10
      ctx.fillStyle = pal.fg
      ctx.fillRect(x, y, kw, hgt)
      ctx.fillStyle = pal.bg
      ctx.fillText(o.key, x + 5, ty)
      ctx.fillStyle = o.command === 'LAUNCH' ? pal.hi : pal.fg
      ctx.fillText(o.label, x + kw + 5, ty, w - kw - 8)
      this.hitZones.push({ x, y, w, h: hgt, command: o.command })
      x += w + gap * scale
    })
  }

  private drawLaunch(g: Gfx, phase: string, countdown: number) {
    const { ctx, x, y, w, h, pal } = g
    const big = Math.min(h * 0.55, w * 0.3)
    const label =
      phase === 'countdown'
        ? `T-${String(countdown).padStart(2, '0')}`
        : phase === 'liftoff'
          ? 'DESPEGUE'
          : 'SEGUIMIENTO'
    ctx.strokeStyle = pal.fg
    ctx.lineWidth = 4
    ctx.strokeRect(x + 6, y + 6, w - 12, h - 12)
    g.text('SECUENCIA DE LANZAMIENTO', x + 30, y + 26, 'inv')
    g.text(PROJECT_NAME, x + w - 30 - PROJECT_NAME.length * this.cw, y + 26, 'hi')
    const size = phase === 'countdown' ? big : big * 0.45
    ctx.font = `${size}px VT323, monospace`
    const tw = ctx.measureText(label).width
    ctx.fillStyle = pal.hi
    ctx.shadowColor = pal.glow
    ctx.shadowBlur = 24
    ctx.fillText(label, x + (w - tw) / 2, y + (h - size) / 2)
    ctx.shadowBlur = 0
    const sub =
      phase === 'countdown'
        ? countdown > 3
          ? 'TODOS LOS PUESTOS: CONFIRMEN ESTADO'
          : 'IGNICIÓN'
        : phase === 'liftoff'
          ? 'LA TORRE QUEDA LIBRE'
          : 'TRAYECTORIA NOMINAL'
    g.text(sub, x + (w - sub.length * this.cw) / 2, y + h - this.lh * 2.4, 'blink')
  }
}

function commonPrefix(list: string[]): string {
  if (!list.length) return ''
  let p = list[0]!
  for (const s of list) while (!s.startsWith(p)) p = p.slice(0, -1)
  return p
}
