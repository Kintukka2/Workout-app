import { preloadFeatures } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { preloadSettings } from '@/data/hooks'
import { countDataRows, totalDataRows } from '@/data/io/overview'
import { demoSeededAt, seedDemoData } from '@/data/seed'
import { toDay } from '@/domain/dates'
import { loadMediaPack } from './media'

/**
 * The preview always opens on a full, current data set: seeded on the first
 * visit and again on each new day, because the sample year is generated
 * relative to "now" and would otherwise drift into the past.
 */
async function prepareSampleData(): Promise<void> {
  const seededAt = await demoSeededAt()
  const empty = totalDataRows(await countDataRows()) === 0
  const stale = seededAt !== undefined && toDay(seededAt) !== toDay()
  if (empty || stale) await seedDemoData()
}

export async function start(): Promise<void> {
  try {
    // Before anything loads the exercise library: its pictures come out of one packed file.
    await loadMediaPack().catch((error: unknown) => console.warn('Exercise pictures could not be loaded', error))
    await prepareSampleData()
    await preloadSettings()
  } catch (error) {
    // The app has designed empty states; it is still worth showing.
    console.warn('Sample data could not be prepared', error)
  }
  void preloadFeatures()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  document.getElementById('boot')?.remove()
}
