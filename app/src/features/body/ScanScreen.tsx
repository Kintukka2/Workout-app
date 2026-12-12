import { ArrowLeftRight, Ellipsis, FileText, Flame, Pencil, ScanSearch, Table2, Trash2, Utensils } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAttachments, useScan, useScans, useSettings } from '@/data/hooks'
import { scansRepo } from '@/data/repos'
import { SCAN_SOURCE_LABELS, type Attachment, type UnitPrefs } from '@/data/types'
import { compareScans, ecwRatio, FFMI_CATEGORY_LABELS, ffmiCategory, leanHydration, scanCore, segmentSymmetry } from '@/domain/bodycomp'
import {
  Button,
  Card,
  EmptyState,
  Gauge,
  IconButton,
  IconTile,
  List,
  ListRow,
  Screen,
  SectionHeader,
  SegmentedControl,
  Sheet,
  Skeleton,
  SkeletonGroup,
  StatusPill,
  confirm,
  toast,
} from '@/ui'
import { openBlob } from '@/ui/files'
import { formatCount, formatDate, formatNumber, formatTime } from '@/ui/format'
import type { Tone } from '@/ui/tone'
import { BalanceRow } from './components/BalanceRow'
import { Change, DotNumber, Fact, FlagPill, SourceBadge, SplitBar } from './components/parts'
import { RangeRow } from './components/RangeRow'
import { SegmentFigure } from './components/SegmentFigure'
import { changeSummary, ffmiOf, flagOf, formatBytes, hasSegments, numberAt, previousScan, rangeOf, readName } from './scan/derive'
import { formatField, formatFieldWithUnit, toDisplay, unitText } from './scan/fields'
import { asStored, BALANCE_LABELS, SCAN_GOAL_LABELS, type ScanNutrition, type Span, type StoredScan } from './scan/model'
import { hologramBuild } from './scan/build'
import { scanSegments, type Tissue } from './scan/segments'

type Units = Pick<UnitPrefs, 'weight' | 'length'>

/** `/body/scans/:id`: one scan, rendered as a report. */
export function Component() {
  const { id } = useParams()
  const settings = useSettings()
  const { units } = settings
  const found = useScan(id)
  const scans = useScans()
  const attachments = useAttachments('scan', id)
  const [menu, setMenu] = useState(false)
  const [regions, setRegions] = useState(false)
  const navigate = useNavigate()

  if (found === undefined || scans === undefined) {
    return (
      <Screen title="Scan" back="/body/scans">
        <SkeletonGroup label="Loading scan" className="flex flex-col gap-5">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </SkeletonGroup>
      </Screen>
    )
  }
  if (found === null) {
    return (
      <Screen title="Scan" back="/body/scans">
        <EmptyState
          size="page"
          icon={<ScanSearch />}
          title="This scan is not here"
          body="It may have been deleted, or it was never saved on this device."
          action={
            <Button asChild>
              <Link to="/body/scans">All scans</Link>
            </Button>
          }
        />
      </Screen>
    )
  }

  const scan = asStored(found)
  const previous = previousScan(scans, scan)
  const report = scan.report
  const original = attachments?.find((attachment) => attachment.id === scan.attachmentId) ?? attachments?.[0]

  const remove = async () => {
    setMenu(false)
    const ok = await confirm({
      title: 'Delete this scan?',
      description: original ? 'The scan and its stored report are removed from this device.' : 'The scan is removed from this device.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await scansRepo.remove(scan.id)
    toast('Scan deleted')
    void navigate('/body/scans', { replace: true })
  }

  return (
    <Screen
      title={formatDate(scan.day, 'medium')}
      eyebrow={[SCAN_SOURCE_LABELS[scan.source], scan.device && scan.device !== SCAN_SOURCE_LABELS[scan.source] ? scan.device : null, scan.source === 'evolt' ? formatTime(scan.ts, settings.timeFormat === '12h') : null]
        .filter(Boolean)
        .join(' · ')}
      back="/body/scans"
      actions={
        <IconButton label="Scan options" onClick={() => setMenu(true)}>
          <Ellipsis />
        </IconButton>
      }
    >
      <div className="stagger flex flex-col gap-6 pb-4">
        <Hero scan={scan} units={units} />
        {previous ? <SincePrevious scan={scan} previous={previous} units={units} /> : null}
        <Composition scan={scan} units={units} />
        <FatDistribution scan={scan} units={units} />
        {hasSegments(scan) ? <Segments scan={scan} units={units} /> : null}
        <Fluids scan={scan} units={units} />
        <Metabolism scan={scan} profileHeightCm={settings.profile.heightCm} sex={report?.sex ?? settings.profile.sex} />
        {report?.nutrition ? <Recommendations scan={scan} nutrition={report.nutrition} /> : null}
        {scan.dexa ? <Bone scan={scan} units={units} onRegions={() => setRegions(true)} /> : null}
        <Footer scan={scan} original={original} />
      </div>

      <Sheet open={menu} onOpenChange={setMenu} title="Scan">
        <List variant="plain" inset="leading">
          <ListRow
            leading={
              <IconTile>
                <Pencil />
              </IconTile>
            }
            title="Edit values"
            chevron
            onClick={() => {
              setMenu(false)
              void navigate(`/body/scans/${scan.id}/edit`)
            }}
          />
          {scans.length > 1 ? (
            <ListRow
              leading={
                <IconTile>
                  <ArrowLeftRight />
                </IconTile>
              }
              title="Compare with another scan"
              chevron
              onClick={() => {
                setMenu(false)
                void navigate(`/body/scans/compare?b=${scan.id}${previous ? `&a=${previous.id}` : ''}`)
              }}
            />
          ) : null}
          <ListRow
            leading={
              <IconTile tone="coral">
                <Trash2 />
              </IconTile>
            }
            title="Delete scan"
            onClick={() => void remove()}
          />
        </List>
      </Sheet>

      {scan.dexa?.regions?.length || report?.boneRegions?.length ? <RegionsSheet scan={scan} units={units} open={regions} onOpenChange={setRegions} /> : null}
    </Screen>
  )
}

// ── Hero ───────────────────────────────────────────────────────────────────

function Hero({ scan, units }: { scan: StoredScan; units: Units }) {
  const core = scanCore(scan)
  const bone = scan.source === 'dexa' ? scan.dexa?.boneMineralContentKg : undefined
  const flag = flagOf(scan, 'bodyFatPct')
  const mass = (kg: number | undefined) => formatField({ unit: 'kg', decimals: 1 }, kg, units)
  const unit = unitText('kg', units)
  return (
    <Card variant="hero" padding="lg">
      <div className="flex items-start justify-between gap-3">
        <span className="eyebrow">Body fat</span>
        {flag ? <FlagPill flag={flag} better="lower" /> : <SourceBadge source={scan.source} />}
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <DotNumber value={core.bodyFatPct} className="text-6xl text-fg" />
        <span className="unit text-base">%</span>
      </div>

      {core.leanKg !== undefined && core.fatKg !== undefined ? (
        <div className="mt-6">
          <SplitBar
            label={`Lean ${mass(core.leanKg)} ${unit}, fat ${mass(core.fatKg)} ${unit}`}
            parts={[
              { key: 'lean', value: core.leanKg, color: 'var(--color-accent)' },
              ...(bone ? [{ key: 'bone', value: bone, color: 'var(--color-fg-2)' }] : []),
              { key: 'fat', value: core.fatKg, color: 'rgb(255 255 255 / 0.2)' },
            ]}
          />
          <div className="mt-2 flex justify-between gap-3">
            <span className="tick">{scan.source === 'dexa' ? 'Lean tissue' : 'Lean'}</span>
            {bone ? <span className="tick">Bone</span> : null}
            <span className="tick">Fat</span>
          </div>
        </div>
      ) : null}

      <div className="dotted-x mt-5" />
      <div className="mt-5 grid grid-cols-3 gap-3">
        <Fact label="Weight" value={mass(core.weightKg)} unit={unit} />
        <Fact label={readName('leanBodyMassKg', scan.source).name} value={mass(core.leanKg)} unit={unit} />
        <Fact label="Fat mass" value={mass(core.fatKg)} unit={unit} />
      </div>
    </Card>
  )
}

// ── Change since the previous scan ─────────────────────────────────────────

function SincePrevious({ scan, previous, units }: { scan: StoredScan; previous: StoredScan; units: Units }) {
  const delta = compareScans(previous, scan)
  const unit = unitText('kg', units)
  const show = (kg: number | undefined) => (kg === undefined ? undefined : toDisplay('kg', kg, units))
  return (
    <section>
      <SectionHeader eyebrow={`Since ${formatDate(previous.day, 'medium')} · ${formatCount(delta.days, 'day')}`} action="Compare" to={`/body/scans/compare?a=${previous.id}&b=${scan.id}`} />
      <Card padding="md">
        <p className="text-base text-pretty text-fg">{changeSummary(delta, units.weight)}</p>
        <div className="mt-4 grid grid-cols-4 gap-2">
          <ChangeCell label="Weight" value={show(delta.weightKg)} unit={unit} />
          <ChangeCell label="Lean" value={show(delta.leanKg)} unit={unit} better="higher" />
          <ChangeCell label="Fat" value={show(delta.fatKg)} unit={unit} better="lower" />
          <ChangeCell label="Body fat" value={delta.bodyFatPct} unit="pt" better="lower" />
        </div>
      </Card>
    </section>
  )
}

function ChangeCell({ label, value, unit, better }: { label: string; value: number | undefined; unit: string; better?: 'higher' | 'lower' }) {
  return (
    <div className="min-w-0">
      <div className="tick truncate">{label}</div>
      <div className="mt-1 text-md">
        <Change value={value} better={better} className="font-semibold" />
      </div>
      <div className="unit">{unit}</div>
    </div>
  )
}

// ── Composition against the reference ranges ───────────────────────────────

function Rows({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-line [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">{children}</div>
}

const COMPOSITION_FIELDS = ['leanBodyMassKg', 'skeletalMuscleMassKg', 'proteinKg', 'mineralKg', 'fatMassKg', 'bodyFatPct', 'bmi']

function Composition({ scan, units }: { scan: StoredScan; units: Units }) {
  const present = COMPOSITION_FIELDS.filter((id) => numberAt(scan, id) !== undefined)
  if (present.length === 0) return null
  return (
    <section>
      <SectionHeader eyebrow="Composition" trailing={present.some((id) => rangeOf(scan, id)) ? <span className="tick">Against the report's ranges</span> : undefined} />
      <Card padding="md">
        <Rows>
          {present.map((id) => (
            <RangeRow key={id} scan={scan} fieldId={id} units={units} />
          ))}
        </Rows>
      </Card>
    </section>
  )
}

function FatDistribution({ scan, units }: { scan: StoredScan; units: Units }) {
  const { subcutaneousFatKg: under, visceralFatKg: visceral, dexa } = scan
  const fields = ['visceralFatLevel', 'visceralFatAreaCm2', 'abdominalCircumferenceCm', 'waistHipRatio'].filter((id) => numberAt(scan, id) !== undefined)
  const android = dexa && (dexa.androidFatPct !== undefined || dexa.gynoidFatPct !== undefined || dexa.agRatio !== undefined)
  if (fields.length === 0 && under === undefined && visceral === undefined && !android) return null
  const kg = { unit: 'kg', decimals: 2 } as const
  // Men carry more fat at the abdomen; the usual guide is a ratio under 1.0 for men and 0.8 for women.
  const sex = scan.report?.sex
  const ratioLimit = sex === 'female' ? 0.8 : sex === 'male' ? 1 : undefined
  return (
    <section>
      <SectionHeader eyebrow="Fat distribution" />
      <Card padding="md">
        <Rows>
          {under !== undefined && visceral !== undefined ? (
            <div className="py-3.5">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-fg-2">
                  {readName('subcutaneousFatKg').name} <span className="ml-1 font-semibold text-fg tabular-nums">{formatFieldWithUnit(kg, under, units)}</span>
                </span>
                <span className="text-fg-2">
                  {readName('visceralFatKg').name} <span className="ml-1 font-semibold text-fg tabular-nums">{formatFieldWithUnit(kg, visceral, units)}</span>
                </span>
              </div>
              <SplitBar
                className="mt-2.5"
                label={`Subcutaneous ${formatFieldWithUnit(kg, under, units)}, visceral ${formatFieldWithUnit(kg, visceral, units)}`}
                parts={[
                  { key: 'subcutaneous', value: under, color: 'rgb(255 255 255 / 0.2)' },
                  { key: 'visceral', value: visceral, color: 'var(--color-fg)' },
                ]}
              />
            </div>
          ) : visceral !== undefined ? (
            <RangeRow scan={scan} fieldId="visceralFatKg" units={units} />
          ) : null}
          {fields.map((id) => (
            <RangeRow key={id} scan={scan} fieldId={id} units={units} />
          ))}
          {android && dexa ? (
            <div className="py-3.5">
              <div className="grid grid-cols-3 gap-3">
                <Fact label="Android" value={formatNumber(dexa.androidFatPct, { decimals: 1 })} unit="%" sub="Abdomen" />
                <Fact label="Gynoid" value={formatNumber(dexa.gynoidFatPct, { decimals: 1 })} unit="%" sub="Hips, thighs" />
                <Fact
                  label="Ratio"
                  value={formatNumber(dexa.agRatio, { decimals: 2 })}
                  sub={
                    ratioLimit !== undefined && dexa.agRatio !== undefined ? (
                      <span className={dexa.agRatio < ratioLimit ? 'text-mint' : 'text-amber'}>{dexa.agRatio < ratioLimit ? `Under ${ratioLimit}` : `Guide: under ${ratioLimit}`}</span>
                    ) : undefined
                  }
                />
              </div>
            </div>
          ) : null}
        </Rows>
      </Card>
    </section>
  )
}

// ── Segments ───────────────────────────────────────────────────────────────

function Segments({ scan, units }: { scan: StoredScan; units: Units }) {
  const profileHeightCm = useSettings().profile.heightCm
  const [tissue, setTissue] = useState<Tissue>('lean')
  const available = { lean: Object.keys(scan.segmentalLeanKg ?? {}).length > 0, fat: Object.keys(scan.segmentalFatKg ?? {}).length > 0 }
  const shown: Tissue = available[tissue] ? tissue : available.lean ? 'lean' : 'fat'
  const symmetry = segmentSymmetry(scan)
  const balance = scan.report?.balance
  return (
    <section>
      <SectionHeader
        eyebrow={`${shown === 'lean' ? 'Lean' : 'Fat'} mass by segment`}
        trailing={
          available.lean && available.fat ? (
            <SegmentedControl
              size="sm"
              label="Tissue"
              value={shown}
              onChange={setTissue}
              options={[
                { value: 'lean', label: 'Lean' },
                { value: 'fat', label: 'Fat' },
              ]}
            />
          ) : undefined
        }
      />
      <Card padding="md">
        <SegmentFigure
          label={`${shown === 'lean' ? 'Lean' : 'Fat'} mass by segment`}
          segments={scanSegments(scan, shown, units)}
          build={hologramBuild(scan, profileHeightCm)}
        />
        {balance ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            {balance.upperLower ? (
              <span className="flex items-center gap-2">
                <span className="tick">Upper to lower</span>
                <StatusPill size="sm" tone={balance.upperLower === 'balanced' ? 'mint' : 'amber'}>
                  {BALANCE_LABELS[balance.upperLower]}
                </StatusPill>
              </span>
            ) : null}
            {balance.leftRight ? (
              <span className="flex items-center gap-2">
                <span className="tick">Left to right</span>
                <StatusPill size="sm" tone={balance.leftRight === 'balanced' ? 'mint' : 'amber'}>
                  {BALANCE_LABELS[balance.leftRight]}
                </StatusPill>
              </span>
            ) : null}
          </div>
        ) : null}
        {symmetry.arms || symmetry.legs ? (
          <>
            <div className="dotted-x mt-4" />
            <div className="eyebrow mt-4">Left and right · lean</div>
            <div className="mt-3 flex flex-col gap-4">
              {symmetry.arms ? <BalanceRow label="Arms" symmetry={symmetry.arms} units={units} /> : null}
              {symmetry.legs ? <BalanceRow label="Legs" symmetry={symmetry.legs} units={units} /> : null}
            </div>
          </>
        ) : null}
      </Card>
    </section>
  )
}

// ── Fluids ─────────────────────────────────────────────────────────────────

function Fluids({ scan, units }: { scan: StoredScan; units: Units }) {
  const { totalBodyWaterMl: total, intracellularFluidMl: inside, extracellularFluidMl: outside } = scan
  if (total === undefined && inside === undefined && outside === undefined) return null
  const litres = { unit: 'l', decimals: 1 } as const
  const outsideShare = ecwRatio(scan)
  const hydration = leanHydration(scan)
  return (
    <section>
      <SectionHeader eyebrow="Fluids" />
      <Card padding="md">
        <Rows>
          {total !== undefined ? <RangeRow scan={scan} fieldId="totalBodyWaterMl" units={units} /> : null}
          {inside !== undefined && outside !== undefined ? (
            <div className="py-3.5">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-fg-2">
                  {readName('intracellularFluidMl').name} <span className="ml-1 font-semibold text-fg tabular-nums">{formatFieldWithUnit(litres, inside, units)}</span>
                </span>
                <span className="text-fg-2">
                  {readName('extracellularFluidMl').name} <span className="ml-1 font-semibold text-fg tabular-nums">{formatFieldWithUnit(litres, outside, units)}</span>
                </span>
              </div>
              <SplitBar
                className="mt-2.5"
                label={`Intracellular ${formatFieldWithUnit(litres, inside, units)}, extracellular ${formatFieldWithUnit(litres, outside, units)}`}
                parts={[
                  { key: 'inside', value: inside, color: 'var(--color-cyan)' },
                  { key: 'outside', value: outside, color: 'color-mix(in oklab, var(--color-cyan) 38%, transparent)' },
                ]}
              />
              {outsideShare !== undefined ? (
                <p className="mt-2.5 text-xs text-fg-2">
                  {formatNumber(outsideShare * 100, { decimals: 1 })}% of body water is outside the cells. Around 38% is typical.
                </p>
              ) : null}
            </div>
          ) : null}
          {hydration !== undefined ? (
            <div className="flex items-baseline justify-between gap-3 py-3.5">
              <span className="text-sm text-fg-2">Water in lean mass</span>
              <span className="text-xs text-fg-2">
                <span className="mr-2 text-base font-semibold text-fg tabular-nums">{formatNumber(hydration * 100, { decimals: 1 })}%</span>
                typical 73%
              </span>
            </div>
          ) : null}
        </Rows>
      </Card>
    </section>
  )
}

// ── Metabolism and scores ──────────────────────────────────────────────────

/** Rating bands of the Evolt Bio-Wellness Index, which is out of ten. */
const BWI_BANDS: { from: number; label: string; tone: Tone }[] = [
  { from: 9, label: 'Athletic', tone: 'mint' },
  { from: 8, label: 'Optimal', tone: 'mint' },
  { from: 7, label: 'Average', tone: 'neutral' },
  { from: 6, label: 'Below average', tone: 'amber' },
  { from: 0, label: 'Poor', tone: 'coral' },
]

function Metabolism({ scan, profileHeightCm, sex }: { scan: StoredScan; profileHeightCm: number | undefined; sex: 'male' | 'female' | undefined }) {
  const { bmrKcal, teeKcal, bioAge, wellnessScore: score, wellnessScoreMax: scale } = scan
  const age = scan.report?.ageYears
  const index = ffmiOf(scan, profileHeightCm)
  if (bmrKcal === undefined && teeKcal === undefined && bioAge === undefined && score === undefined && !index) return null
  const band = score !== undefined && scan.source === 'evolt' && (scale ?? 10) === 10 ? BWI_BANDS.find((b) => score >= b.from) : undefined
  const younger = bioAge !== undefined && age !== undefined ? age - bioAge : undefined
  return (
    <section>
      <SectionHeader eyebrow="Metabolism and scores" />
      <div className="grid grid-cols-2 gap-3">
        {score !== undefined ? (
          <Card padding="md" className="col-span-2 flex items-center gap-4">
            <Gauge
              size={132}
              value={score}
              max={scale ?? 10}
              tone={band && band.tone !== 'neutral' ? band.tone : 'accent'}
              label={`Score ${formatNumber(score, { maxDecimals: 1 })} of ${scale ?? 10}`}
              ticks={30}
            >
              <DotNumber value={score} decimals={Number.isInteger(score) ? 0 : 1} className="text-3xl text-fg" />
              <span className="tick mt-1.5">of {scale ?? 10}</span>
            </Gauge>
            <div className="min-w-0 flex-1">
              <div className="eyebrow">{readName('wellnessScore', scan.source).name}</div>
              {band ? (
                <StatusPill size="sm" tone={band.tone} className="mt-2.5">
                  {band.label}
                </StatusPill>
              ) : null}
              <p className="mt-2.5 text-xs text-pretty text-fg-2">The device's own rating of lean mass against fat.</p>
            </div>
          </Card>
        ) : null}
        {bmrKcal !== undefined ? (
          <Card padding="md">
            <Fact
              label={
                <span className="flex items-center gap-1.5">
                  <Flame className="size-3 text-amber" aria-hidden />
                  {readName('bmrKcal', scan.source).name}
                </span>
              }
              value={formatNumber(bmrKcal)}
              unit="kcal"
              sub="Per day at rest"
            />
          </Card>
        ) : null}
        {teeKcal !== undefined ? (
          <Card padding="md">
            <Fact
              label={
                <span className="flex items-center gap-1.5">
                  <Flame className="size-3 text-amber" aria-hidden />
                  {readName('teeKcal', scan.source).name}
                </span>
              }
              value={formatNumber(teeKcal)}
              unit="kcal"
              sub="Per day, without training"
            />
          </Card>
        ) : null}
        {bioAge !== undefined ? (
          <Card padding="md">
            <Fact
              label="Bio age"
              value={formatNumber(bioAge)}
              unit="y"
              sub={
                younger === undefined ? (
                  "The device's estimate"
                ) : younger === 0 ? (
                  `Same as your age`
                ) : (
                  <span className={younger > 0 ? 'text-mint' : 'text-amber'}>
                    {formatCount(Math.abs(younger), 'year')} {younger > 0 ? 'under' : 'over'} age {age}
                  </span>
                )
              }
            />
          </Card>
        ) : null}
        {index ? (
          <Card padding="md">
            <Fact
              label="Fat-free mass index"
              value={formatNumber(index.normalized, { decimals: 1 })}
              sub={sex ? `${FFMI_CATEGORY_LABELS[ffmiCategory(index.normalized, sex)]}, a rough guide` : 'Fat-free mass over height squared'}
            />
          </Card>
        ) : null}
      </div>
    </section>
  )
}

// ── Recommendations ────────────────────────────────────────────────────────

/** A recommended span without its unit: `1,760–1,870`, or the one number when both ends agree. */
const span = (value: Span | undefined): string | undefined => {
  if (!value || (value.min === undefined && value.max === undefined)) return undefined
  if (value.min !== undefined && value.max !== undefined && value.min !== value.max) return `${formatNumber(value.min)}–${formatNumber(value.max)}`
  return formatNumber(value.min ?? value.max)
}

/** One hue, three strengths: macronutrients are all nutrition, so they share amber and differ by step. */
const amberStep = (strength: number): string => `color-mix(in oklab, var(--color-amber) ${strength}%, var(--color-surface-3))`

function Recommendations({ scan, nutrition }: { scan: StoredScan; nutrition: ScanNutrition }) {
  const report = scan.report
  const macros = [
    { key: 'protein', label: 'Protein', grams: nutrition.proteinG, share: nutrition.proteinPct, color: amberStep(100) },
    { key: 'carbs', label: 'Carbohydrate', grams: nutrition.carbsG, share: nutrition.carbsPct, color: amberStep(64) },
    { key: 'fat', label: 'Fat', grams: nutrition.fatG, share: nutrition.fatPct, color: amberStep(38) },
  ].filter((macro) => macro.grams || macro.share !== undefined)
  const energy = span(nutrition.kcal)
  if (!energy && macros.length === 0) return null
  return (
    <section>
      <SectionHeader eyebrow="The report recommends" trailing={report?.goal ? <span className="tick">For {SCAN_GOAL_LABELS[report.goal]}</span> : undefined} />
      <Card padding="md">
        {energy ? (
          <div className="flex items-center gap-3">
            <IconTile tone="amber">
              <Utensils />
            </IconTile>
            <div className="min-w-0">
              <div className="tick">Energy per day</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="display text-2xl leading-none text-fg">{energy}</span>
                <span className="unit">kcal</span>
              </div>
            </div>
          </div>
        ) : null}
        {macros.length > 0 ? (
          <>
            {macros.every((macro) => macro.share !== undefined) ? (
              <SplitBar
                className="mt-4"
                label={macros.map((macro) => `${macro.label} ${macro.share}%`).join(', ')}
                parts={macros.map((macro) => ({ key: macro.key, value: macro.share ?? 0, color: macro.color }))}
              />
            ) : null}
            <ul className="mt-3 flex flex-col gap-2">
              {macros.map((macro) => (
                <li key={macro.key} className="flex items-center gap-2.5 text-sm">
                  <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: macro.color }} />
                  <span className="min-w-0 flex-1 truncate text-fg-2">{macro.label}</span>
                  <span className="font-semibold text-fg tabular-nums">{span(macro.grams) ? `${span(macro.grams)} g` : '–'}</span>
                  <span className="w-10 text-right text-fg-2 tabular-nums">{macro.share !== undefined ? `${formatNumber(macro.share)}%` : ''}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {report?.supplements?.length ? (
          <>
            <div className="dotted-x mt-4" />
            <div className="tick mt-4">Suggested supplements</div>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {report.supplements.map((name) => (
                <li key={name} className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs text-fg-2">
                  {name}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p className="mt-4 text-xs text-fg-2">Printed on the report as general guidance. Your own targets are set in Fuel.</p>
        <Button asChild size="sm" className="mt-3">
          <Link to="/fuel/targets">Open targets</Link>
        </Button>
      </Card>
    </section>
  )
}

// ── Bone (DEXA) ────────────────────────────────────────────────────────────

function Bone({ scan, units, onRegions }: { scan: StoredScan; units: Units; onRegions: () => void }) {
  const dexa = scan.dexa
  if (!dexa) return null
  const spine = scan.report?.spine
  const hasBone = dexa.boneDensityGCm2 !== undefined || dexa.boneMineralContentKg !== undefined || spine?.bmdGCm2 !== undefined
  const tableRows = (dexa.regions?.length ?? 0) + (scan.report?.boneRegions?.length ?? 0)
  if (!hasBone && dexa.rsmi === undefined && tableRows === 0) return null
  const score = (value: number | undefined) => formatNumber(value, { decimals: 1, sign: true })
  return (
    <section>
      <SectionHeader eyebrow="Bone and muscle index" />
      <Card padding="md">
        <Rows>
          {dexa.boneDensityGCm2 !== undefined || dexa.boneMineralContentKg !== undefined ? (
            <div className="grid grid-cols-3 gap-3 py-3.5">
              <Fact label="Density, body" value={formatNumber(dexa.boneDensityGCm2, { decimals: 3 })} unit="g/cm²" />
              <Fact label="T-score" value={score(dexa.tScore)} sub="Against young adults" />
              <Fact label="Z-score" value={score(dexa.zScore)} sub="Against your age" />
            </div>
          ) : null}
          {spine?.bmdGCm2 !== undefined ? (
            <div className="grid grid-cols-3 gap-3 py-3.5">
              <Fact label="Density, spine" value={formatNumber(spine.bmdGCm2, { decimals: 3 })} unit="g/cm²" sub="Lumbar, L1 to L4" />
              <Fact label="T-score" value={score(spine.tScore)} />
              <Fact label="Z-score" value={score(spine.zScore)} />
            </div>
          ) : null}
          {dexa.boneMineralContentKg !== undefined || dexa.rsmi !== undefined ? (
            <div className="grid grid-cols-3 gap-3 py-3.5">
              {dexa.boneMineralContentKg !== undefined ? <Fact label="Bone mineral" value={formatField({ unit: 'kg', decimals: 2 }, dexa.boneMineralContentKg, units)} unit={units.weight} /> : null}
              {dexa.rsmi !== undefined ? (
                <Fact className="col-span-2" label="Skeletal muscle index" value={formatNumber(dexa.rsmi, { decimals: 2 })} unit="kg/m²" sub="Limb lean mass over height squared" />
              ) : null}
            </div>
          ) : null}
        </Rows>
        {tableRows > 0 ? (
          <Button size="sm" className="mt-4" leading={<Table2 className="size-4" />} onClick={onRegions}>
            Regional table
          </Button>
        ) : null}
        <p className="mt-4 text-xs text-fg-2">A T-score of −1 or above counts as normal bone density. Read these with whoever ordered the scan.</p>
      </Card>
    </section>
  )
}

function RegionsSheet({ scan, units, open, onOpenChange }: { scan: StoredScan; units: Units; open: boolean; onOpenChange: (open: boolean) => void }) {
  const regions = scan.dexa?.regions ?? []
  const bone = scan.report?.boneRegions ?? []
  const kg = (value: number | undefined, decimals = 2) => formatField({ unit: 'kg', decimals }, value, units)
  const cell = 'py-2 pl-2 text-right tabular-nums'
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Regional table" description={`Masses in ${units.weight}, as the scanner measured them.`} size="full">
      {regions.length > 0 ? (
        <div>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="tick text-left">
                <th className="py-2 font-medium">Region</th>
                <th className={`${cell} font-medium`}>Fat %</th>
                <th className={`${cell} font-medium`}>Total</th>
                <th className={`${cell} font-medium`}>Fat</th>
                <th className={`${cell} font-medium`}>Lean</th>
                <th className={`${cell} font-medium`}>Bone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {regions.map((row) => (
                <tr key={row.region} className={row.region === 'Total' ? 'font-semibold text-fg' : 'text-fg-2'}>
                  <th scope="row" className="py-2 text-left font-medium whitespace-nowrap text-fg">
                    {row.region}
                  </th>
                  <td className={cell}>{formatNumber(row.fatPct, { decimals: 1 })}</td>
                  <td className={cell}>{kg(row.totalMassKg, 1)}</td>
                  <td className={cell}>{kg(row.fatMassKg)}</td>
                  <td className={cell}>{kg(row.leanMassKg)}</td>
                  <td className={cell}>{kg(row.bmcKg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {bone.length > 0 ? (
        <>
          <div className="eyebrow mt-6 mb-2">Bone density by region</div>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-line">
              {bone.map((row) => (
                <tr key={row.region} className={row.region === 'Total' ? 'font-semibold text-fg' : 'text-fg-2'}>
                  <th scope="row" className="py-2 text-left font-medium text-fg">
                    {row.region}
                  </th>
                  <td className="py-2 text-right tabular-nums">
                    {formatNumber(row.bmdGCm2, { decimals: 3 })} <span className="unit">g/cm²</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </Sheet>
  )
}

// ── Notes, original, disclaimer ────────────────────────────────────────────

function Footer({ scan, original }: { scan: StoredScan; original: Attachment | undefined }) {
  const openOriginal = () => {
    if (!original) return
    void openBlob(original.blob, original.name).catch(() => toast.error('The report could not be opened'))
  }
  return (
    <section className="flex flex-col gap-3">
      {scan.notes ? (
        <Card padding="md">
          <div className="tick">Notes</div>
          <p className="mt-1.5 text-sm text-pretty whitespace-pre-line text-fg">{scan.notes}</p>
        </Card>
      ) : null}
      {original ? (
        <List>
          <ListRow
            leading={
              <IconTile>
                <FileText />
              </IconTile>
            }
            title="Original report"
            subtitle={`${original.name} · ${formatBytes(original.size)}`}
            onClick={openOriginal}
            chevron
          />
        </List>
      ) : null}
      <p className="px-1 text-xs text-pretty text-fg-2">
        {scan.referenceRanges ? 'Ranges and status words are the report’s own, set for age, height and sex. ' : ''}
        A scan estimates; it does not diagnose.
      </p>
    </section>
  )
}
