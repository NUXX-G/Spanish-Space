import { create } from 'zustand'
import type { Flight } from '../lib/schemas'

export type WallMode = 'map' | 'trajectory' | 'camera'
export type LaunchPhase = 'idle' | 'countdown' | 'liftoff' | 'trajectory'
export type Quality = 'high' | 'low'

type State = {
  /** Ordenador con el foco (id de stations.json) o null en la vista general. */
  active: string | null
  hovered: string | null
  sound: boolean
  roomLights: boolean
  coverOpen: boolean
  wallMode: WallMode
  launch: LaunchPhase
  /** Segundos que faltan en la cuenta atrás (10..0). */
  countdown: number
  /** Momento (performance.now) en que empezó la misión, para el MET. */
  metEpoch: number
  /** Vuelo que se está reproduciendo y su tiempo actual. */
  flight: Flight | null
  flightTime: number
  quality: Quality
  reducedMotion: boolean
  /** Contador que cambia con cada tecla pulsada en el ordenador activo. */
  keyPulse: { station: string; code: string; n: number } | null
  setActive: (id: string | null) => void
  setHovered: (id: string | null) => void
  toggleSound: () => void
  setSound: (on: boolean) => void
  toggleLights: () => void
  setCover: (open: boolean) => void
  setWallMode: (m: WallMode) => void
  setFlight: (f: Flight | null) => void
  setFlightTime: (t: number) => void
  setQuality: (q: Quality) => void
  pressKey: (station: string, code: string) => void
  setLaunch: (p: LaunchPhase, countdown?: number) => void
}

export const useMission = create<State>((set) => ({
  active: null,
  hovered: null,
  sound: false,
  roomLights: true,
  coverOpen: false,
  wallMode: 'map',
  launch: 'idle',
  countdown: 10,
  metEpoch: performance.now(),
  flight: null,
  flightTime: 0,
  quality: 'high',
  reducedMotion:
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  keyPulse: null,
  setActive: (active) => set({ active }),
  setHovered: (hovered) => set({ hovered }),
  toggleSound: () => set((s) => ({ sound: !s.sound })),
  setSound: (sound) => set({ sound }),
  toggleLights: () => set((s) => ({ roomLights: !s.roomLights })),
  setCover: (coverOpen) => set({ coverOpen }),
  setWallMode: (wallMode) => set({ wallMode }),
  setFlight: (flight) => set({ flight, flightTime: 0 }),
  setFlightTime: (flightTime) => set({ flightTime }),
  setQuality: (quality) => set({ quality }),
  pressKey: (station, code) =>
    set((s) => ({ keyPulse: { station, code, n: (s.keyPulse?.n ?? 0) + 1 } })),
  setLaunch: (launch, countdown) => set((s) => ({ launch, countdown: countdown ?? s.countdown })),
}))

/** Mission Elapsed Time formateado DDD:HH:MM:SS. */
export function formatMET(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  const p = (n: number, l = 2) => String(n).padStart(l, '0')
  return `${p(d, 3)}:${p(h)}:${p(m)}:${p(ss)}`
}
