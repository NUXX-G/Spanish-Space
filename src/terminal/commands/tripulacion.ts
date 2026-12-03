import { crew } from '../../lib/content'
import { dossierApp } from '../apps/dossier'
import { normalize } from '../text'
import type { Command } from '../types'

const tripulacion: Command = {
  name: 'TRIPULACION',
  aliases: ['CREW', 'EQUIPO'],
  usage: 'TRIPULACION [nombre]',
  summary: 'Expedientes de la tripulación',
  complete: () => crew.map((c) => c.id),
  run({ openApp, print }, args) {
    if (!crew.length) {
      print('NO HAY TRIPULACIÓN EN src/content/crew.json', 'hi')
      return
    }
    const q = normalize(args.join(' '))
    const start = Math.max(0, crew.findIndex((c) => normalize(c.id) === q || normalize(c.callsign) === q))
    openApp(dossierApp(start))
  },
}
export default tripulacion
