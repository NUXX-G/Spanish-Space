import { hangarState } from '../apps/hangarState'
import type { Command } from '../types'

const explode: Command = {
  name: 'EXPLODE',
  aliases: ['DESPIECE'],
  summary: 'Hangar con vista explotada por piezas',
  async run({ openApp }) {
    hangarState.exploded = true
    const { hangarApp } = await import('../apps/hangar')
    openApp(hangarApp(hangarState.last))
  },
}
export default explode
