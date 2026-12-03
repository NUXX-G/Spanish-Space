import { missions } from '../../lib/content'
import { pad } from '../text'
import type { Command } from '../types'

const misiones: Command = {
  name: 'MISIONES',
  aliases: ['MISSIONS'],
  summary: 'Lista de misiones',
  run({ print }) {
    print(`${pad('ID', 18)} ${pad('NOMBRE', 30)} ESTADO`, 'inv')
    for (const m of missions) {
      print(`${pad(m.id, 18)} ${pad(m.name.toUpperCase(), 30)} ${m.status}`, m.status === 'FALLIDO' ? 'hi' : 'fg')
    }
    print('')
    print('MISION <ID> PARA VER LA FICHA. EJ: MISION COHETE-V1', 'dim')
  },
}
export default misiones
