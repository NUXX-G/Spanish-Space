import type { Command } from '../types'

const MUG = String.raw`
        (  )   (   )  )
         ) (   )  (  (
         ( )  (    ) )
         _____________
        <_____________> ___
        |             |/ _ \
        |   CK-OS     | | | |
        |   COFFEE    |_| | |
     ___|             |\___/
    /    \___________/    \
    \_____________________/`

const cafe: Command = {
  name: 'CAFE',
  aliases: ['COFFEE'],
  summary: 'Rellenar la taza',
  hidden: true,
  run({ print, teletype }) {
    print(MUG, 'hi')
    teletype(
      '\nRELLENANDO TAZA... HECHO.\nCONSUMO DE LA SALA: 3 CAFÉS POR CUENTA ATRÁS. VALOR NOMINAL.',
      40,
    )
  },
}
export default cafe
