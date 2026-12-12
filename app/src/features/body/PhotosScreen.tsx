import { Camera, ChevronsLeftRight, ChevronsUpDown, Images, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useSearchParams } from 'react-router'
import { usePhotos, useSettings } from '@/data/hooks'
import { bodyRepo, photosRepo } from '@/data/repos'
import { PHOTO_POSES, type Day, type PhotoPose, type ProgressPhoto } from '@/data/types'
import { dayAt } from '@/domain/dates'
import { Button, Card, Chip, ChipRow, DayField, EmptyState, Screen, SectionHeader, SegmentedControl, Sheet, Skeleton, SkeletonGroup, cn, haptics, toast, useToday } from '@/ui'
import { formatCount, formatDate, formatWeight } from '@/ui/format'
import { CaptionUnit } from './components/parts'
import { useObjectUrl } from './components/useObjectUrl'
import { preparePhoto } from './components/photoImage'

const POSE_LABELS: Record<PhotoPose, string> = { front: 'Front', side: 'Side', back: 'Back', other: 'Other' }
const POSE_OPTIONS = PHOTO_POSES.map((pose) => ({ value: pose, label: POSE_LABELS[pose] }))

/** `/body/photos`: progress photos by date and pose, with a before and after slider. */
export function Component() {
  const today = useToday()
  const photos = usePhotos()
  const [params] = useSearchParams()
  const [adding, setAdding] = useState(params.get('add') !== null)
  const [filter, setFilter] = useState<PhotoPose | 'all'>('all')
  const [viewing, setViewing] = useState<string | null>(null)

  const shown = useMemo(() => (photos ?? []).filter((photo) => filter === 'all' || photo.pose === filter), [photos, filter])
  const days = useMemo(() => {
    const map = new Map<Day, ProgressPhoto[]>()
    for (const photo of shown) map.set(photo.day, [...(map.get(photo.day) ?? []), photo])
    return [...map.entries()]
  }, [shown])
  const poses = useMemo(() => PHOTO_POSES.filter((pose) => (photos ?? []).some((photo) => photo.pose === pose)), [photos])

  return (
    <Screen
      title="Photos"
      eyebrow={photos && photos.length > 0 ? `${formatCount(photos.length, 'photo')} · on this device only` : undefined}
      back="/body"
      footer={
        photos && photos.length > 0 ? (
          <Button variant="primary" block leading={<Plus className="size-5" />} onClick={() => setAdding(true)}>
            Add photo
          </Button>
        ) : undefined
      }
    >
      {photos === undefined ? (
        <SkeletonGroup label="Loading photos" className="flex flex-col gap-5">
          <Skeleton className="aspect-[3/4] rounded-lg" />
          <div className="grid grid-cols-3 gap-1.5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="aspect-[3/4] rounded-sm" />
            ))}
          </div>
        </SkeletonGroup>
      ) : photos.length === 0 ? (
        <EmptyState
          size="page"
          icon={<Camera />}
          title="No photos yet"
          body="Progress photos never leave this device. Take one in the same light and pose every few weeks, then compare them here."
          action={
            <Button variant="primary" leading={<Plus className="size-5" />} onClick={() => setAdding(true)}>
              Add photo
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-6 pb-2">
          <Compare photos={photos} />

          <section>
            <ChipRow aria-label="Pose">
              <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>
                All
              </Chip>
              {poses.map((pose) => (
                <Chip key={pose} selected={filter === pose} onClick={() => setFilter(pose)}>
                  {POSE_LABELS[pose]}
                </Chip>
              ))}
            </ChipRow>

            <div className="mt-3 flex flex-col gap-5">
              {days.map(([day, list]) => (
                <DaySection key={day} day={day} photos={list} onOpen={setViewing} />
              ))}
            </div>
          </section>
        </div>
      )}

      <AddSheet open={adding} onOpenChange={setAdding} today={today} />
      <Viewer photo={photos?.find((photo) => photo.id === viewing) ?? null} onClose={() => setViewing(null)} />
    </Screen>
  )
}

function DaySection({ day, photos, onOpen }: { day: Day; photos: ProgressPhoto[]; onOpen: (id: string) => void }) {
  const unit = useSettings().units.weight
  const weight = photos.find((photo) => photo.weightKg !== undefined)?.weightKg
  return (
    // Days far down the grid are laid out only when they come near the screen.
    <div style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 220px' }}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="eyebrow">{formatDate(day, 'medium')}</span>
        {weight !== undefined ? (
          <span className="tick">
            {formatWeight(weight, unit, { maxDecimals: 1, unit: false })} <CaptionUnit>{unit}</CaptionUnit>
          </span>
        ) : null}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {photos.map((photo) => (
          <Tile key={photo.id} photo={photo} onOpen={() => onOpen(photo.id)} />
        ))}
      </div>
    </div>
  )
}

function Tile({ photo, onOpen }: { photo: ProgressPhoto; onOpen: () => void }) {
  const url = useObjectUrl(photo.thumb ?? photo.blob)
  return (
    <button
      type="button"
      aria-label={`${POSE_LABELS[photo.pose]} photo, ${formatDate(photo.day, 'medium')}`}
      className="press relative aspect-[3/4] overflow-hidden rounded-sm bg-surface-3"
      onClick={() => {
        haptics.tap()
        onOpen()
      }}
    >
      {url ? <img src={url} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" /> : null}
      <span className="absolute bottom-1.5 left-1.5 rounded-xs bg-black/60 px-1.5 py-0.5 font-mono text-micro font-medium tracking-hud text-fg uppercase">{POSE_LABELS[photo.pose]}</span>
    </button>
  )
}

// ── Before and after ───────────────────────────────────────────────────────

function Compare({ photos }: { photos: ProgressPhoto[] }) {
  // Poses with at least two photos can be compared.
  const comparable = useMemo(() => PHOTO_POSES.filter((pose) => photos.filter((photo) => photo.pose === pose).length >= 2), [photos])
  const [pose, setPose] = useState<PhotoPose>('front')
  const [beforeId, setBeforeId] = useState<string | null>(null)
  const [afterId, setAfterId] = useState<string | null>(null)
  const [picking, setPicking] = useState<'before' | 'after' | null>(null)
  const [split, setSplit] = useState(0.5)
  const frame = useRef<HTMLDivElement>(null)

  const current = comparable.includes(pose) ? pose : comparable[0]
  const ofPose = useMemo(() => photos.filter((photo) => photo.pose === current), [photos, current]) // newest first
  const after = ofPose.find((photo) => photo.id === afterId) ?? ofPose[0]
  const before = ofPose.find((photo) => photo.id === beforeId && photo.id !== after?.id) ?? ofPose.filter((photo) => photo.id !== after?.id).at(-1)
  const beforeUrl = useObjectUrl(before?.blob)
  const afterUrl = useObjectUrl(after?.blob)

  if (!current || !before || !after) return null

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = frame.current?.getBoundingClientRect()
    if (!rect) return
    setSplit(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)))
  }
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowLeft' ? -0.05 : event.key === 'ArrowRight' ? 0.05 : 0
    if (!step) return
    event.preventDefault()
    setSplit((value) => Math.min(1, Math.max(0, value + step)))
  }

  return (
    <section>
      <SectionHeader
        eyebrow="Before and after"
        trailing={
          comparable.length > 1 ? (
            <SegmentedControl
              size="sm"
              label="Pose"
              value={current}
              onChange={(next) => {
                setPose(next)
                setBeforeId(null)
                setAfterId(null)
              }}
              options={comparable.map((p) => ({ value: p, label: POSE_LABELS[p] }))}
            />
          ) : (
            <span className="tick">{POSE_LABELS[current]}</span>
          )
        }
      />
      <Card padding="none">
        <div
          ref={frame}
          role="slider"
          tabIndex={0}
          aria-label="Before and after: drag to reveal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(split * 100)}
          aria-valuetext={`${Math.round(split * 100)}% before`}
          className="relative aspect-[3/4] w-full cursor-ew-resize overflow-hidden bg-surface-3 outline-offset-[-2px] select-none"
          style={{ touchAction: 'pan-y' }}
          data-vaul-no-drag
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            haptics.tap()
            move(event)
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event)
          }}
          onKeyDown={onKey}
        >
          {afterUrl ? <img src={afterUrl} alt={`After, ${formatDate(after.day, 'medium')}`} draggable={false} className="absolute inset-0 size-full object-cover" /> : null}
          {beforeUrl ? (
            <img
              src={beforeUrl}
              alt={`Before, ${formatDate(before.day, 'medium')}`}
              draggable={false}
              className="absolute inset-0 size-full object-cover"
              style={{ clipPath: `inset(0 ${(1 - split) * 100}% 0 0)` }}
            />
          ) : null}
          {/* The divider and its grip. */}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-fg" style={{ left: `${split * 100}%` }}>
            <span className="absolute top-1/2 left-1/2 grid size-10 -translate-1/2 place-items-center rounded-full border border-line-strong bg-surface-4 text-fg shadow-float">
              <ChevronsLeftRight className="size-5" />
            </span>
          </div>
          <span className="pointer-events-none absolute top-3 left-3 rounded-xs bg-black/60 px-1.5 py-0.5 font-mono text-micro font-medium tracking-hud text-fg uppercase">Before</span>
          <span className="pointer-events-none absolute top-3 right-3 rounded-xs bg-black/60 px-1.5 py-0.5 font-mono text-micro font-medium tracking-hud text-fg uppercase">After</span>
        </div>
        <div className="grid grid-cols-2 divide-x divide-line">
          <PickButton label="Before" photo={before} onPress={() => setPicking('before')} />
          <PickButton label="After" photo={after} align="right" onPress={() => setPicking('after')} />
        </div>
      </Card>

      <Sheet open={picking !== null} onOpenChange={(open) => !open && setPicking(null)} title={picking === 'after' ? 'After' : 'Before'} description={`${POSE_LABELS[current]} photos`}>
        <div className="grid grid-cols-3 gap-1.5">
          {ofPose.map((photo) => {
            const selected = picking === 'after' ? photo.id === after.id : photo.id === before.id
            const taken = picking === 'after' ? photo.id === before.id : photo.id === after.id
            return (
              <PickTile
                key={photo.id}
                photo={photo}
                selected={selected}
                disabled={taken}
                onPick={() => {
                  if (picking === 'after') setAfterId(photo.id)
                  else setBeforeId(photo.id)
                  setPicking(null)
                }}
              />
            )
          })}
        </div>
      </Sheet>
    </section>
  )
}

function PickButton({ label, photo, align, onPress }: { label: string; photo: ProgressPhoto; align?: 'right'; onPress: () => void }) {
  const unit = useSettings().units.weight
  return (
    <button
      type="button"
      aria-label={`${label}: ${formatDate(photo.day, 'medium')}. Choose another photo`}
      className={cn('flex min-h-14 flex-col justify-center px-4 py-2.5 transition-colors duration-(--dur-base) ease-out active:bg-white/5', align === 'right' ? 'items-end text-right' : 'items-start text-left')}
      onClick={() => {
        haptics.tap()
        onPress()
      }}
    >
      <span className="tick flex items-center gap-1">
        {label}
        <ChevronsUpDown aria-hidden className="size-3" />
      </span>
      <span className="mt-0.5 text-sm font-medium text-fg">
        {formatDate(photo.day, 'medium')}
        {photo.weightKg !== undefined ? <span className="ml-1.5 font-normal text-fg-2">{formatWeight(photo.weightKg, unit, { maxDecimals: 1 })}</span> : null}
      </span>
    </button>
  )
}

function PickTile({ photo, selected, disabled, onPick }: { photo: ProgressPhoto; selected: boolean; disabled: boolean; onPick: () => void }) {
  const url = useObjectUrl(photo.thumb ?? photo.blob)
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      className={cn('press relative aspect-[3/4] overflow-hidden rounded-sm bg-surface-3 disabled:opacity-30', selected && 'outline-2 outline-offset-2 outline-fg')}
      onClick={() => {
        haptics.select()
        onPick()
      }}
    >
      {url ? <img src={url} alt="" className="absolute inset-0 size-full object-cover" /> : null}
      <span className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 pt-4 pb-1.5 text-left font-mono text-micro font-medium text-fg">{formatDate(photo.day, 'medium')}</span>
    </button>
  )
}

// ── Add ────────────────────────────────────────────────────────────────────

function AddSheet({ open, onOpenChange, today }: { open: boolean; onOpenChange: (open: boolean) => void; today: Day }) {
  const { weekStartsOn } = useSettings()
  const [pose, setPose] = useState<PhotoPose>('front')
  const [day, setDay] = useState<Day>(today)
  const [busy, setBusy] = useState(false)
  const [wasOpen, setWasOpen] = useState(false)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)

  // Each opening starts on today.
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setDay(today)
  }

  const add = async (files: FileList | null) => {
    const picked = [...(files ?? [])].filter((file) => file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name))
    if (picked.length === 0) return
    setBusy(true)
    try {
      const weightKg = await bodyRepo.latestWeight(day)
      let index = 0
      for (const file of picked) {
        const prepared = await preparePhoto(file)
        // Photos added together keep the order they were picked in.
        const ts = (day === today ? Date.now() : dayAt(day, 12)) + index++
        await photosRepo.add({ ...prepared, pose, day, ts, weightKg })
      }
      toast.success(picked.length === 1 ? 'Photo saved' : `${picked.length} photos saved`, { description: 'Stored on this device only' })
      onOpenChange(false)
    } catch {
      toast.error('The photo could not be saved')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add photo" description="Photos are stored on this device and nowhere else.">
      <div className="flex flex-col gap-5">
        <div>
          <div className="mb-1.5 text-sm font-medium text-fg-2">Pose</div>
          <SegmentedControl label="Pose" value={pose} onChange={setPose} options={POSE_OPTIONS} />
        </div>
        <DayField label="Date" title="Day of the photo" value={day} onChange={setDay} nested weekStartsOn={weekStartsOn} />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="primary" loading={busy} leading={<Camera className="size-5" />} onClick={() => camera.current?.click()}>
            Camera
          </Button>
          <Button loading={busy} leading={<Images className="size-5" />} onClick={() => gallery.current?.click()}>
            Gallery
          </Button>
        </div>
        <input
          ref={camera}
          data-testid="photo-camera"
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(event) => {
            void add(event.target.files)
            event.target.value = ''
          }}
        />
        <input
          ref={gallery}
          data-testid="photo-gallery"
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(event) => {
            void add(event.target.files)
            event.target.value = ''
          }}
        />
      </div>
    </Sheet>
  )
}

// ── One photo ──────────────────────────────────────────────────────────────

function Viewer({ photo, onClose }: { photo: ProgressPhoto | null; onClose: () => void }) {
  const unit = useSettings().units.weight
  // Keep the photo while the sheet closes.
  const [shown, setShown] = useState<ProgressPhoto | null>(photo)
  if (photo && photo !== shown) setShown(photo)
  const current = photo ?? shown
  const url = useObjectUrl(current?.blob)

  const remove = () => {
    if (!current) return
    const { id: _id, createdAt: _createdAt, ...rest } = current
    onClose()
    void photosRepo.remove(current.id).then(() => toast.undo('Photo deleted', () => void photosRepo.add(rest)))
  }

  return (
    <Sheet
      open={photo !== null}
      onOpenChange={(open) => !open && onClose()}
      title={current ? formatDate(current.day, 'medium') : 'Photo'}
      description={current?.weightKg !== undefined ? formatWeight(current.weightKg, unit, { maxDecimals: 1 }) : undefined}
      size="full"
      footer={
        <Button variant="danger" block leading={<Trash2 className="size-5" />} haptic="warning" onClick={remove}>
          Delete photo
        </Button>
      }
    >
      {current ? (
        <div className="flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-lg bg-surface-3" style={{ aspectRatio: current.width && current.height ? `${current.width} / ${current.height}` : '3 / 4' }}>
            {url ? <img src={url} alt={`${POSE_LABELS[current.pose]} photo, ${formatDate(current.day, 'medium')}`} className="absolute inset-0 size-full object-contain" /> : null}
          </div>
          <div>
            <div className="mb-1.5 text-sm font-medium text-fg-2">Pose</div>
            <SegmentedControl label="Pose" value={current.pose} onChange={(pose) => void photosRepo.update(current.id, { pose })} options={POSE_OPTIONS} />
          </div>
        </div>
      ) : null}
    </Sheet>
  )
}
