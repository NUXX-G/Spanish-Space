import type { Command } from './types'

/**
 * Registro de comandos: cada archivo de ./commands/ exporta por defecto un Command.
 * Para añadir un comando basta con crear un archivo nuevo en esa carpeta.
 */
const modules = import.meta.glob<Command>('./commands/*.ts', { eager: true, import: 'default' })

export const commands: Command[] = Object.entries(modules)
  .map(([path, cmd]) => {
    if (!cmd?.name || typeof cmd.run !== 'function')
      console.error(`[CK-OS] ${path} no exporta por defecto un comando válido.`)
    return cmd
  })
  .filter((c): c is Command => !!c?.name && typeof c.run === 'function')
  .sort((a, b) => a.name.localeCompare(b.name))

const index = new Map<string, Command>()
for (const c of commands) {
  for (const n of [c.name, ...(c.aliases ?? [])]) {
    if (index.has(n)) console.error(`[CK-OS] Nombre de comando duplicado: ${n}`)
    index.set(n, c)
  }
}

export const findCommand = (name: string) => index.get(name)
export const commandNames = () => commands.filter((c) => !c.hidden).map((c) => c.name)
