/**
 * Sonido sintetizado con Web Audio (sin archivos). Todo pasa por `enabled`,
 * que controla el interruptor físico de la consola (apagado por defecto).
 */
let ctx: AudioContext | null = null
let master: GainNode | null = null
let hum: { stop: () => void } | null = null
let chatterTimer: number | null = null
let enabled = false

function ac(): AudioContext | null {
  if (!enabled) return null
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.6
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function noiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return buf
}

function burst(
  freq: number,
  q: number,
  dur: number,
  gain: number,
  type: BiquadFilterType = 'bandpass',
) {
  const c = ac()
  if (!c || !master) return
  const src = c.createBufferSource()
  src.buffer = noiseBuffer(c, dur)
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(gain, c.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur)
  src.connect(f).connect(g).connect(master)
  src.start()
}

function tone(
  freq: number,
  dur: number,
  gain: number,
  type: OscillatorType = 'sine',
  to?: number,
  delay = 0,
) {
  const c = ac()
  if (!c || !master) return
  const t0 = c.currentTime + delay
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, t0)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(master)
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}

let lastTick = 0

/** Clips de voz de la cuenta atrás: 10 … 1, ignicion, despegue. */
export const VOICE_CLIPS = [
  '10',
  '9',
  '8',
  '7',
  '6',
  '5',
  '4',
  '3',
  '2',
  '1',
  'ignicion',
  'despegue',
]
const voices = new Map<string, AudioBuffer>()
const RADIO_CURVE = (() => {
  const n = 1024
  const k = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1
    k[i] = Math.tanh(x * 2.2) / Math.tanh(2.2)
  }
  return k
})()

/**
 * Carga y decodifica las grabaciones de la cuenta atrás (si existen). Se llama en la
 * pantalla de carga, así en el lanzamiento ya están en memoria y no hay retraso.
 */
export async function preloadVoices(base: string) {
  const decoder = new OfflineAudioContext(1, 1, 44100)
  await Promise.all(
    VOICE_CLIPS.map(async (clip) => {
      try {
        const res = await fetch(`${base}${clip}.mp3`)
        if (!res.ok || !(res.headers.get('content-type') ?? '').includes('audio')) return
        voices.set(clip, await decoder.decodeAudioData(await res.arrayBuffer()))
      } catch {
        // sin grabación: la cuenta atrás va solo con pitidos
      }
    }),
  )
}

export const sfx = {
  /** Pasar el ratón por encima de un ordenador: clic suave de relé. */
  hover() {
    burst(3200, 6, 0.025, 0.18)
  },
  /** Encendido del CRT: golpe de alta tensión y silbido que sube. */
  powerOn() {
    burst(70, 1, 0.25, 0.9, 'lowpass')
    burst(1800, 3, 0.05, 0.4)
    tone(4000, 0.5, 0.03, 'sine', 15000, 0.05)
  },
  /** Apagado del CRT: chasquido y silbido que baja. */
  powerOff() {
    burst(1200, 2, 0.05, 0.4)
    tone(15000, 0.35, 0.025, 'sine', 3000)
  },
  /** Intro: tecla más pesada. */
  enter() {
    burst(1600, 1, 0.06, 0.6)
    burst(120, 0.8, 0.05, 0.5, 'lowpass')
  },
  /** Carácter del teletipo (limitado a ~30 por segundo). */
  tick() {
    const c = ac()
    if (!c || c.currentTime - lastTick < 0.033) return
    lastTick = c.currentTime
    burst(4200 + Math.random() * 1500, 3, 0.012, 0.08)
  },
  /** Comando desconocido. */
  error() {
    tone(220, 0.12, 0.12, 'square')
    tone(165, 0.2, 0.12, 'square', undefined, 0.13)
  },
  /** Pitido de confirmación. */
  ok() {
    tone(1320, 0.07, 0.07, 'square')
  },
  /** Botón grande de la consola: golpe mecánico. */
  press() {
    burst(500, 1, 0.12, 0.9, 'lowpass')
    burst(2200, 2, 0.04, 0.5)
  },
  /** Alarma de lanzamiento: dos tonos alternos. */
  klaxon(times = 3) {
    for (let i = 0; i < times; i++) {
      tone(660, 0.3, 0.07, 'sawtooth', undefined, i * 0.7)
      tone(520, 0.3, 0.07, 'sawtooth', undefined, i * 0.7 + 0.33)
    }
  },
  /** Pantalla de carga: pitido de cada sistema que da GO. */
  blip() {
    tone(1760, 0.05, 0.05, 'square')
  },
  key() {
    burst(2400 + Math.random() * 900, 1.2, 0.045, 0.5)
    burst(180, 0.8, 0.03, 0.35, 'lowpass')
  },
  toggle() {
    burst(1500, 2, 0.06, 0.7)
    burst(90, 1, 0.05, 0.5, 'lowpass')
  },
  beep(freq = 880, dur = 0.18) {
    const c = ac()
    if (!c || !master) return
    const o = c.createOscillator()
    o.type = 'square'
    o.frequency.value = freq
    const g = c.createGain()
    g.gain.setValueAtTime(0.08, c.currentTime)
    g.gain.setValueAtTime(0.08, c.currentTime + dur - 0.02)
    g.gain.linearRampToValueAtTime(0, c.currentTime + dur)
    o.connect(g).connect(master)
    o.start()
    o.stop(c.currentTime + dur)
  },
  rumble(seconds = 6) {
    const c = ac()
    if (!c || !master) return
    const src = c.createBufferSource()
    src.buffer = noiseBuffer(c, seconds)
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 160
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, c.currentTime)
    g.gain.exponentialRampToValueAtTime(1.2, c.currentTime + 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds)
    src.connect(f).connect(g).connect(master)
    src.start()
  },
  /**
   * Voz grabada (public/audio/cuenta-atras/<clip>.mp3), con filtro de radio.
   * Se reproduce con Web Audio, ya decodificada: suena en el instante exacto.
   * Si no hay grabación, no suena nada (no se usa voz sintética).
   */
  voice(clip: string) {
    const c = ac()
    const buf = voices.get(clip)
    if (!c || !master || !buf) return false
    const src = c.createBufferSource()
    src.buffer = buf
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 320
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 3400
    const drive = c.createWaveShaper()
    drive.curve = RADIO_CURVE
    const g = c.createGain()
    g.gain.value = 1.4
    src.connect(hp).connect(lp).connect(drive).connect(g).connect(master)
    src.start()
    burst(3000, 1, 0.06, 0.05) // squelch de radio
    return true
  },
}

function startAmbience() {
  const c = ac()
  if (!c || !master || hum) return
  // zumbido de red + silbido de CRT muy bajo
  const g = c.createGain()
  g.gain.value = 0.05
  g.connect(master)
  const oscs = [60, 120, 180].map((f, i) => {
    const o = c.createOscillator()
    o.frequency.value = f
    const og = c.createGain()
    og.gain.value = [0.6, 0.3, 0.12][i]!
    o.connect(og).connect(g)
    o.start()
    return o
  })
  const whine = c.createOscillator()
  whine.frequency.value = 15625
  const wg = c.createGain()
  wg.gain.value = 0.004
  whine.connect(wg).connect(master)
  whine.start()
  hum = {
    stop: () => {
      oscs.forEach((o) => o.stop())
      whine.stop()
    },
  }
  // chatter de radio: ráfagas de ruido filtrado como voces lejanas
  const chatter = () => {
    const n = 3 + Math.floor(Math.random() * 6)
    for (let i = 0; i < n; i++)
      window.setTimeout(
        () => burst(900 + Math.random() * 900, 4, 0.12 + Math.random() * 0.2, 0.05),
        i * 140,
      )
    burst(3000, 1, 0.08, 0.04) // squelch
    chatterTimer = window.setTimeout(chatter, 5000 + Math.random() * 9000)
  }
  chatterTimer = window.setTimeout(chatter, 2500)
}

export function setSoundEnabled(on: boolean) {
  enabled = on
  if (on) startAmbience()
  else {
    hum?.stop()
    hum = null
    if (chatterTimer) window.clearTimeout(chatterTimer)
    chatterTimer = null
  }
}
