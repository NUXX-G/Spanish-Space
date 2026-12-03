import { hangarState } from '../apps/hangarState'
import type { Command } from '../types'

const blueprint: Command = {
  name: 'BLUEPRINT',
  aliases: ['PLANO'],
  summary: 'Hangar en modo plano técnico',
  async run({ openApp }) {
    hangarState.blueprint = true
    const { hangarApp } = await import('../apps/hangar')
    openApp(hangarApp(hangarState.last))
  },
}
export default blueprint
