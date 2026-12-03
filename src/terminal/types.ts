import type { Station } from '../lib/schemas'
import type { Terminal } from './Terminal'

/** Estilos de texto. El monitor es monocromo: los estilos cambian intensidad, no color. */
export type Style = 'fg' | 'dim' | 'hi' | 'inv' | 'blink'
export type Line = { text: string; style: Style }

export type Palette = {
  name: 'green' | 'amber'
  bg: string
  /** Fondo con alfa para la persistencia del fósforo (ghosting). */
  ghost: string
  fg: string
  dim: string
  faint: string
  hi: string
  glow: string
}

export type KeyInput = { key: string; code: string; ctrl: boolean; shift: boolean; alt: boolean }

/** Contexto de dibujo que reciben las apps a pantalla completa. */
export type Gfx = {
  ctx: CanvasRenderingContext2D
  x: number
  y: number
  w: number
  h: number
  /** Ancho de carácter y alto de línea de la fuente de la terminal. */
  cw: number
  lh: number
  fontSize: number
  pal: Palette
  /** Tiempo en segundos desde que arrancó la terminal. */
  time: number
  text: (s: string, x: number, y: number, style?: Style, size?: number) => void
}

/** Programa que toma la pantalla (HANGAR, TELEMETRÍA, arranque...). */
export interface App {
  name: string
  /** Pista de teclas que se muestra en la cabecera de la app. */
  hint?: string
  /** true si necesita redibujarse en cada fotograma (animación). */
  animated?: boolean
  update?(dt: number): void
  render(g: Gfx): void
  /** Devuelve true si la app consumió la tecla. ESC cierra la app si no la consume. */
  key?(k: KeyInput): boolean
  pointer?(type: 'down' | 'move' | 'up', x: number, y: number): void
  /** Texto accesible que resume lo que muestra. */
  describe?(): string
  dispose?(): void
}

export type CommandContext = {
  term: Terminal
  station: Station
  print: (text?: string, style?: Style) => void
  /** Imprime carácter a carácter (teletipo). Saltable con cualquier tecla. */
  teletype: (text: string, cps?: number, style?: Style) => void
  clear: () => void
  openApp: (app: App) => void
  /** Pregunta S/N; la respuesta llega con la siguiente línea. */
  confirm: (question: string) => Promise<boolean>
  exit: () => void
}

export interface Command {
  /** Nombre en mayúsculas sin tildes, p. ej. "TELEMETRIA". */
  name: string
  aliases?: string[]
  /** Una línea para HELP. */
  summary: string
  usage?: string
  /** Oculto en HELP (huevos de pascua). */
  hidden?: boolean
  /** Candidatos para autocompletar el primer argumento. */
  complete?: () => string[] | Promise<string[]>
  run: (ctx: CommandContext, args: string[]) => void | Promise<void>
}
