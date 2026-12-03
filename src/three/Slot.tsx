import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useGLTF } from '@react-three/drei'
import type * as THREE from 'three'
import { asset } from '../config'
import { loadModels } from '../lib/content'
import type { ModelEntry, SlotName } from '../lib/schemas'

const key = (slot: string, variant?: string) => `${slot}:${variant ?? ''}`

let slotMap: Promise<Map<string, ModelEntry>> | null = null
function slots() {
  slotMap ??= loadModels().then((list) => {
    const m = new Map<string, ModelEntry>()
    for (const e of list) if (e.slot) m.set(key(e.slot, e.variant), e)
    return m
  })
  return slotMap
}

class GltfBoundary extends Component<
  { fallback: ReactNode; file: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.error(
      `[CK-OS] No se pudo cargar models/${this.props.file}. Se usa la pieza procedural.`,
      e,
    )
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

type Render = (model: THREE.Object3D) => ReactNode

function GltfModel({ entry, render }: { entry: ModelEntry; render?: Render }) {
  const { scene } = useGLTF(asset(`models/${entry.file}`), false, true)
  const clone = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((o) => {
      o.castShadow = true
      o.receiveShadow = true
    })
    return c
  }, [scene])
  if (render) return <>{render(clone)}</>
  return (
    <primitive
      object={clone}
      scale={entry.scale}
      rotation={entry.rotation}
      position={entry.position}
    />
  )
}

/**
 * Hueco sustituible: si public/models/manifest.json asigna un .glb a este slot
 * (y variante, si se da), se carga ese modelo; si no (o si falla), se pinta la
 * versión procedural (children).
 * Con `render`, el modelo no se pinta tal cual: se le pasa al componente que lo
 * anima (teclado, operador...), que usa sus piezas por nombre.
 */
export function Slot({
  name,
  variant,
  render,
  children,
}: {
  name: SlotName
  variant?: string
  render?: Render
  children: ReactNode
}) {
  const [entry, setEntry] = useState<ModelEntry | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    void slots().then(
      (m) => alive && setEntry(m.get(key(name, variant)) ?? m.get(key(name)) ?? null),
    )
    return () => {
      alive = false
    }
  }, [name, variant])
  if (!entry) return <>{children}</>
  return (
    <GltfBoundary fallback={children} file={entry.file}>
      <Suspense fallback={children}>
        <GltfModel entry={entry} render={render} />
      </Suspense>
    </GltfBoundary>
  )
}
