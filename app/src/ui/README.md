# SOMA UI kit

The design system every screen is built from: tokens, primitives, charts, body
visuals and the helpers around them. The look is "Obsidian HUD" (see the
project guide): true black, hairlines, one lime accent, numbers as the heroes.

See it all running at **`/_kit`** (`src/app/kit/`). `node e2e/kit.mjs`
screenshots every section and checks the interactions.

```tsx
import { Button, Card, Stat, Screen } from '@/ui'      // primitives and helpers
import { LineChart, BarChart } from '@/ui/charts'      // charts
import { BodyMap, BodySegments } from '@/ui/body'      // body visuals
```

Every component can also be imported from its own file (`@/ui/Button`).

## Contents

1. [Rules that are easy to break](#1-rules-that-are-easy-to-break)
2. [Tokens and utilities](#2-tokens-and-utilities)
3. [Screens and the shell](#3-screens-and-the-shell)
4. [Primitives](#4-primitives)
5. [Charts](#5-charts)
6. [Body visuals](#6-body-visuals)
7. [Helpers](#7-helpers)
8. [Browser checks](#8-browser-checks)

---

## 1. Rules that are easy to break

- **There is no default Tailwind palette.** `bg-zinc-900` or `text-red-500`
  produce nothing. Use the semantic colours below.
- **`text-base` is a font size.** The black ground is `bg-ground`; dark text on
  a bright fill is `text-ink`.
- **Lime is one thing per screen**: the primary action, or the highlighted
  series. A state is not an accent: what is selected or on is off-white (a
  chip, a day, a switch, the rule under a tab, a ticked option), and a slider
  fills in neutral grey. The one lime state is a `circle` checkbox, the mark of
  something done. Controls take a `tone` for the rare case where the control
  sets what a data hue encodes.
- **Data hues mean something**: cyan recovery and water, violet sleep, amber
  energy and nutrition, coral heart and alerts, mint in range and positive.
  Never use one for decoration. Never put mint next to lime or cyan as a
  series: they are too close to tell apart (use `SERIES_TONES` order).
- **Units keep their case.** `eyebrow` and `tick` uppercase their text, which
  turns `µg/L` into what reads as `MG/L`. Put units in the `unit` class or the
  `unit` prop of `Stat`, never in an eyebrow.
- **`fg-3` is not for reading.** It is below 4.5:1 on every surface. Use it for
  placeholders, disabled states and decoration; labels and ticks are `fg-2`.
- **The page does not scroll.** Each screen owns one scroll area (`Screen`,
  `TabScreen`). For virtualised lists get it with `useScreenScroll()`.
- **Navigation animates by itself.** Do not add `viewTransition` to links, and
  do not wrap screens in React's `<ViewTransition>`. To morph an element
  between two screens, give both `style={{ viewTransitionName: 'x' }}`.
- **Nothing may wrap glass in a backdrop root.** `backdrop-filter` blurs only
  what is painted behind the element inside its nearest backdrop root, and an
  ancestor with `view-transition-name`, `filter`, `opacity` below 1, a mask or
  a blend mode is one: the glass then has nothing to blur and is a plain
  translucent fill. Put such properties on the glass element itself or on a
  sibling, never on a wrapper around it.
- **Never build an ad-hoc modal.** `Sheet` for anything modal, `ConfirmDialog`
  or `confirm()` to confirm, `toast` for feedback.
- **Every touch gives a haptic.** The primitives already do; custom controls
  call `haptics.tap()` or `haptics.select()` themselves.
- **Screen modules export `Component`**, so a route is
  `{ path: '/x', lazy: () => import('./XScreen') }`.

---

## 2. Tokens and utilities

Defined in `tokens.css` and `base.css`. Use them as Tailwind utilities, or as
`var(--color-accent)` in SVG and inline styles.

**Colour**

| Utility | Value | Use |
| --- | --- | --- |
| `ground` | `#000000` | page background |
| `surface-1` … `surface-4` | `#0B0C0E` `#111315` `#181B1E` `#202428` | cards, raised cards, controls, pressed and thumbs |
| `line`, `line-strong` | white 7%, 12% | hairlines |
| `fg`, `fg-2`, `fg-3` | `#F4F5F2` `#A4A8A1` `#6C706B` | primary, secondary, decoration only |
| `accent`, `ink` | `#C8FF2E`, `#0A0B08` | the accent, and the dark ink used on it and on any bright fill |
| `cyan` `violet` `amber` `coral` `mint` | | data hues |

Opacity modifiers work (`bg-accent/12`, `border-coral/25`). Soft fills are also
available as `--tint-accent`, `--tint-cyan`, and so on.

**Type**

| Class | Role |
| --- | --- |
| `eyebrow` | mono caps label, 11px: `READINESS`, `VOLUME · 7D` |
| `tick` | mono caps annotation, 10px |
| `unit` | mono, 11px, case preserved: `kg`, `µg/L` |
| `display` | Barlow Condensed 600 for numerals; add a size: `display text-4xl` |
| `heading` | Barlow Condensed 600 caps for titles: `heading text-xl` |
| `dot` | Doto dot-matrix, digits only, for one showpiece number. In the thousands set it with `Num` (`<Num value={21953} className="dot text-5xl" />`): the separator becomes a narrow gap |

Sizes: `text-micro` 10 · `text-label` 11 · `text-xs` 12 · `text-sm` 13 ·
`text-base` 15 · `text-md` 16 · `text-lg` 18 · `text-xl` 22, then display
sizes `text-2xl` 28 · `text-3xl` 36 · `text-4xl` 48 · `text-5xl` 64 ·
`text-6xl` 88. Body text is Inter with tabular numerals.

**Shape, space, depth**

- Radii: `rounded-xs` 6 · `rounded-sm` 10 · `rounded-md` 14 · `rounded-lg` 20 ·
  `rounded-xl` 28 · `rounded-full`.
- 4pt grid. Page gutter is `px-gutter` (20px).
- `hl`, `hl-strong`: the inner top highlight of a card. It is the inset layer
  of the shadow stack, so it combines with `shadow-float` and `shadow-glow` on
  the same element. `shadow-float` only for things that float (toasts, dragged
  rows, the dock); `shadow-glow` for lime glow. No other shadows.
- `glass`: frosted chrome for a bar that floats over scrolling content. The
  page shows through as a soft haze and cannot be read through it, whether or
  not the blur is drawn: the fill hides the page (5% gets through) and the
  backdrop filter makes the haze. `glass-plate` + `glass-backed` are the same
  for a bar that must be stricter still (under 3%): two siblings of one shape,
  the plate first. The tab bar uses the pair. The recipes are the `--glass-*`
  variables in `tokens.css`; "Reduce transparency" in the system settings
  turns glass into a plain surface.
- `dotted-x`: HUD dotted rule.

**Touch and layout**

- `press`: scale to 0.97 on press, spring back. `hit`: extends a small control's
  tap area to 48px.
- `pt-safe`, `pb-safe`: safe-area padding. `pb-dock`: end padding that clears the
  tab bar and the mini-bar. `scroll-y`, `scroll-x`: scroll areas with contained
  overscroll.
- `stagger`: children rise in 24ms apart.
- CSS variables: `--dock-h` (height of the bottom dock), `--dock-foot` (the
  strip under the lowest docked bar), `--safe-top/-bottom`,
  `--dur-quick/-base/-slow/-spring/-draw`, `--ease-out/-in/-emph/-spring`,
  `--z-header/-dock/-fab/-overlay/-dialog/-toast/-tooltip`.

**Motion** (also in `motion.ts` for `motion/react`)

- Animations: `animate-fade-in`, `animate-rise-in`, `animate-scale-in`,
  `animate-pop`, `animate-shake`, `animate-draw` (SVG stroke, needs
  `pathLength={1}` and `strokeDasharray={1}`), `animate-grow-y/-x`,
  `animate-shimmer`, `animate-spin`, `animate-progress` (indeterminate bar).
- Easing: `ease-spring` is a real spring (stiffness 420, damping 38) usable in
  CSS transitions: `transition-[translate] duration-(--dur-spring) ease-spring`.
- Reduced motion is handled globally for CSS animations and transitions,
  `motion/react`, page transitions and `Num`: both the system setting and the
  switch in Settings. Anything else that moves by itself (the Web Animations
  API, a canvas, `scrollTo({ behavior: 'smooth' })`) asks
  `prefersReducedMotion()`, see [Helpers](#7-helpers).

---

## 3. Screens and the shell

### `Screen` — a pushed screen

`title` · `eyebrow` · `back` (default true; a string is the fallback path) ·
`onBack` · `actions` · `subheader` (pinned under the header) · `footer` (pinned
bottom bar for the primary action) · `padded` (default true) · `scrollRef` ·
`className` · `bodyClassName`

```tsx
export function Component() {
  return (
    <Screen
      title="Upper A"
      eyebrow="Routine"
      back="/train"
      actions={<IconButton label="More"><Ellipsis /></IconButton>}
      footer={<Button variant="primary" block>Start workout</Button>}
    >
      …
    </Screen>
  )
}
```

### `TabScreen` — one of the five tab roots

`title` · `eyebrow` · `actions` · `subheader` (sticky) · `padded` · `scrollRef` ·
`className` · `bodyClassName`

The large title scrolls with the content. The tab bar and the mini-bar are drawn
by the shell; the body already leaves room for them. A tab keeps its scroll
position when you return to it, and tapping the active tab scrolls to the top.

### What the shell does for you

- **Tab bar** on `/`, `/train`, `/stats`, `/body`, `/fuel`; hidden on pushed
  screens. It is backed glass: content scrolls behind it as a haze.
- **Mini-bar slot** above the tab bar on every screen, rendering
  `@/features/workout/MiniBar`. The bar should be one block about 56px tall with
  a 12px side margin, and return `null` when there is no workout and on
  `/workout`. Nothing around the slot is a backdrop root, so the bar can be
  glass (`glass`) and will blur the page.
- **Fade under the dock**: from the middle of the lowest docked bar to the
  bottom edge the page fades to black, so nothing peeks out under a floating
  pill.
- **`--dock-h`** is the height of whatever is docked. `Screen`, `TabScreen` and
  `FAB` already use it. For your own bottom-anchored element:
  `bottom-[calc(max(var(--dock-h),var(--safe-bottom))+1rem)]`.
- **Transitions**: forward slides in from the right, back from the left, tab
  switches cross-fade. Direction is worked out from the URLs. The tab bar holds
  still between tabs and keeps its glass throughout; into a pushed screen it
  sinks away, and it rises again on the way back.
- **Scroll restoration** on back and forward.
- **Errors**: a screen that throws shows an error state inside the shell.
  Unknown URLs show not-found.
- **Singletons**: `Toaster`, the `confirm()` host and the PWA update prompt are
  already mounted. Do not mount them again.

### `useScreenScroll()`

Returns the ref of the enclosing screen's scroll element.

```tsx
const scrollRef = useScreenScroll()
const virtualizer = useVirtualizer({ count, getScrollElement: () => scrollRef.current, estimateSize: () => 64 })
```

---

## 4. Primitives

### Actions

**`Button`** — `variant` primary | secondary (default) | ghost | danger · `size`
sm | md | lg · `block` · `leading` · `trailing` · `loading` · `haptic` (default
`tap`, or `false`) · `asChild` · button attributes

```tsx
<Button variant="primary" block leading={<Play className="size-5" />}>Start workout</Button>
<Button asChild><Link to="/history">History</Link></Button>
```

**`IconButton`** — `label` (required) · `variant` plain | soft | solid | accent |
danger · `size` sm | md | lg · `haptic` · `asChild`

**`FAB`** — `icon` · `children` (text makes it extended) · `label` (icon-only) ·
`position` fixed (default, floats above the dock) | static · `asChild`

**`Chip`** — `selected` · `onClick` (makes it a toggle) · `leading` · `trailing` ·
`size` sm | md · `disabled`. **`ChipRow`** is one scrollable line that bleeds to
the screen edges.

### Surfaces and structure

**`Card`** — `variant` flat (default) | raised | hero · `padding` none | sm | md
(default) | lg · `interactive` · `glow` (hero hue, default accent) · `glowAt`
top-right | top-left | bottom-right | bottom-left | top · `asChild`

```tsx
<Card variant="hero" glow="violet" padding="lg">…</Card>
<Card asChild interactive><Link to="/body/weight">…</Link></Card>
```

**`SectionHeader`** — `eyebrow` · `title` · `action` + `to` or `onAction` (a
"See all" link) · `trailing` (anything else at the end)

**`Divider`** — `label` · `dotted` · `inset` (px)

**`List`** — `variant` card (default) | plain (no surface, rows lose their side
padding; for padded containers such as sheets) · `inset` none | text | leading
(where separators start; `leading` clears a 40px tile)

**`ListRow`** — `title` · `subtitle` · `eyebrow` · `leading` · `trailing` ·
`chevron` · `to` (link) or `onClick` (button) · `disabled` · `size` md | lg ·
`wrap` (two-line subtitle)

```tsx
<List inset="leading">
  <ListRow to="/train/routine/abc" leading={<IconTile tone="accent"><Dumbbell /></IconTile>}
           title="Upper A" subtitle="6 exercises · 3d ago" />
  <ListRow title="Body weight" trailing={<span className="font-medium text-fg">82.4 kg</span>} onClick={open} chevron />
</List>
```

**`SwipeRow`** — `onDelete` · `actionLabel` (default Delete) · `actionIcon` ·
`fullSwipe` (default true) · `disabled`. Wrap a row; pair the delete with
`toast.undo()` rather than a confirmation.

```tsx
<SwipeRow onDelete={() => { remove(set.id); toast.undo('Set deleted', () => restore(set)) }}>
  <ListRow title="Set 2" trailing="80 kg × 8" />
</SwipeRow>
```

**`SortableList`** — `ids` · `onReorder(ids, { from, to })`.
**`SortableItem`** — `id` · `disabled` · children as a function of
`{ handle, dragging }`. Drag starts from the handle; arrow keys work too.

```tsx
<List>
  <SortableList ids={ids} onReorder={setIds}>
    {ids.map((id) => (
      <SortableItem key={id} id={id}>
        {({ handle }) => <ListRow title={byId[id].name} trailing={handle} />}
      </SortableItem>
    ))}
  </SortableList>
</List>
```

### Overlays

**`Sheet`** — `open` · `onOpenChange` · `title` (required) · `description` ·
`footer` · `headerAction` (replaces the close button) · `hideHeader` · `size`
auto (default) | full · `snapPoints` · `activeSnapPoint` · `onSnapPointChange` ·
`dim` strong | light · `scaleBackground` · `dismissible` · `nested` · `padded` ·
`className` · `bodyClassName`

```tsx
<Sheet open={open} onOpenChange={setOpen} title="Rest timer"
       footer={<Button variant="primary" block onClick={save}>Save</Button>}>
  …
</Sheet>
<Sheet open={open} onOpenChange={setOpen} title="History" snapPoints={[0.45, 1]} scaleBackground>…</Sheet>
```

Put `data-vaul-no-drag` on children that need their own horizontal drag.
`Slider`, `SwipeRow` and the charts already do.

**`Dialog`** — `open` · `onOpenChange` · `title` · `description` · `children` ·
`footer` · `hideClose`. For short content only.

**`ConfirmDialog`** — `open` · `onOpenChange` · `title` · `description` ·
`confirmLabel` · `cancelLabel` · `tone` default | danger · `onConfirm` ·
`loading`

**`confirm(options)`** — the same dialog, awaited:

```tsx
import { confirm } from '@/ui/confirm'
if (await confirm({ title: 'Discard this workout?', description: '12 sets will be lost.', confirmLabel: 'Discard', tone: 'danger' })) discard()
```

**`Tooltip`** — `content` · `children` (the trigger) · `side` · `align` ·
`duration` (ms, default 5000). Opens on tap.

**`toast`** — see [Helpers](#7-helpers).

### Controls

**`SegmentedControl`** — `value` · `onChange` · `options` `{ value, label, icon?,
ariaLabel?, disabled? }[]` · `label` (required, for screen readers) · `size` sm |
md · `block` · `mono` (mono caps, for codes such as 7D)

```tsx
<SegmentedControl label="Range" mono value={range} onChange={setRange}
  options={[{ value: '7d', label: '7D' }, { value: '4w', label: '4W' }, { value: '12w', label: '12W' }]} />
```

**`Tabs`** — `value` · `onValueChange` · `tabs` `{ value, label, badge?,
disabled? }[]` · `label` · `stretch` · `bleed` · `tone` (the rule under the
active tab; default off-white). **`TabPanel`** — `value` · `keepMounted`

```tsx
<Tabs label="Train" value={tab} onValueChange={setTab} bleed
      tabs={[{ value: 'routines', label: 'Routines' }, { value: 'programs', label: 'Programs' }]}>
  <TabPanel value="routines">…</TabPanel>
  <TabPanel value="programs">…</TabPanel>
</Tabs>
```

**`Switch`** — `checked` · `onChange` · `label` · `tone` · `disabled`.
**`SwitchRow`** — `title` · `subtitle` · `leading` · `checked` · `onChange` ·
`tone` · `disabled` (a labelled switch as a list row)

On is an off-white track with a dark knob, off a dark track with a grey knob:
the state reads without colour. `tone` colours the on state, for a switch that
turns on what a data hue encodes (`tone="violet"` for a bedtime reminder).

**`Slider`** — `value` · `onChange` · `onCommit` (on release; persist here) ·
`min` · `max` · `step` · `label` · `formatValue` · `tone` (the filled track
and its ticks; default neutral) · `ticks` (true or a count: tick ruler under
the track) · `disabled`

**`Checkbox`** — `checked` · `onChange` · `children` (visible label) or `label` ·
`shape` square | circle · `tone` · `size` md | lg · `haptic` (use `success` for
completing a set) · `disabled`

The shape carries the meaning. A `square` selects an option and is off-white
when ticked; a `circle` marks something as done (a set, a task) and is lime.
`tone` overrides either.

**`Stepper`** — `value` · `onChange` · `label` · `step` · `min` · `max` · `unit` ·
`format` · `onValuePress` (tap the value, usually to open a `NumberPad`) · `size`
md | lg · `disabled`. Hold a button to repeat.

**`NumberPad`** — `open` · `onOpenChange` · `value` (number or null) · `onChange`
(on every key) · `label` · `unit` · `step` · `decimals` (0 hides the decimal
key) · `min` · `max` · `hint` · `onNext` · `nextLabel` · `onDone`

The keypad for weight and reps. The value is selected when it opens: the first
digit replaces it, plus and minus adjust it. `label` identifies the field, so
change it when Next moves on. The lime key is the one confirm: Done, or Next
when `onNext` is given, in which case Done moves to the corner as a quiet text
button.

```tsx
const [field, setField] = useState<'weight' | 'reps' | null>(null)
<NumberPad
  open={field !== null}
  onOpenChange={(open) => !open && setField(null)}
  label={field === 'reps' ? 'Reps · Set 3' : 'Weight · Set 3'}
  unit={field === 'reps' ? 'reps' : 'kg'}
  value={field === 'reps' ? reps : weight}
  onChange={field === 'reps' ? setReps : setWeight}
  step={field === 'reps' ? 1 : 2.5}
  decimals={field === 'reps' ? 0 : 2}
  hint="Last time 80 kg × 8"
  onNext={field === 'weight' ? () => setField('reps') : undefined}
/>
```

**`TextField`** — `label` · `hint` · `error` · `leading` · `trailing` · `value` ·
`onChange(value)` · input attributes. **`TextArea`** — `label` · `hint` · `error` ·
`value` · `onChange` · `rows`. **`SearchField`** — `value` · `onChange` · `label` ·
`placeholder`

**`Select`** — `value` · `onChange` · `options` `{ value, label, description?,
icon?, disabled? }[]` · `label` · `title` (sheet title) · `placeholder` · `hint` ·
`error` · `searchable` (default: from 12 options) · `disabled` · `nested` (inside
another sheet). Opens a sheet, not a dropdown.

**`WeekStrip`** — `value` (day) · `onChange` · `week` · `weekStartsOn` 0 | 1 ·
`marks` · `today`. **`Calendar`** — `value` · `onChange` (omit for read-only) ·
`month` · `onMonthChange` · `weekStartsOn` · `marks` · `min` · `max` · `today`

`marks` is `Record<day, 'done' | 'planned' | number>`: a lime dot, a hollow dot,
or a 0 to 1 lime fill.

```tsx
<WeekStrip value={day} onChange={setDay} marks={{ '2026-12-07': 'done', '2026-12-13': 'planned' }} />
<Calendar value={day} onChange={setDay} marks={{ '2026-12-05': 1, '2026-12-08': 0.6 }} />
```

**`DayField`** — `value` (day, or empty) · `onChange` · `label` · `title` (sheet
title) · `placeholder` · `hint` · `error` · `min` · `max` (default today; `null`
for no limit) · `weekStartsOn` · `nested` · `disabled`. A date as a form field:
it shows the day as the app writes dates and opens a `Calendar` sheet.
**`TimeField`** — `value` (`HH:MM`, or empty) · `onChange` · `label` · `title` ·
`hour12` · `placeholder` · `hint` · `error` · `nested` · `disabled`. Hour and
minute steppers in a sheet; tap a number to type it. Use these two, never
`<input type="date">` or `type="time"`, which draw the browser's own control.

```tsx
<DayField label="Date" value={day} onChange={setDay} weekStartsOn={settings.weekStartsOn} />
<TimeField label="Time" value={time} onChange={setTime} hour12={settings.timeFormat === '12h'} />
```

### Data display

**`Stat`** — `label` · `value` (a number rolls; a string is shown as is) · `unit` ·
`delta` `{ value, unit?, label?, good?: 'up' | 'down' | 'neutral', decimals? }` ·
`icon` · `footer` · `size` sm | md | lg | xl · `format` `{ decimals?, maxDecimals?,
sign?, compact?, group? }` · `align`

```tsx
<Stat label="Volume · 7D" value={6480} unit="kg" delta={{ value: 8.2, unit: '%', label: 'vs last week' }} />
<Stat label="Body weight" value={82.4} unit="kg" format={{ decimals: 1 }} delta={{ value: -1.8, unit: ' kg', good: 'down' }}
      footer={<Sparkline data={last14} />} />
```

**`Delta`** — the change line on its own: `value` · `unit` · `label` · `good` ·
`decimals`

**`Num`** — `value` · `decimals` · `maxDecimals` · `sign` · `compact` · `group` ·
`prefix` · `suffix` · `animated` · `format` · `className`. A number that rolls to
its new value. Style it like text: `<Num value={6480} className="display text-5xl" />`.
For static numbers in lists use `formatNumber()`. Under reduced motion (the
system setting or the switch in Settings) it changes at once.

**`ProgressBar`** — `value` · `max` (default 1) · `tone` · `size` xs | sm | md ·
`label` · `valueLabel` · `ariaLabel`

**`SegmentedBar`** — `segments` `{ label, value, tone? }[]` · `count` (capsules) ·
`height` · `ramp` · `legend` · `ariaLabel`. The "40 of 47 in range" bar. Tone
`neutral` means "the rest" and is drawn muted.

```tsx
<SegmentedBar segments={[{ label: 'In range', value: 40, tone: 'mint' }, { label: 'Out of range', value: 7, tone: 'coral' }]} />
```

**`Ring`** — `value` · `max` · `tone` · `size` · `thickness` · `children` (centre) ·
`label` (required). **`MultiRing`** — `rings` `{ value, max?, tone, label }[]`
(outermost first) · `size` · `thickness` · `gap` · `children`

**`Gauge`** — `value` · `min` · `max` · `tone` · `zones` `{ from, to, tone }[]` ·
`size` · `sweep` (240 or 180) · `ticks` · `children` (centre) · `label` (required)

```tsx
<Gauge value={87} label="Readiness 87 of 100">
  <span className="eyebrow">Readiness</span>
  <span className="dot text-5xl leading-none">87</span>
</Gauge>
```

**`StatusPill`** — `tone` · `variant` soft | solid | outline · `dot` · `icon` ·
`size` sm | md. A state in mono caps; the label always says it.

**`IconTile`** — `tone` · `variant` soft | solid | line · `size` sm | md | lg ·
`shape` square | circle. Decorative; hidden from screen readers.

**`Barbell`** — `perSide` `{ weightKg, count }[]` (one side, heaviest first, as
`calculatePlates()` returns it) · `maxPlateKg` (heaviest plate owned, so sizes
stay in proportion) · `unit` · `noBar` · `label` (required). The loaded bar
drawn with both sides: every plate at its size, numbered in the display unit.

```tsx
<Barbell perSide={result.perSide} maxPlateKg={25} unit="kg" label="100 kg: each side 1 × 25 kg, 1 × 15 kg" />
```

### States

**`Skeleton`** — `className` for size and shape. **`SkeletonText`** — `lines`.
**`SkeletonRow`** — a list row. **`SkeletonGroup`** — wraps a loading region
(`label`). Use for the first load only; on later reloads keep the old content.

**`EmptyState`** — `icon` · `title` · `body` · `action` · `eyebrow` · `size` page |
inline. Say what the place is for and offer the first action.

```tsx
<EmptyState size="page" icon={<Inbox />} title="No routines yet"
  body="A routine is a list of exercises with targets."
  action={<Button variant="primary" onClick={create}>New routine</Button>} />
```

**`Spinner`** — `size` · `label`. Inline waits only; prefer skeletons.

### Brand

**`Mark`** — `size` · `title`. **`Wordmark`** — `mark` (default true). Size the
wordmark with a text size class.

---

## 5. Charts

`@/ui/charts`. SVG with d3-scale and d3-shape. All charts fill their container's
width, take a fixed `height`, draw in on mount, and have the same axis (mono
ticks), grid (dotted) and baseline. All take a required `label` (the accessible
name) and render a hidden data table for screen readers.

**Touch**: press and slide along a chart to read values; vertical swipes still
scroll the screen. Arrow keys do the same when the chart has focus. The
`onScrub` callbacks let you mirror the scrubbed value in a header.

**Colour**: one series is the point and is lime; context series are `muted`.
For several real series assign tones in `SERIES_TONES` order (accent, violet,
coral, cyan, amber) and never past the end. Mint is a status colour, not a
series. This order was checked with the dataviz palette validator against the
dark surface (worst adjacent pair ΔE 19 under protanopia and deuteranopia).

**`LineChart`**, **`AreaChart`** (the same with `area`) — `data` `{ x, y }[]` or
`series` `{ id, label, data, tone?, muted?, dashed? }[]` · `height` (180) · `area` ·
`tone` · `curve` smooth | linear | step · `xType` time | linear | index · `yDomain`
auto | zero | `[min, max]` · `band` `{ from, to, label?, tone? }` · `target`
`{ value, label? }` · `highlight` last | max | min | index | false · `points` ·
`formatX` · `formatY` · `unit` · `yTicks` · `showYAxis` · `showXAxis` · `legend` ·
`onScrub(point | null)`

`x` is epoch milliseconds for time series. `y: null` leaves a gap.

```tsx
<AreaChart label="Body weight, last 30 days" data={points} unit="kg"
  formatY={(v) => formatNumber(v, { decimals: 1 })} target={{ value: 81, label: 'Goal 81' }} />

<LineChart label="Bench e1RM, this block against the last" unit="kg"
  series={[{ id: 'now', label: 'This block', data: now },
           { id: 'before', label: 'Last block', data: before, muted: true, dashed: true }]} />

<LineChart label="Ferritin against the typical range" data={tests} points curve="linear"
  band={{ from: 30, to: 150, label: 'Typical range', tone: 'mint' }} yDomain={[0, 180]}
  formatX={(x) => formatDate(x, 'monthShort')} unit="µg/L" />
```

**`BarChart`** — `data` `{ label, value, parts?, title? }[]` · `height` ·
`highlight` last | max | index | false · `tone` · `stacks` `{ key, label, tone }[]`
(turns bars into stacks of `parts[key]`, with a legend) · `target` · `formatY` ·
`unit` · `yTicks` · `max` · `showYAxis` · `showValue` · `onScrub(index | null)`

```tsx
<BarChart label="Volume per day this week" unit="kg"
  data={week.map((d) => ({ label: d.short, value: d.volumeKg, title: d.long }))} />

<BarChart label="Sets per week by split" unit="sets"
  data={weeks.map((w) => ({ label: w.label, value: 0, parts: { push: w.push, pull: w.pull, legs: w.legs } }))}
  stacks={[{ key: 'push', label: 'Push', tone: 'accent' }, { key: 'pull', label: 'Pull', tone: 'violet' },
           { key: 'legs', label: 'Legs', tone: 'coral' }]} />
```

**`Sparkline`** — `data` `(number | null)[]` · `height` (36) · `width` · `tone` ·
`area` · `endDot` · `domain` · `label` (omit when decorative). No axes, no touch.

**`RadarChart`** — `axes` `{ key, label }[]` · `series` `{ id, label, values,
tone?, muted? }[]` · `max` · `levels` · `height` (260) · `formatValue` · `legend`

```tsx
<RadarChart label="Sets by muscle group, this month against the last"
  axes={[{ key: 'chest', label: 'Chest' }, { key: 'back', label: 'Back' }, { key: 'legs', label: 'Legs' }]}
  series={[{ id: 'now', label: 'This month', values: now },
           { id: 'before', label: 'Last month', values: before, muted: true }]} />
```

**`HeatmapCalendar`** — `data` `Record<day, number>` · `to` (default today) ·
`weeks` (default: as many as fit) · `weekStartsOn` · `max` · `tone` ·
`formatValue` · `scale` · `onScrub(day | null)`. Dot-matrix consistency grid.

**`Donut`** — `segments` `{ key, label, value, tone }[]` (six at most) · `size` ·
`thickness` · `children` (centre; a function receives the selected segment or
null) · `formatValue` · `legend`

```tsx
<Donut label="Macros today" formatValue={(v) => `${v} g`} segments={macros}>
  {(active) => <div className="display text-3xl">{active ? active.value : totalKcal}</div>}
</Donut>
```

**`RangeBar`** — `value` · `low` + `high` (three zones: low, optimal, high) or
`zones` `{ to, label, tone }[]` · `min` · `max` · `showScale` · `showLabels` ·
`formatValue` · `unit` · `label`

```tsx
<RangeBar label="Vitamin D" value={24} low={30} high={100} unit="ng/mL" />
<RangeBar label="Waist to hip ratio" value={0.86} low={0.7} high={1.1} />
```

The scale can be any size: a ratio from 0.70 to 1.10 lays out like a weight
from 70 to 110, so there is no need to scale values up before passing them.
Without `formatValue`, a scale under two units wide prints two decimals.

**`Legend`** — `items` `{ label, tone?, muted?, value?, mark?: 'line' | 'block' |
'dot', dashed? }[]`, for charts you compose yourself.

---

## 6. Body visuals

`@/ui/body`. The figure is generated by `scripts/build-body-geometry.mjs` from
the polygons of `react-body-highlighter` (MIT), remapped to the muscle taxonomy.
All 20 `MuscleId`s are addressable: 14 on the front, 14 on the back.

**`BodyMap`** — `intensity` `Partial<Record<MuscleId, number>>` (0 to 1) · `view`
front | back | both (default) · `selected` · `onSelect(muscle | null)` (makes it
tappable) · `tone` (default accent; coral for soreness) · `height` (per figure,
default 320) · `caption` · `formatValue(intensity, muscle)` · `viewLabels` ·
`label` (required)

```tsx
<BodyMap label="Muscles trained this week" intensity={{ chest: 1, triceps: 0.7, front_delts: 0.8 }}
  selected={muscle} onSelect={setMuscle} formatValue={(v, id) => `${sets[id] ?? 0} sets`} />
```

Normalise your data to 0–1 yourself (for example sets divided by the week's
maximum). Small muscles are small targets: when selection matters, pair the
map with a list of muscles.

**`BodySegments`** — `segments` `Partial<Record<SegmentId, { value, detail?,
intensity?, tone? }>>` · `selected` · `onSelect` · `tone` · `height` · `label`

`SegmentId` is `right_arm | left_arm | torso | right_leg | left_leg`, the body's
own sides. The figure faces you, so the right arm is drawn on the left, and
every region is labelled.

```tsx
<BodySegments label="Lean mass by segment" segments={{
  right_arm: { value: '3.84 kg', detail: '108% of typical', intensity: 0.75 },
  left_arm: { value: '3.71 kg', detail: '104%', intensity: 0.65 },
  torso: { value: '29.6 kg', intensity: 0.6 },
  right_leg: { value: '10.4 kg', intensity: 0.5 },
  left_leg: { value: '10.1 kg', intensity: 0.42, tone: 'amber' },
}} />
```

**`BodyHologram`** — the same five segments on a figure made of points of
light, which turns under a finger. It takes the props of `BodySegments`, so one
can replace the other: `segments` `Partial<Record<SegmentId, { value?, detail?,
intensity?, tone? }>>` · `selected` · `onSelect(segment | null)` · `tone` ·
`height` (360) · `label` (required) · `build` `{ shoulders?, waist?, limbs? }`
(0.8 to 1.2 each, scales the figure's radii) · `interactive` (default true:
drag to turn, tap to select)

```tsx
<BodyHologram label="Lean mass by segment" segments={lean} selected={segment} onSelect={setSegment}
  build={{ shoulders: 1.05, waist: 0.95 }} />
```

- A segment without data stays unlit; `intensity` raises its brightness, point
  size and share of the tone. Give any segment a `value` or `detail` and all
  five are labelled beside the figure as in `BodySegments`; give intensities
  only and the figure stands alone, read out to screen readers.
- WebGL 2 without a 3D library, in a chunk of its own (35 kB) fetched on first
  use. The SVG figure stands in while it loads, where WebGL is missing and
  after a lost context. Each hologram holds one WebGL context: a few per screen.
- It draws only while something moves: one scan on arrival, a drag (horizontal;
  vertical swipes still scroll), the throw after it, a change of data. With
  reduced motion it is drawn still, and still turns with the finger.
- Keys on the focused figure: left and right turn it, up and down walk the
  selection, Escape clears it, Home faces it front.
- `node e2e/hologram.mjs` (dev server on 5190) screenshots every state.

---

## 7. Helpers

**`haptics`** (`haptics.ts`) — `tap()` · `select()` · `success()` · `warning()` ·
`error()` · `pattern(ms | ms[])` · `cancel()` · `setEnabled(bool)` · `isEnabled()`.
The switch is global and remembered. Settings must call `setEnabled` when the
preference changes and once at start-up.

**`sound`** (`sound.ts`) — `tick()` · `start()` · `done()` · `complete()` · `error()` ·
`unlock()` (call from the tap that starts a timer) · `setEnabled(bool)` ·
`setVolume(0..1)`

**`toast`** (`toast.ts`) — `toast(message, options?)` · `toast.success` · `.error` ·
`.warning` · `.info` · `.undo(message, onUndo)` · `.loading` · `.promise` ·
`.dismiss`. Options: `description`, `action`, `duration`. Success, warning and
error fire the matching haptic. Toasts drop in at the top, over a screen's
header, and leave by themselves: 3.5 seconds, 5 for a warning, 6 for an error
or an undo. A touch does not hold one open; a resting mouse does. Keep
`.loading` and `.promise` for work that ends: they stay until it does.

**`format`** (`format.ts`) — every formatter takes the stored SI value and an
explicit display unit; missing values print as an en dash.

| Function | Example |
| --- | --- |
| `formatNumber(n, { decimals?, maxDecimals?, sign?, group?, fallback? })` | `1,284` · `82.5` · `+2.4` |
| `formatCompact(n)` | `12.9K` |
| `formatPercent(n)` · `formatDelta(n)` · `formatCount(n, 'set')` | `42%` · `−1.2` · `3 sets` |
| `formatWeight(kg, 'kg' \| 'lb', { unit?: false })` | `82.5 kg` · `181.9 lb` |
| `formatLength(cm, 'cm' \| 'in')` · `formatHeight(cm, unit)` | `94.5 cm` · `5′10″` |
| `formatDistance(m, 'km' \| 'mi')` | `5.24 km` |
| `formatEnergy(kcal, 'kcal' \| 'kJ')` · `formatVolume(ml, 'ml' \| 'fl_oz')` · `formatGrams(g)` | `2,340 kcal` · `2.5 L` · `142 g` |
| `formatDuration(sec, 'short' \| 'full' \| 'clock' \| 'long')` · `formatTimer(sec)` | `1h 5m` · `1m 30s` · `1:05:09` · `1 hr 5 min` |
| `formatDate(d, 'short' \| 'medium' \| 'auto' \| 'weekday' \| 'long' \| 'month' \| 'monthShort' \| 'numeric')` | `12 Dec` · `Sat 12 Dec` · `December 2026` |
| `formatTime(ts, hour12?)` · `formatDateTime(ts)` | `07:42` · `Sat 12 Dec · 07:42` |
| `formatRelativeDay(d)` · `formatRelativeTime(ts)` | `Yesterday` · `3d ago` · `5m ago` |
| `formatDayRange(from, to)` | `6–12 Dec` |

Dates accept epoch ms, a `YYYY-MM-DD` day or a `Date`. Also exported:
`convertWeight`, `weightToKg`, `convertLength`, `lengthToCm`, `convertDistance`,
`unitLabel`, `toDate`, `toDayString`, `EMPTY`, `MINUS`.

**`useToday()`** — the current local day (`YYYY-MM-DD`), updated at midnight and
when the app returns to the foreground. Use it instead of `Date.now()` in render.

**`motion`** (`motion.ts`) — presets for `motion/react`: `spring.touch | soft |
snap`, `duration`, `ease`, `transition.fade | enter | exit`, variants `fade`,
`fadeUp`, `scaleIn`, `staggerChildren(count)`, `pressable`, `STAGGER`,
`PRESS_SCALE`.

```tsx
<motion.ul variants={staggerChildren(items.length)} initial="hidden" animate="show">
  {items.map((item) => <motion.li key={item.id} variants={fadeUp}>…</motion.li>)}
</motion.ul>
```

Reduced motion, also in `motion.ts`: `prefersReducedMotion()` is true when the
system asks for less motion or the switch in Settings is on;
`usePrefersReducedMotion()` is the same for a component and renders again when
either changes; `scrollBehavior()` is the `behavior` for `scrollTo()`. Styles
and `motion/react` need none of them. Use them for what the stylesheet cannot
reach:

```tsx
const still = usePrefersReducedMotion()
useEffect(() => {
  if (!still) node.animate(keyframes, { duration: 400 })
}, [still])
list.scrollTo({ top: 0, behavior: scrollBehavior() })
```

**`wakeLock`** (`wakeLock.ts`) — `useWakeLock(active)` keeps the screen on while
`active`; `wakeLock.request()` returns a release function.

**`cn(...classes)`** — joins class names; later Tailwind utilities win.

**Tones** (`tone.ts`) — `Tone`, `TONES`, `SERIES_TONES`, and the lookups
`toneVar` (CSS colour), `toneTint`, `toneText`, `toneBg` (class names) and
`toneSolid` (the fill of a control that is on or selected: off-white for
neutral, the hue otherwise; what sits on it is `ink`).

---

## 8. Browser checks

`e2e/kit.mjs` is the template for feature scripts. Two things to copy:

```js
// The global Playwright cannot be reached by a bare ESM import.
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
```

Screens scroll inside `.screen-body`, not the page: to capture a whole screen,
grow the viewport to that element's `scrollHeight` (see the script). Touch drags
are sent through CDP `Input.dispatchTouchEvent` (see `drag()` in the script).

`e2e/dock.mjs` checks the tab bar and the mini-bar: that they are frosted,
that they stay legible with the blur switched off, and that page transitions
do not disturb them. It measures pixels, and is the place to look for how.

**Screenshots at twice the density.** `deviceScaleFactor: 2` alone only
emulates the density, and under an emulated density every backdrop blur keeps
a band of sharp content along its lower edge: the screenshot shows text through
glass that a phone does not. Start Chromium at the same density and the band
is gone:

```js
const browser = await chromium.launch({ args: ['--force-device-scale-factor=2'] })
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
```

At `deviceScaleFactor: 1` there is nothing to match and no band.

**What a headless browser cannot do, acted out.** There is no on-screen
keyboard: `kit.mjs` shrinks `visualViewport` by hand while a field in a sheet
has focus and checks that the sheet rides up. There is no finger that leaves a
hover behind: it sends the mouse events a touch makes to a toast and checks
that the toast still leaves on time.
