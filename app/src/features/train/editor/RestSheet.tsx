import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { formatDuration } from '@/ui/format'
import { Sheet } from '@/ui/Sheet'
import { Stepper } from '@/ui/Stepper'

export interface RestSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** What the rest is for: the exercise's name. */
  description?: string | undefined
  /** The rest in force, seconds. */
  value: number
  /** True when `value` is the default rather than a choice made here. */
  isDefault: boolean
  onChange: (value: number) => void
  /** Go back to the default. */
  onUseDefault: () => void
  /** The rest that applies when none is chosen, seconds. */
  defaultSec: number
  /** Where that default comes from: "Settings", "This exercise". */
  defaultSource: string
}

const PRESETS = [45, 60, 90, 120, 150, 180, 240, 300]

/** Rest after each working set of an exercise: a stepper, common values, or back to the default. */
export function RestSheet({ open, onOpenChange, description, value, isDefault, onChange, onUseDefault, defaultSec, defaultSource }: RestSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Rest between sets"
      description={description}
      footer={
        <Button block onClick={() => onOpenChange(false)}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-5 pt-2 pb-1">
        <Stepper
          label="Rest"
          size="lg"
          value={value}
          step={15}
          min={0}
          max={900}
          format={(seconds) => formatDuration(seconds, 'clock')}
          onChange={onChange}
        />
        <div className="flex flex-wrap justify-center gap-2" data-vaul-no-drag>
          {PRESETS.map((seconds) => (
            <Chip key={seconds} selected={!isDefault && value === seconds} onClick={() => onChange(seconds)}>
              {formatDuration(seconds, 'clock')}
            </Chip>
          ))}
        </div>
        <div className="flex w-full items-center justify-between gap-3 border-t border-line pt-4">
          <p className="min-w-0 text-sm text-fg-2">
            {isDefault ? 'Using the default' : 'Default'}: {formatDuration(defaultSec, 'clock')}
            <span className="text-fg-3"> · {defaultSource}</span>
          </p>
          <Button size="sm" variant="ghost" disabled={isDefault} onClick={onUseDefault}>
            Use default
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
