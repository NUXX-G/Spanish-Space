import missionsRaw from '../content/missions.json'
import crewRaw from '../content/crew.json'
import stationsRaw from '../content/stations.json'
import { asset } from '../config'
import { parseFrontmatter } from './frontmatter'
import {
  CrewSchema,
  FlightManifestSchema,
  FlightSchema,
  LogFrontmatter,
  MissionSchema,
  ModelManifestSchema,
  StationSchema,
  type Flight,
  type FlightEntry,
  type LogEntry,
  type ModelEntry,
} from './schemas'
import { validate, validateList } from './validate'

export const missions = validateList(MissionSchema, missionsRaw, 'src/content/missions.json')
export const crew = validateList(CrewSchema, crewRaw, 'src/content/crew.json')
export const stations = validateList(StationSchema, stationsRaw, 'src/content/stations.json')

const logFiles = import.meta.glob('../content/log/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

export const logs: LogEntry[] = Object.entries(logFiles)
  .flatMap(([path, raw]) => {
    const slug = path.split('/').pop()!.replace(/\.md$/, '')
    const { data, body } = parseFrontmatter(raw)
    const fm = validate(LogFrontmatter, data, `src/content/log/${slug}.md (frontmatter)`, null)
    return fm ? [{ ...fm, slug, body }] : []
  })
  .sort((a, b) => b.fecha.localeCompare(a.fecha))

async function fetchJson(path: string): Promise<unknown> {
  const res = await fetch(asset(path))
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
  return res.json()
}

let modelsPromise: Promise<ModelEntry[]> | null = null
export function loadModels(): Promise<ModelEntry[]> {
  modelsPromise ??= fetchJson('models/manifest.json')
    .then(
      (d) => validate(ModelManifestSchema, d, 'public/models/manifest.json', { models: [] }).models,
    )
    .catch((e: unknown) => {
      console.error('[CK-OS] No se pudo leer public/models/manifest.json:', e)
      return []
    })
  return modelsPromise
}

let flightsPromise: Promise<FlightEntry[]> | null = null
export function loadFlightIndex(): Promise<FlightEntry[]> {
  flightsPromise ??= fetchJson('flights/manifest.json')
    .then(
      (d) =>
        validate(FlightManifestSchema, d, 'public/flights/manifest.json', { flights: [] }).flights,
    )
    .catch((e: unknown) => {
      console.error('[CK-OS] No se pudo leer public/flights/manifest.json:', e)
      return []
    })
  return flightsPromise
}

const flightCache = new Map<string, Promise<Flight | null>>()
export function loadFlight(entry: FlightEntry): Promise<Flight | null> {
  let p = flightCache.get(entry.id)
  if (!p) {
    p = fetchJson(`flights/${entry.file}`)
      .then((d) => validate(FlightSchema, d, `public/flights/${entry.file}`, null))
      .catch((e: unknown) => {
        console.error(`[CK-OS] No se pudo leer public/flights/${entry.file}:`, e)
        return null
      })
    flightCache.set(entry.id, p)
  }
  return p
}

export const crewByStation = (station: string) => crew.find((c) => c.station === station)
