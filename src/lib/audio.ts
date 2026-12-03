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

export const sfx = {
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
  say(text: string) {
    if (!enabled || !('speechSynthesis' in window)) return
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'es-ES'
    u.rate = 1.05
    u.pitch = 0.8
    window.speechSynthesis.speak(u)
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
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }
}
