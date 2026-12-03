let push: ((s: string) => void) | null = null

export function setAnnouncer(fn: ((s: string) => void) | null) {
  push = fn
}

/** Envía texto de la terminal a la región aria-live (lectores de pantalla). */
export function announce(text: string) {
  push?.(text)
}
