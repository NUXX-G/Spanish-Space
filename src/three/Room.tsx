import { useEffect, useMemo } from 'react'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { IndicatorBank } from './Instruments'
import { WALL_Z } from './layout'
import { COLORS, FONT_PLACARD, mat } from './materials'
import { Slot } from './Slot'

const ROOM = { w: 16, back: 6.5, h: 4.8 }

/** Textura de baldosas de linóleo (canvas, una sola vez). */
function useFloorTexture() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = COLORS.floor
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const v = ((i + j) % 2) * 6 + Math.random() * 4
        g.fillStyle = `rgb(${34 + v},${44 + v},${40 + v})`
        g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62)
      }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(8, 8)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** Pantallas pequeñas de la fila delantera: textura estática compartida. */
function useTrenchScreen() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 192
    const g = c.getContext('2d')!
    g.fillStyle = '#031a0e'
    g.fillRect(0, 0, 256, 192)
    g.fillStyle = '#4ff08a'
    g.font = '18px VT323, monospace'
    const lines = ['GO/NO-GO', 'RETRO ...... GO', 'FIDO ....... GO', 'GUIDO ...... GO', 'EECOM ...... GO', 'NETWORK .... GO', 'RECOVERY ... GO', 'T-00:10:00']
    lines.forEach((l, i) => g.fillText(l, 14, 26 + i * 21))
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function TrenchConsole({ x, screen }: { x: number; screen: THREE.Texture }) {
  return (
    <group position={[x, 0, -3.3]}>
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow material={mat(COLORS.olive)}>
        <boxGeometry args={[1.5, 0.72, 0.8]} />
      </mesh>
      <mesh position={[0, 0.74, 0]} material={mat(COLORS.bakelite, 0.7)}>
        <boxGeometry args={[1.54, 0.04, 0.84]} />
      </mesh>
      <mesh position={[0, 1.05, -0.28]} rotation={[-0.25, 0, 0]} castShadow material={mat(COLORS.bakelite)}>
        <boxGeometry args={[1.4, 0.58, 0.22]} />
      </mesh>
      {[-0.38, 0.38].map((sx) => (
        <mesh key={sx} position={[sx, 1.06, -0.16]} rotation={[-0.25, 0, 0]}>
          <planeGeometry args={[0.44, 0.33]} />
          <meshBasicMaterial map={screen} toneMapped={false} color={[1.1, 1.1, 1.1]} />
        </mesh>
      ))}
      <group position={[0, 0.88, 0.05]} rotation={[-1.1, 0, 0]}>
        <IndicatorBank cols={14} rows={2} seed={Math.abs(x * 13) + 3} gap={0.05} size={0.024} />
      </group>
    </group>
  )
}

/** Reloj de pared analógico. */
function WallClock({ x }: { x: number }) {
  return (
    <group position={[x, 3.4, WALL_Z + 0.06]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat(COLORS.black, 0.4)}>
        <cylinderGeometry args={[0.34, 0.34, 0.06, 24]} />
      </mesh>
      <mesh position={[0, 0, 0.032]} material={mat('#ece4cc', 0.6)}>
        <circleGeometry args={[0.3, 24]} />
      </mesh>
      <mesh position={[0, 0.08, 0.04]} rotation={[0, 0, -0.6]} material={mat(COLORS.black)}>
        <boxGeometry args={[0.02, 0.2, 0.005]} />
      </mesh>
      <mesh position={[0.06, -0.02, 0.042]} rotation={[0, 0, 1.9]} material={mat(COLORS.black)}>
        <boxGeometry args={[0.016, 0.26, 0.005]} />
      </mesh>
    </group>
  )
}

/** Sala: suelo, paredes de paneles, techo con fluorescentes y fila delantera. */
export function Room() {
  const floor = useFloorTexture()
  const screen = useTrenchScreen()
  const panels = useMemo(() => Array.from({ length: 14 }, (_, i) => -ROOM.w / 2 + 0.6 + i * 1.12), [])
  return (
    <Slot name="room">
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[ROOM.w, ROOM.back - WALL_Z]} />
          <meshStandardMaterial map={floor} roughness={0.85} />
        </mesh>
        {/* tarima de la fila delantera (más baja) */}
        {/* pared del fondo */}
        <mesh position={[0, ROOM.h / 2, WALL_Z]} receiveShadow material={mat(COLORS.wall, 0.95)}>
          <planeGeometry args={[ROOM.w, ROOM.h]} />
        </mesh>
        {/* paredes laterales con paneles verticales */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[(s * ROOM.w) / 2, ROOM.h / 2, (ROOM.back + WALL_Z) / 2]} rotation={[0, -s * Math.PI / 2, 0]} receiveShadow material={mat(COLORS.wall, 0.95)}>
              <planeGeometry args={[ROOM.back - WALL_Z, ROOM.h]} />
            </mesh>
            {panels.slice(0, 11).map((_, i) => (
              <mesh key={i} position={[(s * ROOM.w) / 2 - s * 0.03, 1.2, WALL_Z + 0.6 + i * 1.12]} rotation={[0, -s * Math.PI / 2, 0]} material={mat(COLORS.wallPanel, 0.9)}>
                <boxGeometry args={[1.04, 2.2, 0.04]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* zócalo de la pared del fondo */}
        {panels.map((x, i) => (
          <mesh key={i} position={[x, 0.9, WALL_Z + 0.03]} material={mat(COLORS.wallPanel, 0.9)}>
            <boxGeometry args={[1.04, 1.6, 0.04]} />
          </mesh>
        ))}
        <mesh position={[0, ROOM.h / 2, ROOM.back]} rotation={[0, Math.PI, 0]} material={mat(COLORS.wall, 0.95)}>
          <planeGeometry args={[ROOM.w, ROOM.h]} />
        </mesh>
        {/* techo */}
        <mesh position={[0, ROOM.h, (ROOM.back + WALL_Z) / 2]} rotation={[Math.PI / 2, 0, 0]} material={mat(COLORS.ceiling, 1)}>
          <planeGeometry args={[ROOM.w, ROOM.back - WALL_Z]} />
        </mesh>
        {/* luminarias fluorescentes */}
        {[-4.5, -1.5, 1.5].map((z) =>
          [-4, 0, 4].map((x) => (
            <group key={`${x}${z}`} position={[x, ROOM.h - 0.04, z]}>
              <mesh material={mat(COLORS.steel, 0.5, 0.4)}>
                <boxGeometry args={[2.2, 0.06, 0.5]} />
              </mesh>
              {[-0.12, 0.12].map((tz) => (
                <mesh key={tz} position={[0, -0.04, tz]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.025, 0.025, 2.0, 8]} />
                  <meshBasicMaterial color={[2.2, 2.1, 1.8]} toneMapped={false} />
                </mesh>
              ))}
            </group>
          )),
        )}
        {/* fila delantera ("trench"), sin operador */}
        {[-4.2, -2.3, -0.4, 1.5, 3.4].map((x) => (
          <TrenchConsole key={x} x={x + 0.4} screen={screen} />
        ))}
        {/* paneles laterales de estado en la pared del fondo */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 5.6, 3.0, WALL_Z + 0.06]}>
            <mesh material={mat(COLORS.black, 0.8)}>
              <boxGeometry args={[2.2, 1.5, 0.06]} />
            </mesh>
            <group position={[0, -0.1, 0.04]}>
              <IndicatorBank cols={10} rows={6} gap={0.17} size={0.11} seed={s > 0 ? 21 : 33} />
            </group>
            <Text font={FONT_PLACARD} fontSize={0.09} color="#d8ccb0" position={[0, 0.62, 0.04]} anchorX="center" anchorY="middle" letterSpacing={0.1}>
              {s < 0 ? 'ESTADO DE SISTEMAS' : 'RED DE SEGUIMIENTO'}
            </Text>
          </group>
        ))}
        <WallClock x={-5.6 + 0} />
        <WallClock x={5.6} />
      </group>
    </Slot>
  )
}
