import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { useNavigate } from 'react-router'
import type { Station } from '../lib/schemas'
import { useMission } from '../store/useMission'
import { fontsReady, getTerminal } from '../terminal/host'
import { createCRTMaterial, curvedScreenGeometry, distortUv } from './crt'
import { Keyboard } from './Keyboard'
import { computerTransform, SCREEN } from './layout'
import { COLORS, FONT_PLACARD, mat } from './materials'
import { Slot } from './Slot'

const HI = { w: 1280, h: 960, font: 34 }
const LO = { w: 640, h: 480, font: 17 }

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return { c, ctx, tex }
}

const screenGeo = curvedScreenGeometry(SCREEN.w, SCREEN.h)

/** Carcasa CRT voluminosa (procedural, si no hay monitor.glb). El frontal llega a SCREEN.front. */
function CrtHousing() {
  return (
    <group>
      {/* frontal */}
      <mesh position={[0, SCREEN.y, 0]} castShadow receiveShadow material={mat(COLORS.bakelite)}>
        <boxGeometry args={[0.64, 0.56, 0.08]} />
      </mesh>
      {/* marco de la pantalla */}
      {[
        [0, SCREEN.h / 2 + 0.018, 0.62, 0.036],
        [0, -SCREEN.h / 2 - 0.05, 0.62, 0.1],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x!, SCREEN.y + y!, 0.059]} material={mat(COLORS.bakeliteDark)}>
          <boxGeometry args={[Math.min(w!, SCREEN.w + 0.07), h!, 0.038]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * (SCREEN.w / 2 + 0.018), SCREEN.y, 0.059]}
          material={mat(COLORS.bakeliteDark)}
        >
          <boxGeometry args={[0.036, SCREEN.h + 0.07, 0.038]} />
        </mesh>
      ))}
      {/* trasera troncopiramidal */}
      <mesh
        position={[0, SCREEN.y + 0.01, -0.22]}
        rotation={[Math.PI / 2, Math.PI / 4, 0]}
        castShadow
        material={mat(COLORS.bakelite)}
      >
        <cylinderGeometry args={[0.38, 0.24, 0.36, 4, 1]} />
      </mesh>
      {/* peana */}
      <mesh
        position={[0, 0.025, -0.1]}
        castShadow
        receiveShadow
        material={mat(COLORS.gunmetal, 0.6, 0.3)}
      >
        <boxGeometry args={[0.4, 0.05, 0.36]} />
      </mesh>
      {/* mandos */}
      {[0.2, 0.25].map((x) => (
        <mesh
          key={x}
          position={[x, SCREEN.y - SCREEN.h / 2 - 0.05, 0.05]}
          rotation={[Math.PI / 2, 0, 0]}
          material={mat(COLORS.black, 0.5)}
        >
          <cylinderGeometry args={[0.014, 0.016, 0.02, 10]} />
        </mesh>
      ))}
    </group>
  )
}

export function Computer({ station }: { station: Station }) {
  const navigate = useNavigate()
  const term = useMemo(() => getTerminal(station), [station])
  const hi = useMemo(() => makeCanvas(HI.w, HI.h), [])
  const lo = useMemo(() => makeCanvas(LO.w, LO.h), [])
  const material = useMemo(() => createCRTMaterial(lo.tex), [lo])
  const { position, rotY } = useMemo(() => computerTransform(station), [station])
  const active = useMission((s) => s.active === station.id)
  const anyActive = useMission((s) => s.active !== null)
  const hovered = useMission((s) => s.hovered === station.id)
  const setHovered = useMission((s) => s.setHovered)
  const [ready, setReady] = useState(false)
  const mode = useRef<'hi' | 'lo' | null>(null)
  const acc = useRef(Math.random() * 0.25)

  useEffect(() => {
    void fontsReady.then(() => setReady(true))
    return () => {
      hi.tex.dispose()
      lo.tex.dispose()
      material.dispose()
    }
  }, [hi, lo, material])

  useEffect(() => {
    if (active) term.focus()
    else term.blur()
  }, [active, term])

  useFrame((state, dt) => {
    const u = material.uniforms
    u.time!.value = state.clock.elapsedTime
    const target = active ? 1.05 : hovered ? 1.45 : anyActive ? 0.55 : 1
    u.brightness!.value += (target - u.brightness!.value) * Math.min(1, dt * 6)
    const st = useMission.getState()
    u.alert!.value += ((st.launch !== 'idle' ? 0.25 : 0) - u.alert!.value) * Math.min(1, dt * 3)
    if (!ready) return
    const want = active ? 'hi' : 'lo'
    const cv = want === 'hi' ? hi : lo
    if (mode.current !== want) {
      mode.current = want
      const m = want === 'hi' ? HI : LO
      term.resize(cv.ctx, m.w, m.h, m.font)
      u.map!.value = cv.tex
    }
    if (active) {
      term.update(dt)
      if (term.needsRender()) {
        term.render(cv.ctx)
        cv.tex.needsUpdate = true
      }
    } else {
      acc.current += dt
      if (acc.current > 1 / 4) {
        term.update(acc.current)
        term.render(cv.ctx)
        cv.tex.needsUpdate = true
        acc.current = 0
      }
    }
  })

  const toCanvas = (e: ThreeEvent<PointerEvent | MouseEvent>): [number, number] | null => {
    if (!e.uv) return null
    const [u, v] = distortUv(e.uv.x, e.uv.y)
    return [u * term.W, (1 - v) * term.H]
  }

  const onScreen = (type: 'down' | 'move' | 'up') => (e: ThreeEvent<PointerEvent>) => {
    if (!active) return
    e.stopPropagation()
    const p = toCanvas(e)
    if (p) term.pointer(type, p[0], p[1])
  }

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <group
        onPointerOver={(e) => {
          e.stopPropagation()
          if (!active) setHovered(station.id)
          document.body.style.cursor = active ? 'text' : 'pointer'
        }}
        onPointerOut={() => {
          setHovered(null)
          document.body.style.cursor = ''
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (!active) navigate(`/t/${station.id}`)
        }}
      >
        <group rotation={[-0.06, 0, 0]}>
          <Slot name="monitor">
            <CrtHousing />
          </Slot>
          <mesh
            geometry={screenGeo}
            material={material}
            position={[0, SCREEN.y, SCREEN.z]}
            onPointerDown={onScreen('down')}
            onPointerMove={onScreen('move')}
            onPointerUp={onScreen('up')}
          />
          {/* placa del puesto */}
          <mesh
            position={[-0.08, SCREEN.y - SCREEN.h / 2 - 0.05, SCREEN.front + 0.002]}
            material={mat('#23261f', 0.4, 0.4)}
          >
            <boxGeometry args={[0.3, 0.032, 0.008]} />
          </mesh>
          <Text
            font={FONT_PLACARD}
            fontSize={0.0125}
            color="#d9cfb2"
            position={[-0.08, SCREEN.y - SCREEN.h / 2 - 0.05, SCREEN.front + 0.0065]}
            anchorX="center"
            anchorY="middle"
            maxWidth={0.29}
          >
            {station.placard}
          </Text>
        </group>
        <group position={[0, 0.012, 0.25]} rotation={[0.08, 0, 0]}>
          <Slot name="keyboard" render={(m) => <Keyboard station={station.id} model={m} />}>
            <Keyboard station={station.id} />
          </Slot>
        </group>
      </group>
      {hovered && !active && (
        <group position={[0, 0.74, 0.12]} rotation={[-0.15, 0, 0]}>
          <mesh material={mat('#1b1e18', 0.5)}>
            <boxGeometry args={[0.66, 0.11, 0.012]} />
          </mesh>
          <Text
            font={FONT_PLACARD}
            fontSize={0.04}
            color="#ffd88a"
            position={[0, 0, 0.007]}
            anchorX="center"
            anchorY="middle"
          >
            {station.placard}
          </Text>
        </group>
      )}
    </group>
  )
}
