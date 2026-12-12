import { ArrowUpRight, Dumbbell, Ellipsis, Pencil, Play, Plus, Share2, Timer, Trash2, Zap } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/ui/Button'
import { Chip, ChipRow } from '@/ui/Chip'
import { IconButton } from '@/ui/IconButton'
import { IconTile } from '@/ui/IconTile'
import { StatusPill } from '@/ui/StatusPill'
import { Demo, KitSection, Row } from './parts'

const FILTERS = ['All', 'Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell']

export function Actions() {
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState('All')

  return (
    <KitSection id="actions" title="Buttons and chips" note="One lime action per screen. Everything else is quiet.">
      <Demo label="Button · variants">
        <Button variant="primary" block leading={<Play className="size-5 fill-current" />}>
          Start workout
        </Button>
        <Row>
          <Button variant="secondary" leading={<Plus className="size-5" />}>
            Add exercise
          </Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="danger" leading={<Trash2 className="size-[18px]" />}>
            Discard
          </Button>
        </Row>
      </Demo>

      <Demo label="Button · sizes and states">
        <Row>
          <Button size="lg" variant="primary">
            Finish
          </Button>
          <Button size="md">Medium</Button>
          <Button size="sm">Small</Button>
        </Row>
        <Row>
          <Button
            variant="primary"
            loading={loading}
            onClick={() => {
              setLoading(true)
              setTimeout(() => setLoading(false), 1600)
            }}
          >
            Save routine
          </Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </Row>
      </Demo>

      <Demo label="IconButton">
        <Row>
          <IconButton label="More">
            <Ellipsis />
          </IconButton>
          <IconButton label="Edit" variant="soft">
            <Pencil />
          </IconButton>
          <IconButton label="Open" variant="solid">
            <ArrowUpRight />
          </IconButton>
          <IconButton label="Add" variant="accent" size="lg">
            <Plus />
          </IconButton>
          <IconButton label="Delete" variant="danger">
            <Trash2 />
          </IconButton>
          <IconButton label="Share" variant="soft" size="sm">
            <Share2 />
          </IconButton>
        </Row>
      </Demo>

      <Demo label="Chip · filters">
        <ChipRow>
          {FILTERS.map((name) => (
            <Chip key={name} selected={filter === name} onClick={() => setFilter(name)}>
              {name}
            </Chip>
          ))}
        </ChipRow>
        <Row>
          <Chip leading={<Timer />}>45 min</Chip>
          <Chip leading={<Dumbbell />}>6 exercises</Chip>
          <Chip size="sm">Compound</Chip>
          <Chip size="sm" selected>
            Push
          </Chip>
        </Row>
      </Demo>

      <Demo label="StatusPill">
        <Row>
          <StatusPill tone="mint">In range</StatusPill>
          <StatusPill tone="amber">Watch</StatusPill>
          <StatusPill tone="coral">High</StatusPill>
          <StatusPill tone="accent" icon={<Zap />}>
            PR
          </StatusPill>
          <StatusPill>Rest day</StatusPill>
        </Row>
        <Row>
          <StatusPill tone="mint" variant="solid">
            Optimal
          </StatusPill>
          <StatusPill tone="coral" variant="solid">
            Low
          </StatusPill>
          <StatusPill tone="cyan" variant="outline">
            Recovered
          </StatusPill>
          <StatusPill tone="violet" variant="outline" size="sm">
            7h 42m
          </StatusPill>
        </Row>
      </Demo>

      <Demo label="IconTile">
        <Row>
          <IconTile>
            <Dumbbell />
          </IconTile>
          <IconTile tone="accent">
            <Zap />
          </IconTile>
          <IconTile tone="cyan" shape="circle">
            <Timer />
          </IconTile>
          <IconTile tone="accent" variant="solid" shape="circle">
            <Play className="fill-current" />
          </IconTile>
          <IconTile tone="coral" size="lg">
            <Trash2 />
          </IconTile>
          <IconTile variant="line" size="sm">
            <Plus />
          </IconTile>
        </Row>
      </Demo>
    </KitSection>
  )
}
