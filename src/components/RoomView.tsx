import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { sfx } from '../lib/audio'
import { stations } from '../lib/content'
import { toKeyInput } from '../lib/device'
import { useMission } from '../store/useMission'
import { getTerminal, setTerminalHooks } from '../terminal/host'
import { announce } from '../lib/announce'
import { Announcer } from './Announcer'
import { LoadingScreen } from './LoadingScreen'

const Scene = lazy(() => import('../three/Scene'))

/** Vista de la sala 3D: sincroniza la ruta con el ordenador activo y reparte el teclado. */
export default function RoomView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const active = useMission((s) => s.active)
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

  // al salir de un ordenador, el CRT se apaga
  useEffect(() => {
    if (!active) return
    return () => sfx.powerOff()
  }, [active])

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
        if (e.key === 'Enter') sfx.enter()
        else sfx.key()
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

  return (
    <div className="fixed inset-0 select-none">
      <Suspense fallback={null}>
        <Scene onReady={() => window.setTimeout(() => setReady(true), 400)} />
      </Suspense>
      <LoadingScreen sceneReady={ready} />
      <div id="fade" />
      <Announcer />

      {/* navegación por teclado: un botón por ordenador, visibles al recibir foco */}
      {!activeStation && (
        <nav
          aria-label="Ordenadores de la sala"
          className="sr-only-focusable absolute bottom-16 left-1/2 flex -translate-x-1/2 gap-2"
          data-own-keys
        >
          {stations.map((s) => (
            <button
              key={s.id}
              className="plate whitespace-nowrap px-3 py-1 text-xl focus:bg-phosphor focus:text-crt"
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
          Estás operando {activeStation.placard}. Escribe comandos y pulsa Intro. HELP lista los
          comandos. Escape vuelve a la sala.
        </p>
      )}
    </div>
  )
}
