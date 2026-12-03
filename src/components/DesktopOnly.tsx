import { PROJECT_NAME } from '../config'

/** Aviso para móviles o navegadores sin WebGL: la sala de control es sólo para PC. */
export default function DesktopOnly({ reason }: { reason: 'mobile' | 'nowebgl' }) {
  return (
    <main className="grid min-h-full place-items-center bg-room p-6">
      <div className="w-full max-w-lg border border-phosphor-dim bg-crt p-6 text-2xl leading-tight text-phosphor [text-shadow:0_0_6px_#38ff7c88]">
        <p className="text-4xl">{PROJECT_NAME}</p>
        <p className="mt-1 text-phosphor-dim">CK-OS 1.0 · CONTROL DE MISIÓN</p>
        <p className="mt-6">
          {reason === 'mobile' ? '?TERMINAL NO COMPATIBLE' : '?SIN ACELERACIÓN GRÁFICA (WEBGL)'}
        </p>
        <p className="mt-3">
          {reason === 'mobile'
            ? 'ESTA SALA DE CONTROL ESTÁ HECHA PARA ORDENADOR. ÁBRELA DESDE UN PC CON TECLADO Y RATÓN.'
            : 'TU NAVEGADOR NO PUEDE DIBUJAR LA SALA 3D. PRUEBA CON CHROME, EDGE O FIREFOX ACTUALIZADOS EN UN PC.'}
        </p>
        <p className="mt-6 text-phosphor-dim">
          FIN DE TRANSMISIÓN<span className="animate-pulse">_</span>
        </p>
      </div>
    </main>
  )
}
