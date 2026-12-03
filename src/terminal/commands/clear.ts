import type { Command } from '../types'

const clear: Command = {
  name: 'CLEAR',
  aliases: ['CLS', 'LIMPIAR'],
  summary: 'Borra la pantalla',
  run({ clear }) {
    clear()
  },
}
export default clear
