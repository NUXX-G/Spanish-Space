import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useMission } from '../store/useMission'
import { COLORS, mat } from './materials'

type KeyDef = { code: string; w: number; color: string }

const U = 0.03 // tamaño de una tecla (m)
const row = (codes: string[], color = COLORS.keyLight): KeyDef[] =>
  codes.map((code) => ({ code, w: 1, color }))
const fk = Array.from({ length: 10 }, (_, i) => `F${i + 1}`)

/** Distribución de teclado (códigos de KeyboardEvent.code). */
const LAYOUT: KeyDef[][] = [
  [{ code: 'Escape', w: 1.25, color: COLORS.red }, ...row(fk, COLORS.keyOrange)],
  [
    ...row(['Backquote', ...'1234567890'.split('').map((d) => `Digit${d}`), 'Minus', 'Equal']),
    { code: 'Backspace', w: 2, color: COLORS.keyDark },
  ],
  [
    { code: 'Tab', w: 1.5, color: COLORS.keyDark },
    ...row('QWERTYUIOP'.split('').map((c) => `Key${c}`)),
    ...row(['BracketLeft', 'BracketRight']),
  ],
  [
    { code: 'CapsLock', w: 1.75, color: COLORS.keyDark },
    ...row('ASDFGHJKL'.split('').map((c) => `Key${c}`)),
    ...row(['Semicolon']),
    { code: 'Enter', w: 2.25, color: COLORS.keyOrange },
  ],
  [
    { code: 'ShiftLeft', w: 2.25, color: COLORS.keyDark },
    ...row('ZXCVBNM'.split('').map((c) => `Key${c}`)),
    ...row(['Comma', 'Period', 'Slash']),
    { code: 'ShiftRight', w: 2.25, color: COLORS.keyDark },
  ],
  [{ code: 'Space', w: 7, color: COLORS.keyLight }],
]
const ARROWS: [string, number, number][] = [
  ['ArrowUp', 1, 4],
  ['ArrowLeft', 0, 5],
  ['ArrowDown', 1, 5],
  ['ArrowRight', 2, 5],
]

type Placed = { code: string; x: number; z: number; w: number; color: string }

function place(): Placed[] {
  const out: Placed[] = []
  const widths = LAYOUT.map((r) => r.reduce((s, k) => s + k.w, 0))
  const maxW = Math.max(...widths)
  LAYOUT.forEach((r, ri) => {
    let x = -maxW / 2 - 1.8 + (ri === 5 ? (maxW - 7) / 2 : 0)
    for (const k of r) {
      out.push({ code: k.code, x: (x + k.w / 2) * U, z: ri * U * 1.05, w: k.w, color: k.color })
      x += k.w
    }
  })
  for (const [code, cx, ri] of ARROWS)
    out.push({ code, x: (maxW / 2 - 1.3 + cx) * U, z: ri * U * 1.05, w: 1, color: COLORS.keyDark })
  return out
}

const KEYS = place()
const keyGeo = new THREE.BoxGeometry(1, 1, 1)
keyGeo.translate(0, 0.5, 0)

/** Piezas del teclado de Blender (keyboard.glb): carcasa y una tecla 1U normalizada. */
function useKeyboardModel(model?: THREE.Object3D) {
  return useMemo(() => {
    if (!model) return null
    const key = model.getObjectByName('tecla') as THREE.Mesh | undefined
    if (!key?.isMesh) return null
    const body = model.clone(true)
    body.getObjectByName('tecla')?.removeFromParent()
    return { body, geo: key.geometry, mat: key.material as THREE.Material }
  }, [model])
}

/**
 * Teclado con teclas individuales instanciadas; la tecla pulsada baja.
 * Con `model` usa la carcasa y la tecla esculpida del .glb.
 */
export function Keyboard({ station, model }: { station: string; model?: THREE.Object3D }) {
  const parts = useKeyboardModel(model)
  const ref = useRef<THREE.InstancedMesh>(null)
  const press = useRef(new Float32Array(KEYS.length))
  const index = useMemo(() => new Map(KEYS.map((k, i) => [k.code, i])), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const animating = useRef(true)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const c = new THREE.Color()
    KEYS.forEach((k, i) => mesh.setColorAt(i, c.set(k.color)))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return useMission.subscribe((s, prev) => {
      if (s.keyPulse && s.keyPulse !== prev.keyPulse && s.keyPulse.station === station) {
        const i = index.get(s.keyPulse.code)
        if (i !== undefined) {
          press.current[i] = 1
          animating.current = true
        }
      }
    })
  }, [index, station])

  useFrame((_, dt) => {
    const mesh = ref.current
    if (!mesh || !animating.current) return
    let any = false
    KEYS.forEach((k, i) => {
      const p = press.current[i]!
      if (p > 0) {
        press.current[i] = Math.max(0, p - dt * 7)
        any = true
      }
      dummy.position.set(k.x, -press.current[i]! * 0.008, k.z)
      dummy.scale.set(k.w * U - 0.004, 0.014, U * 0.92)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    animating.current = any
  })

  const width = 16.5 * U
  if (parts)
    return (
      <group>
        <primitive object={parts.body} />
        <instancedMesh
          ref={ref}
          args={[parts.geo, parts.mat, KEYS.length]}
          position={[0, 0.008, 0]}
          castShadow
        />
      </group>
    )
  return (
    <group>
      {/* carcasa */}
      <mesh
        position={[0, -0.008, 2.6 * U]}
        castShadow
        receiveShadow
        material={mat(COLORS.bakeliteDark)}
      >
        <boxGeometry args={[width + 0.06, 0.03, 6.6 * U + 0.03]} />
      </mesh>
      <instancedMesh
        ref={ref}
        args={[keyGeo, mat('#ffffff', 0.6), KEYS.length]}
        position={[0, 0.008, 0]}
        castShadow
      />
    </group>
  )
}
