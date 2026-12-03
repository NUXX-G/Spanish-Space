import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import * as THREE from 'three'
import { stations } from '../lib/content'
import { useMission } from '../store/useMission'
import { screenPose, SCREEN } from './layout'

const OVERVIEW = { pos: new THREE.Vector3(0, 3.45, 5.9), target: new THREE.Vector3(0, 1.6, -2.6) }

type Pose = { pos: THREE.Vector3; target: THREE.Vector3 }

/** Encuadre de un ordenador: la pantalla casi llena, dejando ver carcasa, teclado y consola. */
function framing(id: string, cam: THREE.PerspectiveCamera): Pose | null {
  const st = stations.find((s) => s.id === id)
  if (!st) return null
  const { center, normal } = screenPose(st)
  const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
  const hFit = SCREEN.h / 0.72 / (2 * tan)
  const wFit = SCREEN.w / 0.8 / (2 * tan * cam.aspect)
  const dist = Math.max(hFit, wFit)
  const up = new THREE.Vector3(0, 1, 0)
  const pos = center
    .clone()
    .addScaledVector(normal, dist)
    .addScaledVector(up, dist * 0.12)
  const target = center.clone().addScaledVector(up, -SCREEN.h * 0.04)
  return { pos, target }
}

/** Cámara: vista general con parallax, vuelos GSAP a cada ordenador y temblor en el despegue. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const active = useMission((s) => s.active)
  const reduced = useMission((s) => s.reducedMotion)
  const pose = useRef<Pose>({ pos: OVERVIEW.pos.clone(), target: OVERVIEW.target.clone() })
  const overview = useRef(1)
  const first = useRef(true)
  const look = useRef(new THREE.Vector3())

  useEffect(() => {
    const dest = (active && framing(active, camera)) || OVERVIEW
    const toOverview = !active
    const p = pose.current
    if (first.current) {
      first.current = false
      p.pos.copy(dest.pos)
      p.target.copy(dest.target)
      overview.current = toOverview ? 1 : 0
      return
    }
    if (reduced) {
      const fade = document.getElementById('fade')
      fade?.classList.add('on')
      const id = window.setTimeout(() => {
        p.pos.copy(dest.pos)
        p.target.copy(dest.target)
        overview.current = toOverview ? 1 : 0
        fade?.classList.remove('on')
      }, 260)
      return () => window.clearTimeout(id)
    }
    const tl = gsap.timeline({ defaults: { duration: 1.4, ease: 'power3.inOut' } })
    tl.to(p.pos, { x: dest.pos.x, y: dest.pos.y, z: dest.pos.z }, 0)
    tl.to(p.target, { x: dest.target.x, y: dest.target.y, z: dest.target.z }, 0)
    tl.to(overview, { current: toOverview ? 1 : 0, duration: 0.8 }, toOverview ? 0.6 : 0)
    return () => {
      tl.kill()
    }
    // size: reencuadra si cambia el tamaño de la ventana
  }, [active, camera, reduced, size.width, size.height])

  useFrame((state) => {
    const p = pose.current
    const w = overview.current
    const px = state.pointer.x * 0.35 * w
    const py = state.pointer.y * 0.18 * w
    camera.position.set(p.pos.x + px, p.pos.y + py, p.pos.z)
    look.current.copy(p.target)
    camera.lookAt(look.current.x + px * 0.4, look.current.y + py * 0.3, look.current.z)
    const st = useMission.getState()
    if (
      !st.reducedMotion &&
      (st.launch === 'liftoff' || (st.launch === 'countdown' && st.countdown <= 2))
    ) {
      const t = state.clock.elapsedTime
      const amp = st.launch === 'liftoff' ? 0.012 : 0.004
      camera.position.x += Math.sin(t * 47) * amp
      camera.position.y += Math.sin(t * 59 + 1) * amp
      camera.rotation.z += Math.sin(t * 31) * amp * 0.6
    }
  })
  return null
}
