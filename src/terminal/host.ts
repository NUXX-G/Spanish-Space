import type { Station } from '../lib/schemas'
import { Terminal, type TerminalOptions } from './Terminal'

/**
 * Las terminales viven fuera de React para conservar su estado (historial, app abierta)
 * aunque la escena se vuelva a montar. Una por ordenador.
 */
const terminals = new Map<string, Terminal>()
type Hooks = Pick<TerminalOptions, 'onExit' | 'onAnnounce'>
const hooks: Hooks = {}

export function setTerminalHooks(h: Hooks) {
  Object.assign(hooks, h)
}

export function getTerminal(station: Station, optionBar = true): Terminal {
  let t = terminals.get(station.id)
  if (!t) {
    t = new Terminal({
      station,
      optionBar,
      onExit: () => hooks.onExit?.(),
      onAnnounce: (s) => hooks.onAnnounce?.(s),
    })
    terminals.set(station.id, t)
  }
  return t
}

export const allTerminals = () => [...terminals.values()]

/** Espera a que las fuentes de las pantallas estén listas antes de medir texto. */
export const fontsReady: Promise<void> =
  typeof document === 'undefined'
    ? Promise.resolve()
    : Promise.all([
        document.fonts.load('34px VT323'),
        document.fonts.load('20px Michroma'),
      ]).then(
        () => undefined,
        () => undefined,
      )
