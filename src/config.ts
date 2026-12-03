/** Nombre del proyecto. Cámbialo aquí y se actualiza en toda la web. */
export const PROJECT_NAME = 'COHETE 4K'
/** Lema corto que aparece bajo el nombre. */
export const PROJECT_TAGLINE = 'Cohetería amateur · dos operadores · muchas pruebas'
/** Prefijo de la base de Vite, útil para construir URLs de /public. */
export const BASE = import.meta.env.BASE_URL
export const asset = (path: string) => `${BASE}${path.replace(/^\//, '')}`
