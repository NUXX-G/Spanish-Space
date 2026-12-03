import type { Palette } from './types'

export const PALETTES: Record<'green' | 'amber', Palette> = {
  green: {
    name: 'green',
    bg: '#031a0e',
    ghost: 'rgba(3,26,14,0.55)',
    fg: '#5dfc94',
    dim: '#2c9c5a',
    faint: '#145f34',
    hi: '#d4ffe2',
    glow: '#38ff7c',
  },
  amber: {
    name: 'amber',
    bg: '#1a0e02',
    ghost: 'rgba(26,14,2,0.55)',
    fg: '#ffb444',
    dim: '#a86a1c',
    faint: '#5e3a0c',
    hi: '#ffe6bd',
    glow: '#ff9a1f',
  },
}
