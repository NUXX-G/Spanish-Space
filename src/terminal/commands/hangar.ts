import { loadModels } from '../../lib/content'
import { normalize, pad } from '../text'
import type { Command } from '../types'

const hangar: Command = {
  name: 'HANGAR',
  aliases: ['MODELOS'],
  usage: 'HANGAR [modelo]',
  summary: 'Modelos 3D en wireframe dentro del monitor',
  complete: async () => ['cohete-procedural', ...(await loadModels()).map((m) => m.id)],
  async run({ print, openApp }, args) {
    const models = await loadModels()
    if (!args.length) {
      print(`${pad('ID', 22)} ${pad('NOMBRE', 28)} PIEZA`, 'inv')
      print(`${pad('cohete-procedural', 22)} ${pad('COHETE PROCEDURAL', 28)} -`)
      for (const m of models)
        print(`${pad(m.id, 22)} ${pad(m.name.toUpperCase(), 28)} ${m.slot ?? '-'}`)
      if (!models.length)
        print('SIN MODELOS EN public/models/manifest.json: SE USA EL PROCEDURAL.', 'dim')
      print('')
      print('HANGAR <ID> ABRE EL VISOR. EJ: HANGAR COHETE-PROCEDURAL', 'dim')
      return
    }
    const id = normalize(args[0]!)
    const { hangarApp } = await import('../apps/hangar')
    const entry = models.find((m) => normalize(m.id) === id)
    if (!entry && id !== 'COHETE-PROCEDURAL' && id !== 'COHETE') {
      print(`NO HAY NINGÚN MODELO "${args[0]}". ESCRIBE HANGAR PARA VER LA LISTA.`, 'hi')
      return
    }
    openApp(hangarApp(entry ?? null))
  },
}
export default hangar
