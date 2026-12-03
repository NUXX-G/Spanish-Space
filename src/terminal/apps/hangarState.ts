import type { ModelEntry } from '../../lib/schemas'

/** Preferencias del Hangar que sobreviven entre aperturas (BLUEPRINT / EXPLODE). */
export const hangarState: { blueprint: boolean; exploded: boolean; last: ModelEntry | null } = {
  blueprint: false,
  exploded: false,
  last: null,
}
