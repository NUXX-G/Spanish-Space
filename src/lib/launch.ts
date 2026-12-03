import { useMission, type WallMode } from '../store/useMission'
import { sfx } from './audio'

let timers: number[] = []

const WORDS = [
  'cero',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
]

/** Lanza la secuencia completa. Devuelve false si ya había una en curso. */
export function startLaunch(): boolean {
  const s = useMission.getState()
  if (s.launch !== 'idle') return false
  const prevWall: WallMode = s.wallMode
  timers.forEach((t) => window.clearTimeout(t))
  timers = []
  const at = (sec: number, fn: () => void) => timers.push(window.setTimeout(fn, sec * 1000))
  sfx.klaxon(2)

  for (let i = 10; i >= 0; i--) {
    at(10 - i, () => {
      useMission.getState().setLaunch('countdown', i)
      sfx.beep(i === 0 ? 1320 : 880, i === 0 ? 0.6 : 0.16)
      sfx.say(i === 0 ? 'ignición' : WORDS[i]!)
    })
  }
  at(10.6, () => {
    useMission.getState().setLaunch('liftoff')
    useMission.getState().setWallMode('camera')
    sfx.rumble(7)
    sfx.say('despegue')
  })
  at(18, () => {
    useMission.getState().setLaunch('trajectory')
    useMission.getState().setWallMode('trajectory')
  })
  at(25, () => {
    const st = useMission.getState()
    st.setLaunch('idle', 10)
    st.setWallMode(prevWall)
    st.setCover(false)
  })
  return true
}
