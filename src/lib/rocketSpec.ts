/**
 * Medidas del cohete procedural (metros, eje Y hacia arriba, base del cuerpo en y=0).
 * Las comparten la malla 3D (src/three/Rocket.tsx) y el wireframe vectorial del Hangar,
 * así ambos muestran exactamente el mismo cohete.
 */
export type Profile = [r: number, y: number][]

const ogive = (r: number, y0: number, len: number, n = 7): Profile =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    return [r * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.15 * t), y0 + len * t] as [
      number,
      number,
    ]
  })

export const ROCKET = {
  bodyR: 0.1,
  nozzle: [
    [0.072, -0.11],
    [0.05, -0.04],
    [0.042, 0.0],
    [0.06, 0.04],
  ] as Profile,
  body: [
    [0.1, 0.04],
    [0.1, 1.04],
  ] as Profile,
  bay: [
    [0.103, 1.04],
    [0.103, 1.2],
  ] as Profile,
  nose: ogive(0.1, 1.2, 0.44),
  fin: {
    count: 4,
    thickness: 0.01,
    // contorno en el plano (radio, y), desde la raíz
    outline: [
      [0.1, 0.36],
      [0.27, 0.16],
      [0.27, 0.02],
      [0.1, 0.04],
    ] as Profile,
  },
  height: 1.75,
} as const

export type RocketPartName = 'tobera' | 'cuerpo' | 'bahia-avionica' | 'ojiva' | `aleta-${number}`
