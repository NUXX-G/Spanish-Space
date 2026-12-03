import { missions } from '../../lib/content'
import { pad } from '../text'
import type { Command } from '../types'

const misiones: Command = {
  name: 'MISIONES',
  aliases: ['MISSIONS'],
  summary: 'Lista de misiones',
  run({ print, term }) {
    if (term.cols < 60) {
      for (const m of missions) {
        print(`${m.id}  [${m.status}]`, m.status === 'FALLIDO' ? 'hi' : 'fg')
        print(`  ${m.name.toUpperCase()}`, 'dim')
      }
      print('')
      print('MISION <ID> PARA VER LA FICHA', 'dim')
      return
    }
    print(`${pad('ID', 16)} ${pad('NOMBRE', 32)} ESTADO`, 'inv')
    for (const m of missions) {
      print(
        `${pad(m.id, 16)} ${pad(m.name.toUpperCase(), 32)} ${m.status}`,
        m.status === 'FALLIDO' ? 'hi' : 'fg',
      )
    }
    print('')
    print('MISION <ID> PARA VER LA FICHA. EJ: MISION COHETE-V1', 'dim')
  },
}
export default misiones
