import { Component, type ReactNode } from 'react'

/** Si algo revienta, se muestra un mensaje claro en vez de una pantalla en blanco. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error('[CK-OS] Fallo de la interfaz:', error)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="grid h-full place-items-center p-6">
        <div className="max-w-xl font-term text-2xl leading-tight text-phosphor">
          <p>FALLO DE SISTEMA EN LA SALA DE CONTROL.</p>
          <p className="mt-3 text-phosphor-dim">{this.state.error.message}</p>
          <p className="mt-3 text-phosphor-dim">
            REVISA LA CONSOLA DEL NAVEGADOR Y RECARGA LA PÁGINA.
          </p>
          <button
            className="mt-6 border border-phosphor px-4 py-1 text-phosphor"
            onClick={() => location.reload()}
          >
            RECARGAR
          </button>
        </div>
      </div>
    )
  }
}
