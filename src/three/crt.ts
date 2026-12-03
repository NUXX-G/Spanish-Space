import * as THREE from 'three'

/**
 * Material CRT: curvatura de barril, aberración cromática, scanlines que se
 * desvanecen con la distancia (sin moiré), viñeta y parpadeo. Sale sin tone mapping
 * para que el bloom recoja el brillo del fósforo.
 */
export const CURVATURE = 4.2

export function createCRTMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: {
      map: { value: map },
      time: { value: 0 },
      brightness: { value: 1 },
      scanRows: { value: 480 },
      alert: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float time;
      uniform float brightness;
      uniform float scanRows;
      uniform float alert;
      varying vec2 vUv;
      vec2 distort(vec2 uv) {
        uv = uv * 2.0 - 1.0;
        vec2 off = abs(uv.yx) / ${CURVATURE.toFixed(2)};
        uv = uv + uv * off * off;
        return uv * 0.5 + 0.5;
      }
      void main() {
        vec2 uv = distort(vUv);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
          gl_FragColor = vec4(0.008, 0.01, 0.009, 1.0);
          return;
        }
        float ca = 0.0009;
        vec3 col;
        col.r = texture2D(map, uv + vec2(ca, 0.0)).r;
        col.g = texture2D(map, uv).g;
        col.b = texture2D(map, uv - vec2(ca, 0.0)).b;
        // scanlines: se apagan cuando son más densas que los píxeles de pantalla
        float density = fwidth(uv.y) * scanRows;
        float amt = 0.22 * clamp(1.4 - density * 2.0, 0.0, 1.0);
        float scan = 1.0 - amt + amt * sin(uv.y * scanRows * 6.28318);
        vec2 v = uv * (1.0 - uv.yx);
        float vig = clamp(pow(v.x * v.y * 18.0, 0.22), 0.0, 1.0);
        float flicker = 1.0 + 0.018 * sin(time * 61.0) + 0.012 * sin(time * 13.0);
        col *= scan * vig * flicker * brightness;
        col += vec3(0.012, 0.016, 0.014);
        // reflejo del cristal
        float refl = smoothstep(0.55, 0.0, length(vUv - vec2(0.28, 0.82))) * 0.05;
        col += refl;
        col = mix(col, col * vec3(1.5, 0.45, 0.4), alert);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
}

/** Misma distorsión que el shader, para convertir el clic (uv de la malla) a píxel del canvas. */
export function distortUv(u: number, v: number): [number, number] {
  let x = u * 2 - 1
  let y = v * 2 - 1
  const ox = Math.abs(y) / CURVATURE
  const oy = Math.abs(x) / CURVATURE
  x = x + x * ox * ox
  y = y + y * oy * oy
  return [x * 0.5 + 0.5, y * 0.5 + 0.5]
}

/** Plano curvado (abombado hacia fuera) para la pantalla del CRT. */
export function curvedScreenGeometry(w: number, h: number, bulge = 0.025) {
  const g = new THREE.PlaneGeometry(w, h, 24, 18)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2)
    const y = p.getY(i) / (h / 2)
    p.setZ(i, bulge * (1 - (x * x + y * y) / 2))
  }
  g.computeVertexNormals()
  return g
}
