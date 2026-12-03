/** Nombre del proyecto. Cámbialo aquí y se actualiza en toda la web. */
export const PROJECT_NAME = 'SPACE Ñ'
/** Lema corto que aparece bajo el nombre. */
export const PROJECT_TAGLINE = 'Cohetería amateur desde Fuerteventura'
/** Lugar de lanzamiento, para la pantalla de pared. */
export const LAUNCH_SITE = { name: 'FUERTEVENTURA', lat: 28.3587, lon: -14.0537 }
/** Prefijo de la base de Vite, útil para construir URLs de /public. */
export const BASE = import.meta.env.BASE_URL
export const asset = (path: string) => `${BASE}${path.replace(/^\//, '')}`

/** Relojes de la pared (zona horaria IANA). Se muestran 3 a cada lado de la pantalla grande. */
export const WALL_CLOCKS = [
  { label: 'FUERTEVENTURA', tz: 'Atlantic/Canary' },
  { label: 'MADRID', tz: 'Europe/Madrid' },
  { label: 'UTC', tz: 'UTC' },
  { label: 'HOUSTON', tz: 'America/Chicago' },
  { label: 'CABO CAÑAVERAL', tz: 'America/New_York' },
  { label: 'KOUROU', tz: 'America/Cayenne' },
]
