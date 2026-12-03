import { commands } from '../registry'
import { pad } from '../text'
import type { Command } from '../types'

const help: Command = {
  name: 'HELP',
  aliases: ['AYUDA', '?'],
  summary: 'Lista de comandos',
  run({ print, term }) {
    const narrow = term.cols < 60
    print('COMANDOS DISPONIBLES', 'hi')
    for (const c of commands) {
      if (c.hidden) continue
      if (narrow) {
        print(`  ${c.usage ?? c.name}`)
        print(`      ${c.summary}`, 'dim')
      } else print(`  ${pad(c.usage ?? c.name, 22)} ${c.summary}`)
    }
    print('')
    print(
      narrow
        ? 'TAB autocompleta · FLECHAS historial'
        : 'TAB autocompleta · FLECHAS historial · ESC vuelve a la sala',
      'dim',
    )
  },
}
export default help
