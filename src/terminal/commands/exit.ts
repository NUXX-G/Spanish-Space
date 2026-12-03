import type { Command } from '../types'

const exit: Command = {
  name: 'EXIT',
  aliases: ['SALIR', 'LOGOUT'],
  summary: 'Suelta el ordenador y vuelve a la sala',
  run({ exit, print }) {
    print('CERRANDO SESIÓN...', 'dim')
    exit()
  },
}
export default exit
