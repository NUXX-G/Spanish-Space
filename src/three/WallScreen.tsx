import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PerspectiveCamera, RenderTexture, Text } from '@react-three/drei'
import * as THREE from 'three'
import { LAUNCH_SITE, PROJECT_NAME } from '../config'
import { loadFlight, loadFlightIndex } from '../lib/content'
import { WORLD_ROWS } from '../lib/worldmap'
import { formatMET, useMission } from '../store/useMission'
import { indexAt, trackOf, type FlightTrack } from '../terminal/apps/telemetry'
import { WALL_Z } from './layout'
import { COLORS, FONT_PLACARD, mat } from './materials'
import { Flame, RocketMesh, Smoke } from './Rocket'
import { Slot } from './Slot'

const W = 2048
const H = 860
const INK = '#bfe7e0'
const DIM = '#3d6d6a'
const AMBER = '#ffb347'

let mapLayer: HTMLCanvasElement | null = null
const MX = 40
const MY = 90
const MW = W - 80
const MH = H - 130
const mapX = (lon: number) => MX + ((lon + 180) / 360) * MW
const mapY = (lat: number) => MY + ((80 - lat) / 140) * MH

/** Capa estática del mapa (rejilla + continentes): se dibuja una sola vez. */
function baseMap(): HTMLCanvasElement {
  if (mapLayer) return mapLayer
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  const X = mapX
  const Y = mapY
  ctx.fillStyle = '#071214'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = DIM
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 8])
  ctx.beginPath()
  for (let lon = -180; lon <= 180; lon += 30) {
    ctx.moveTo(X(lon), Y(80))
    ctx.lineTo(X(lon), Y(-60))
  }
  for (let lat = -60; lat <= 80; lat += 20) {
    ctx.moveTo(X(-180), Y(lat))
    ctx.lineTo(X(180), Y(lat))
  }
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = INK
  ctx.beginPath()
  for (const [lat, ranges] of WORLD_ROWS) {
    for (const [a, b] of ranges) {
      for (let col = a; col <= b; col++) {
        for (let sy = 0; sy < 2; sy++)
          for (let sx = 0; sx < 2; sx++) {
            const x = X(-180 + col * 5 + sx * 2.5 + 1.25)
            const y = Y(lat - sy * 2.5 - 1.25)
            ctx.moveTo(x + 3.2, y)
            ctx.arc(x, y, 3.2, 0, Math.PI * 2)
          }
      }
    }
  }
  ctx.fill()
  mapLayer = c
  return c
}

function drawMap(ctx: CanvasRenderingContext2D, tr: FlightTrack | null, t: number) {
  const site = LAUNCH_SITE
  const X = mapX
  const Y = mapY
  ctx.drawImage(baseMap(), 0, 0)
  // órbita decorativa sinusoidal (como en los paneles de seguimiento)
  ctx.strokeStyle = 'rgba(255,179,71,0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let lon = -180; lon <= 180; lon += 3) {
    const lat = Math.sin(((lon + t * 6) * Math.PI) / 180) * 32
    if (lon === -180) ctx.moveTo(X(lon), Y(lat))
    else ctx.lineTo(X(lon), Y(lat))
  }
  ctx.stroke()
  {
    const sx = X(site.lon)
    const sy = Y(site.lat)
    const pulse = 12 + ((t * 20) % 30)
    ctx.strokeStyle = AMBER
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(sx, sy, pulse, 0, Math.PI * 2)
    ctx.moveTo(sx - 26, sy)
    ctx.lineTo(sx + 26, sy)
    ctx.moveTo(sx, sy - 26)
    ctx.lineTo(sx, sy + 26)
    ctx.stroke()
    ctx.fillStyle = AMBER
    ctx.font = '34px VT323, monospace'
    ctx.fillText(site.name, sx + 34, sy - 64)
    ctx.fillText('PRÓXIMO LANZAMIENTO: PRONTO', sx + 34, sy - 26)
    ctx.fillText(
      `${site.lat.toFixed(3)}N ${Math.abs(site.lon).toFixed(3)}${site.lon < 0 ? 'W' : 'E'}`,
      sx + 34,
      sy + 14,
    )
  }
  // recuadro con la trayectoria
  if (tr) {
    const bx = W - 560
    const by = H - 330
    ctx.fillStyle = 'rgba(7,18,20,0.92)'
    ctx.fillRect(bx, by, 520, 280)
    drawTrajectory(ctx, tr, { x: bx, y: by, w: 520, h: 280 }, useMission.getState().flightTime, 26)
    ctx.fillStyle = AMBER
    ctx.font = '26px VT323, monospace'
    ctx.fillText('VUELO SIMULADO', bx + 300, by + 58)
  }
}

function drawTrajectory(
  ctx: CanvasRenderingContext2D,
  tr: FlightTrack,
  r: { x: number; y: number; w: number; h: number },
  time: number,
  fs: number,
) {
  ctx.strokeStyle = DIM
  ctx.lineWidth = 2
  ctx.strokeRect(r.x, r.y, r.w, r.h)
  const pad = fs * 1.6
  const X = (v: number) => r.x + pad + (v / tr.maxRange) * (r.w - pad * 2)
  const Y = (v: number) => r.y + r.h - pad - (v / (tr.maxAlt * 1.08)) * (r.h - pad * 2.4)
  ctx.beginPath()
  ctx.moveTo(r.x + pad, Y(0))
  ctx.lineTo(r.x + r.w - pad, Y(0))
  ctx.stroke()
  const idx = indexAt(tr, time)
  const step = Math.max(1, Math.floor(tr.t.length / 600))
  ctx.setLineDash([6, 6])
  ctx.strokeStyle = DIM
  ctx.beginPath()
  for (let i = 0; i < tr.t.length; i += step) {
    if (i === 0) ctx.moveTo(X(tr.range[i]!), Y(tr.alt[i]!))
    else ctx.lineTo(X(tr.range[i]!), Y(tr.alt[i]!))
  }
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = AMBER
  ctx.lineWidth = Math.max(3, fs / 7)
  ctx.beginPath()
  for (let i = 0; i <= idx; i += step) {
    if (i === 0) ctx.moveTo(X(tr.range[i]!), Y(tr.alt[i]!))
    else ctx.lineTo(X(tr.range[i]!), Y(tr.alt[i]!))
  }
  ctx.lineTo(X(tr.range[idx]!), Y(tr.alt[idx]!))
  ctx.stroke()
  ctx.fillStyle = '#fff3d6'
  ctx.beginPath()
  ctx.arc(X(tr.range[idx]!), Y(tr.alt[idx]!), fs * 0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = INK
  ctx.font = `${fs}px VT323, monospace`
  ctx.fillText(`ALT ${tr.alt[idx]!.toFixed(0)} m`, r.x + pad, r.y + fs * 1.1)
  ctx.fillText(`APOGEO ${tr.maxAlt.toFixed(0)} m`, r.x + r.w / 2, r.y + fs * 1.1)
  ctx.fillText(`ALCANCE ${tr.range[idx]!.toFixed(0)} m`, r.x + pad, r.y + r.h - fs * 0.45)
  ctx.fillText(`T+${tr.t[idx]!.toFixed(1)} s`, r.x + r.w - pad - fs * 4.2, r.y + r.h - fs * 0.45)
}

/** Vista de cámara del despegue (escena aparte renderizada a textura). */
function LaunchCam() {
  const rocket = useRef<THREE.Group>(null)
  const nozzle = useRef<THREE.Group>(null)
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const start = useRef<number | null>(null)
  const quality = useMission((s) => s.quality)
  useFrame((state) => {
    const phase = useMission.getState().launch
    if (phase === 'liftoff' && start.current === null) start.current = state.clock.elapsedTime
    if (phase === 'idle') start.current = null
    const t = start.current === null ? 0 : state.clock.elapsedTime - start.current
    const y = 0.5 * 2.2 * t * t
    if (rocket.current) {
      rocket.current.position.y = y
      rocket.current.position.x = Math.sin(t * 3) * 0.01 * t
    }
    if (cam.current) {
      cam.current.position.set(3.2, 1.2 + Math.max(0, y - 1.2) * 0.7, 5)
      cam.current.lookAt(0, 0.8 + y * 0.85, 0)
    }
  })
  const firing = useMission((s) => s.launch === 'liftoff' || s.launch === 'countdown')
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault fov={40} position={[3.2, 1.2, 5]} />
      <color attach="background" args={['#9fb2b3']} />
      <fog attach="fog" args={['#9fb2b3', 8, 40]} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[5, 8, 4]} intensity={2.4} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#6f7464" />
      </mesh>
      {/* torre de lanzamiento */}
      <group position={[-0.55, 0, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh
            key={i}
            position={[(i % 2) * 0.3 - 0.15, 1.6, Math.floor(i / 2) * 0.3 - 0.15]}
            material={mat('#b5401f', 0.7)}
          >
            <boxGeometry args={[0.03, 3.2, 0.03]} />
          </mesh>
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <mesh
            key={i}
            position={[0, 0.2 + i * 0.32, 0]}
            rotation={[0, 0, i % 2 ? 0.7 : -0.7]}
            material={mat('#b5401f', 0.7)}
          >
            <boxGeometry args={[0.42, 0.02, 0.02]} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.06, 0]} material={mat('#58595a', 0.9)}>
        <boxGeometry args={[1.4, 0.12, 1.4]} />
      </mesh>
      <group ref={rocket} position={[0, 0.25, 0]} scale={1.4}>
        <Slot name="rocket">
          <RocketMesh />
        </Slot>
        <group ref={nozzle} position={[0, -0.12, 0]} />
        {firing && useMission.getState().launch === 'liftoff' && <Flame scale={1.4} />}
      </group>
      <Smoke emitter={nozzle} count={quality === 'high' ? 180 : 60} />
    </>
  )
}

/** Pantalla grande de pared: mapa / trayectoria / cámara del cohete. */
export function WallScreen() {
  const wallMode = useMission((s) => s.wallMode)
  const flight = useMission((s) => s.flight)
  const { c, ctx, tex } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return { c, ctx: c.getContext('2d')!, tex }
  }, [])
  const track = useMemo(() => (flight ? trackOf(flight) : null), [flight])
  const acc = useRef(1)

  useEffect(() => {
    // la sala arranca mostrando el primer vuelo disponible
    if (useMission.getState().flight) return
    void loadFlightIndex().then(async (list) => {
      const f = list[0] && (await loadFlight(list[0]))
      if (f && !useMission.getState().flight) {
        useMission.getState().setFlight(f)
        useMission.getState().setFlightTime(f.samples[f.samples.length - 1]!.t - f.samples[0]!.t)
      }
    })
    return () => tex.dispose()
  }, [tex])

  useFrame((state, dt) => {
    acc.current += dt
    if (acc.current < (wallMode === 'map' ? 1 / 3 : 1 / 6) || wallMode === 'camera') return
    acc.current = 0
    const t = state.clock.elapsedTime
    if (wallMode === 'map') drawMap(ctx, track, t)
    else {
      ctx.fillStyle = '#071214'
      ctx.fillRect(0, 0, W, H)
      if (track)
        drawTrajectory(
          ctx,
          track,
          { x: 60, y: 90, w: W - 120, h: H - 130 },
          useMission.getState().flightTime,
          40,
        )
      else {
        ctx.fillStyle = INK
        ctx.font = '60px VT323, monospace'
        ctx.fillText('SIN DATOS DE VUELO', 80, H / 2)
      }
    }
    // cabecera
    ctx.fillStyle = INK
    ctx.fillRect(0, 0, W, 64)
    ctx.fillStyle = '#071214'
    ctx.font = '48px VT323, monospace'
    const title =
      wallMode === 'map'
        ? 'SEGUIMIENTO MUNDIAL'
        : `TRAYECTORIA · ${flight?.name.toUpperCase() ?? '---'} (SIMULACIÓN)`
    ctx.fillText(`${PROJECT_NAME}  ${title}`, 24, 46)
    const met = `MET ${formatMET(performance.now() - useMission.getState().metEpoch)}`
    ctx.fillText(met, W - 24 - ctx.measureText(met).width, 46)
    tex.needsUpdate = true
    void c
  })

  const SW = 7.4
  const SH = (SW * H) / W
  return (
    <group position={[0, 3.05, WALL_Z + 0.08]}>
      <Slot name="wall-screen">
        <mesh position={[0, 0, -0.06]} material={mat(COLORS.black, 0.8)}>
          <boxGeometry args={[SW + 0.3, SH + 0.3, 0.08]} />
        </mesh>
        <mesh position={[0, SH / 2 + 0.32, -0.02]} material={mat(COLORS.gunmetal, 0.6)}>
          <boxGeometry args={[3.4, 0.3, 0.04]} />
        </mesh>
        <Text
          font={FONT_PLACARD}
          fontSize={0.13}
          color="#d8ccb0"
          position={[0, SH / 2 + 0.32, 0.005]}
          anchorX="center"
          anchorY="middle"
        >
          {`${PROJECT_NAME} · CONTROL DE MISIÓN`}
        </Text>
      </Slot>
      {wallMode === 'camera' ? (
        <mesh key="camera">
          <planeGeometry args={[SW, SH]} />
          <meshBasicMaterial toneMapped={false} color={[1.15, 1.15, 1.1]}>
            <RenderTexture attach="map" frames={Infinity} width={1024} height={430}>
              <LaunchCam />
            </RenderTexture>
          </meshBasicMaterial>
        </mesh>
      ) : (
        <mesh key="canvas">
          <planeGeometry args={[SW, SH]} />
          <meshBasicMaterial map={tex} toneMapped={false} color={[1.25, 1.25, 1.25]} />
        </mesh>
      )}
    </group>
  )
}
