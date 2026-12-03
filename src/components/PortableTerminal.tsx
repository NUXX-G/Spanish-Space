import { useEffect, useMemo, useRef, useState } from 'react'
import { PROJECT_NAME } from '../config'
import { sfx } from '../lib/audio'
import { toKeyInput } from '../lib/device'
import type { Station } from '../lib/schemas'
import { useMission } from '../store/useMission'
import { fontsReady } from '../terminal/host'
import { OPTIONS, Terminal } from '../terminal/Terminal'
import { announce, Announcer } from './Announcer'

const PORTABLE: Station = {
  id: 'portatil',
  placard: 'CK-OS PORTÁTIL',
  station: 'portatil',
  slot: 0,
  defaultProgram: 'HELP',
  phosphor: 'green',
}

/** Versión 2D (móvil o sin WebGL): una terminal CK-OS a pantalla completa con filtro CRT. */
export default function PortableTerminal({ reason }: { reason: 'narrow' | 'nowebgl' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [input, setInput] = useState('')
  const sound = useMission((s) => s.sound)
  const toggleSound = useMission((s) => s.toggleSound)
  const term = useMemo(
    () =>
      new Terminal({
        station: PORTABLE,
        optionBar: false,
        onAnnounce: announce,
        onExit: () => term.print('ESTA ES LA TERMINAL PORTÁTIL: NO HAY SALA A LA QUE VOLVER.', 'dim'),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useEffect(() => {
    const canvas = canvasRef.current
    const box = boxRef.current
    if (!canvas || !box) return
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let last = performance.now()
    let alive = true
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const w = Math.round(box.clientWidth * dpr)
      const h = Math.round(box.clientHeight * dpr)
      canvas.width = w
      canvas.height = h
      const font = Math.max(16, Math.min(34 * dpr, w / 25))
      term.resize(ctx, w, h, Math.round(font))
    }
    void fontsReady.then(() => {
      if (!alive) return
      resize()
      term.focus()
      if (reason === 'nowebgl') term.print('AVISO: ESTE NAVEGADOR NO TIENE WEBGL. SE MUESTRA LA TERMINAL SIN SALA 3D.', 'hi')
      const loop = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        term.update(dt)
        if (term.needsRender()) term.render(ctx)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    })
    const ro = new ResizeObserver(resize)
    ro.observe(box)
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (term.key(toKeyInput(e))) {
        e.preventDefault()
        sfx.key()
        setInput(term.input)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', onKey)
    }
  }, [term, reason])

  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * term.W, ((e.clientY - r.top) / r.height) * term.H]
  }
  const touchY = useRef<number | null>(null)

  const submit = () => {
    term.setInput(input)
    term.key({ key: 'Enter', code: 'Enter', ctrl: false, shift: false, alt: false })
    setInput('')
  }

  return (
    <main className="fixed inset-0 flex flex-col gap-3 bg-room p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Announcer />
      <header className="plate flex items-center justify-between rounded-sm px-3 py-2">
        <h1 className="text-sm tracking-[0.25em]">{PROJECT_NAME}</h1>
        <button className="font-plex text-[11px] tracking-wide text-[#c9bd9d]" onClick={toggleSound} aria-pressed={sound}>
          AUDIO {sound ? 'ON' : 'OFF'}
        </button>
      </header>
      <div ref={boxRef} className="crt min-h-0 flex-1">
        <canvas
          ref={canvasRef}
          aria-label="Pantalla de la terminal CK-OS"
          role="img"
          onPointerDown={(e) => {
            touchY.current = e.clientY
            const [x, y] = toCanvas(e)
            term.pointer('down', x, y)
          }}
          onPointerMove={(e) => {
            const [x, y] = toCanvas(e)
            if (e.buttons) {
              term.pointer('move', x, y)
              if (touchY.current !== null && !term.currentApp) {
                const d = e.clientY - touchY.current
                if (Math.abs(d) > 18) {
                  term.scrollBy(d > 0 ? 1 : -1)
                  touchY.current = e.clientY
                }
              }
            }
          }}
          onPointerUp={(e) => {
            touchY.current = null
            const [x, y] = toCanvas(e)
            term.pointer('up', x, y)
          }}
          onWheel={(e) => term.scrollBy(e.deltaY > 0 ? -3 : 3)}
          style={{ touchAction: 'none' }}
        />
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label className="flex flex-1 items-center gap-2 rounded-sm border border-phosphor-dim bg-crt px-3 font-term text-2xl text-phosphor">
          <span aria-hidden>&gt;</span>
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value.toUpperCase())
              term.setInput(e.target.value)
            }}
            className="w-full bg-transparent py-2 uppercase outline-none placeholder:text-phosphor-dim"
            placeholder="ESCRIBE UN COMANDO"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Comando"
          />
        </label>
        <button type="submit" className="plate rounded-sm px-4 text-xs tracking-[0.15em]">
          ENVIAR
        </button>
      </form>
      <nav aria-label="Programas" className="grid grid-cols-4 gap-2">
        {OPTIONS.filter((o) => o.command !== 'EXIT').map((o) => (
          <button
            key={o.key}
            onClick={() => {
              sfx.key()
              term.runOption(o.command)
            }}
            className={`flex min-h-12 flex-col items-start justify-center rounded-sm border px-2 py-1 text-left font-term leading-none ${o.command === 'LAUNCH' ? 'border-alert text-alert' : 'border-phosphor-dim text-phosphor'} bg-crt active:bg-phosphor active:text-crt`}
          >
            <span className="text-sm opacity-70">{o.key}</span>
            <span className="text-xl">{o.label}</span>
          </button>
        ))}
      </nav>
    </main>
  )
}
