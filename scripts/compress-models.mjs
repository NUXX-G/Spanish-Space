// Comprime los .glb que genera Blender (blender/out) en public/models con meshopt y WebP.
// Uso: npm run models            (todos)
//      npm run models monitor    (sólo uno)
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const src = 'blender/out'
const dst = 'public/models'
const only = process.argv.slice(2)
const files = readdirSync(src).filter(
  (f) => f.endsWith('.glb') && (only.length === 0 || only.includes(f.replace(/\.glb$/, ''))),
)
if (files.length === 0) {
  console.error(`No hay modelos en ${src}. Genera alguno con Blender (ver blender/build.py).`)
  process.exit(1)
}
for (const f of files) {
  const out = path.join(dst, f)
  // texturas grandes (sala, consolas) a 2048; el resto a 1024
  const size = /^(room|console)/.test(f) ? 2048 : 1024
  // modelos con piezas con nombre que usa el código (despiece del cohete, nodos que
  // anima el operador, tecla del teclado): no se fusionan mallas ni se aplana la escena
  const keepNodes = /^(operator|rocket|keyboard)/.test(f)
  const nodeFlags = keepNodes
    ? ['--join', 'false', '--flatten', 'false', '--instance', 'false']
    : []
  execFileSync(
    'npx',
    [
      '-y',
      '@gltf-transform/cli@4',
      'optimize',
      path.join(src, f),
      out,
      '--compress',
      'meshopt',
      '--texture-compress',
      'webp',
      '--texture-size',
      String(size),
      '--simplify',
      'false',
      ...nodeFlags,
    ],
    { stdio: 'inherit', shell: process.platform === 'win32' },
  )
  if (existsSync(out)) console.log(`${out}  ${(statSync(out).size / 1024).toFixed(0)} KB`)
}
