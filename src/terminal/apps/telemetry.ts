import type { Flight, Sample } from '../../lib/schemas'
import { useMission } from '../../store/useMission'
import type { App, Gfx, KeyInput } from '../types'

const SPEEDS = [0.5, 1, 2, 4, 8]

export type FlightTrack = {
  t: Float32Array
  alt: Float32Array
  vel: Float32Array
  acc: Float32Array
  range: Float32Array
  duration: number
  t0: number
  maxAlt: number
  maxVel: number
  minVel: number
  maxAcc: number
  minAcc: number
  maxRange: number
}

/** Prepara un vuelo para dibujarlo rápido (también lo usa la pantalla de pared). */
export function trackOf(f: Flight): FlightTrack {
  const s = f.samples
  const n = s.length
  const t = new Float32Array(n)
  const alt = new Float32Array(n)
  const vel = new Float32Array(n)
  const acc = new Float32Array(n)
  const range = new Float32Array(n)
  const lat0 = s[0]!.lat
  const lon0 = s[0]!.lon
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180)
  for (let i = 0; i < n; i++) {
    const p = s[i]!
    t[i] = p.t - s[0]!.t
    alt[i] = p.alt
    vel[i] = p.vel
    acc[i] = p.az
    range[i] = Math.hypot((p.lon - lon0) * kx, (p.lat - lat0) * 111_320)
  }
  const max = (a: Float32Array) => a.reduce((m, v) => Math.max(m, v), -Infinity)
  const min = (a: Float32Array) => a.reduce((m, v) => Math.min(m, v), Infinity)
  return {
    t,
    alt,
    vel,
    acc,
    range,
    duration: t[n - 1]!,
    t0: s[0]!.t,
    maxAlt: Math.max(1, max(alt)),
    maxVel: max(vel),
    minVel: min(vel),
    maxAcc: max(acc),
    minAcc: min(acc),
    maxRange: Math.max(1, max(range)),
  }
}

export function indexAt(tr: FlightTrack, time: number): number {
  let lo = 0
  let hi = tr.t.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (tr.t[mid]! <= time) lo = mid
    else hi = mid - 1
  }
  return lo
}

type Rect = { x: number; y: number; w: number; h: number }

function chart(
  g: Gfx,
  r: Rect,
  tr: FlightTrack,
  data: Float32Array,
  lo: number,
  hi: number,
  idx: number,
  label: string,
  unit: string,
) {
  const { ctx, pal } = g
  ctx.strokeStyle = pal.faint
  ctx.lineWidth = 1
  ctx.strokeRect(r.x, r.y, r.w, r.h)
  ctx.beginPath()
  for (let i = 1; i < 4; i++) {
    ctx.moveTo(r.x, r.y + (r.h * i) / 4)
    ctx.lineTo(r.x + r.w, r.y + (r.h * i) / 4)
  }
  ctx.stroke()
  const X = (t: number) => r.x + (t / tr.duration) * r.w
  const Y = (v: number) => r.y + r.h - ((v - lo) / (hi - lo || 1)) * (r.h - 8) - 4
  const step = Math.max(1, Math.floor(data.length / 500))
  // traza completa tenue
  ctx.strokeStyle = pal.faint
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let i = 0; i < data.length; i += step) {
    if (i === 0) ctx.moveTo(X(tr.t[i]!), Y(data[i]!))
    else ctx.lineTo(X(tr.t[i]!), Y(data[i]!))
  }
  ctx.stroke()
  // parte ya reproducida, brillante
  ctx.strokeStyle = pal.fg
  ctx.lineWidth = 3
  ctx.beginPath()
  for (let i = 0; i <= idx; i += step) {
    if (i === 0) ctx.moveTo(X(tr.t[i]!), Y(data[i]!))
    else ctx.lineTo(X(tr.t[i]!), Y(data[i]!))
  }
  ctx.lineTo(X(tr.t[idx]!), Y(data[idx]!))
  ctx.stroke()
  ctx.fillStyle = pal.hi
  ctx.beginPath()
  ctx.arc(X(tr.t[idx]!), Y(data[idx]!), 6, 0, Math.PI * 2)
  ctx.fill()
  g.text(` ${label} `, r.x + 6, r.y + 6, 'inv', g.fontSize * 0.7)
  g.text(`${data[idx]!.toFixed(1)} ${unit}`, r.x + r.w - g.cw * 11, r.y + 6, 'hi', g.fontSize * 0.8)
}

/** Reproductor de vuelo dentro del monitor, sincronizado con la pantalla de pared. */
export function telemetryApp(flight: Flight, simulated = false): App {
  const tr = trackOf(flight)
  let time = 0
  let playing = true
  let speedIdx = 1
  let syncAcc = 0
  let timeline: Rect = { x: 0, y: 0, w: 1, h: 1 }
  let seeking = false
  const store = useMission.getState()
  store.setFlight(flight)
  if (store.launch === 'idle') store.setWallMode('trajectory')

  const seekTo = (x: number) => {
    time = Math.min(tr.duration, Math.max(0, ((x - timeline.x) / timeline.w) * tr.duration))
    useMission.getState().setFlightTime(time)
  }

  return {
    name: 'TELEMETRÍA',
    animated: true,
    update(dt) {
      if (playing) {
        time += dt * SPEEDS[speedIdx]!
        if (time >= tr.duration) {
          time = tr.duration
          playing = false
        }
      }
      syncAcc += dt
      if (syncAcc > 0.08) {
        syncAcc = 0
        useMission.getState().setFlightTime(time)
      }
    },
    key(k: KeyInput) {
      switch (k.key) {
        case ' ':
        case 'p':
        case 'P':
          if (time >= tr.duration) time = 0
          playing = !playing
          return true
        case 'ArrowRight':
          time = Math.min(tr.duration, time + 2)
          return true
        case 'ArrowLeft':
          time = Math.max(0, time - 2)
          return true
        case '+':
        case '=':
        case 'ArrowUp':
          speedIdx = Math.min(SPEEDS.length - 1, speedIdx + 1)
          return true
        case '-':
        case 'ArrowDown':
          speedIdx = Math.max(0, speedIdx - 1)
          return true
        case 'Home':
        case 'r':
        case 'R':
          time = 0
          playing = true
          return true
      }
      return false
    },
    pointer(type, x, y) {
      const inTl =
        x >= timeline.x &&
        x <= timeline.x + timeline.w &&
        y >= timeline.y - 20 &&
        y <= timeline.y + timeline.h + 20
      if (type === 'down' && inTl) {
        seeking = true
        seekTo(x)
      } else if (type === 'move' && seeking) seekTo(x)
      else if (type === 'up') seeking = false
    },
    describe: () =>
      `Telemetría del ${flight.name}: apogeo ${tr.maxAlt.toFixed(0)} metros, duración ${tr.duration.toFixed(0)} segundos. Espacio reproduce o pausa, flechas izquierda y derecha buscan, más y menos cambian la velocidad.`,
    render(g: Gfx) {
      const { ctx, x, y, w, h, lh, pal } = g
      const idx = indexAt(tr, time)
      const s: Sample = flight.samples[idx]!
      g.text(flight.name.toUpperCase(), x, y, 'hi')
      if (simulated) g.text(' SIMULACIÓN ', x + (flight.name.length + 2) * g.cw, y, 'blink')
      const st = `${playing ? '> REPRODUCIENDO' : '|| PAUSA'}  x${SPEEDS[speedIdx]}`
      g.text(st, x + w - st.length * g.cw, y, playing ? 'inv' : 'fg')

      // columna de lecturas
      const colW = w * 0.3
      const top = y + lh * 1.5
      const reads: [string, string][] = [
        ['T+', `${(s.t - tr.t0).toFixed(2)} s`],
        ['ALTITUD', `${s.alt.toFixed(1)} m`],
        ['VELOCIDAD', `${s.vel.toFixed(1)} m/s`],
        ['ACEL. Z', `${(s.az / 9.80665).toFixed(2)} g`],
        ['TEMP.', `${s.temp.toFixed(1)} °C`],
        ['PRESIÓN', `${s.pressure.toFixed(1)} hPa`],
      ]
      reads.forEach(([k, v], i) => {
        const ry = top + i * lh * 1.55
        g.text(k, x, ry, 'dim', g.fontSize * 0.72)
        g.text(v, x, ry + g.fontSize * 0.58, i < 2 ? 'hi' : 'fg', g.fontSize * 1.05)
      })
      // mini trayectoria: alcance vs altitud
      const tj: Rect = { x, y: top + reads.length * lh * 1.55 + 6, w: colW - 24, h: 0 }
      tj.h = Math.max(60, y + h - lh * 3.6 - tj.y)
      ctx.strokeStyle = pal.faint
      ctx.lineWidth = 1
      ctx.strokeRect(tj.x, tj.y, tj.w, tj.h)
      ctx.strokeStyle = pal.fg
      ctx.lineWidth = 2.5
      ctx.beginPath()
      const step = Math.max(1, Math.floor(tr.t.length / 300))
      for (let i = 0; i <= idx; i += step) {
        const px = tj.x + 8 + (tr.range[i]! / tr.maxRange) * (tj.w - 16)
        const py = tj.y + tj.h - 8 - (tr.alt[i]! / tr.maxAlt) * (tj.h - 16)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      g.text(' TRAYECTORIA ', tj.x + 4, tj.y + 4, 'inv', g.fontSize * 0.62)

      // gráficas
      const cx = x + colW
      const cw = w - colW
      const ch = (h - lh * 4.4) / 3
      chart(
        g,
        { x: cx, y: top, w: cw, h: ch - 8 },
        tr,
        tr.alt,
        0,
        tr.maxAlt * 1.05,
        idx,
        'ALTITUD',
        'm',
      )
      chart(
        g,
        { x: cx, y: top + ch, w: cw, h: ch - 8 },
        tr,
        tr.vel,
        tr.minVel * 1.1,
        tr.maxVel * 1.1,
        idx,
        'VELOCIDAD',
        'm/s',
      )
      chart(
        g,
        { x: cx, y: top + ch * 2, w: cw, h: ch - 8 },
        tr,
        tr.acc,
        Math.min(0, tr.minAcc),
        tr.maxAcc * 1.05,
        idx,
        'ACEL. Z',
        'm/s²',
      )

      // línea de tiempo con eventos
      timeline = { x, y: y + h - lh * 2.1, w, h: 10 }
      ctx.fillStyle = pal.faint
      ctx.fillRect(timeline.x, timeline.y, timeline.w, timeline.h)
      ctx.fillStyle = pal.fg
      ctx.fillRect(timeline.x, timeline.y, (time / tr.duration) * timeline.w, timeline.h)
      ctx.font = `${g.fontSize * 0.6}px VT323, monospace`
      let lastLabelX = -1e9
      for (const ev of flight.events) {
        const ex = timeline.x + ((ev.t - tr.t0) / tr.duration) * timeline.w
        ctx.fillStyle = pal.hi
        ctx.fillRect(ex - 1.5, timeline.y - 8, 3, timeline.h + 16)
        if (ex - lastLabelX > 120) {
          ctx.fillStyle = time >= ev.t - tr.t0 ? pal.hi : pal.dim
          ctx.fillText(ev.label, Math.min(ex + 4, x + w - 110), timeline.y - g.fontSize * 0.68)
          lastLabelX = ex
        }
      }
      g.text(
        'ESPACIO PLAY/PAUSA · FLECHAS BUSCAR · +/- VELOCIDAD · R REINICIAR · ESC',
        x,
        y + h - lh * 0.95,
        'dim',
        g.fontSize * 0.72,
      )
    },
    dispose() {
      useMission.getState().setFlightTime(time)
    },
  }
}
