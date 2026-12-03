import { startLaunch } from '../../lib/launch'
import { useMission } from '../../store/useMission'
import type { Command } from '../types'

const launch: Command = {
  name: 'LAUNCH',
  aliases: ['LANZAR', 'DESPEGUE'],
  summary: 'Secuencia de lanzamiento (pide confirmación)',
  async run({ print, confirm }) {
    if (useMission.getState().launch !== 'idle') {
      print('YA HAY UNA SECUENCIA EN CURSO.', 'hi')
      return
    }
    print('ATENCIÓN: SE INICIARÁ LA CUENTA ATRÁS EN TODOS LOS PUESTOS.', 'hi')
    const ok = await confirm('¿CONFIRMAS EL LANZAMIENTO? (S/N)')
    if (!ok) {
      print('LANZAMIENTO CANCELADO. NADIE HA TOCADO NADA.', 'dim')
      return
    }
    print('GO PARA LANZAMIENTO. T-10.', 'inv')
    startLaunch()
  },
}
export default launch
