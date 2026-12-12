import { Check, FileX, FolderOpen } from 'lucide-react'
import { useRef, useState } from 'react'
import { useParams } from 'react-router'
import { detectCsvFormat, parseBackup, type ImportSource, type ParsedBackup } from '@/data/io'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { Screen } from '@/ui/Screen'
import { Spinner } from '@/ui/Spinner'
import { Groups } from '../../components/Group'
import { IMPORT_SOURCE_LABELS, looksLikeJson, type ImportFileKind } from '../importModel'
import { BackupRestore } from './BackupRestore'
import { CsvImport } from './CsvImport'
import type { ImportFrame } from './parts'

type Phase =
  | { step: 'pick' }
  | { step: 'reading'; fileName: string }
  | {
      step: 'problem'
      fileName: string
      title: string
      body: string
      /** Details from validation: which rows and fields failed. */
      issues?: string[]
      /** The same backup read without its invalid rows, when that is all that was wrong with it. */
      lenient?: Extract<ParsedBackup, { ok: true }>
    }
  | { step: 'csv'; fileName: string; text: string; source: ImportSource }
  | { step: 'backup'; fileName: string; parsed: Extract<ParsedBackup, { ok: true }> }

interface Guide {
  heading: string
  steps: string[]
  /** What the import carries over. */
  brings: string[]
}

const CSV_BRINGS = [
  'Every session with its sets: weight, reps, RPE, time and distance',
  'Warm-up, drop and failure sets, and your notes',
  'Exercise names matched to the library. You decide the rest.',
  'Sessions already here are skipped, so a newer export can be added later',
]

const GUIDES: Record<ImportFileKind, Guide> = {
  strong: {
    heading: 'Bring your history from Strong',
    steps: ['In Strong, open Settings and choose Export Strong Data.', 'Save the CSV file to this phone.', 'Choose it below.'],
    brings: CSV_BRINGS,
  },
  hevy: {
    heading: 'Bring your history from Hevy',
    steps: ['In Hevy, open Settings, then Export & Import Data.', 'Export your workouts and save the CSV file to this phone.', 'Choose it below.'],
    brings: CSV_BRINGS,
  },
  backup: {
    heading: 'Restore a SOMA backup',
    steps: ['Find the backup file. Its name starts with soma-backup and ends with the day it was made.', 'Choose it below.', 'Check what it holds, then restore.'],
    brings: [
      'Workouts, routines, programs and custom exercises',
      'Weigh-ins, measurements, scans, photos and lab results',
      'Food, water, supplements, check-ins and goals',
      'Settings and profile',
    ],
  },
}

function isKind(value: string | undefined): value is ImportFileKind {
  return value === 'strong' || value === 'hevy' || value === 'backup'
}

/** Let the "reading" state paint before work that blocks the thread (validating a large backup). */
const nextPaint = (): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, 60))

/**
 * `/settings/data/import/:source`: choose a file, see what it holds, then
 * import or restore it. The file decides what happens, not the address: a
 * Hevy file chosen under "From Strong" is imported as the Hevy file it is.
 */
export function Component() {
  const params = useParams()
  const kind: ImportFileKind = isKind(params.source) ? params.source : 'strong'
  const frame: ImportFrame = {
    title: kind === 'backup' ? 'Restore' : 'Import',
    eyebrow: IMPORT_SOURCE_LABELS[kind],
    back: '/settings/data',
  }
  const [phase, setPhase] = useState<Phase>({ step: 'pick' })
  const inputRef = useRef<HTMLInputElement>(null)

  const readBackup = (fileName: string, text: string) => {
    const parsed = parseBackup(text)
    if (parsed.ok) {
      setPhase({ step: 'backup', fileName, parsed })
      return
    }
    const problem: Phase = { step: 'problem', fileName, title: parsed.error, body: 'Nothing was changed.', issues: parsed.issues }
    // A real backup with some bad rows can still be restored without them: offer that.
    const lenient = parseBackup(text, { skipInvalid: true })
    if (lenient.ok && lenient.summary.total > 0) problem.lenient = lenient
    setPhase(problem)
  }

  const onFile = async (file: File) => {
    const fileName = file.name
    setPhase({ step: 'reading', fileName })
    try {
      const text = await file.text()
      await nextPaint()
      if (looksLikeJson(text)) {
        readBackup(fileName, text)
        return
      }
      const source = detectCsvFormat(text)
      if (!source) {
        setPhase({
          step: 'problem',
          fileName,
          title: 'This is not a file SOMA can import',
          body: 'It is not a Strong or Hevy CSV export, and not a SOMA backup. Nothing was changed.',
        })
        return
      }
      setPhase({ step: 'csv', fileName, text, source })
    } catch {
      setPhase({ step: 'problem', fileName, title: 'The file could not be read', body: 'Try choosing it again. Nothing was changed.' })
    }
  }

  const choose = () => inputRef.current?.click()
  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      // No `accept`: Android file providers report CSV and JSON under several types, and a filter would grey real exports out.
      className="hidden"
      data-testid="import-file"
      onChange={(event) => {
        const file = event.target.files?.[0]
        // Clear the field so the same file can be chosen again after a problem.
        event.target.value = ''
        if (file) void onFile(file)
      }}
    />
  )

  if (phase.step === 'csv') {
    return (
      <CsvImport
        key={phase.fileName + phase.text.length}
        frame={frame}
        fileName={phase.fileName}
        text={phase.text}
        source={phase.source}
        expected={kind}
        onChooseAnother={() => setPhase({ step: 'pick' })}
      />
    )
  }
  if (phase.step === 'backup') {
    return <BackupRestore frame={frame} fileName={phase.fileName} parsed={phase.parsed} onChooseAnother={() => setPhase({ step: 'pick' })} />
  }

  const guide = GUIDES[kind]

  return (
    <Screen
      title={frame.title}
      eyebrow={frame.eyebrow}
      back={frame.back}
      footer={
        phase.step === 'reading' ? undefined : (
          <Button variant="primary" block leading={<FolderOpen className="size-5" />} onClick={choose} data-testid="import-choose">
            {phase.step === 'problem' ? 'Choose another file' : 'Choose file'}
          </Button>
        )
      }
    >
      {fileInput}
      {phase.step === 'reading' ? (
        <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 text-center" role="status" aria-live="polite">
          <Spinner size={28} className="text-fg-2" />
          <div>
            <div className="text-md font-medium text-fg">Reading the file</div>
            <div className="mt-1 max-w-[30ch] truncate font-mono text-xs text-fg-2">{phase.fileName}</div>
          </div>
        </div>
      ) : phase.step === 'problem' ? (
        <div data-testid="import-problem">
          <EmptyState
            size="page"
            className="min-h-0 pt-10"
            icon={<FileX />}
            title={phase.title}
            body={phase.body}
            action={
              phase.lenient ? (
                <Button onClick={() => setPhase({ step: 'backup', fileName: phase.fileName, parsed: phase.lenient as Extract<ParsedBackup, { ok: true }> })}>
                  Continue with the valid rows
                </Button>
              ) : undefined
            }
          />
          <p className="truncate text-center font-mono text-xs text-fg-2">{phase.fileName}</p>
          {phase.issues && phase.issues.length > 0 ? (
            <details className="mt-6 rounded-lg border border-line bg-surface-1 px-4 py-3">
              <summary className="eyebrow cursor-pointer list-none">What was wrong · {phase.issues.length}</summary>
              <ul className="mt-3 flex flex-col gap-1.5">
                {phase.issues.slice(0, 12).map((issue) => (
                  <li key={issue} className="font-mono text-xs break-words text-fg-2 select-text">
                    {issue}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : (
        <Groups>
          <Card variant="hero" padding="lg">
            <h2 className="text-balance text-lg font-semibold text-fg">{guide.heading}</h2>
            <ol className="mt-4 flex flex-col gap-3.5">
              {guide.steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span aria-hidden className="display grid size-7 shrink-0 place-items-center rounded-full border border-line-strong text-md leading-none text-fg">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5 text-pretty text-sm text-fg">{step}</span>
                </li>
              ))}
            </ol>
          </Card>

          <section aria-labelledby="import-brings">
            <h2 id="import-brings" className="eyebrow mb-2.5 px-1">
              What comes across
            </h2>
            <Card padding="none">
              <ul className="flex flex-col [&>li+li]:border-t [&>li+li]:border-line">
                {guide.brings.map((line) => (
                  <li key={line} className="flex gap-3 px-4 py-3">
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-2" strokeWidth={2.5} />
                    <span className="min-w-0 text-pretty text-sm text-fg">{line}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <p className="mt-2.5 px-1 text-pretty text-xs leading-[1.5] text-fg-2">
              {kind === 'backup'
                ? 'You will see what the file holds, and choose between replacing and merging, before anything changes.'
                : 'You will see the sessions, the date range and every exercise name before anything is written.'}
            </p>
          </section>
        </Groups>
      )}
    </Screen>
  )
}
