import { crewByStation } from '../../lib/content'
import type { Command } from '../types'

const whoami: Command = {
  name: 'WHOAMI',
  aliases: ['QUIENSOY'],
  summary: 'Operador y puesto de este ordenador',
  run({ print, station }) {
    const op = crewByStation(station.station)
    print(`PUESTO     ${station.placard}`, 'hi')
    print(`TERMINAL   ${station.id.toUpperCase()}`)
    if (op) {
      print(`OPERADOR   ${op.callsign} · ${op.roleTitle.toUpperCase()}`)
      print(`CONSOLA    ${op.placard}`)
    } else print('OPERADOR   SIN ASIGNAR', 'dim')
    print(`PROGRAMA   ${station.defaultProgram}`, 'dim')
  },
}
export default whoami
