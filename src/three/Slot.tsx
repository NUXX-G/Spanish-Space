import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useGLTF } from '@react-three/drei'
import { asset } from '../config'
import { loadModels } from '../lib/content'
import type { ModelEntry, SlotName } from '../lib/schemas'

let slotMap: Promise<Map<SlotName, ModelEntry>> | null = null
function slots() {
  slotMap ??= loadModels().then((list) => {
    const m = new Map<SlotName, ModelEntry>()
    for (const e of list) if (e.slot) m.set(e.slot, e)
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

function GltfModel({ entry }: { entry: ModelEntry }) {
  const { scene } = useGLTF(asset(`models/${entry.file}`), false, true)
  const clone = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((o) => {
      o.castShadow = true
      o.receiveShadow = true
    })
    return c
  }, [scene])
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
 * Hueco sustituible: si public/models/manifest.json asigna un .glb a este slot,
 * se carga ese modelo; si no (o si falla), se pinta la versión procedural.
 */
export function Slot({ name, children }: { name: SlotName; children: ReactNode }) {
  const [entry, setEntry] = useState<ModelEntry | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    void slots().then((m) => alive && setEntry(m.get(name) ?? null))
    return () => {
      alive = false
    }
  }, [name])
  if (!entry) return <>{children}</>
  return (
    <GltfBoundary fallback={children} file={entry.file}>
      <Suspense fallback={children}>
        <GltfModel entry={entry} />
      </Suspense>
    </GltfBoundary>
  )
}
