import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { ConfirmHost } from '@/ui/Dialog'
import { spring } from '@/ui/motion'
import { Toaster } from '@/ui/Toaster'
import { UpdatePrompt } from './UpdatePrompt'

/**
 * App-wide providers and singletons: motion defaults (honouring reduced
 * motion), the toast outlet, the `confirm()` host and the PWA update prompt.
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring.touch}>
      {children}
      <ConfirmHost />
      <Toaster />
      <UpdatePrompt />
    </MotionConfig>
  )
}
