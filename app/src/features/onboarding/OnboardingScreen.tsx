import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { defaultEquipment } from '@/data/defaults'
import { preloadSettings, useLatestWeight, useLive, useNextProgramSession, useSettingsLoaded } from '@/data/hooks'
import { PROGRAM_TEMPLATES } from '@/data/library/programs'
import { bodyRepo, programsRepo, settingsRepo } from '@/data/repos'
import type { Settings } from '@/data/types'
import { programTitle } from '@/domain/program'
import { Button } from '@/ui/Button'
import { haptics } from '@/ui/haptics'
import { Mark } from '@/ui/Logo'
import { Screen } from '@/ui/Screen'
import { toast } from '@/ui/toast'
import { DataStep } from './DataStep'
import { LevelStep } from './LevelStep'
import {
  defaultStart,
  draftFromSettings,
  FORM_STEPS,
  isStep,
  levelPatch,
  nextStep,
  previousStep,
  profilePatch,
  schedulePatch,
  stepPath,
  unitsFor,
  type Draft,
  type StartChoice,
  type StepId,
} from './onboarding'
import { StepProgress } from './parts'
import { ProfileStep } from './ProfileStep'
import { ScheduleStep } from './ScheduleStep'
import { StartStep } from './StartStep'
import { Welcome } from './Welcome'

const TITLES: Record<Exclude<StepId, 'welcome'>, string> = {
  profile: 'About you',
  level: 'Experience',
  schedule: 'Your week',
  data: 'Your history',
  start: 'Starting point',
}

/** Position of the current entry in the session history, as the router numbers it. */
const historyIndex = (): number => (window.history.state as { idx?: number } | null)?.idx ?? 0

/**
 * `/onboarding`: the first run. A brand moment, five short steps and a
 * starting point. Each step is its own history entry (`?step=`), so the
 * system back gesture walks back through the flow; every step is saved as it
 * is left, so nothing is lost if the flow is abandoned or skipped.
 */
export function Component() {
  const loaded = useSettingsLoaded()
  // One query for the stored row: `useSettings()` can still return defaults for a render after `loaded` turns true.
  const settings = useLive(() => settingsRepo.get(), ['onboarding', 'settings'])
  const latestWeight = useLatestWeight()
  const session = useNextProgramSession()
  // The answers start from what is stored, so wait for it rather than flash defaults.
  if (!loaded || !settings || latestWeight === undefined || session === undefined) return <div className="h-full bg-ground" aria-busy />
  return <Flow settings={settings} latestWeightKg={latestWeight} runningProgram={session?.program.name} />
}

interface FlowProps {
  settings: Settings
  latestWeightKg: number | null
  runningProgram: string | undefined
}

function Flow({ settings, latestWeightKg, runningProgram }: FlowProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const param = params.get('step')
  const step: StepId = isStep(param) ? param : 'welcome'

  const [draft, setDraft] = useState<Draft>(() => draftFromSettings(settings, latestWeightKg))
  const [busy, setBusy] = useState(false)
  const update = (patch: Partial<Draft>): void =>
    setDraft((current) => {
      const next = { ...current, ...patch }
      // Plates are listed in the unit's own sizes: a change of unit starts that answer over.
      if (patch.units && patch.units !== current.units) next.missingPlatesKg = []
      return next
    })

  // Where the flow began in the session history, to rewind to on the way out.
  const entryIndex = useRef(historyIndex())
  const [leavingTo, setLeavingTo] = useState<string | null>(null)

  /**
   * Leave the flow for good. The steps behind this one are history entries;
   * going back over them first means Back on the next screen does not walk
   * into a finished setup.
   */
  const leave = (to: string): void => {
    const behind = historyIndex() - entryIndex.current
    if (behind <= 0) {
      void navigate(to, { replace: true })
      return
    }
    setLeavingTo(to)
    void navigate(-behind)
  }
  useEffect(() => {
    if (leavingTo !== null && historyIndex() <= entryIndex.current) void navigate(leavingTo, { replace: true })
  }, [leavingTo, location.key, navigate])

  /** Store the answers of one step. */
  const save = async (which: StepId): Promise<void> => {
    if (which === 'profile') {
      await settingsRepo.setWeightUnit(unitsFor(draft.units).weight)
      await settingsRepo.update(profilePatch(draft))
      // A weight carried over from an earlier weigh-in is not logged again.
      if (draft.weightKg !== undefined && draft.weightKg !== (latestWeightKg ?? undefined)) await bodyRepo.logWeight(draft.weightKg)
    } else if (which === 'level') {
      await settingsRepo.update(levelPatch(draft))
    } else if (which === 'schedule') {
      // The plates on screen are the stored ones, so the stored unit is the one that counts here.
      const current = await settingsRepo.get()
      const unit = current.units.weight
      const answers: Draft = { ...draft, units: unit === 'lb' ? 'imperial' : 'metric' }
      await settingsRepo.update(schedulePatch(answers, current.equipment, defaultEquipment(unit)))
    }
  }

  const fail = (): void => {
    toast.error('Could not save that', { description: 'Nothing was lost. Try again.' })
  }

  const advance = (): void => {
    const following = nextStep(step)
    if (!following || busy) return
    setBusy(true)
    save(step)
      .then(() => navigate(stepPath(following)))
      .catch(fail)
      .finally(() => setBusy(false))
  }

  /** The quiet way out: keep what was answered so far and go to the dashboard. */
  const skip = (): void => {
    if (busy) return
    setBusy(true)
    save(step)
      .then(() => settingsRepo.completeOnboarding())
      // The dashboard decides on the cached settings: refresh them before it mounts.
      .then(() => preloadSettings())
      .then(() => leave('/'))
      .catch(() => {
        setBusy(false)
        fail()
      })
  }

  const start: StartChoice = defaultStart(draft, PROGRAM_TEMPLATES, runningProgram !== undefined)
  const importing = draft.importHistory || draft.importScans

  const finish = (): void => {
    if (busy) return
    setBusy(true)
    ;(async () => {
      if (start.kind === 'template') {
        // A second run of setup reuses the program made from the template instead of adding a copy.
        const existing = (await programsRepo.list()).find((program) => program.templateId === start.templateId)
        const program = existing ?? (await programsRepo.installTemplate(start.templateId))
        await programsRepo.start(program.id)
      }
      await settingsRepo.completeOnboarding()
      await preloadSettings()
    })()
      .then(() => {
        haptics.success()
        leave(importing ? '/settings/data' : '/')
      })
      .catch(() => {
        setBusy(false)
        toast.error('Could not finish setup', { description: 'Nothing was lost. Try again.' })
      })
  }

  // On the way out: the mark alone, while the history rewinds.
  if (leavingTo !== null) {
    return (
      <div className="grid h-full place-items-center bg-ground" role="status" aria-label="Finishing setup">
        <Mark size={56} className="text-accent" />
      </div>
    )
  }

  if (step === 'welcome') {
    return <Welcome onStart={() => void navigate(stepPath('profile'))} onSkip={skip} busy={busy} />
  }

  const position = FORM_STEPS.indexOf(step) + 1
  const last = step === 'start'
  const unit = settings.units.weight
  // Names are shown as `programTitle()` writes them: `5 × 5 Strength`, with the multiplication sign.
  const storedName =
    start.kind === 'template' ? PROGRAM_TEMPLATES.find((t) => t.id === start.templateId)?.name : start.kind === 'keep' ? runningProgram : undefined
  const startName = storedName === undefined ? undefined : programTitle(storedName)
  const finishLabel = importing
    ? 'Finish and import'
    : start.kind === 'empty'
      ? 'Start empty'
      : start.kind === 'keep'
        ? `Keep ${startName ?? 'the program'}`
        : `Start ${startName ?? 'the program'}`

  return (
    <Screen
      eyebrow={`Step ${position} of ${FORM_STEPS.length}`}
      title={TITLES[step]}
      back={stepPath(previousStep(step) ?? 'welcome')}
      actions={
        <Button variant="ghost" size="sm" onClick={skip} className="text-fg-2">
          Skip
        </Button>
      }
      subheader={<StepProgress current={position} total={FORM_STEPS.length} />}
      footer={
        <Button variant="primary" size="lg" block loading={busy} onClick={last ? finish : advance}>
          {last ? finishLabel : 'Continue'}
        </Button>
      }
    >
      <div key={step} className="stagger flex flex-col gap-7 pt-2 pb-2">
        {step === 'profile' ? <ProfileStep draft={draft} update={update} /> : null}
        {step === 'level' ? <LevelStep draft={draft} update={update} /> : null}
        {step === 'schedule' ? (
          <ScheduleStep draft={draft} update={update} equipment={settings.equipment} defaults={defaultEquipment(unit)} unit={unit} />
        ) : null}
        {step === 'data' ? <DataStep draft={draft} update={update} /> : null}
        {step === 'start' ? (
          <StartStep draft={draft} choice={start} onChoose={(choice) => update({ start: choice })} runningProgram={runningProgram} />
        ) : null}
      </div>
    </Screen>
  )
}
