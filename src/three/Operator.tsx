import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useMission } from '../store/useMission'
import { DESK_FRONT_Z } from './layout'
import { COLORS, mat } from './materials'

type Rig = {
  torso: THREE.Object3D | null
  head: THREE.Object3D | null
  armL: THREE.Object3D | null
  armR: THREE.Object3D | null
}

/**
 * Operador sentado de espaldas, con cascos y micro. Respira, gira la cabeza y teclea.
 * Con `model` (operator.glb) anima sus nodos torso, cabeza, brazo_izq y brazo_der;
 * si no, pinta el maniquí procedural.
 */
export function Operator({
  x,
  station,
  seed,
  model,
}: {
  x: number
  station: string
  seed: number
  model?: THREE.Object3D
}) {
  const torso = useRef<THREE.Object3D>(null)
  const head = useRef<THREE.Object3D>(null)
  const armL = useRef<THREE.Object3D>(null)
  const armR = useRef<THREE.Object3D>(null)
  const rig = useMemo<Rig | null>(
    () =>
      model
        ? {
            torso: model.getObjectByName('torso') ?? null,
            head: model.getObjectByName('cabeza') ?? null,
            armL: model.getObjectByName('brazo_izq') ?? null,
            armR: model.getObjectByName('brazo_der') ?? null,
          }
        : null,
    [model],
  )
  if (rig) {
    torso.current = rig.torso
    head.current = rig.head
    armL.current = rig.armL
    armR.current = rig.armR
  }
  const typing = useRef(0)
  const nextType = useRef(2 + seed)

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    if (t > nextType.current) {
      typing.current = 1.5 + Math.random() * 2
      nextType.current = t + 5 + Math.random() * 7
    }
    const st = useMission.getState()
    const myActive = st.active !== null && st.keyPulse?.station === st.active
    if (myActive && st.keyPulse && st.active?.length) typing.current = Math.max(typing.current, 0.2)
    typing.current = Math.max(0, typing.current - dt)
    const typ = typing.current > 0 ? 1 : 0
    if (torso.current) {
      const b = Math.sin(t * 1.6 + seed) * 0.006
      torso.current.position.y = 0.52 + b
      torso.current.rotation.x = -0.1 + b
    }
    if (head.current) {
      const launch = st.launch !== 'idle'
      head.current.rotation.y = launch
        ? Math.sin(t * 0.8) * 0.4
        : Math.sin(t * 0.23 + seed * 2) * 0.35 + Math.sin(t * 0.07) * 0.15
      head.current.rotation.x = -0.15 + Math.sin(t * 0.31 + seed) * 0.05 - typ * 0.12
    }
    if (armL.current && armR.current) {
      armL.current.rotation.x = 1.22 + typ * Math.sin(t * 22) * 0.06
      armR.current.rotation.x = 1.22 + typ * Math.sin(t * 19 + 1) * 0.06
    }
  })

  if (model)
    return (
      <group position={[x, 0, DESK_FRONT_Z + 0.42]}>
        <primitive object={model} />
        <group name={`operator-${station}`} />
      </group>
    )

  const shirt = mat(COLORS.shirt, 0.9)
  const skin = mat(COLORS.skin, 0.75)
  const dark = mat(COLORS.black, 0.45, 0.2)
  return (
    <group position={[x, 0, DESK_FRONT_Z + 0.42]}>
      {/* silla */}
      <group>
        <mesh position={[0, 0.46, 0]} castShadow material={mat(COLORS.gunmetal, 0.7)}>
          <boxGeometry args={[0.46, 0.07, 0.44]} />
        </mesh>
        <mesh
          position={[0, 0.78, 0.22]}
          rotation={[0.1, 0, 0]}
          castShadow
          material={mat(COLORS.gunmetal, 0.7)}
        >
          <boxGeometry args={[0.44, 0.5, 0.06]} />
        </mesh>
        <mesh position={[0, 0.22, 0]} material={mat(COLORS.steel, 0.3, 0.8)}>
          <cylinderGeometry args={[0.025, 0.025, 0.42, 8]} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={i}
            position={[
              Math.cos((i / 5) * Math.PI * 2) * 0.16,
              0.03,
              Math.sin((i / 5) * Math.PI * 2) * 0.16,
            ]}
            rotation={[0, -(i / 5) * Math.PI * 2, 0]}
            material={mat(COLORS.steel, 0.3, 0.8)}
          >
            <boxGeometry args={[0.32, 0.03, 0.04]} />
          </mesh>
        ))}
      </group>
      {/* piernas */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh
            position={[s * 0.1, 0.52, -0.16]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
            material={mat(COLORS.trousers)}
          >
            <capsuleGeometry args={[0.065, 0.3, 4, 8]} />
          </mesh>
          <mesh position={[s * 0.1, 0.26, -0.36]} castShadow material={mat(COLORS.trousers)}>
            <capsuleGeometry args={[0.055, 0.36, 4, 8]} />
          </mesh>
        </group>
      ))}
      {/* torso */}
      <group ref={torso} position={[0, 0.52, 0.04]}>
        <mesh position={[0, 0.27, 0]} castShadow material={shirt}>
          <capsuleGeometry args={[0.16, 0.3, 4, 10]} />
        </mesh>
        <mesh position={[0, 0.3, -0.155]} material={mat(COLORS.tie, 0.7)}>
          <boxGeometry args={[0.04, 0.26, 0.01]} />
        </mesh>
        {/* brazos hacia el teclado */}
        {(
          [
            [-1, armL],
            [1, armR],
          ] as const
        ).map(([s, ref]) => (
          <group key={s} ref={ref} position={[s * 0.21, 0.42, 0]} rotation={[1.22, 0, -s * 0.1]}>
            <mesh position={[0, -0.15, 0]} castShadow material={shirt}>
              <capsuleGeometry args={[0.05, 0.22, 4, 8]} />
            </mesh>
            <mesh position={[0, -0.43, 0]} castShadow material={skin}>
              <capsuleGeometry args={[0.038, 0.24, 4, 8]} />
            </mesh>
          </group>
        ))}
        {/* cabeza */}
        <group ref={head} position={[0, 0.58, 0]}>
          <mesh position={[0, -0.08, 0]} material={skin}>
            <cylinderGeometry args={[0.05, 0.055, 0.08, 8]} />
          </mesh>
          <mesh castShadow material={skin}>
            <icosahedronGeometry args={[0.105, 1]} />
          </mesh>
          <mesh
            position={[0, 0.025, 0.012]}
            scale={[1.02, 0.85, 1.03]}
            material={mat(COLORS.hair, 0.95)}
          >
            <icosahedronGeometry args={[0.105, 1]} />
          </mesh>
          {/* cascos */}
          <mesh position={[0, 0.02, 0]} rotation={[0, 0, 0]} material={dark}>
            <torusGeometry args={[0.122, 0.012, 6, 16, Math.PI]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[s * 0.118, -0.01, 0]}
              rotation={[0, 0, Math.PI / 2]}
              castShadow
              material={dark}
            >
              <cylinderGeometry args={[0.045, 0.045, 0.035, 12]} />
            </mesh>
          ))}
          {/* micro */}
          <mesh position={[0.1, -0.06, -0.07]} rotation={[0.4, 0.5, 0.2]} material={dark}>
            <cylinderGeometry args={[0.005, 0.005, 0.16, 5]} />
          </mesh>
          <mesh position={[0.05, -0.09, -0.13]} material={dark}>
            <sphereGeometry args={[0.014, 8, 6]} />
          </mesh>
        </group>
      </group>
      <group name={`operator-${station}`} />
    </group>
  )
}
