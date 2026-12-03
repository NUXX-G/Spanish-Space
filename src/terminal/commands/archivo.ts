import { archive, categories, categoryLabel, KIND_LABEL, type ArchiveItem } from '../../lib/archive'
import { viewerApp } from '../apps/viewer'
import { mdToTeletype, normalize, pad } from '../text'
import type { Command, CommandContext } from '../types'

const find = (q: string): ArchiveItem | undefined => {
  const n = Number(q)
  if (Number.isInteger(n) && n > 0) return archive.find((a) => a.n === n)
  const nq = normalize(q).replace(/[-_]+/g, ' ')
  return (
    archive.find((a) => normalize(a.title) === nq) ??
    archive.find((a) => normalize(a.title).includes(nq) || normalize(a.file).includes(normalize(q)))
  )
}

function list(ctx: CommandContext, items: ArchiveItem[]) {
  const { print, term } = ctx
  const wTitle = Math.max(16, Math.min(40, term.cols - 30))
  print(`${pad('Nº', 4)} ${pad('TIPO', 4)} ${pad('TÍTULO', wTitle)} FECHA`, 'inv')
  for (const a of items)
    print(
      `${pad(String(a.n), 4)} ${pad(KIND_LABEL[a.kind], 4)} ${pad(a.title, wTitle)} ${a.date ?? '-'}`,
    )
}

async function open(ctx: CommandContext, it: ArchiveItem) {
  const { print, teletype, openApp, term } = ctx
  if (it.kind === 'imagen' || it.kind === 'video' || it.kind === 'audio') {
    openApp(viewerApp(it))
    return
  }
  if (it.kind === 'texto') {
    const rule = '-'.repeat(Math.min(term.cols, 60))
    print(rule, 'dim')
    print(`${it.title}${it.date ? `  ·  ${it.date}` : ''}`, 'hi')
    print(rule, 'dim')
    try {
      const res = await fetch(it.url)
      const txt = await res.text()
      teletype(it.ext === 'md' ? mdToTeletype(txt) : txt, 140)
      teletype(`\n${rule}\n-- FIN DEL DOCUMENTO --`, 140, 'dim')
    } catch {
      print('NO SE PUDO LEER EL DOCUMENTO', 'hi')
    }
    return
  }
  // PDF y demás: se abren en una pestaña nueva del navegador
  const w = window.open(it.url, '_blank', 'noopener')
  print(`${it.title} (${it.ext.toUpperCase()})`, 'hi')
  print(
    w === null
      ? 'EL NAVEGADOR HA BLOQUEADO LA VENTANA · PERMITE VENTANAS EMERGENTES PARA ESTA WEB'
      : 'ABIERTO EN UNA PESTAÑA NUEVA',
    'dim',
  )
}

const archivo: Command = {
  name: 'ARCHIVO',
  aliases: ['DOCS', 'DOCUMENTOS', 'ABRIR', 'FICHEROS'],
  usage: 'ARCHIVO [categoría | nº | título]',
  summary: 'Documentos, imágenes, vídeos y documentación del proyecto',
  complete: () => [
    ...categories().map((c) => c.id),
    ...archive.map((a) => a.title.replace(/ /g, '-')),
  ],
  async run(ctx, args) {
    const { print } = ctx
    const q = args.join(' ').trim()
    if (!q) {
      print('ARCHIVO DEL PROYECTO', 'hi')
      print(`${pad('CATEGORÍA', 14)} ELEMENTOS`, 'inv')
      for (const c of categories())
        print(`${pad(c.label, 14)} ${c.count || '- VACÍO -'}`, c.count ? 'fg' : 'dim')
      print('')
      if (!archive.length) {
        print('EL ARCHIVO ESTÁ VACÍO · VER src/content/archivo/LEEME.md', 'dim')
        return
      }
      print('ARCHIVO <CATEGORÍA> LISTA · ARCHIVO <Nº> ABRE · ARCHIVO TODO LO LISTA TODO', 'dim')
      return
    }
    const nq = normalize(q)
    if (nq === 'TODO' || nq === 'TODOS') {
      list(ctx, archive)
      print('')
      print('ARCHIVO <Nº> PARA ABRIR', 'dim')
      return
    }
    const cat = categories().find((c) => normalize(c.id) === nq || normalize(c.label) === nq)
    if (cat) {
      const items = archive.filter((a) => a.category === cat.id)
      if (!items.length) {
        print(`${categoryLabel(cat.id)}: VACÍO`, 'dim')
        return
      }
      list(ctx, items)
      print('')
      print('ARCHIVO <Nº> PARA ABRIR', 'dim')
      return
    }
    const it = find(q)
    if (!it) {
      print(`NO ENCUENTRO "${q.toUpperCase()}" EN EL ARCHIVO`, 'hi')
      print('ARCHIVO TODO LISTA TODO LO QUE HAY', 'dim')
      return
    }
    await open(ctx, it)
  },
}
export default archivo
