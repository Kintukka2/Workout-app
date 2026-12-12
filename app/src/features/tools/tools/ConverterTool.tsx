import { useSettings } from '@/data/hooks'
import { Card } from '@/ui/Card'
import { Chip, ChipRow } from '@/ui/Chip'
import { cn } from '@/ui/cn'
import { FieldGrid } from '../components/Fields'
import { Block, Note, ToolFrame } from '../components/ToolFrame'
import { useToolPref } from '../components/toolState'
import { convertToAll, getQuantity, getUnit, QUANTITIES, type QuantityId } from '../lib/convert'

interface Entry {
  /** The number as typed. */
  value: number | null
  unit: string
}

/** `/tools/converter`: a value in one unit, read in every other unit of its kind. */
export function Component() {
  const settings = useSettings()
  const [quantityId, setQuantityId] = useToolPref<QuantityId>('converter', 'quantity', 'weight')
  const [entries, setEntries] = useToolPref<Partial<Record<QuantityId, Entry>>>('converter', 'entries', {})
  const quantity = getQuantity(quantityId)

  // A quantity never used starts in the unit the app is set to, with a familiar value.
  const preferred: Partial<Record<QuantityId, string>> = {
    weight: settings.units.weight,
    length: settings.units.length,
    distance: settings.units.distance,
    energy: settings.units.energy,
    volume: settings.units.volume,
  }
  const fallbackUnit = getUnit(quantity, preferred[quantityId] ?? quantity.defaultUnit)
  const fallback: Entry = {
    unit: fallbackUnit.id,
    value: Number(fallbackUnit.fromBase(getUnit(quantity, quantity.defaultUnit).toBase(quantity.defaultValue)).toPrecision(3)),
  }
  const entry = entries[quantityId] ?? fallback
  const unit = getUnit(quantity, entry.unit)
  const setEntry = (next: Entry) => setEntries({ ...entries, [quantityId]: next })

  const results = entry.value !== null ? convertToAll(quantity, entry.value, unit.id) : []
  const inputs = quantity.units.filter((candidate) => !candidate.outputOnly)

  return (
    <ToolFrame title="Unit converter">
      <ChipRow aria-label="Quantity">
        {QUANTITIES.map((item) => (
          <Chip key={item.id} selected={item.id === quantityId} onClick={() => setQuantityId(item.id)}>
            {item.name}
          </Chip>
        ))}
      </ChipRow>

      <div className="flex flex-col gap-3">
        <FieldGrid
          columns={1}
          fields={[
            {
              id: `value-${quantityId}`,
              label: unit.name,
              unit: unit.label,
              value: entry.value,
              onChange: (value) => setEntry({ ...entry, value }),
              decimals: 3,
              max: 99999,
              format: (value) => value.toLocaleString('en-US', { maximumFractionDigits: 3 }),
            },
          ]}
        />
        <div role="radiogroup" aria-label="Unit to convert from" className="flex flex-wrap gap-2">
          {inputs.map((candidate) => (
            <Chip
              key={candidate.id}
              selected={candidate.id === unit.id}
              onClick={() => {
                // Switching the unit keeps the number as typed: "100 kg" becomes "100 lb", ready to convert the other way.
                setEntry({ ...entry, unit: candidate.id })
              }}
            >
              {candidate.label}
            </Chip>
          ))}
        </div>
      </div>

      <Block title="Equals">
        <Card padding="none" data-testid="converter-results">
          {results.length > 0 ? (
            <ul className="flex flex-col [&>li+li]:border-t [&>li+li]:border-line">
              {results.map((result) => {
                const typable = !result.unit.outputOnly
                const content = (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-fg-2">{result.unit.name}</span>
                      {result.detail ? <span className="mt-0.5 block truncate font-mono text-xs text-fg-2">{result.detail}</span> : null}
                    </span>
                    <span className="flex shrink-0 items-baseline gap-1.5">
                      <span className="display text-2xl leading-none text-fg">{result.text}</span>
                      <span className="unit">{result.unit.label}</span>
                    </span>
                  </>
                )
                return (
                  <li key={result.unit.id} data-unit={result.unit.id}>
                    {typable ? (
                      <button
                        type="button"
                        onClick={() => setEntry({ unit: result.unit.id, value: Number(result.value.toPrecision(6)) })}
                        aria-label={`${result.text} ${result.unit.name}. Convert from this instead`}
                        className={cn('flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left', 'transition-colors duration-(--dur-base) ease-out active:bg-white/5')}
                      >
                        {content}
                      </button>
                    ) : (
                      <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">{content}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="px-4 py-5 text-sm text-fg-2">Enter a value to convert.</p>
          )}
        </Card>
        <Note className="mt-2.5">
          Tap a result to convert from it. Pounds, inches, miles and yards are the international ones; fluid ounces and cups are US measures.
        </Note>
      </Block>
    </ToolFrame>
  )
}
