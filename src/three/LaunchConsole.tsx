import { useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { sfx } from '../lib/audio'
import { startLaunch } from '../lib/launch'
import { useMission, type WallMode } from '../store/useMission'
import { ConsoleDesk, ConsoleInstruments } from './Console'
import { Dial, NixieMET } from './Instruments'
import { DESK_Y, LAUNCH_X } from './layout'
import { COLORS, FONT_PLACARD, mat } from './materials'
import { Slot } from './Slot'

const label = (text: string, size = 0.016, color = '#e6dcc0') => (
  <Text font={FONT_PLACARD} fontSize={size} color={color} anchorX="center" anchorY="middle">
    {text}
  </Text>
)

function useHoverCursor() {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: () => {
      document.body.style.cursor = ''
    },
  }
}

/** Interruptor de palanca clicable con su rótulo y piloto. */
function Lever({ on, onToggle, text }: { on: boolean; onToggle: () => void; text: string }) {
  const lever = useRef<THREE.Group>(null)
  useFrame(() => {
    if (lever.current)
      lever.current.rotation.x += ((on ? -0.6 : 0.6) - lever.current.rotation.x) * 0.3
  })
  return (
    <group
      {...useHoverCursor()}
      onClick={(e) => {
        e.stopPropagation()
        sfx.toggle()
        onToggle()
      }}
    >
      <mesh material={mat(COLORS.steel, 0.3, 0.8)} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.012, 12]} />
      </mesh>
      <group ref={lever}>
        <mesh
          position={[0, 0, 0.035]}
          rotation={[Math.PI / 2, 0, 0]}
          material={mat('#d8d8d0', 0.25, 0.9)}
        >
          <cylinderGeometry args={[0.005, 0.008, 0.07, 8]} />
        </mesh>
      </group>
      {/* zona de clic más generosa */}
      <mesh visible={false}>
        <boxGeometry args={[0.08, 0.1, 0.08]} />
      </mesh>
      <mesh position={[0, 0.045, 0]}>
        <circleGeometry args={[0.008, 10]} />
        <meshBasicMaterial color={on ? [2, 1.3, 0.3] : [0.15, 0.1, 0.05]} toneMapped={false} />
      </mesh>
      <group position={[0, -0.045, 0.002]}>{label(text, 0.012)}</group>
    </group>
  )
}

/** Pulsador iluminado (modos de la pantalla de pared). */
function LitButton({ lit, onPress, text }: { lit: boolean; onPress: () => void; text: string }) {
  return (
    <group
      {...useHoverCursor()}
      onClick={(e) => {
        e.stopPropagation()
        sfx.toggle()
        onPress()
      }}
    >
      <mesh position={[0, 0, 0.008]}>
        <boxGeometry args={[0.06, 0.045, 0.016]} />
        <meshBasicMaterial color={lit ? [1.8, 1.5, 0.7] : [0.25, 0.22, 0.15]} toneMapped={false} />
      </mesh>
      <group position={[0, 0, 0.017]}>{label(text, 0.0085, '#1a1408')}</group>
    </group>
  )
}

/** Botón LAUNCH con tapa de seguridad: el primer clic levanta la tapa. */
function LaunchButton() {
  const coverOpen = useMission((s) => s.coverOpen)
  const launch = useMission((s) => s.launch)
  const setCover = useMission((s) => s.setCover)
  const cover = useRef<THREE.Group>(null)
  const btn = useRef<THREE.Mesh>(null)
  const [pressed, setPressed] = useState(0)
  useFrame((_, dt) => {
    if (cover.current)
      cover.current.rotation.x +=
        ((coverOpen ? -1.9 : 0) - cover.current.rotation.x) * Math.min(1, dt * 10)
    if (btn.current) {
      const p = Math.max(0, pressed - dt * 3)
      if (p !== pressed) setPressed(p)
      btn.current.position.z = 0.02 - p * 0.012
    }
  })
  const glow = launch !== 'idle' ? [3, 0.3, 0.2] : coverOpen ? [2.2, 0.25, 0.15] : [0.7, 0.08, 0.05]
  return (
    <group {...useHoverCursor()}>
      {/* base con franjas */}
      <mesh material={mat('#d9b62c', 0.6)}>
        <boxGeometry args={[0.16, 0.16, 0.01]} />
      </mesh>
      {[-0.05, 0, 0.05].map((x) => (
        <mesh
          key={x}
          position={[x, 0, 0.006]}
          rotation={[0, 0, 0.785]}
          material={mat(COLORS.black, 0.8)}
        >
          <boxGeometry args={[0.016, 0.22, 0.002]} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.012]} material={mat(COLORS.gunmetal, 0.5, 0.5)}>
        <boxGeometry args={[0.11, 0.11, 0.012]} />
      </mesh>
      <mesh
        ref={btn}
        position={[0, 0, 0.02]}
        rotation={[Math.PI / 2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation()
          if (!coverOpen) {
            sfx.toggle()
            setCover(true)
            return
          }
          setPressed(1)
          sfx.toggle()
          startLaunch()
        }}
      >
        <cylinderGeometry args={[0.038, 0.04, 0.03, 20]} />
        <meshStandardMaterial
          color="#c2241a"
          emissive={new THREE.Color(...(glow as [number, number, number]))}
          emissiveIntensity={0.6}
          toneMapped={false}
          roughness={0.35}
        />
      </mesh>
      {/* tapa con bisagra arriba */}
      <group position={[0, 0.06, 0.03]} ref={cover}>
        <mesh
          position={[0, -0.06, 0.012]}
          onClick={(e) => {
            e.stopPropagation()
            sfx.toggle()
            setCover(!coverOpen)
          }}
        >
          <boxGeometry args={[0.12, 0.12, 0.03]} />
          <meshStandardMaterial color="#e8402c" transparent opacity={0.55} roughness={0.15} />
        </mesh>
      </group>
      <group position={[0, -0.1, 0.002]}>
        {label(coverOpen ? 'ARMADO' : 'LAUNCH', 0.016, coverOpen ? '#ff8a6a' : '#e6dcc0')}
      </group>
    </group>
  )
}

/** Consola central: lanzamiento, sonido, luces, modos de la pantalla de pared y MET. */
export function LaunchConsole() {
  const sound = useMission((s) => s.sound)
  const lights = useMission((s) => s.roomLights)
  const wallMode = useMission((s) => s.wallMode)
  const toggleSound = useMission((s) => s.toggleSound)
  const toggleLights = useMission((s) => s.toggleLights)
  const setWallMode = useMission((s) => s.setWallMode)
  const modes: [WallMode, string][] = [
    ['map', 'MAPA'],
    ['trajectory', 'TRAYEC.'],
    ['camera', 'CÁMARA'],
  ]
  return (
    <group position={[LAUNCH_X, 0, 0]}>
      <Slot name="launch-console">
        <ConsoleDesk width={1.1} seed={5} />
      </Slot>
      <ConsoleInstruments width={1.1} seed={5} />
      {/* panel inclinado sobre la mesa */}
      <group position={[0, DESK_Y + 0.12, -0.06]} rotation={[-0.75, 0, 0]}>
        <mesh castShadow receiveShadow material={mat(COLORS.gunmetal, 0.65, 0.2)}>
          <boxGeometry args={[0.92, 0.36, 0.05]} />
        </mesh>
        <group position={[0, 0, 0.026]}>
          <group position={[0, 0.02, 0]}>
            <LaunchButton />
          </group>
          <group position={[-0.3, 0.05, 0]}>
            <Lever on={sound} onToggle={toggleSound} text="AUDIO" />
          </group>
          <group position={[-0.19, 0.05, 0]}>
            <Lever on={lights} onToggle={toggleLights} text="LUCES" />
          </group>
          <group position={[0.27, 0.11, 0]}>{label('PANTALLA', 0.011)}</group>
          {modes.map(([m, t], i) => (
            <group key={m} position={[0.27, 0.06 - i * 0.055, 0]}>
              <LitButton lit={wallMode === m} onPress={() => setWallMode(m)} text={t} />
            </group>
          ))}
          <group position={[-0.25, -0.12, 0]}>{label('CONTROL DE SALA', 0.011, '#a89c80')}</group>
        </group>
      </group>
      {/* MET nixie y diales en el elevador */}
      <group position={[0, DESK_Y + 0.62, -0.48]}>
        <NixieMET width={0.5} />
        <group position={[0, 0.11, 0]}>{label('TIEMPO DE MISIÓN', 0.018)}</group>
      </group>
      {[-0.4, 0.4].map((x, i) => (
        <group key={x} position={[x, DESK_Y + 0.4, -0.47]}>
          <Dial radius={0.05} seed={10 + i} />
        </group>
      ))}
    </group>
  )
}
