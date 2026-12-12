import type { Draft } from './onboarding'
import { Field, OptionCard } from './parts'

export interface DataStepProps {
  draft: Draft
  update: (patch: Partial<Draft>) => void
}

/**
 * Optional: say what there is to import. Nothing is imported here; setup
 * ends on the data screen in settings when anything is ticked.
 */
export function DataStep({ draft, update }: DataStepProps) {
  const any = draft.importHistory || draft.importScans
  return (
    <>
      <p className="text-pretty text-base text-fg-2">
        Coming from another app, or holding scan reports? Tick what you have. Importing happens in Settings, under Data, and
        setup will end there instead of on the dashboard.
      </p>

      <Field label="Bring along" hint="Optional">
        <div role="group" aria-label="Data to import" className="flex flex-col gap-2.5">
          <OptionCard
            role="checkbox"
            title="Workout history"
            meta="Strong · Hevy · CSV"
            description="An export from Strong or Hevy. Workouts, exercises and records come across, and routines are rebuilt from them."
            selected={draft.importHistory}
            onSelect={() => update({ importHistory: !draft.importHistory })}
          />
          <OptionCard
            role="checkbox"
            title="Body scans"
            meta="Evolt 360 · DEXA · InBody · PDF"
            description="Scan reports as PDF files. Lean mass, fat and the segment figures are read from them."
            selected={draft.importScans}
            onSelect={() => update({ importScans: !draft.importScans })}
          />
        </div>
      </Field>

      <p className="text-pretty text-sm text-fg-2">
        {any
          ? 'After the next step, setup opens Settings, Data. Files are read on this phone and go nowhere else.'
          : 'Nothing to bring? Leave both off. The import stays available in Settings, under Data.'}
      </p>
    </>
  )
}
