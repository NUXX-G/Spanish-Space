import type { z } from 'zod'

/**
 * Valida datos con zod. Si fallan, escribe en consola un error claro con la ruta
 * del campo y devuelve el valor de reserva: nunca rompe la web.
 */
export function validate<T extends z.ZodType>(
  schema: T,
  data: unknown,
  source: string,
  fallback: z.infer<T>,
): z.infer<T> {
  const r = schema.safeParse(data)
  if (r.success) return r.data
  const detail = r.error.issues
    .map((i) => `  · ${i.path.length ? i.path.join('.') : '(raíz)'}: ${i.message}`)
    .join('\n')
  console.error(`[CK-OS] Contenido inválido en ${source}:\n${detail}`)
  return fallback
}

/** Valida una lista elemento a elemento: descarta sólo los elementos rotos. */
export function validateList<T extends z.ZodType>(
  schema: T,
  data: unknown,
  source: string,
): z.infer<T>[] {
  if (!Array.isArray(data)) {
    console.error(`[CK-OS] ${source} debería ser una lista JSON ([...]).`)
    return []
  }
  const out: z.infer<T>[] = []
  data.forEach((item, idx) => {
    const v = validate(schema, item, `${source}[${idx}]`, null as z.infer<T>)
    if (v !== null) out.push(v)
  })
  return out
}
