import { BedDouble, Vibrate, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { Card } from '@/ui/Card'
import { Checkbox } from '@/ui/Checkbox'
import { IconTile } from '@/ui/IconTile'
import { List } from '@/ui/ListRow'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { Select } from '@/ui/Select'
import { Slider } from '@/ui/Slider'
import { Stepper } from '@/ui/Stepper'
import { Switch, SwitchRow } from '@/ui/Switch'
import { TabPanel, Tabs } from '@/ui/Tabs'
import { SearchField, TextArea, TextField } from '@/ui/TextField'
import { Demo, KitSection, Row } from './parts'

type Range = '7d' | '4w' | '12w' | '1y'
type TrainTab = 'routines' | 'programs' | 'exercises'

const EQUIPMENT = [
  { value: 'barbell', label: 'Barbell', description: 'Olympic bar, 20 kg' },
  { value: 'dumbbell', label: 'Dumbbell', description: 'Adjustable, 2 to 40 kg' },
  { value: 'machine', label: 'Machine' },
  { value: 'cable', label: 'Cable' },
  { value: 'bodyweight', label: 'Bodyweight' },
] as const

export function Controls() {
  const [range, setRange] = useState<Range>('4w')
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg')
  const [tab, setTab] = useState<TrainTab>('routines')
  const [haptic, setHaptic] = useState(true)
  const [sound, setSound] = useState(false)
  const [reminder, setReminder] = useState(true)
  const [soreness, setSoreness] = useState(4)
  const [sleep, setSleep] = useState(7.5)
  const [reps, setReps] = useState(8)
  const [rest, setRest] = useState(120)
  const [done, setDone] = useState([true, true, false])
  const [warm, setWarm] = useState(true)
  const [name, setName] = useState('Upper A')
  const [notes, setNotes] = useState('')
  const [query, setQuery] = useState('bench')
  const [equipment, setEquipment] = useState<(typeof EQUIPMENT)[number]['value'] | null>('barbell')

  return (
    <>
      <KitSection id="controls" title="Controls" note="Thumbs and rules spring. Every change gives a haptic.">
        <Demo label="SegmentedControl">
          <SegmentedControl
            label="Range"
            value={range}
            onChange={setRange}
            mono
            options={[
              { value: '7d', label: '7D' },
              { value: '4w', label: '4W' },
              { value: '12w', label: '12W' },
              { value: '1y', label: '1Y' },
            ]}
          />
          <Row>
            <SegmentedControl
              label="Unit"
              size="sm"
              mono
              value={unit}
              onChange={setUnit}
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
            />
            <SegmentedControl
              label="View"
              size="sm"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'routines', label: 'List' },
                { value: 'programs', label: 'Calendar' },
              ]}
            />
          </Row>
        </Demo>

        <Demo label="Tabs (the rule is off-white: a selected state, not an accent)">
          <Tabs
            label="Train sections"
            value={tab}
            onValueChange={setTab}
            tabs={[
              { value: 'routines', label: 'Routines', badge: 6 },
              { value: 'programs', label: 'Programs' },
              { value: 'exercises', label: 'Exercises' },
            ]}
          >
            <TabPanel value="routines">
              <p className="text-sm text-fg-2">Six routines in two folders.</p>
            </TabPanel>
            <TabPanel value="programs">
              <p className="text-sm text-fg-2">One active program, week 3 of 8.</p>
            </TabPanel>
            <TabPanel value="exercises">
              <p className="text-sm text-fg-2">Library of 870 exercises.</p>
            </TabPanel>
          </Tabs>
        </Demo>

        <Demo label="Switch">
          <List>
            <SwitchRow
              title="Haptics"
              subtitle="Vibrate on taps and timers"
              checked={haptic}
              onChange={setHaptic}
              leading={
                <IconTile>
                  <Vibrate />
                </IconTile>
              }
            />
            <SwitchRow
              title="Sounds"
              checked={sound}
              onChange={setSound}
              leading={
                <IconTile>
                  <Volume2 />
                </IconTile>
              }
            />
          </List>
          <Row>
            <Switch label="On" checked onChange={() => {}} />
            <Switch label="Off" checked={false} onChange={() => {}} />
            <Switch label="On, disabled" checked disabled onChange={() => {}} />
            <Switch label="Off, disabled" checked={false} disabled onChange={() => {}} />
          </Row>
        </Demo>

        <Demo label="Switch with a tone (only where the hue is what it turns on)">
          <List>
            <SwitchRow
              title="Bedtime reminder"
              subtitle="Violet is sleep"
              tone="violet"
              checked={reminder}
              onChange={setReminder}
              leading={
                <IconTile tone="violet">
                  <BedDouble />
                </IconTile>
              }
            />
          </List>
          <Row>
            <Switch label="Violet" tone="violet" checked onChange={() => {}} />
            <Switch label="Cyan" tone="cyan" checked onChange={() => {}} />
            <Switch label="Amber" tone="amber" checked onChange={() => {}} />
            <Switch label="Accent" tone="accent" checked onChange={() => {}} />
          </Row>
        </Demo>

        <Demo label="Slider (neutral by default; a tone for what the scale measures)">
          <Card>
            <div className="flex items-baseline justify-between">
              <span className="eyebrow">Soreness</span>
              <span className="display text-2xl leading-none">
                {soreness} <span className="unit">/ 10</span>
              </span>
            </div>
            <Slider label="Soreness" min={0} max={10} step={1} ticks value={soreness} onChange={setSoreness} formatValue={(v) => `${v} of 10`} />
          </Card>
          <Card>
            <div className="flex items-baseline justify-between">
              <span className="eyebrow flex items-center gap-1.5">
                <BedDouble className="size-3.5" /> Sleep
              </span>
              <span className="display text-2xl leading-none">
                {sleep.toFixed(1)} <span className="unit">h</span>
              </span>
            </div>
            <Slider label="Sleep" tone="violet" min={3} max={12} step={0.5} ticks={18} value={sleep} onChange={setSleep} />
          </Card>
        </Demo>

        <Demo label="Stepper (hold to repeat)">
          <Row className="justify-between">
            <Stepper label="Reps" value={reps} onChange={setReps} min={1} max={50} unit="reps" />
            <Stepper label="Rest" value={rest} onChange={setRest} min={0} max={600} step={15} unit="s" />
          </Row>
          <Stepper label="Weight" size="lg" value={82.5} onChange={() => {}} step={2.5} unit="kg" />
        </Demo>

        <Demo label="Checkbox, circle: something done (lime)">
          <Row className="gap-5">
            {done.map((checked, i) => (
              <Checkbox
                key={i}
                shape="circle"
                size="lg"
                haptic="success"
                label={`Set ${i + 1} done`}
                checked={checked}
                onChange={(next) => setDone((d) => d.map((v, j) => (j === i ? next : v)))}
              />
            ))}
          </Row>
        </Demo>

        <Demo label="Checkbox, square: an option selected (off-white)">
          <Row className="gap-5">
            <Checkbox label="Unchecked" checked={false} onChange={() => {}} />
            <Checkbox label="Checked" checked onChange={() => {}} />
            <Checkbox label="Checked, large" size="lg" checked onChange={() => {}} />
            <Checkbox label="Checked, disabled" checked disabled onChange={() => {}} />
            <Checkbox label="Checked, cyan" tone="cyan" checked onChange={() => {}} />
          </Row>
          <Checkbox checked={warm} onChange={setWarm}>
            Include warm-up sets
          </Checkbox>
        </Demo>
      </KitSection>

      <KitSection id="fields" title="Fields" note="A visible label on every field. Errors sit under the field that caused them.">
        <Demo label="TextField">
          <TextField label="Routine name" value={name} onChange={setName} placeholder="Upper A" hint="Shown in lists and in the mini-bar." />
          <TextField label="Body weight" value="eighty" onChange={() => {}} trailing="kg" error="Enter a number, for example 82.5." inputMode="decimal" />
          <TextArea label="Notes" value={notes} onChange={setNotes} placeholder="How did it feel?" />
        </Demo>
        <Demo label="SearchField">
          <SearchField value={query} onChange={setQuery} placeholder="Search exercises" />
        </Demo>
        <Demo label="Select (opens a sheet)">
          <Select label="Equipment" value={equipment} onChange={setEquipment} options={EQUIPMENT} />
        </Demo>
      </KitSection>
    </>
  )
}
