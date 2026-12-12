import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge has to be told about the scales this project renames,
 * otherwise `text-label text-fg-2` would be read as two colours and one of
 * them dropped.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['micro', 'label', 'xs', 'sm', 'base', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl'],
      radius: ['xs', 'sm', 'md', 'lg', 'xl'],
      spacing: ['gutter', 'dock', 'safe'],
      tracking: ['tight', 'normal', 'wide', 'hud'],
      shadow: ['glow', 'glow-sm', 'float'],
      'inset-shadow': ['hl', 'hl-strong'],
      ease: ['out', 'in', 'in-out', 'emph', 'spring'],
      animate: [
        'spin',
        'fade-in',
        'rise-in',
        'scale-in',
        'fade-out',
        'scale-out',
        'shimmer',
        'draw',
        'grow-y',
        'grow-x',
        'pop',
        'progress',
        'shake',
      ],
    },
  },
})

/** Join class names; later Tailwind utilities win over earlier conflicting ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
