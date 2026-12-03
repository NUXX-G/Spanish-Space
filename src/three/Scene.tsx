import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  Vignette,
} from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { useMission } from '../store/useMission'
import { CameraRig } from './CameraRig'
import { OperatorStation } from './Console'
import { LaunchConsole } from './LaunchConsole'
import { stationNames, WALL_Z } from './layout'
import { Room } from './Room'
import { WallScreen } from './WallScreen'

RectAreaLightUniformsLib.init()

const WARM = new THREE.Color('#ffe7c2')
const RED = new THREE.Color('#ff2a12')

/** Iluminación cálida de fluorescentes, con modo alerta roja durante el lanzamiento. */
function Lights() {
  const quality = useMission((s) => s.quality)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const areas = useRef<(THREE.RectAreaLight | null)[]>([])
  const beacon = useRef<THREE.PointLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)
  useFrame((state, dt) => {
    const st = useMission.getState()
    const alert = st.launch !== 'idle'
    const t = state.clock.elapsedTime
    const base = st.roomLights ? 1 : 0.18
    const k = Math.min(1, dt * 4)
    if (hemi.current) {
      hemi.current.color.lerp(alert ? RED : WARM, k)
      hemi.current.intensity += ((alert ? 0.5 : 0.55 * base) - hemi.current.intensity) * k
    }
    const flick = 1 - (Math.sin(t * 7.3) > 0.995 ? 0.25 : 0)
    areas.current.forEach((a) => {
      if (!a) return
      a.color.lerp(alert ? RED : WARM, k)
      a.intensity += ((alert ? 2.2 + Math.sin(t * 9) * 1.6 : 2.6 * base * flick) - a.intensity) * k
    })
    if (key.current)
      key.current.intensity += ((alert ? 0.4 : 1.1 * base) - key.current.intensity) * k
    if (beacon.current) {
      beacon.current.intensity = alert ? 18 + Math.sin(t * 10) * 14 : 0
      beacon.current.position.set(Math.sin(t * 5) * 3, 4.2, Math.cos(t * 5) * 2 - 1)
    }
  })
  return (
    <>
      <hemisphereLight ref={hemi} args={['#ffe7c2', '#1c2420', 0.55]} />
      {/* una sola luz de área ancha para toda la fila de fluorescentes (las RectAreaLight son caras) */}
      <rectAreaLight
        ref={(r) => {
          areas.current[0] = r
        }}
        args={['#ffe7c2', 2.6, 10, 1.6]}
        position={[0, 4.7, -0.6]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
      <directionalLight
        ref={key}
        position={[-3, 6, 3]}
        intensity={1.1}
        color="#ffe2b8"
        castShadow={quality === 'high'}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      {/* resplandor de la pantalla de pared sobre la sala */}
      <rectAreaLight
        args={['#a8d8e0', 2.2, 7, 3]}
        position={[0, 3.05, WALL_Z + 0.3]}
        rotation={[0, 0, 0]}
      />
      {/* resplandor verde de los monitores */}
      {[-1.85, 1.85].map((x) => (
        <pointLight
          key={x}
          position={[x, 1.2, 0.35]}
          color="#4dff8c"
          intensity={0.6}
          distance={2.2}
        />
      ))}
      <pointLight ref={beacon} color="#ff2a12" intensity={0} distance={14} />
    </>
  )
}

/**
 * Entorno para reflejos: una sala virtual con los fluorescentes, la pantalla de pared
 * y el brillo verde de los monitores. Se calcula una sola vez (frames=1).
 */
function RoomReflections() {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={0.45}>
      <color attach="background" args={['#1a1d19']} />
      {[-4.5, -1.5, 1.5].map((z) => (
        <Lightformer
          key={z}
          form="rect"
          intensity={3}
          color="#ffe7c2"
          position={[0, 4.7, z]}
          rotation-x={Math.PI / 2}
          scale={[10, 0.6, 1]}
        />
      ))}
      <Lightformer
        form="rect"
        intensity={1.4}
        color="#a8d8e0"
        position={[0, 3.05, -6.5]}
        scale={[7.4, 3.1, 1]}
      />
      <Lightformer
        form="rect"
        intensity={0.8}
        color="#4dff8c"
        position={[0, 1.1, 0.3]}
        rotation-y={Math.PI}
        scale={[5, 0.5, 1]}
      />
    </Environment>
  )
}

const CA_OFFSET = new THREE.Vector2(0.0005, 0.0004)
const NO_OFFSET = new THREE.Vector2(0, 0)

function Effects() {
  const quality = useMission((s) => s.quality)
  const focused = useMission((s) => s.active !== null)
  return (
    <EffectComposer multisampling={quality === 'high' ? 2 : 0}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.85}
        luminanceSmoothing={0.2}
        intensity={focused ? 0.3 : 0.9}
        radius={0.7}
      />
      {/* dentro de un ordenador, sin aberración ni grano: ensucian el texto */}
      <ChromaticAberration
        offset={focused ? NO_OFFSET : CA_OFFSET}
        radialModulation={false}
        modulationOffset={0}
      />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={focused ? 0 : 0.05} />
      <Vignette eskil={false} offset={0.25} darkness={0.7} />
    </EffectComposer>
  )
}

function SceneContent() {
  return (
    <>
      <Room />
      {stationNames().map((n, i) => (
        <OperatorStation key={n} name={n} seed={i + 1} />
      ))}
      <LaunchConsole />
      <WallScreen />
    </>
  )
}

/** Canvas único de la sala de control. */
export default function Scene({ onReady }: { onReady?: () => void }) {
  const quality = useMission((s) => s.quality)
  const focused = useMission((s) => s.active !== null)
  const setQuality = useMission((s) => s.setQuality)
  // dentro de un ordenador, resolución completa de la pantalla (aunque la calidad haya bajado)
  const dpr: number | [number, number] = focused
    ? Math.min(2, window.devicePixelRatio || 1)
    : quality === 'high'
      ? [1, 1.5]
      : 1
  useEffect(
    () => () => {
      document.body.style.cursor = ''
    },
    [],
  )
  return (
    <Canvas
      shadows
      dpr={dpr}
      camera={{ fov: 42, near: 0.05, far: 60, position: [0, 3.45, 5.9] }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        onReady?.()
      }}
      onPointerMissed={() => useMission.getState().setHovered(null)}
    >
      <color attach="background" args={['#101311']} />
      <fog attach="fog" args={['#101311', 9, 22]} />
      <PerformanceMonitor
        onDecline={() => setQuality('low')}
        onIncline={() => setQuality('high')}
        flipflops={3}
        onFallback={() => setQuality('low')}
      />
      <Suspense fallback={null}>
        <SceneContent />
      </Suspense>
      <Lights />
      <RoomReflections />
      <CameraRig />
      <Effects />
    </Canvas>
  )
}
