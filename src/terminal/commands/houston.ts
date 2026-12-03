import { houstonApp } from '../apps/houston'
import type { Command } from '../types'

const houston: Command = {
  name: 'HOUSTON',
  summary: 'Llamar a Houston',
  hidden: true,
  run({ openApp }) {
    openApp(houstonApp())
  },
}
export default houston
