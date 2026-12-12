import type { ReactNode } from 'react'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { Sheet } from '@/ui/Sheet'

export interface SheetAction {
  key: string
  label: string
  /** One line under the label. */
  description?: string
  /** A lucide icon element. */
  icon: ReactNode
  onSelect: () => void
  /** Coral, for the destructive action. Keep it last. */
  danger?: boolean
  disabled?: boolean
}

export interface ActionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  actions: readonly SheetAction[]
}

/** A short menu of things to do with one item, as a sheet. Choosing an action closes it. */
export function ActionSheet({ open, onOpenChange, title, description, actions }: ActionSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} description={description} padded={false}>
      <div role="menu" className="px-2">
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            role="menuitem"
            disabled={action.disabled}
            onClick={() => {
              if (action.danger) haptics.warning()
              else haptics.tap()
              onOpenChange(false)
              action.onSelect()
            }}
            className={cn(
              'flex min-h-14 w-full items-center gap-3.5 rounded-md px-3 py-2 text-left',
              'transition-colors duration-(--dur-base) ease-out active:bg-white/6 disabled:opacity-40',
              action.danger ? 'text-coral' : 'text-fg',
            )}
          >
            <span
              aria-hidden
              className={cn('grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-[18px]', action.danger ? 'bg-coral/12' : 'bg-white/7')}
            >
              {action.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium">{action.label}</span>
              {action.description ? <span className="mt-0.5 block truncate text-sm text-fg-2">{action.description}</span> : null}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
