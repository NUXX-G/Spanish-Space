import * as THREE from 'three'
import { stations } from '../lib/content'
import type { Station } from '../lib/schemas'

/** Geometría general de la sala (metros). */
export const DESK_Y = 0.74
export const DESK_FRONT_Z = 0.38
export const COMPUTER_GAP = 0.74
/** Pantalla del CRT. front: cara frontal de la carcasa (donde va la placa del puesto). */
export const SCREEN = { w: 0.5, h: 0.375, y: 0.34, z: 0.05, front: 0.075 }
export const WALL_Z = -6.6
export const CONSOLE_X: Record<string, number> = { flight: -1.85, capcom: 1.85 }
export const LAUNCH_X = 0

export function stationCenter(name: string): number {
  return CONSOLE_X[name] ?? 0
}

/** Ordenadores de un puesto, ordenados por slot. */
export function computersOf(name: string): Station[] {
  return stations.filter((s) => s.station === name).sort((a, b) => a.slot - b.slot)
}

export function stationNames(): string[] {
  return [...new Set(stations.map((s) => s.station))]
}

/** Posición y giro del ordenador (base del monitor sobre la mesa). */
export function computerTransform(st: Station): { position: THREE.Vector3; rotY: number } {
  const list = computersOf(st.station)
  const n = list.length
  const i = list.findIndex((s) => s.id === st.id)
  const off = (i - (n - 1) / 2) * COMPUTER_GAP
  const x = stationCenter(st.station) + off
  // los monitores laterales miran un poco hacia el operador
  const rotY = -off * 0.22
  return { position: new THREE.Vector3(x, DESK_Y, -0.14 - Math.abs(off) * 0.06), rotY }
}

/** Centro de la pantalla en coordenadas de mundo y su normal. */
export function screenPose(st: Station) {
  const { position, rotY } = computerTransform(st)
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, rotY, 0, 'YXZ'))
  const center = new THREE.Vector3(0, SCREEN.y, SCREEN.z + 0.03).applyQuaternion(q).add(position)
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(q)
  return { center, normal, rotY }
}
