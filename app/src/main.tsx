import { preloadFeatures } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/ui/styles.css'
import { App } from '@/app/App'
import { warmMediaCache } from '@/app/mediaWarmer'
import { initNative } from '@/app/native'
import { preloadSettings } from '@/data/hooks'

// The Android package: Back button, rest notification, daily backup file.
initNative()

// Motion fetches its layout and drag code on first use. Ask for it now so the
// first swipe or reorder is not the one that pays for the download.
void preloadFeatures()

// Read the settings before the first frame, so nothing is drawn in default
// units first and the first-run check does not flicker. The page behind is
// already black; if the database cannot answer, the app starts on defaults.
await preloadSettings().catch(() => undefined)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The installed web app: fetch the remaining exercise pictures while idle.
warmMediaCache()
