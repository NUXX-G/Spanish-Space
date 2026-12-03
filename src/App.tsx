import { lazy, Suspense, useEffect, useMemo } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { setSoundEnabled } from './lib/audio'
import { hasWebGL, useIsMobile } from './lib/device'
import { useMission } from './store/useMission'
import { ErrorBoundary } from './components/ErrorBoundary'
import { LoadingScreen } from './components/LoadingScreen'

const RoomView = lazy(() => import('./components/RoomView'))
const DesktopOnly = lazy(() => import('./components/DesktopOnly'))

export default function App() {
  const mobile = useIsMobile()
  const webgl = useMemo(hasWebGL, [])
  const sound = useMission((s) => s.sound)
  useEffect(() => setSoundEnabled(sound), [sound])

  const blocked = mobile || !webgl
  const view = blocked ? <DesktopOnly reason={mobile ? 'mobile' : 'nowebgl'} /> : <RoomView />
  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          <Route path="/" element={view} />
          <Route path="/t/:id" element={view} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
