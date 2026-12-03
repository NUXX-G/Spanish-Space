import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { formatMET, useMission } from '../store/useMission'
import { COLORS, mat } from './materials'

const LIGHT_COLORS = ['#ffcc55', '#7dff9a', '#ff5a3c', '#f4f0e0', '#6ab8ff']
const boxGeo = new THREE.BoxGeometry(1, 1, 1)
const lightMat = new THREE.MeshBasicMaterial({ toneMapped: false })

/** Banco de luces de estado instanciadas que parpadean. */
export function IndicatorBank({
  cols,
  rows,
  gap = 0.034,
  size = 0.02,
  seed = 1,
}: {
  cols: number
  rows: number
  gap?: number
  size?: number
  seed?: number
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const n = cols * rows
  const base = useMemo(() => {
    let s = seed * 9973
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    return Array.from({ length: n }, () => ({
      color: LIGHT_COLORS[Math.floor(r() * LIGHT_COLORS.length)]!,
      rate: 0.3 + r() * 2.5,
      phase: r() * 10,
      on: r() > 0.35,
    }))
  }, [n, seed])
  const tmp = useMemo(() => new THREE.Color(), [])
  const acc = useRef(0)

  useEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      d.position.set(
        ((i % cols) - (cols - 1) / 2) * gap,
        (Math.floor(i / cols) - (rows - 1) / 2) * gap,
        0,
      )
      d.scale.set(size, size, 0.006)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }, [cols, rows, gap, size, n])

  useFrame((state, dt) => {
    acc.current += dt
    if (acc.current < 0.12) return
    acc.current = 0
    const m = ref.current
    if (!m) return
    const t = state.clock.elapsedTime
    const alert = useMission.getState().launch !== 'idle'
    base.forEach((b, i) => {
      const lit = alert
        ? Math.sin(t * 12 + b.phase) > 0
        : b.on && Math.sin(t * b.rate + b.phase) > -0.6
      tmp.set(alert ? '#ff3020' : b.color).multiplyScalar(lit ? 1.6 : 0.08)
      m.setColorAt(i, tmp)
    })
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })

  return <instancedMesh ref={ref} args={[boxGeo, lightMat, n]} />
}

/** Fila de interruptores de palanca decorativos (instanciados). */
export function ToggleRow({ count, gap = 0.045 }: { count: number; gap?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.004, 0.006, 0.04, 6)
    g.translate(0, 0.02, 0)
    return g
  }, [])
  useEffect(() => {
    const m = ref.current
    if (!m) return
    const d = new THREE.Object3D()
    for (let i = 0; i < count; i++) {
      d.position.set((i - (count - 1) / 2) * gap, 0, 0)
      d.rotation.set(i % 3 === 0 ? -0.5 : 0.5, 0, 0)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }, [count, gap])
  return <instancedMesh ref={ref} args={[geo, mat(COLORS.steel, 0.3, 0.8), count]} castShadow />
}

/** Dial analógico con aguja; en el lanzamiento se vuelve loco. */
export function Dial({ radius = 0.05, seed = 0 }: { radius?: number; seed?: number }) {
  const needle = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    if (!needle.current) return
    const t = state.clock.elapsedTime
    const launch = useMission.getState().launch
    const wild = launch !== 'idle'
    const target = wild
      ? Math.sin(t * (9 + seed)) * 1.9 + Math.sin(t * 23 + seed) * 0.6
      : Math.sin(t * 0.4 + seed) * 0.5 + Math.sin(t * 1.7 + seed * 3) * 0.08
    needle.current.rotation.z += (-target - needle.current.rotation.z) * 0.2
  })
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat(COLORS.black, 0.5)}>
        <cylinderGeometry args={[radius * 1.15, radius * 1.15, 0.014, 20]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.008]} material={mat('#efe6cc', 0.7)}>
        <cylinderGeometry args={[radius, radius, 0.004, 20]} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => {
        const a = -1.9 + (i / 8) * 3.8
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * radius * 0.8, Math.cos(a) * radius * 0.8, 0.011]}
            rotation={[0, 0, -a]}
            material={mat(COLORS.black)}
          >
            <boxGeometry args={[0.002, radius * 0.18, 0.001]} />
          </mesh>
        )
      })}
      <mesh ref={needle} position={[0, 0, 0.013]} material={mat(COLORS.red, 0.5)}>
        <boxGeometry args={[0.003, radius * 1.6, 0.002]} />
      </mesh>
    </group>
  )
}

/** Display nixie con el Mission Elapsed Time (canvas → textura, se redibuja 1 vez/s). */
export function NixieMET({ width = 0.42 }: { width?: number }) {
  const { tex, ctx, c } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 96
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return { tex, ctx: c.getContext('2d')!, c }
  }, [])
  const last = useRef('')
  useEffect(() => () => tex.dispose(), [tex])
  useFrame(() => {
    const st = useMission.getState()
    const txt =
      st.launch === 'countdown'
        ? `T- 000:00:00:${String(st.countdown).padStart(2, '0')}`
        : formatMET(performance.now() - st.metEpoch)
    if (txt === last.current) return
    last.current = txt
    ctx.fillStyle = '#140a05'
    ctx.fillRect(0, 0, c.width, c.height)
    const chars = txt.split('')
    const cw = c.width / chars.length
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.font = '80px VT323, monospace'
    chars.forEach((ch, i) => {
      const x = cw * i + cw / 2
      // tubo
      ctx.fillStyle = '#22130a'
      if (ch !== ':' && ch !== ' ') ctx.fillRect(x - cw / 2 + 2, 6, cw - 4, c.height - 12)
      ctx.shadowColor = '#ff7a1a'
      ctx.shadowBlur = 14
      ctx.fillStyle = '#ffb066'
      ctx.fillText(ch, x, c.height / 2 + 4)
      ctx.shadowBlur = 0
    })
    tex.needsUpdate = true
  })
  const h = (width * 96) / 512
  return (
    <group>
      <mesh position={[0, 0, -0.012]} material={mat(COLORS.black, 0.6)}>
        <boxGeometry args={[width + 0.03, h + 0.03, 0.02]} />
      </mesh>
      <mesh>
        <planeGeometry args={[width, h]} />
        <meshBasicMaterial map={tex} toneMapped={false} color={[1.6, 1.6, 1.6]} />
      </mesh>
    </group>
  )
}
