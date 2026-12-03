import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ROCKET } from '../lib/rocketSpec'
import { COLORS, mat } from './materials'

/** Geometrías del cohete procedural (mismas medidas que el wireframe del Hangar). */
function useRocketGeometry() {
  return useMemo(() => {
    const lathe = (p: readonly (readonly [number, number])[], seg = 20) =>
      new THREE.LatheGeometry(
        p.map(([r, y]) => new THREE.Vector2(r, y)),
        seg,
      )
    const finShape = new THREE.Shape()
    const o = ROCKET.fin.outline
    finShape.moveTo(o[0]![0], o[0]![1])
    for (const [r, y] of o.slice(1)) finShape.lineTo(r, y)
    finShape.closePath()
    const fin = new THREE.ExtrudeGeometry(finShape, {
      depth: ROCKET.fin.thickness,
      bevelEnabled: false,
    })
    fin.translate(0, 0, -ROCKET.fin.thickness / 2)
    return {
      nozzle: lathe(ROCKET.nozzle),
      body: new THREE.CylinderGeometry(ROCKET.bodyR, ROCKET.bodyR, 1.0, 20).translate(0, 0.54, 0),
      bay: new THREE.CylinderGeometry(0.103, 0.103, 0.16, 20).translate(0, 1.12, 0),
      nose: lathe(ROCKET.nose),
      fin,
    }
  }, [])
}

/** Cohete procedural: cuerpo, ojiva, 4 aletas y tobera. */
export function RocketMesh() {
  const g = useRocketGeometry()
  return (
    <group>
      <mesh geometry={g.nozzle} material={mat('#4a4a4a', 0.4, 0.8)} castShadow name="tobera" />
      <mesh geometry={g.body} material={mat('#ece6d6', 0.6)} castShadow name="cuerpo" />
      <mesh geometry={g.bay} material={mat(COLORS.black, 0.6)} castShadow name="bahia-avionica" />
      <mesh geometry={g.nose} material={mat('#c8321f', 0.55)} castShadow name="ojiva" />
      {Array.from({ length: ROCKET.fin.count }, (_, i) => (
        <mesh
          key={i}
          geometry={g.fin}
          rotation={[0, -((i / ROCKET.fin.count) * Math.PI * 2 + Math.PI / 4), 0]}
          material={mat('#c8321f', 0.55)}
          castShadow
          name={`aleta-${i + 1}`}
        />
      ))}
    </group>
  )
}

const flameMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(4, 2.2, 0.6),
  toneMapped: false,
  transparent: true,
  opacity: 0.95,
})
const coreMat = new THREE.MeshBasicMaterial({
  color: new THREE.Color(6, 5, 3.5),
  toneMapped: false,
})

/** Llama de la tobera que parpadea. */
export function Flame({ scale = 1 }: { scale?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((s) => {
    if (!ref.current) return
    const f =
      1 + Math.sin(s.clock.elapsedTime * 50) * 0.12 + Math.sin(s.clock.elapsedTime * 31) * 0.08
    ref.current.scale.set(scale, scale * f, scale)
  })
  return (
    <group ref={ref} position={[0, -0.11, 0]} rotation={[Math.PI, 0, 0]}>
      <mesh position={[0, 0.3, 0]} material={flameMat}>
        <coneGeometry args={[0.07, 0.6, 12, 1, true]} />
      </mesh>
      <mesh position={[0, 0.15, 0]} material={coreMat}>
        <coneGeometry args={[0.04, 0.3, 10]} />
      </mesh>
    </group>
  )
}

const SMOKE = 160
/** Humo de partículas instanciadas: nacen en la tobera y se expanden. */
export function Smoke({
  emitter,
  count = SMOKE,
}: {
  emitter: React.RefObject<THREE.Object3D | null>
  count?: number
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const parts = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        p: new THREE.Vector3(0, -100, 0),
        v: new THREE.Vector3(),
        age: 99,
        life: 2 + Math.random() * 2,
      })),
    [count],
  )
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const next = useRef(0)
  useFrame((_, dt) => {
    const m = ref.current
    const e = emitter.current
    if (!m || !e) return
    e.getWorldPosition(tmp)
    for (let k = 0; k < 4; k++) {
      const s = parts[next.current]!
      next.current = (next.current + 1) % parts.length
      s.p.copy(tmp)
      s.v.set((Math.random() - 0.5) * 1.2, -1.5 - Math.random(), (Math.random() - 0.5) * 1.2)
      s.age = 0
    }
    parts.forEach((s, i) => {
      s.age += dt
      if (s.p.y < 0.05) {
        s.v.y = Math.abs(s.v.y) * 0.05
        s.v.x *= 1.04
        s.v.z *= 1.04
      }
      s.p.addScaledVector(s.v, dt)
      s.v.multiplyScalar(0.985)
      const k = Math.min(1, s.age / s.life)
      dummy.position.copy(s.p)
      dummy.scale.setScalar(s.age > s.life ? 0 : 0.08 + k * 0.6)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#cfc8bb"
        roughness={1}
        transparent
        opacity={0.55}
        depthWrite={false}
      />
    </instancedMesh>
  )
}
