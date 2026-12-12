import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { confirm } from '@/ui/confirm'
import { ConfirmDialog, Dialog } from '@/ui/Dialog'
import { formatWeight } from '@/ui/format'
import { List, ListRow } from '@/ui/ListRow'
import { NumberPad } from '@/ui/NumberPad'
import { Sheet } from '@/ui/Sheet'
import { sound } from '@/ui/sound'
import { TextArea, TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { Demo, KitSection, Row } from './parts'

type Field = 'weight' | 'reps'

export function Overlays() {
  const [sheet, setSheet] = useState(false)
  const [snapSheet, setSnapSheet] = useState(false)
  const [formSheet, setFormSheet] = useState(false)
  const [routineName, setRoutineName] = useState('Upper A')
  const [routineNote, setRoutineNote] = useState('')
  const [dialog, setDialog] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pad, setPad] = useState<Field | null>(null)
  const [weight, setWeight] = useState<number | null>(80)
  const [reps, setReps] = useState<number | null>(8)

  return (
    <KitSection id="overlays" title="Overlays" note="Sheets for anything modal, a dialog only to confirm. Toasts drop from the top.">
      <Demo label="Sheet">
        <Row>
          <Button data-kit="open-sheet" onClick={() => setSheet(true)}>
            Open sheet
          </Button>
          <Button onClick={() => setSnapSheet(true)}>Snap points</Button>
          <Button data-kit="open-form-sheet" onClick={() => setFormSheet(true)}>
            With fields
          </Button>
        </Row>
      </Demo>

      <Demo label="Dialog · ConfirmDialog · confirm()">
        <Row>
          <Button data-kit="open-dialog" onClick={() => setDialog(true)}>
            Dialog
          </Button>
          <Button data-kit="open-confirm" variant="danger" onClick={() => setConfirmOpen(true)}>
            Confirm
          </Button>
          <Button
            onClick={async () => {
              const ok = await confirm({
                title: 'Finish this workout?',
                description: 'Two sets are not marked done. They will be left out.',
                confirmLabel: 'Finish',
              })
              toast(ok ? 'Finished' : 'Kept going')
            }}
          >
            await confirm()
          </Button>
        </Row>
      </Demo>

      <Demo label="NumberPad (one lime key: Next where a field follows, Done where none does)">
        <Card padding="none">
          <div className="grid grid-cols-2">
            <button
              type="button"
              data-kit="open-numberpad"
              onClick={() => setPad('weight')}
              className="press flex flex-col items-start gap-1.5 border-r border-line p-4 text-left active:bg-white/5"
            >
              <span className="eyebrow">Weight</span>
              <span className="display text-4xl leading-none">{formatWeight(weight, 'kg', { unit: false })}</span>
              <span className="unit">kg</span>
            </button>
            <button
              type="button"
              onClick={() => setPad('reps')}
              className="press flex flex-col items-start gap-1.5 p-4 text-left active:bg-white/5"
            >
              <span className="eyebrow">Reps</span>
              <span className="display text-4xl leading-none">{reps ?? '–'}</span>
              <span className="unit">reps</span>
            </button>
          </div>
        </Card>
      </Demo>

      <Demo label="Toast">
        <Row>
          <Button size="sm" data-kit="toast-success" onClick={() => toast.success('Workout saved', { description: '58 min · 6,480 kg' })}>
            Success
          </Button>
          <Button size="sm" onClick={() => toast.error('Could not read the file', { description: 'The export is not a SOMA backup.' })}>
            Error
          </Button>
          <Button size="sm" onClick={() => toast.warning('Storage is almost full')}>
            Warning
          </Button>
          <Button size="sm" onClick={() => toast.undo('Set deleted', () => toast('Restored'))}>
            Undo
          </Button>
          <Button size="sm" onClick={() => toast('Routine duplicated')}>
            Plain
          </Button>
        </Row>
      </Demo>

      <Demo label="Sound cues">
        <Row>
          <Button size="sm" onClick={() => sound.tick()}>
            Tick
          </Button>
          <Button size="sm" onClick={() => sound.start()}>
            Start
          </Button>
          <Button size="sm" onClick={() => sound.done()}>
            Done
          </Button>
          <Button size="sm" onClick={() => sound.complete()}>
            Complete
          </Button>
        </Row>
      </Demo>

      <Sheet
        open={sheet}
        onOpenChange={setSheet}
        title="Rest timer"
        description="Starts when a set is marked done."
        footer={
          <Button variant="primary" block onClick={() => setSheet(false)}>
            Save
          </Button>
        }
      >
        <List variant="plain">
          <ListRow title="Working sets" trailing="2:30" chevron onClick={() => {}} />
          <ListRow title="Warm-up sets" trailing="1:00" chevron onClick={() => {}} />
          <ListRow title="Vibrate at zero" trailing="On" chevron onClick={() => {}} />
        </List>
      </Sheet>

      <Sheet open={snapSheet} onOpenChange={setSnapSheet} title="Exercise history" snapPoints={[0.45, 1]} scaleBackground>
        <List variant="plain">
          {Array.from({ length: 18 }, (_, i) => (
            <ListRow key={i} title={`${12 - (i % 12)} Dec`} subtitle="4 sets · best 82.5 kg × 6" trailing={`${1980 - i * 40} kg`} />
          ))}
        </List>
      </Sheet>

      {/* Fields in a sheet: the sheet rides up on the keyboard, so the field being typed in stays in view. */}
      <Sheet
        open={formSheet}
        onOpenChange={setFormSheet}
        title="Routine details"
        footer={
          <Button variant="primary" block onClick={() => setFormSheet(false)}>
            Save
          </Button>
        }
      >
        <div className="flex flex-col gap-4 pt-1">
          <TextField label="Name" value={routineName} onChange={setRoutineName} placeholder="Upper A" />
          <TextArea label="Note" value={routineNote} onChange={setRoutineNote} placeholder="Shown at the top of the workout." rows={3} />
        </div>
      </Sheet>

      <Dialog
        open={dialog}
        onOpenChange={setDialog}
        title="Plate maths"
        description="20 kg bar, then per side: 25 + 5 + 1.25."
        footer={
          <Button variant="secondary" onClick={() => setDialog(false)}>
            Close
          </Button>
        }
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        tone="danger"
        title="Discard this workout?"
        description="12 logged sets will be lost. This cannot be undone."
        confirmLabel="Discard"
        cancelLabel="Keep going"
        onConfirm={() => {
          setConfirmOpen(false)
          toast('Workout discarded')
        }}
      />

      <NumberPad
        open={pad !== null}
        onOpenChange={(open) => !open && setPad(null)}
        label={pad === 'reps' ? 'Reps · Set 3' : 'Weight · Set 3'}
        unit={pad === 'reps' ? 'reps' : 'kg'}
        value={pad === 'reps' ? reps : weight}
        onChange={pad === 'reps' ? setReps : setWeight}
        step={pad === 'reps' ? 1 : 2.5}
        decimals={pad === 'reps' ? 0 : 2}
        hint={pad === 'reps' ? 'Target 6 to 8' : 'Last time 80 kg × 8'}
        onNext={pad === 'weight' ? () => setPad('reps') : undefined}
      />
    </KitSection>
  )
}
