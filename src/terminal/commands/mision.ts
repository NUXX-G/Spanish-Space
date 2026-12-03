import { logs, missions } from '../../lib/content'
import { normalize, pad } from '../text'
import type { Command, Style } from '../types'

const statusStyle: Record<string, Style> = {
  FALLIDO: 'blink',
  COMPLETADO: 'inv',
  PROBADO: 'hi',
  'EN CONSTRUCCIÓN': 'hi',
  DISEÑO: 'fg',
}

const mision: Command = {
  name: 'MISION',
  aliases: ['MISSION'],
  usage: 'MISION <id>',
  summary: 'Ficha completa de una misión',
  complete: () => missions.map((m) => m.id),
  run({ print, term }, args) {
    const id = normalize(args.join(' '))
    const m = missions.find((x) => normalize(x.id) === id || normalize(x.name) === id)
    if (!m) {
      print(id ? `NO HAY NINGUNA MISIÓN "${args.join(' ')}"` : 'FALTA EL ID DE LA MISIÓN.', 'hi')
      print(`DISPONIBLES: ${missions.map((x) => x.id).join(', ')}`, 'dim')
      return
    }
    const rule = '='.repeat(Math.min(term.cols, 60))
    print(rule, 'dim')
    print(`EXPEDIENTE DE MISIÓN · ${m.id.toUpperCase()}`, 'dim')
    print(m.name.toUpperCase(), 'hi')
    print(rule, 'dim')
    print(`ESTADO     ${m.status}`, statusStyle[m.status] ?? 'fg')
    print(`FECHA      ${m.date}`)
    if (m.tags.length) print(`ETIQUETAS  ${m.tags.join(' / ').toUpperCase()}`)
    print('')
    print(m.summary)
    const specs = Object.entries(m.specs)
    if (specs.length) {
      print('')
      print('ESPECIFICACIONES', 'inv')
      for (const [k, v] of specs) print(`  ${pad(k.toUpperCase(), 14)} ${v}`)
    }
    const related = logs.filter((l) => l.mision === m.id)
    if (related.length) {
      print('')
      print('BITÁCORA', 'inv')
      for (const l of related) print(`  ${l.fecha}  BITACORA ${l.slug}`)
    }
    if (m.modelId) {
      print('')
      print(`MODELO 3D: HANGAR ${m.modelId}`, 'dim')
    }
    if (m.images.length) print(`IMÁGENES: ${m.images.length} (ver repositorio)`, 'dim')
    print(rule, 'dim')
  },
}
export default mision
