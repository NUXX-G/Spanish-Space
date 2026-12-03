import { z } from 'zod'

export const MissionStatus = z.enum([
  'DISEÑO',
  'EN CONSTRUCCIÓN',
  'PROBADO',
  'FALLIDO',
  'COMPLETADO',
])
export type MissionStatus = z.infer<typeof MissionStatus>

export const MissionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'el id sólo admite minúsculas, números y guiones'),
  name: z.string().min(1),
  status: MissionStatus,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'fecha en formato AAAA-MM-DD'),
  summary: z.string(),
  tags: z.array(z.string()).default([]),
  modelId: z.string().optional(),
  images: z.array(z.string()).default([]),
  specs: z.record(z.string(), z.string()).default({}),
})
export type Mission = z.infer<typeof MissionSchema>

export const CrewSchema = z.object({
  id: z.string(),
  name: z.string(),
  callsign: z.string(),
  role: z.string(),
  roleTitle: z.string(),
  station: z.string(),
  placard: z.string(),
  specialty: z.string(),
  bio: z.string(),
  skills: z.array(z.string()).default([]),
  assignments: z.array(z.string()).default([]),
  status: z.string().default('EN SERVICIO'),
  photo: z.string().nullable().optional(),
})
export type CrewMember = z.infer<typeof CrewSchema>

export const StationSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  placard: z.string(),
  station: z.string(),
  slot: z.number().int().min(0).max(2),
  defaultProgram: z.string().default('HELP'),
  phosphor: z.enum(['green', 'amber']).default('green'),
})
export type Station = z.infer<typeof StationSchema>

export const LogFrontmatter = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  titulo: z.string(),
  tags: z.array(z.string()).default([]),
  mision: z.string().optional(),
})
export type LogEntry = z.infer<typeof LogFrontmatter> & { slug: string; body: string }

export const SLOTS = [
  'room',
  'console',
  'monitor',
  'keyboard',
  'operator',
  'wall-screen',
  'launch-console',
  'rocket',
] as const
export type SlotName = (typeof SLOTS)[number]

export const ModelSchema = z.object({
  id: z.string(),
  name: z.string(),
  file: z.string(),
  scale: z.number().positive().default(1),
  rotation: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
  position: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
  description: z.string().default(''),
  slot: z.enum(SLOTS).optional(),
  /** Variante del slot (p. ej. "3" o "2" ordenadores en `console`). */
  variant: z.string().optional(),
})
export type ModelEntry = z.infer<typeof ModelSchema>
export const ModelManifestSchema = z.object({ models: z.array(ModelSchema) })

export const FlightEntrySchema = z.object({
  id: z.string(),
  name: z.string(),
  file: z.string(),
  date: z.string(),
  missionId: z.string().optional(),
  description: z.string().default(''),
  /** true si es una simulación (todavía no hay vuelos reales). */
  simulated: z.boolean().default(false),
})
export type FlightEntry = z.infer<typeof FlightEntrySchema>
export const FlightManifestSchema = z.object({ flights: z.array(FlightEntrySchema) })

export const SampleSchema = z.object({
  t: z.number(),
  alt: z.number(),
  vel: z.number(),
  ax: z.number(),
  ay: z.number(),
  az: z.number(),
  lat: z.number(),
  lon: z.number(),
  temp: z.number(),
  pressure: z.number(),
})
export type Sample = z.infer<typeof SampleSchema>
export const FlightSchema = z.object({
  id: z.string(),
  name: z.string(),
  date: z.string(),
  missionId: z.string().optional(),
  site: z
    .object({
      lat: z.number(),
      lon: z.number(),
      alt: z.number().default(0),
      name: z.string().default(''),
    })
    .optional(),
  events: z.array(z.object({ t: z.number(), label: z.string() })).default([]),
  samples: z.array(SampleSchema).min(2, 'un vuelo necesita al menos 2 muestras'),
})
export type Flight = z.infer<typeof FlightSchema>
