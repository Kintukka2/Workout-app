import { preloadFeatures } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/ui/styles.css'
import { App } from '@/app/App'

// Motion fetches its layout and drag code on first use. Ask for it now so the
// first swipe or reorder is not the one that pays for the download.
void preloadFeatures()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
