import { Text } from '@react-three/drei'
import { crewByStation } from '../lib/content'
import { Computer } from './Computer'
import { Dial, IndicatorBank, ToggleRow } from './Instruments'
import { COMPUTER_GAP, computersOf, DESK_FRONT_Z, DESK_Y, stationCenter } from './layout'
import { COLORS, FONT_PLACARD, mat } from './materials'
import { Operator } from './Operator'
import { CoffeeMug, Folder, Papers, RotaryPhone } from './Props'
import { Slot } from './Slot'

/** Mesa de consola de bakelita con elevador de instrumentos (procedural). */
export function ConsoleDesk({ width }: { width: number; seed?: number }) {
  const depth = 0.95
  const zc = DESK_FRONT_Z - depth / 2
  return (
    <group>
      {/* armario */}
      <mesh
        position={[0, (DESK_Y - 0.04) / 2, zc + 0.04]}
        castShadow
        receiveShadow
        material={mat(COLORS.olive)}
      >
        <boxGeometry args={[width, DESK_Y - 0.04, depth - 0.08]} />
      </mesh>
      {/* zócalo */}
      <mesh position={[0, 0.04, zc + 0.08]} material={mat(COLORS.oliveDark)}>
        <boxGeometry args={[width + 0.01, 0.08, depth - 0.12]} />
      </mesh>
      {/* tablero */}
      <mesh
        position={[0, DESK_Y - 0.02, zc]}
        castShadow
        receiveShadow
        material={mat(COLORS.bakelite, 0.7)}
      >
        <boxGeometry args={[width + 0.04, 0.04, depth]} />
      </mesh>
      {/* canto frontal */}
      <mesh
        position={[0, DESK_Y - 0.02, DESK_FRONT_Z + 0.01]}
        material={mat(COLORS.steel, 0.35, 0.7)}
      >
        <boxGeometry args={[width + 0.05, 0.045, 0.02]} />
      </mesh>
      {/* elevador trasero */}
      <mesh
        position={[0, DESK_Y + 0.42, zc - depth / 2 + 0.07]}
        castShadow
        receiveShadow
        material={mat(COLORS.olive)}
      >
        <boxGeometry args={[width, 0.84, 0.14]} />
      </mesh>
      {/* panel inclinado de instrumentos */}
      <group position={[0, DESK_Y + 0.78, zc - depth / 2 + 0.2]} rotation={[-0.5, 0, 0]}>
        <mesh castShadow material={mat(COLORS.gunmetal, 0.6, 0.2)}>
          <boxGeometry args={[width, 0.2, 0.03]} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Luces de estado y palancas del panel inclinado. Van fuera del slot de la mesa
 * para que sigan parpadeando aunque la mesa sea un .glb.
 */
export function ConsoleInstruments({ width, seed = 1 }: { width: number; seed?: number }) {
  const depth = 0.95
  const zc = DESK_FRONT_Z - depth / 2
  return (
    <group>
      <group position={[0, DESK_Y + 0.78, zc - depth / 2 + 0.2]} rotation={[-0.5, 0, 0]}>
        <group position={[-width / 4, 0.02, 0.018]}>
          <IndicatorBank cols={Math.max(6, Math.floor(width * 7))} rows={3} seed={seed} />
        </group>
        <group position={[width / 4, -0.04, 0.018]}>
          <ToggleRow count={Math.max(5, Math.floor(width * 5))} />
        </group>
        <group position={[width / 4, 0.045, 0.018]}>
          <IndicatorBank
            cols={Math.max(5, Math.floor(width * 5))}
            rows={1}
            gap={0.045}
            seed={seed + 7}
          />
        </group>
      </group>
    </group>
  )
}

/** Un puesto: mesa, ordenadores, operador, placa, instrumentos y objetos. */
export function OperatorStation({ name, seed }: { name: string; seed: number }) {
  const list = computersOf(name)
  const x = stationCenter(name)
  const width = Math.max(1.6, list.length * COMPUTER_GAP + 0.5)
  const op = crewByStation(name)
  return (
    <group>
      <group position={[x, 0, 0]}>
        <Slot name="console" variant={String(list.length)}>
          <ConsoleDesk width={width} seed={seed} />
        </Slot>
        <ConsoleInstruments width={width} seed={seed} />
        {/* placa frontal del puesto (sobre las tapas del armario) */}
        <group position={[0, DESK_Y - 0.17, DESK_FRONT_Z - 0.016]}>
          <mesh material={mat('#1c1f19', 0.35, 0.5)}>
            <boxGeometry args={[0.7, 0.08, 0.01]} />
          </mesh>
          <Text
            font={FONT_PLACARD}
            fontSize={0.034}
            color="#e6dcc0"
            position={[0, 0, 0.007]}
            anchorX="center"
            anchorY="middle"
          >
            {op?.placard ?? name.toUpperCase()}
          </Text>
        </group>
        {/* diales en el elevador */}
        {[-1, 1].map((s, i) => (
          <group key={s} position={[s * (width / 2 - 0.14), DESK_Y + 0.5, -0.47]}>
            <Dial radius={0.055} seed={seed * 3 + i} />
          </group>
        ))}
        {/* objetos sobre la mesa */}
        <group position={[width / 2 - 0.12, DESK_Y, 0.22]}>
          <CoffeeMug />
        </group>
        <group position={[-width / 2 + 0.2, DESK_Y, 0.2]} rotation={[0, 0.3 * seed, 0]}>
          {seed % 2 ? <Papers /> : <RotaryPhone />}
        </group>
        <group
          position={[-width / 2 + 0.22, DESK_Y + (seed % 2 ? 0.012 : 0), -0.02]}
          rotation={[0, -0.2, 0]}
        >
          <Folder />
        </group>
      </group>
      {list.map((st) => (
        <Computer key={st.id} station={st} />
      ))}
      <Slot name="operator" render={(m) => <Operator x={x} station={name} seed={seed} model={m} />}>
        <Operator x={x} station={name} seed={seed} />
      </Slot>
    </group>
  )
}
