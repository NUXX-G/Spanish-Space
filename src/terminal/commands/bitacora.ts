import { logs } from '../../lib/content'
import { mdToTeletype, normalize, pad } from '../text'
import type { Command } from '../types'

const bitacora: Command = {
  name: 'BITACORA',
  aliases: ['LOG', 'DIARIO'],
  usage: 'BITACORA [entrada]',
  summary: 'Diario de a bordo (teletipo)',
  complete: () => logs.map((l) => l.slug),
  run({ print, teletype, term }, args) {
    if (!args.length) {
      print(`${pad('FECHA', 11)} ${pad('ENTRADA', 34)} MISIÓN`, 'inv')
      logs.forEach((l) =>
        print(`${pad(l.fecha, 11)} ${pad(l.titulo.toUpperCase(), 34)} ${l.mision ?? '-'}`),
      )
      print('')
      print('BITACORA <ENTRADA> (TAB AUTOCOMPLETA) · BITACORA 1 = LA MÁS RECIENTE', 'dim')
      return
    }
    const q = normalize(args.join(' '))
    const n = Number(q)
    const entry =
      Number.isInteger(n) && n > 0
        ? logs[n - 1]
        : logs.find((l) => normalize(l.slug) === q || normalize(l.slug).includes(q))
    if (!entry) {
      print(`NO ENCUENTRO "${args.join(' ')}" EN LA BITÁCORA`, 'hi')
      return
    }
    const rule = '-'.repeat(Math.min(term.cols, 60))
    print(rule, 'dim')
    print(`${entry.fecha}  ${entry.titulo.toUpperCase()}`, 'hi')
    print(`MISIÓN: ${entry.mision ?? '-'}   TAGS: ${entry.tags.join(', ').toUpperCase()}`, 'dim')
    print(rule, 'dim')
    teletype(mdToTeletype(entry.body), 70)
    teletype(`\n${rule}\n-- FIN DE TRANSMISIÓN --`, 70, 'dim')
  },
}
export default bitacora
