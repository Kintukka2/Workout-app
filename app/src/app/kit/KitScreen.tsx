/**
 * `/_kit`: every primitive and chart with sample data, for visual QA.
 * `e2e/kit.mjs` screenshots each section. Not linked from the product.
 */
import { Screen } from '@/ui/Screen'
import { Foundations } from './Foundations'

export function Component() {
  return (
    <Screen title="Design system" eyebrow="SOMA · Kit" back="/">
      <Foundations />
    </Screen>
  )
}
