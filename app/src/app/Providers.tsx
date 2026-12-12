import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { useApplyPreferences } from '@/features/settings/useApplyPreferences'
import { ConfirmHost } from '@/ui/Dialog'
import { spring } from '@/ui/motion'
import { Toaster } from '@/ui/Toaster'
import { router } from './router'
import { UpdatePrompt } from './UpdatePrompt'

const openBackup = () => void router.navigate('/settings/data')

/**
 * App-wide providers and singletons: the saved preferences (haptics, sound,
 * reduced motion, the backup reminder), motion defaults, the toast outlet,
 * the `confirm()` host and the update prompt.
 */
export function Providers({ children }: { children: ReactNode }) {
  const { reducedMotion } = useApplyPreferences({ onOpenBackup: openBackup })
  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'} transition={spring.touch}>
      {children}
      <ConfirmHost />
      <Toaster />
      <UpdatePrompt />
    </MotionConfig>
  )
}
