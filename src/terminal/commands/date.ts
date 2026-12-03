import { formatMET, useMission } from '../../store/useMission'
import type { Command } from '../types'

const date: Command = {
  name: 'DATE',
  aliases: ['MET', 'FECHA', 'HORA'],
  summary: 'Fecha, hora y tiempo de misión (MET)',
  run({ print }) {
    const now = new Date()
    const f = now.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
    print(`FECHA  ${f.toUpperCase()}`)
    print(`HORA   ${now.toLocaleTimeString('es-ES')}  (UTC ${now.toISOString().slice(11, 19)})`)
    print(`MET    ${formatMET(performance.now() - useMission.getState().metEpoch)}`, 'hi')
  },
}
export default date
