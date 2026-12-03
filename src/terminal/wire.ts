import { ROCKET, type Profile } from '../lib/rocketSpec'

/** Pieza de un modelo en wireframe: segmentos (x,y,z, x,y,z...) y dirección de explosión. */
export type WirePart = { name: string; segs: Float32Array; dir: [number, number, number] }
export type WireModel = {
  id: string
  name: string
  parts: WirePart[]
  radius: number
  centerY: number
}

function lathe(profile: Profile, seg = 16, merEvery = 2): number[] {
  const out: number[] = []
  const ang = (i: number) => (i / seg) * Math.PI * 2
  for (const [r, y] of profile) {
    if (r < 1e-4) continue
    for (let i = 0; i < seg; i++) {
      const a = ang(i)
      const b = ang(i + 1)
      out.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r)
    }
  }
  for (let i = 0; i < seg; i += merEvery) {
    const a = ang(i)
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k]!
      const [r1, y1] = profile[k + 1]!
      out.push(Math.cos(a) * r0, y0, Math.sin(a) * r0, Math.cos(a) * r1, y1, Math.sin(a) * r1)
    }
  }
  return out
}

function fin(index: number): number[] {
  const a = (index / ROCKET.fin.count) * Math.PI * 2 + Math.PI / 4
  const t = ROCKET.fin.thickness / 2
  const out: number[] = []
  const c = Math.cos(a)
  const s = Math.sin(a)
  const pt = (r: number, y: number, side: number): [number, number, number] => [
    c * r - s * side,
    y,
    s * r + c * side,
  ]
  const o = ROCKET.fin.outline
  for (const side of [-t, t]) {
    for (let i = 0; i < o.length; i++) {
      const p = pt(o[i]![0], o[i]![1], side)
      const q = pt(o[(i + 1) % o.length]![0], o[(i + 1) % o.length]![1], side)
      out.push(...p, ...q)
    }
  }
  const tip0 = pt(o[1]![0], o[1]![1], -t)
  const tip1 = pt(o[1]![0], o[1]![1], t)
  out.push(...tip0, ...tip1)
  return out
}

let rocketCache: WireModel | null = null
/** Wireframe del cohete procedural, sin depender de Three.js. */
export function rocketWire(): WireModel {
  if (rocketCache) return rocketCache
  const parts: WirePart[] = [
    { name: 'tobera', segs: new Float32Array(lathe(ROCKET.nozzle, 14, 2)), dir: [0, -1, 0] },
    { name: 'cuerpo', segs: new Float32Array(lathe(ROCKET.body, 16, 2)), dir: [0, 0, 0] },
    { name: 'bahia-avionica', segs: new Float32Array(lathe(ROCKET.bay, 16, 4)), dir: [0, 0.8, 0] },
    { name: 'ojiva', segs: new Float32Array(lathe(ROCKET.nose, 16, 2)), dir: [0, 1.6, 0] },
  ]
  for (let i = 0; i < ROCKET.fin.count; i++) {
    const a = (i / ROCKET.fin.count) * Math.PI * 2 + Math.PI / 4
    parts.push({
      name: `aleta-${i + 1}`,
      segs: new Float32Array(fin(i)),
      dir: [Math.cos(a), -0.2, Math.sin(a)],
    })
  }
  rocketCache = {
    id: 'cohete-procedural',
    name: 'Cohete procedural',
    parts,
    radius: 0.9,
    centerY: 0.76,
  }
  return rocketCache
}

export type WireView = {
  yaw: number
  pitch: number
  explode: number
  color: string
  dim?: string
  lineWidth?: number
  /** Proyección ortográfica (planos técnicos). */
  ortho?: boolean
}

/** Proyecta y dibuja el modelo dentro del rectángulo indicado. */
export function drawWire(
  ctx: CanvasRenderingContext2D,
  model: WireModel,
  rect: { x: number; y: number; w: number; h: number },
  v: WireView,
) {
  const cy = Math.cos(v.yaw)
  const sy = Math.sin(v.yaw)
  const cp = Math.cos(v.pitch)
  const sp = Math.sin(v.pitch)
  const R = model.radius
  const scale = (Math.min(rect.w, rect.h) * 0.46) / R
  const d = R * 3.4
  const ox = rect.x + rect.w / 2
  const oy = rect.y + rect.h / 2
  const spread = v.explode * R * 0.45
  ctx.lineWidth = v.lineWidth ?? 2
  ctx.lineCap = 'round'
  for (const part of model.parts) {
    const ex = part.dir[0] * spread
    const ey = part.dir[1] * spread
    const ez = part.dir[2] * spread
    const s = part.segs
    // dos pasadas: aristas lejanas tenues, cercanas brillantes
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? (v.dim ?? v.color) : v.color
      ctx.beginPath()
      for (let i = 0; i < s.length; i += 6) {
        let zMid = 0
        const pts: number[] = []
        for (let k = 0; k < 2; k++) {
          const x = s[i + k * 3]! + ex
          const y = s[i + k * 3 + 1]! + ey - model.centerY
          const z = s[i + k * 3 + 2]! + ez
          const x1 = x * cy - z * sy
          const z1 = x * sy + z * cy
          const y2 = y * cp - z1 * sp
          const z2 = y * sp + z1 * cp
          zMid += z2
          const f = v.ortho ? 1 : d / (d + z2)
          pts.push(ox + x1 * scale * f, oy - y2 * scale * f)
        }
        const back = zMid / 2 > 0
        if ((pass === 0) !== back) continue
        ctx.moveTo(pts[0]!, pts[1]!)
        ctx.lineTo(pts[2]!, pts[3]!)
      }
      ctx.stroke()
    }
  }
}

/** Carga un .glb y extrae sus aristas como wireframe (Three se carga bajo demanda). */
export async function gltfWire(id: string, name: string, url: string): Promise<WireModel> {
  const [THREE, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three'),
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ])
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(url)
  const root = gltf.scene
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const norm = 1.6 / Math.max(size.x, size.y, size.z, 1e-6)
  // piezas = hijos con nombre del nodo raíz (o de su único hijo)
  let top = root.children
  while (top.length === 1 && top[0]!.children.length > 1) top = top[0]!.children
  const parts: WirePart[] = []
  let threshold = 20
  const collect = () => {
    parts.length = 0
    let total = 0
    for (const node of top) {
      const segs: number[] = []
      node.traverse((o) => {
        const mesh = o as import('three').Mesh
        if (!mesh.isMesh) return
        const v = new THREE.Vector3()
        const w = new THREE.Vector3()
        const add = (edges: import('three').BufferGeometry, filter?: () => boolean) => {
          const pos = edges.getAttribute('position')
          for (let i = 0; i + 1 < pos.count; i += 2) {
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
            w.fromBufferAttribute(pos, i + 1).applyMatrix4(mesh.matrixWorld)
            if (filter && !filter()) continue
            v.sub(center).multiplyScalar(norm)
            w.sub(center).multiplyScalar(norm)
            segs.push(v.x, v.y, v.z, w.x, w.y, w.z)
          }
          edges.dispose()
        }
        // aristas vivas
        add(new THREE.EdgesGeometry(mesh.geometry, threshold))
        // superficies lisas de revolución (eje Y): generatrices cada 22,5°, como en un plano
        const step = Math.PI / 8
        add(new THREE.EdgesGeometry(mesh.geometry, 1), () => {
          const dy = Math.abs(w.y - v.y)
          const dh = Math.hypot(w.x - v.x, w.z - v.z)
          if (dy < dh * 2) return false
          const a = Math.atan2(v.z + w.z - 2 * center.z, v.x + w.x - 2 * center.x)
          const off = Math.abs(((a % step) + step) % step)
          return Math.min(off, step - off) < 0.03
        })
      })
      total += segs.length
      const nc = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3()).sub(center)
      const len = nc.length() || 1
      parts.push({
        name: node.name || 'pieza',
        segs: new Float32Array(segs),
        dir: [nc.x / len, nc.y / len, nc.z / len],
      })
    }
    return total
  }
  while (collect() > 120_000 && threshold < 80) threshold += 15
  return { id, name, parts, radius: 0.9, centerY: 0 }
}
