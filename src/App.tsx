import { lazy, Suspense, useEffect, useMemo } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { setSoundEnabled } from './lib/audio'
import { hasWebGL, useIsNarrow } from './lib/device'
import { useMission } from './store/useMission'
import { ErrorBoundary } from './components/ErrorBoundary'
import { BootScreen } from './components/BootScreen'

const RoomView = lazy(() => import('./components/RoomView'))
const PortableTerminal = lazy(() => import('./components/PortableTerminal'))

export default function App() {
  const narrow = useIsNarrow()
  const webgl = useMemo(hasWebGL, [])
  const sound = useMission((s) => s.sound)
  useEffect(() => setSoundEnabled(sound), [sound])

  const portable = narrow || !webgl
  return (
    <ErrorBoundary>
      <Suspense fallback={<BootScreen />}>
        <Routes>
          <Route path="/" element={portable ? <PortableTerminal reason={webgl ? 'narrow' : 'nowebgl'} /> : <RoomView />} />
          <Route path="/t/:id" element={portable ? <PortableTerminal reason={webgl ? 'narrow' : 'nowebgl'} /> : <RoomView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
