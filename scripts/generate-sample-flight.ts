/**
 * Genera un vuelo SIMULADO realista (todavía no hemos lanzado) para el reproductor de telemetría.
 * Uso: npm run gen:flight   (Node 22.6+ ejecuta TypeScript directamente)
 *
 * Perfil: motor de ~1,6 s, ascenso balístico, apogeo, paracaídas
 * y descenso a ~5,5 m/s con deriva por viento.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'public', 'flights')

// PRNG determinista para que el ejemplo sea siempre el mismo
let seed = 1969
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
const noise = (amp: number) => (rand() - 0.5) * 2 * amp

const G = 9.80665
const DT = 0.05 // 20 Hz
const MASS_WET = 1.45 // kg
const MASS_DRY = 1.2
const BURN = 1.6 // s
const THRUST = 118 // N medio
const CD_A_BODY = 0.0042 // Cd·A del cuerpo
const CD_A_CHUTE = 0.42 // Cd·A del paracaídas
const RHO0 = 1.225
const LAT0 = 28.3587
const LON0 = -14.0537
const ALT_SITE = 210 // m sobre el nivel del mar
const WIND = { e: 2.6, n: 1.1 } // m/s

type Sample = {
  t: number
  alt: number
  vel: number
  ax: number
  ay: number
  az: number
  lat: number
  lon: number
  temp: number
  pressure: number
}

const samples: Sample[] = []
let t = 0
let h = 0
let v = 0
let e = 0
let n = 0
let chute = false
let apogeeT = -1
let landed = false
const pitchOff = 0.035 // ligera inclinación de la rampa

while (!landed) {
  const m = t < BURN ? MASS_WET - ((MASS_WET - MASS_DRY) * t) / BURN : MASS_DRY
  const thrust =
    t < BURN ? THRUST * (t < 0.15 ? t / 0.15 : t > BURN - 0.2 ? (BURN - t) / 0.2 : 1) : 0
  const rho = RHO0 * Math.exp(-(h + ALT_SITE) / 8500)
  if (!chute && t > 1 && v < 0 && apogeeT < 0) apogeeT = t
  if (!chute && apogeeT > 0 && t > apogeeT + 1.2) chute = true
  const cda = chute ? CD_A_CHUTE : CD_A_BODY
  const drag = 0.5 * rho * v * Math.abs(v) * cda
  const a = (thrust - drag) / m - G
  const onRail = t < 0.3 && thrust < m * G
  v = onRail ? 0 : v + a * DT
  h = Math.max(0, h + v * DT)
  // deriva horizontal: inclinación durante el ascenso, viento con paracaídas
  const drift = chute ? 1 : 0.25
  e += (WIND.e * drift + (v > 0 ? v * pitchOff : 0)) * DT
  n += WIND.n * drift * DT
  // aceleración medida por la IMU (eje z = eje del cohete), en m/s²
  const measured = h <= 0 && t > 2 ? G : (thrust - drag) / m + (chute ? 0 : 0)
  const shock = chute && t < apogeeT + 1.5 ? 28 * Math.exp(-(t - apogeeT - 1.2) * 12) : 0
  const altMsl = h + ALT_SITE
  const temp = 22.5 - 0.0065 * h + noise(0.08)
  const pressure = 1013.25 * Math.pow(1 - 2.25577e-5 * altMsl, 5.25588) + noise(0.04)
  samples.push({
    t: +t.toFixed(2),
    alt: +(h + noise(0.25)).toFixed(2),
    vel: +v.toFixed(2),
    ax: +(noise(0.3) + (chute ? Math.sin(t * 1.7) * 1.2 : 0)).toFixed(3),
    ay: +(noise(0.3) + (chute ? Math.cos(t * 1.3) * 1.0 : 0)).toFixed(3),
    az: +(measured + shock + noise(0.4)).toFixed(3),
    lat: +(LAT0 + n / 111_320).toFixed(7),
    lon: +(LON0 + e / (111_320 * Math.cos((LAT0 * Math.PI) / 180))).toFixed(7),
    temp: +temp.toFixed(2),
    pressure: +pressure.toFixed(2),
  })
  t += DT
  if (t > 3 && h <= 0) {
    // un par de segundos en el suelo y fin
    for (let i = 0; i < 40; i++) {
      const last = samples[samples.length - 1]!
      samples.push({
        ...last,
        t: +(t + i * DT).toFixed(2),
        vel: 0,
        alt: +noise(0.2).toFixed(2),
        az: +(G + noise(0.1)).toFixed(3),
      })
    }
    landed = true
  }
}

const apogee = samples.reduce((m, s) => (s.alt > m.alt ? s : m))
const flight = {
  id: 'vuelo-simulado-01',
  name: 'Vuelo simulado 01',
  date: '2026-11-29',
  missionId: 'cohete-v1',
  site: { lat: LAT0, lon: LON0, alt: ALT_SITE, name: 'Fuerteventura (simulado)' },
  units: { t: 's', alt: 'm', vel: 'm/s', a: 'm/s²', temp: '°C', pressure: 'hPa' },
  events: [
    { t: 0.3, label: 'DESPEGUE' },
    { t: BURN, label: 'FIN DE COMBUSTIÓN' },
    { t: +apogee.t.toFixed(2), label: 'APOGEO' },
    { t: +(apogeeT + 1.2).toFixed(2), label: 'PARACAÍDAS' },
    { t: +samples[samples.length - 41]!.t.toFixed(2), label: 'ATERRIZAJE' },
  ],
  samples,
}

mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'vuelo-simulado-01.json'), JSON.stringify(flight))
console.log(
  `vuelo-simulado-01.json: ${samples.length} muestras, apogeo ${apogee.alt.toFixed(1)} m a T+${apogee.t.toFixed(1)} s, duración ${t.toFixed(1)} s`,
)
