import { PROJECT_NAME } from '../config'

/** Pantalla de carga mientras llegan la escena y las fuentes. */
export function BootScreen({ fading = false }: { fading?: boolean }) {
  return (
    <div
      className={`fixed inset-0 z-30 grid place-items-center bg-room transition-opacity duration-700 ${fading ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      role="status"
      aria-live="polite"
    >
      <div className="text-center font-term text-phosphor">
        <p className="font-plate text-xl tracking-[0.3em] text-bakelite">{PROJECT_NAME}</p>
        <p className="mt-4 text-2xl">CALENTANDO TUBOS DE VACÍO<span className="animate-pulse">_</span></p>
      </div>
    </div>
  )
}
