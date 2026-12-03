import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { WALL_CLOCKS } from '../config'
import { WALL_Z } from './layout'
import { COLORS, FONT_PLACARD, mat } from './materials'

function timeIn(tz: string, d: Date) {
  const parts = new Intl.DateTimeFormat('es-ES', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0)
  return { h: get('hour'), m: get('minute'), s: get('second') }
}

const tick = new THREE.BoxGeometry(0.012, 0.045, 0.004)

function Clock({ label, tz }: { label: string; tz: string }) {
  const hour = useRef<THREE.Mesh>(null)
  const min = useRef<THREE.Mesh>(null)
  const sec = useRef<THREE.Mesh>(null)
  const [digital, setDigital] = useState('--:--:--')
  const last = useRef(-1)
  useFrame(() => {
    const now = new Date()
    const s = now.getSeconds()
    if (s === last.current) return
    last.current = s
    const t = timeIn(tz, now)
    const p = (n: number) => String(n).padStart(2, '0')
    setDigital(`${p(t.h)}:${p(t.m)}:${p(t.s)}`)
    if (hour.current) hour.current.rotation.z = -((t.h % 12) + t.m / 60) * (Math.PI / 6)
    if (min.current) min.current.rotation.z = -(t.m + t.s / 60) * (Math.PI / 30)
    if (sec.current) sec.current.rotation.z = -t.s * (Math.PI / 30)
  })
  const ticks = useMemo(() => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2), [])
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat(COLORS.black, 0.4)}>
        <cylinderGeometry args={[0.3, 0.3, 0.06, 28]} />
      </mesh>
      <mesh position={[0, 0, 0.031]} material={mat('#ece4cc', 0.7)}>
        <circleGeometry args={[0.265, 28]} />
      </mesh>
      {ticks.map((a, i) => (
        <mesh
          key={i}
          geometry={tick}
          position={[Math.sin(a) * 0.225, Math.cos(a) * 0.225, 0.034]}
          rotation={[0, 0, -a]}
          material={mat(COLORS.black)}
        />
      ))}
      <group position={[0, 0, 0.036]}>
        <mesh ref={hour} material={mat(COLORS.black)}>
          <boxGeometry args={[0.018, 0.3, 0.004]} />
        </mesh>
        <mesh ref={min} position={[0, 0, 0.004]} material={mat(COLORS.black)}>
          <boxGeometry args={[0.012, 0.44, 0.004]} />
        </mesh>
        <mesh ref={sec} position={[0, 0, 0.008]} material={mat(COLORS.red)}>
          <boxGeometry args={[0.005, 0.46, 0.003]} />
        </mesh>
      </group>
      {/* placa con ciudad y hora digital */}
      <group position={[0, -0.43, 0]}>
        <mesh material={mat('#031a0e', 0.6)}>
          <boxGeometry args={[0.66, 0.22, 0.02]} />
        </mesh>
        <Text
          font={FONT_PLACARD}
          fontSize={0.075}
          color="#5dfc94"
          position={[0, 0.045, 0.012]}
          anchorX="center"
          anchorY="middle"
        >
          {label}
        </Text>
        <Text
          font={FONT_PLACARD}
          fontSize={0.085}
          color="#d4ffe2"
          position={[0, -0.05, 0.012]}
          anchorX="center"
          anchorY="middle"
        >
          {digital}
        </Text>
      </group>
    </group>
  )
}

/** Fila de relojes con distintas zonas horarias, a ambos lados de la pantalla grande. */
export function WallClocks() {
  const half = Math.ceil(WALL_CLOCKS.length / 2)
  return (
    <group position={[0, 3.25, WALL_Z + 0.08]}>
      {WALL_CLOCKS.map((c, i) => {
        const left = i < half
        const k = left ? i : i - half
        const x = left ? -6.95 + k * 0.85 : 5.25 + k * 0.85
        return (
          <group key={c.tz + c.label} position={[x, 0, 0]} scale={0.95}>
            <Clock label={c.label} tz={c.tz} />
          </group>
        )
      })}
    </group>
  )
}
