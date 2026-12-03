import { useEffect, useMemo, useRef, useState } from 'react'
import { useGLTF, useProgress } from '@react-three/drei'
import { asset, PROJECT_NAME, PROJECT_TAGLINE } from '../config'
import { loadModels } from '../lib/content'
import { fontsReady } from '../terminal/host'
import { setSoundEnabled, sfx } from '../lib/audio'
import { useMission } from '../store/useMission'

/** Nombre de cada modelo en el registro de arranque. */
const LABELS: [RegExp, string][] = [
  [/room/, 'SALA DE CONTROL'],
  [/console-launch/, 'CONSOLA DE LANZAMIENTO'],
  [/console/, 'CONSOLAS DE PUESTO'],
  [/monitor/, 'TERMINALES CRT'],
  [/keyboard/, 'TECLADOS'],
  [/operator/, 'EQUIPO DE TIERRA'],
  [/rocket/, 'COHETE V1 EN PLATAFORMA'],
]
const labelOf = (url: string) => LABELS.find(([re]) => re.test(url))?.[1] ?? 'MÓDULO'

/** Modelos de la sala: se piden todos al arrancar para que la sala esté completa al entrar. */
let preload: Promise<string[]> | null = null
function preloadModels() {
  preload ??= loadModels().then((list) => {
    const files = [...new Set(list.filter((e) => e.slot).map((e) => asset(`models/${e.file}`)))]
    for (const f of files) useGLTF.preload(f, false, true)
    return files
  })
  return preload
}

type Phase = 'loading' | 'ready' | 'launch' | 'done'
const SEGMENTS = 32

/**
 * Pantalla de carga: secuencia de arranque de CK-OS con el cohete llenándose de
 * combustible y la cuenta atrás. Espera a fuentes, escena y modelos; luego pide
 * entrar y despega.
 */
export function LoadingScreen({ sceneReady = false }: { sceneReady?: boolean }) {
  const { loaded, total, errors, active, item } = useProgress()
  const [files, setFiles] = useState<string[] | null>(null)
  const [fonts, setFonts] = useState(false)
  const [phase, setPhase] = useState<Phase>('loading')
  const [seen, setSeen] = useState<string[]>([])
  const [timedOut, setTimedOut] = useState(false)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useEffect(() => {
    void preloadModels().then(setFiles)
    void fontsReady.then(() => setFonts(true))
    const t = window.setTimeout(() => setTimedOut(true), 30000)
    return () => window.clearTimeout(t)
  }, [])

  // registro de lo que va llegando (un rótulo por tipo de pieza)
  useEffect(() => {
    if (!item || !/\.glb/.test(item)) return
    const l = labelOf(item)
    setSeen((s) => (s.includes(l) ? s : [...s, l]))
  }, [item])

  const need = files?.length ?? 1
  const modelsDone = files !== null && total >= need && loaded + errors.length >= total && !active
  const p =
    (fonts ? 0.1 : 0) +
    (sceneReady ? 0.1 : 0) +
    0.8 * (files === null ? 0 : Math.min(1, (loaded + errors.length) / Math.max(need, total, 1)))
  const progress = modelsDone && fonts && sceneReady ? 1 : Math.min(0.97, p)
  const allReady = (modelsDone && fonts && sceneReady) || timedOut

  // con todo cargado, un momento para compilar sombreadores antes de pedir paso
  useEffect(() => {
    if (!allReady || phase !== 'loading') return
    const t = window.setTimeout(() => setPhase('ready'), 700)
    return () => window.clearTimeout(t)
  }, [allReady, phase])

  const enter = useRef<() => void>(() => {})
  enter.current = () => {
    if (phase !== 'ready') return
    // el clic de entrada desbloquea el audio del navegador: se enciende el sonido
    setSoundEnabled(true)
    useMission.getState().setSound(true)
    sfx.press()
    sfx.rumble(2.4)
    setPhase('launch')
    window.setTimeout(() => setPhase('done'), reduced ? 300 : 1900)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        e.stopPropagation()
        enter.current()
      }
    }
    if (phase === 'ready') window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [phase])

  if (phase === 'done') return null

  const t = Math.max(0, Math.ceil(10 * (1 - progress)))
  const lit = Math.round(progress * SEGMENTS)
  const lines: [string, boolean][] = [
    ['CK-OS 1.0 · SECUENCIA DE ARRANQUE', true],
    ['CALENTANDO TUBOS DE VACÍO', fonts],
    ['SINCRONIZANDO RELOJES DE PARED', fonts],
    ['ENCENDIENDO LA SALA', sceneReady],
    ...seen.map((l) => [`CARGANDO ${l}`, true] as [string, boolean]),
    ['COMPROBANDO ENLACE CON LA PLATAFORMA', allReady],
  ]

  return (
    <div
      className={`loader fixed inset-0 z-40 select-none bg-black font-term text-phosphor ${phase === 'launch' ? 'loader-out' : ''}`}
      role="status"
      aria-live="polite"
      onClick={() => enter.current()}
    >
      <div className="loader-crt absolute inset-0" />
      <div className="relative mx-auto flex h-full max-w-6xl flex-col px-10 py-8">
        <header className="flex items-baseline justify-between border-b border-phosphor-dim pb-2 text-2xl">
          <span>{PROJECT_NAME} · CONTROL DE MISIÓN</span>
          <span className="text-phosphor-dim">{PROJECT_TAGLINE.toUpperCase()}</span>
        </header>

        <div className="grid flex-1 grid-cols-[1fr_auto] items-center gap-16">
          {/* registro de arranque */}
          <ul className="space-y-1 text-2xl leading-tight">
            {lines.map(([text, ok], i) => (
              <li key={i} className="flex gap-3">
                <span className="text-phosphor-dim">{String(i).padStart(2, '0')}</span>
                <span className="flex-1 truncate">
                  {text}
                  <span className="text-phosphor-dim">
                    {' '}
                    {'.'.repeat(Math.max(2, 40 - text.length))}
                  </span>
                </span>
                <span className={ok ? 'text-phosphor' : 'animate-pulse text-amber'}>
                  {ok ? 'GO' : '--'}
                </span>
              </li>
            ))}
          </ul>

          {/* cohete en la plataforma, llenándose de combustible */}
          <Rocket fuel={progress} phase={phase} />
        </div>

        <footer className="space-y-3">
          <div className="flex items-end justify-between">
            <span className="text-2xl text-phosphor-dim">
              COMBUSTIBLE {Math.round(progress * 100)}%
            </span>
            <span className="text-7xl leading-none">
              {phase === 'loading'
                ? `T-${String(t).padStart(2, '0')}`
                : phase === 'ready'
                  ? 'T-00'
                  : 'IGNICIÓN'}
            </span>
          </div>
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: SEGMENTS }, (_, i) => (
              <div
                key={i}
                className={`h-5 flex-1 ${i < lit ? (i > SEGMENTS * 0.85 ? 'bg-amber' : 'bg-phosphor') : 'bg-crt'}`}
              />
            ))}
          </div>
          <p className="h-8 text-center text-3xl">
            {phase === 'ready' && (
              <span className="loader-blink">
                {timedOut && !modelsDone
                  ? 'ALGUNOS SISTEMAS NO RESPONDEN · '
                  : 'TODOS LOS SISTEMAS GO · '}
                PULSA INTRO O HAZ CLIC PARA ENTRAR
              </span>
            )}
          </p>
        </footer>
      </div>
    </div>
  )
}

/** Silueta del Cohete V1 (mismas proporciones que rocketSpec) con nivel de combustible. */
function Rocket({ fuel, phase }: { fuel: number; phase: Phase }) {
  const H = 300
  const level = 40 + (1 - fuel) * 190 // y del nivel dentro del cuerpo (40..230)
  return (
    <svg
      viewBox="0 0 160 360"
      className={`h-[56vh] max-h-[560px] ${phase === 'launch' ? 'loader-liftoff' : ''}`}
      aria-hidden
    >
      <defs>
        <clipPath id="tank">
          <rect x="62" y={level} width="36" height={H} />
        </clipPath>
      </defs>
      {/* torre */}
      <g stroke="#2c9c5a" strokeWidth="1.5" fill="none">
        <path d="M18 330 V40 M38 330 V40" />
        {Array.from({ length: 14 }, (_, i) => (
          <path
            key={i}
            d={`M18 ${330 - i * 20} L38 ${310 - i * 20} M38 ${330 - i * 20} L18 ${310 - i * 20}`}
          />
        ))}
        <path d="M38 120 H62 M38 200 H62" />
      </g>
      <g className="loader-ship">
        {/* combustible */}
        <rect
          x="62"
          y="40"
          width="36"
          height="210"
          fill="#5dfc94"
          opacity="0.35"
          clipPath="url(#tank)"
        />
        {/* ojiva, bahía, cuerpo, aletas, tobera */}
        <g stroke="#5dfc94" strokeWidth="2" fill="none" strokeLinejoin="round">
          <path d="M62 60 C62 25 74 8 80 2 C86 8 98 25 98 60 Z" />
          <rect x="61" y="60" width="38" height="22" />
          <rect x="62" y="82" width="36" height="168" />
          <path d="M62 82 H98 M62 132 H98 M62 182 H98" strokeOpacity="0.5" />
          <path d="M62 190 L34 228 L34 252 L62 248 Z M98 190 L126 228 L126 252 L98 248 Z" />
          <path d="M80 196 V252" />
          <path d="M70 250 L66 268 H94 L90 250" />
        </g>
        <text
          x="80"
          y="170"
          fill="#5dfc94"
          fontSize="11"
          textAnchor="middle"
          transform="rotate(-90 80 170)"
          fontFamily="VT323"
        >
          SPACE Ñ
        </text>
        {/* llama */}
        {phase === 'launch' && (
          <g className="loader-flame">
            <path d="M67 268 Q80 340 93 268 Z" fill="#ffb444" />
            <path d="M72 268 Q80 312 88 268 Z" fill="#fff3d6" />
          </g>
        )}
      </g>
      {/* plataforma */}
      <path d="M8 330 H152 M30 330 V352 M130 330 V352" stroke="#2c9c5a" strokeWidth="2" />
      <path
        d="M64 268 H96 V330 H64 Z"
        stroke="#2c9c5a"
        strokeWidth="1"
        fill="none"
        strokeDasharray="3 3"
      />
    </svg>
  )
}
