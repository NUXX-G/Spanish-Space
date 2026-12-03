/**
 * Archivo del proyecto: todo lo que haya en src/content/archivo/<categoría>/ aparece
 * solo en los ordenadores (comando ARCHIVO). No hay que registrar nada a mano.
 *
 * El nombre del archivo da la ficha: "2026-11-15-primer-encendido.jpg" →
 * fecha 2026-11-15, título "PRIMER ENCENDIDO".
 */

export type ArchiveKind = 'imagen' | 'video' | 'audio' | 'texto' | 'pdf' | 'otro'

export type ArchiveItem = {
  /** Número de orden en todo el archivo (1, 2, 3...). */
  n: number
  category: string
  file: string
  title: string
  date: string | null
  ext: string
  kind: ArchiveKind
  url: string
}

/** Categorías conocidas, en este orden; cualquier otra carpeta se añade al final. */
export const CATEGORIES: { id: string; label: string }[] = [
  { id: 'documentos', label: 'DOCUMENTOS' },
  { id: 'imagenes', label: 'IMÁGENES' },
  { id: 'videos', label: 'VÍDEOS' },
  { id: 'audio', label: 'AUDIO' },
  { id: 'planos', label: 'PLANOS' },
  { id: 'datos', label: 'DATOS' },
]

const KINDS: [ArchiveKind, string[]][] = [
  ['imagen', ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'bmp']],
  ['video', ['mp4', 'webm', 'mov', 'm4v', 'ogv']],
  ['audio', ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac']],
  ['texto', ['md', 'txt', 'csv', 'log', 'tsv']],
  ['pdf', ['pdf']],
]

export const KIND_LABEL: Record<ArchiveKind, string> = {
  imagen: 'IMG',
  video: 'VID',
  audio: 'AUD',
  texto: 'TXT',
  pdf: 'PDF',
  otro: 'ARC',
}

const urls = import.meta.glob('../content/archivo/*/*', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>

function parse(path: string, url: string): Omit<ArchiveItem, 'n'> | null {
  const [category, file] = path.split('/').slice(-2) as [string, string]
  if (file.startsWith('.') || file.startsWith('_')) return null
  const dot = file.lastIndexOf('.')
  const ext = dot > 0 ? file.slice(dot + 1).toLowerCase() : ''
  let base = dot > 0 ? file.slice(0, dot) : file
  const m = /^(\d{4}-\d{2}-\d{2})[-_ ]*(.*)$/.exec(base)
  const date = m ? m[1]! : null
  if (m) base = m[2] || base
  const title = base.replace(/[-_]+/g, ' ').trim().toUpperCase()
  const kind = KINDS.find(([, exts]) => exts.includes(ext))?.[0] ?? 'otro'
  return { category, file, title, date, ext, kind, url }
}

const order = (c: string) => {
  const i = CATEGORIES.findIndex((k) => k.id === c)
  return i < 0 ? CATEGORIES.length : i
}

/** Todo el archivo, por categoría y, dentro de cada una, lo más reciente primero. */
export const archive: ArchiveItem[] = Object.entries(urls)
  .flatMap(([p, u]) => {
    const it = parse(p, u)
    return it ? [it] : []
  })
  .sort(
    (a, b) =>
      order(a.category) - order(b.category) ||
      a.category.localeCompare(b.category) ||
      (b.date ?? '').localeCompare(a.date ?? '') ||
      a.title.localeCompare(b.title),
  )
  .map((it, i) => ({ ...it, n: i + 1 }))

export const categoryLabel = (id: string) =>
  CATEGORIES.find((c) => c.id === id)?.label ?? id.toUpperCase()

/** Categorías con su número de elementos (las conocidas aparecen aunque estén vacías). */
export function categories(): { id: string; label: string; count: number }[] {
  const ids = [...new Set([...CATEGORIES.map((c) => c.id), ...archive.map((a) => a.category)])]
  return ids.map((id) => ({
    id,
    label: categoryLabel(id),
    count: archive.filter((a) => a.category === id).length,
  }))
}
