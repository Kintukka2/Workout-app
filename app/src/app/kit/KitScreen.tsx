/**
 * `/_kit`: every primitive and chart with sample data, for visual QA.
 * `e2e/kit.mjs` screenshots each section. Not linked from the product.
 */
import { Screen } from '@/ui/Screen'
import { Actions } from './Actions'
import { Body } from './Body'
import { Charts } from './Charts'
import { Controls } from './Controls'
import { Foundations } from './Foundations'
import { Lists } from './Lists'
import { Overlays } from './Overlays'
import { Progress } from './Progress'
import { Surfaces } from './Surfaces'

export function Component() {
  return (
    <Screen title="Design system" eyebrow="SOMA · Kit" back="/">
      <Foundations />
      <Actions />
      <Surfaces />
      <Controls />
      <Lists />
      <Overlays />
      <Progress />
      <Charts />
      <Body />
    </Screen>
  )
}
