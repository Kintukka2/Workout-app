/**
 * SOMA design system. Import primitives from here, or from their own file:
 *
 *   import { Button, Card, Stat } from '@/ui'
 *   import { LineChart } from '@/ui/charts'     // charts have their own entry
 *   import { BodyMap } from '@/ui/body'         // and so do the body visuals
 *
 * Every export is documented in ./README.md.
 */

// Actions
export { Button } from './Button'
export type { ButtonProps } from './Button'
export { IconButton } from './IconButton'
export type { IconButtonProps } from './IconButton'
export { FAB } from './FAB'
export type { FABProps } from './FAB'
export { Chip, ChipRow } from './Chip'
export type { ChipProps } from './Chip'

// Surfaces and structure
export { Card } from './Card'
export type { CardProps } from './Card'
export { Screen, TabScreen } from './Screen'
export type { ScreenProps, TabScreenProps } from './Screen'
export { SectionHeader } from './SectionHeader'
export type { SectionHeaderProps } from './SectionHeader'
export { Divider } from './Divider'
export type { DividerProps } from './Divider'
export { List, ListRow, listSeparators } from './ListRow'
export type { ListProps, ListRowProps } from './ListRow'
export { SwipeRow } from './SwipeRow'
export type { SwipeRowProps } from './SwipeRow'
export { SortableItem, SortableList } from './Sortable'
export type { SortableItemProps, SortableListProps, SortableRenderProps } from './Sortable'

// Overlays
export { Sheet } from './Sheet'
export type { SheetProps } from './Sheet'
export { ConfirmDialog, ConfirmHost, Dialog } from './Dialog'
export type { ConfirmDialogProps, DialogProps } from './Dialog'
export { confirm } from './confirm'
export type { ConfirmOptions } from './confirm'
export { Tooltip } from './Tooltip'
export type { TooltipProps } from './Tooltip'
export { Toaster } from './Toaster'
export { toast } from './toast'
export type { ToastOptions } from './toast'

// Controls
export { SegmentedControl } from './SegmentedControl'
export type { SegmentedControlProps, SegmentOption } from './SegmentedControl'
export { TabPanel, Tabs } from './Tabs'
export type { TabDef, TabPanelProps, TabsProps } from './Tabs'
export { Switch, SwitchRow } from './Switch'
export type { SwitchProps, SwitchRowProps } from './Switch'
export { Slider } from './Slider'
export type { SliderProps } from './Slider'
export { Checkbox } from './Checkbox'
export type { CheckboxProps } from './Checkbox'
export { Stepper } from './Stepper'
export type { StepperProps } from './Stepper'
export { NumberPad } from './NumberPad'
export type { NumberPadProps } from './NumberPad'
export { SearchField, TextArea, TextField } from './TextField'
export type { SearchFieldProps, TextAreaProps, TextFieldProps } from './TextField'
export { Select } from './Select'
export type { SelectOption, SelectProps } from './Select'
export { Calendar, WeekStrip } from './Calendar'
export type { CalendarProps, DayMark, DayMarks, WeekStripProps } from './Calendar'
export { DayField, TimeField } from './DayField'
export type { DayFieldProps, TimeFieldProps } from './DayField'

// Data display
export { Delta, Stat } from './Stat'
export type { StatDelta, StatProps } from './Stat'
export { Num } from './Num'
export type { NumProps } from './Num'
export { ProgressBar } from './ProgressBar'
export type { ProgressBarProps } from './ProgressBar'
export { SegmentedBar } from './SegmentedBar'
export type { BarSegment, SegmentedBarProps } from './SegmentedBar'
export { MultiRing, Ring } from './Ring'
export type { MultiRingItem, MultiRingProps, RingProps } from './Ring'
export { Gauge } from './Gauge'
export type { GaugeProps, GaugeZone } from './Gauge'
export { StatusPill } from './StatusPill'
export type { StatusPillProps } from './StatusPill'
export { IconTile } from './IconTile'
export type { IconTileProps } from './IconTile'
export { Barbell } from './Barbell'
export type { BarbellPlates, BarbellProps } from './Barbell'

// States
export { Skeleton, SkeletonGroup, SkeletonRow, SkeletonText } from './Skeleton'
export type { SkeletonProps } from './Skeleton'
export { EmptyState } from './EmptyState'
export type { EmptyStateProps } from './EmptyState'
export { Spinner } from './Spinner'
export type { SpinnerProps } from './Spinner'

// Brand
export { Mark, Wordmark } from './Logo'

// Utilities
export { cn } from './cn'
export { haptics } from './haptics'
export type { HapticKind } from './haptics'
export { sound } from './sound'
export { useWakeLock, wakeLock } from './wakeLock'
export { useToday } from './useToday'
export { requestScrollTop, useScreenScroll, useScrollRestoration } from './scroll'
export { SERIES_TONES, TONES, toneBg, toneSolid, toneText, toneTint, toneVar } from './tone'
export type { Tone } from './tone'
export {
  duration,
  ease,
  fade,
  fadeUp,
  prefersReducedMotion,
  PRESS_SCALE,
  pressable,
  scaleIn,
  scrollBehavior,
  spring,
  STAGGER,
  staggerChildren,
  transition,
  usePrefersReducedMotion,
} from './motion'
export * from './format'
