/** Mayúsculas y sin tildes, para comparar comandos e ids. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
}

/** Ajuste de línea por palabras a `cols` columnas. */
export function wrap(text: string, cols: number): string[] {
  if (text.length <= cols) return [text]
  const out: string[] = []
  const indent = /^\s*/.exec(text)?.[0] ?? ''
  let line = ''
  for (const word of text.split(/(\s+)/)) {
    if ((line + word).length > cols) {
      if (line.trim()) out.push(line.replace(/\s+$/, ''))
      line = word.trim() ? indent + word : indent
      while (line.length > cols) {
        out.push(line.slice(0, cols))
        line = line.slice(cols)
      }
    } else line += word
  }
  if (line.trim()) out.push(line)
  return out.length ? out : ['']
}

export const pad = (s: string, n: number) => (s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length))

/** Markdown → texto plano de teletipo (títulos, listas, código). */
export function mdToTeletype(md: string): string {
  const out: string[] = []
  let inCode = false
  for (const raw of md.split(/\r?\n/)) {
    if (raw.startsWith('```')) {
      inCode = !inCode
      out.push(inCode ? '  .------------------------------' : "  '------------------------------")
      continue
    }
    if (inCode) {
      out.push(`  | ${raw}`)
      continue
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(raw)
    if (h) {
      const t = h[2]!.toUpperCase()
      out.push('', t, '-'.repeat(t.length))
      continue
    }
    out.push(
      raw
        .replace(/^\s*[-*]\s+/, '  - ')
        .replace(/^\s*(\d+)\.\s+/, '  $1. ')
        .replace(/\*\*(.+?)\*\*/g, (_, s: string) => s.toUpperCase())
        .replace(/[*_`]/g, ''),
    )
  }
  return out.join('\n')
}
