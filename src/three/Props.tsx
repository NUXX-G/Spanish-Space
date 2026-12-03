import { COLORS, mat } from './materials'

export function CoffeeMug() {
  return (
    <group>
      <mesh position={[0, 0.045, 0]} castShadow material={mat('#e9e2cf', 0.5)}>
        <cylinderGeometry args={[0.035, 0.032, 0.09, 14]} />
      </mesh>
      <mesh position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat('#2a1a10', 0.2)}>
        <circleGeometry args={[0.031, 14]} />
      </mesh>
      <mesh
        position={[0.04, 0.048, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={mat('#e9e2cf', 0.5)}
      >
        <torusGeometry args={[0.02, 0.006, 6, 12, Math.PI]} />
      </mesh>
    </group>
  )
}

export function Papers() {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[i * 0.02, 0.002 + i * 0.002, i * 0.015]}
          rotation={[-Math.PI / 2, 0, i * 0.25 - 0.2]}
          receiveShadow
          material={mat(COLORS.paper, 0.95)}
        >
          <planeGeometry args={[0.21, 0.297]} />
        </mesh>
      ))}
      <mesh
        position={[0.06, 0.012, 0.02]}
        rotation={[0, 0.6, Math.PI / 2]}
        material={mat('#c8a33a', 0.6)}
      >
        <cylinderGeometry args={[0.004, 0.004, 0.15, 6]} />
      </mesh>
    </group>
  )
}

export function Folder() {
  return (
    <group>
      <mesh position={[0, 0.006, 0]} castShadow material={mat(COLORS.manila, 0.9)}>
        <boxGeometry args={[0.24, 0.012, 0.31]} />
      </mesh>
      <mesh position={[0, 0.0125, -0.07]} material={mat('#9b2a20', 0.8)}>
        <boxGeometry args={[0.12, 0.001, 0.04]} />
      </mesh>
    </group>
  )
}

export function RotaryPhone() {
  return (
    <group>
      <mesh position={[0, 0.04, 0]} castShadow material={mat(COLORS.black, 0.35)}>
        <boxGeometry args={[0.18, 0.08, 0.2]} />
      </mesh>
      <mesh position={[0, 0.075, 0.04]} rotation={[-0.5, 0, 0]} material={mat('#e8e0c8', 0.5)}>
        <cylinderGeometry args={[0.055, 0.055, 0.012, 18]} />
      </mesh>
      {/* auricular */}
      <group position={[0, 0.1, -0.03]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow material={mat(COLORS.black, 0.35)}>
          <capsuleGeometry args={[0.018, 0.16, 4, 8]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.1, -0.01, 0]} material={mat(COLORS.black, 0.35)}>
            <cylinderGeometry args={[0.03, 0.026, 0.035, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
