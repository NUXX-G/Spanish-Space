import { useEffect, useRef, useState } from 'react'

import { setAnnouncer } from '../lib/announce'

/** Región oculta que lee en voz alta lo que escribe la terminal activa. */
export function Announcer() {
  const [text, setText] = useState('')
  const buf = useRef<string[]>([])
  const timer = useRef<number | null>(null)
  useEffect(() => {
    setAnnouncer((s) => {
      buf.current.push(s)
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        setText(buf.current.join('\n').slice(-1500))
        buf.current = []
      }, 250)
    })
    return () => setAnnouncer(null)
  }, [])
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  )
}
