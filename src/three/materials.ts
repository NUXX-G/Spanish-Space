import * as THREE from 'three'

/** Paleta de la sala (materiales mate, low-poly estilizado). */
export const COLORS = {
  bakelite: '#cdbf9c',
  bakeliteDark: '#a8987a',
  olive: '#5d6246',
  oliveDark: '#3f4330',
  steel: '#7c8580',
  gunmetal: '#3a403d',
  wall: '#3b4136',
  wallPanel: '#4a4f3f',
  floor: '#26302c',
  ceiling: '#2a2d27',
  shirt: '#e6e2d6',
  tie: '#2c3440',
  trousers: '#30343a',
  skin: '#b9a48c',
  hair: '#2a231d',
  keyDark: '#3d3a33',
  keyLight: '#d8ccb0',
  keyOrange: '#c9732e',
  paper: '#ece5d2',
  manila: '#c9a96a',
  red: '#b3261e',
  black: '#191b1a',
}

const cache = new Map<string, THREE.MeshStandardMaterial>()
/** Material estándar compartido por color (evita duplicar materiales). */
export function mat(color: string, roughness = 0.8, metalness = 0.05) {
  const key = `${color}|${roughness}|${metalness}`
  let m = cache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: false })
    cache.set(key, m)
  }
  return m
}

/** Fuentes para texto 3D (troika no admite woff2). */
export const FONT_PLACARD = `${import.meta.env.BASE_URL}fonts/michroma-latin-400-normal.woff`
export const FONT_MONO = `${import.meta.env.BASE_URL}fonts/vt323-latin-400-normal.woff`
