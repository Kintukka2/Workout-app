import { Activity, Dumbbell, Info, Ruler, Scale } from 'lucide-react'
import { useState } from 'react'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { SortableItem, SortableList } from '@/ui/Sortable'
import { StatusPill } from '@/ui/StatusPill'
import { SwipeRow } from '@/ui/SwipeRow'
import { toast } from '@/ui/toast'
import { Tooltip } from '@/ui/Tooltip'
import { Demo, KitSection } from './parts'

const SETS = [
  { id: 's1', label: 'Set 1', detail: '80 kg × 8' },
  { id: 's2', label: 'Set 2', detail: '80 kg × 8' },
  { id: 's3', label: 'Set 3', detail: '82.5 kg × 6' },
]

const EXERCISES = [
  { id: 'bench', name: 'Barbell bench press', meta: '4 × 6-8 · 2:30 rest' },
  { id: 'row', name: 'Chest-supported row', meta: '4 × 8-10 · 2:00 rest' },
  { id: 'ohp', name: 'Overhead press', meta: '3 × 8-10 · 2:00 rest' },
  { id: 'curl', name: 'Incline dumbbell curl', meta: '3 × 10-12 · 1:30 rest' },
]

export function Lists() {
  const [sets, setSets] = useState(SETS)
  const [order, setOrder] = useState(EXERCISES.map((e) => e.id))

  return (
    <KitSection id="lists" title="Lists" note="Rows are 56px or taller. Swipe to delete, drag the grip to reorder.">
      <Demo label="List · ListRow">
        <List inset="leading">
          <ListRow
            to="/train/routine/demo"
            leading={
              <IconTile tone="accent">
                <Dumbbell />
              </IconTile>
            }
            title="Upper A"
            subtitle="6 exercises · last trained 3d ago"
          />
          <ListRow
            onClick={() => toast('Row pressed')}
            leading={
              <IconTile>
                <Scale />
              </IconTile>
            }
            title="Body weight"
            trailing={<span className="font-medium text-fg">82.4 kg</span>}
            chevron
          />
          <ListRow
            leading={
              <IconTile tone="coral">
                <Activity />
              </IconTile>
            }
            eyebrow="Biomarker"
            title="Ferritin"
            subtitle="Last tested 12 Nov"
            trailing={<StatusPill tone="mint">In range</StatusPill>}
          />
          <ListRow
            leading={
              <IconTile>
                <Ruler />
              </IconTile>
            }
            title="A long title that has to truncate because the row is narrow"
            subtitle="And a subtitle that is also far too long for one line of text"
            trailing="94.5 cm"
            disabled
          />
        </List>
      </Demo>

      <Demo label="SwipeRow (swipe left; a full swipe deletes)">
        <List>
          {sets.map((set) => (
            <SwipeRow
              key={set.id}
              onDelete={() => {
                setSets((current) => current.filter((s) => s.id !== set.id))
                toast.undo(`${set.label} deleted`, () => setSets((current) => [...current, set].sort((a, b) => a.id.localeCompare(b.id))))
              }}
            >
              <ListRow title={set.label} trailing={<span className="font-mono text-sm text-fg">{set.detail}</span>} />
            </SwipeRow>
          ))}
          {sets.length === 0 ? <ListRow title="All sets deleted" subtitle="Reload to bring them back" /> : null}
        </List>
      </Demo>

      <Demo label="SortableList · SortableItem">
        <List>
          <SortableList ids={order} onReorder={setOrder}>
            {order.map((id) => {
              const exercise = EXERCISES.find((e) => e.id === id)!
              return (
                <SortableItem key={id} id={id}>
                  {({ handle }) => <ListRow title={exercise.name} subtitle={exercise.meta} trailing={handle} />}
                </SortableItem>
              )
            })}
          </SortableList>
        </List>
      </Demo>

      <Demo label="Tooltip (tap)">
        <div className="flex items-center gap-1">
          <span className="eyebrow">Estimated 1RM</span>
          <Tooltip content="The most you could lift once, estimated from your best recent set with the Epley formula.">
            <IconButton label="About estimated 1RM" size="sm">
              <Info />
            </IconButton>
          </Tooltip>
        </div>
      </Demo>
    </KitSection>
  )
}
