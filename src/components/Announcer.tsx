import { useEffect, useRef, useState } from 'react'

let push: ((s: string) => void) | null = null
/** Envía texto de la terminal a la región aria-live (lectores de pantalla). */
export function announce(text: string) {
  push?.(text)
}

/** Región oculta que lee en voz alta lo que escribe la terminal activa. */
export function Announcer() {
  const [text, setText] = useState('')
  const buf = useRef<string[]>([])
  const timer = useRef<number | null>(null)
  useEffect(() => {
    push = (s) => {
      buf.current.push(s)
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        setText(buf.current.join('\n').slice(-1500))
        buf.current = []
      }, 250)
    }
    return () => {
      push = null
    }
  }, [])
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  )
}
