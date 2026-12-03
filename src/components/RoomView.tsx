import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { PROJECT_NAME, PROJECT_TAGLINE } from '../config'
import { sfx } from '../lib/audio'
import { stations } from '../lib/content'
import { toKeyInput } from '../lib/device'
import { useMission } from '../store/useMission'
import { getTerminal, setTerminalHooks } from '../terminal/host'
import { announce } from '../lib/announce'
import { Announcer } from './Announcer'
import { BootScreen } from './BootScreen'

const Scene = lazy(() => import('../three/Scene'))

/** Vista de la sala 3D: sincroniza la ruta con el ordenador activo y reparte el teclado. */
export default function RoomView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const active = useMission((s) => s.active)
  const hovered = useMission((s) => s.hovered)
  const setActive = useMission((s) => s.setActive)
  const setHovered = useMission((s) => s.setHovered)
  const [ready, setReady] = useState(false)

  // ruta → ordenador activo
  useEffect(() => {
    if (id && !stations.some((s) => s.id === id)) {
      console.error(`[CK-OS] No existe el ordenador "${id}" en stations.json`)
      navigate('/', { replace: true })
      return
    }
    setActive(id ?? null)
    setHovered(null)
  }, [id, navigate, setActive, setHovered])

  useEffect(() => {
    setTerminalHooks({ onExit: () => navigate('/'), onAnnounce: announce })
  }, [navigate])

  // teclado → terminal activa
  useEffect(() => {
    if (!active) return
    const st = stations.find((s) => s.id === active)
    if (!st) return
    const term = getTerminal(st)
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('[data-own-keys]')) return
      const used = term.key(toKeyInput(e))
      if (used) {
        e.preventDefault()
        useMission.getState().pressKey(st.id, e.code)
        sfx.key()
      }
    }
    const onWheel = (e: WheelEvent) => term.scrollBy(e.deltaY > 0 ? -3 : 3)
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
    }
  }, [active])

  const activeStation = stations.find((s) => s.id === active)
  const hoveredStation = stations.find((s) => s.id === hovered)

  return (
    <div className="fixed inset-0 select-none">
      <Suspense fallback={null}>
        <Scene onReady={() => window.setTimeout(() => setReady(true), 400)} />
      </Suspense>
      <BootScreen fading={ready} />
      <div id="fade" />
      <Announcer />

      {/* placa del proyecto */}
      <header className="plate pointer-events-none absolute left-4 top-4 rounded-sm px-4 py-2 sm:left-6 sm:top-6">
        <h1 className="text-base tracking-[0.28em] sm:text-lg">{PROJECT_NAME}</h1>
        <p className="mt-0.5 font-plex text-[11px] tracking-wide text-[#a89c80]">{PROJECT_TAGLINE}</p>
      </header>

      {activeStation ? (
        <button
          className="plate absolute right-4 top-4 rounded-sm px-4 py-2 text-xs tracking-[0.18em] hover:text-amber sm:right-6 sm:top-6"
          onClick={() => navigate('/')}
          data-own-keys
        >
          ESC · Volver a la sala
        </button>
      ) : (
        <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center font-plex text-[13px] text-[#c9bd9d]/80">
          {hoveredStation
            ? `${hoveredStation.placard} — clic para operar`
            : 'Haz clic en un ordenador para operarlo · Tab los recorre · el interruptor AUDIO de la consola central activa el sonido'}
        </p>
      )}

      {/* navegación por teclado: un botón por ordenador, visibles al recibir foco */}
      {!activeStation && (
        <nav aria-label="Ordenadores de la sala" className="sr-only-focusable absolute bottom-14 left-1/2 flex -translate-x-1/2 gap-2" data-own-keys>
          {stations.map((s) => (
            <button
              key={s.id}
              className="plate rounded-sm px-3 py-1.5 text-[11px] tracking-[0.14em]"
              onFocus={() => setHovered(s.id)}
              onBlur={() => setHovered(null)}
              onClick={() => navigate(`/t/${s.id}`)}
              aria-label={`Operar el ordenador ${s.placard}`}
            >
              {s.placard}
            </button>
          ))}
        </nav>
      )}
      {activeStation && (
        <p className="sr-only">
          Estás operando {activeStation.placard}. Escribe comandos y pulsa Intro. HELP lista los comandos. Escape vuelve a la sala.
        </p>
      )}
    </div>
  )
}
