import { loadFlight, loadFlightIndex } from '../../lib/content'
import { normalize, pad } from '../text'
import type { Command } from '../types'

const telemetria: Command = {
  name: 'TELEMETRIA',
  aliases: ['TELEMETRY', 'VUELOS'],
  usage: 'TELEMETRIA [vuelo]',
  summary: 'Reproductor de vuelos grabados',
  complete: async () => (await loadFlightIndex()).map((f) => f.id),
  async run({ print, openApp }, args) {
    const flights = await loadFlightIndex()
    if (!args.length) {
      print(`${pad('ID', 22)} ${pad('FECHA', 11)} DESCRIPCIÓN`, 'inv')
      flights.forEach((f) =>
        print(
          `${pad(f.id, 22)} ${pad(f.date, 11)} ${f.name.toUpperCase()}${f.simulated ? ' [SIMULADO]' : ''}`,
        ),
      )
      if (flights.length && flights.every((f) => f.simulated))
        print('TODAVÍA NO HAY LANZAMIENTOS: ESTOS DATOS SON UNA SIMULACIÓN.', 'hi')
      if (!flights.length) print('NO HAY VUELOS EN public/flights/manifest.json', 'dim')
      print('')
      print(
        `TELEMETRIA <ID> PARA REPRODUCIR. EJ: TELEMETRIA ${flights[0]?.id.toUpperCase() ?? 'VUELO-01'}`,
        'dim',
      )
      return
    }
    const q = normalize(args[0]!)
    const entry = flights.find((f) => normalize(f.id) === q) ?? (q === '1' ? flights[0] : undefined)
    if (!entry) {
      print(`NO HAY NINGÚN VUELO "${args[0]}"`, 'hi')
      return
    }
    print(`CARGANDO CINTA ${entry.file.toUpperCase()}...`, 'dim')
    const flight = await loadFlight(entry)
    if (!flight) {
      print('LA CINTA ESTÁ DAÑADA: REVISA LA CONSOLA DEL NAVEGADOR.', 'blink')
      return
    }
    const { telemetryApp } = await import('../apps/telemetry')
    openApp(telemetryApp(flight, entry.simulated))
  },
}
export default telemetria
