import { CameraOff, Flashlight, FlashlightOff, PackagePlus, RotateCcw, ScanBarcode } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Food } from '@/data/types'
import { Button } from '@/ui/Button'
import { cn } from '@/ui/cn'
import { Divider } from '@/ui/Divider'
import { haptics } from '@/ui/haptics'
import { IconButton } from '@/ui/IconButton'
import { usePrefersReducedMotion } from '@/ui/motion'
import { Sheet } from '@/ui/Sheet'
import { Spinner } from '@/ui/Spinner'
import { TextField } from '@/ui/TextField'
import { cleanBarcode, hasValidCheckDigit, isBarcodeLength } from '../lib/barcode'
import { reportFailure } from '../lib/entries'
import { useSheetTarget } from '../lib/hooks'
import { resolveBarcode, type BarcodeResult } from '../lib/lookup'
import { describeOffError, type OffErrorKind, type OffProduct } from '../lib/off'
import { canScanBarcodes, createBarcodeDetector, hasTorch, openCamera, pageWasTouched, readBarcode, setTorch, stopCamera, type CameraFailure } from '../lib/scanner'

export interface BarcodeSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Look this barcode up straight away (it was typed into the search field). */
  initialCode?: string
  /** The barcode belongs to a food already on the device. */
  onFood: (food: Food) => void
  /** The barcode was found on Open Food Facts. */
  onProduct: (product: OffProduct) => void
  /** Nothing was found: make a food for this barcode by hand. */
  onCreate: (barcode: string) => void
}

type Phase =
  /** Waiting for a barcode: the camera is reading, or the number is being typed. */
  | { step: 'scan' }
  | { step: 'lookup'; code: string }
  | { step: 'missing'; code: string }
  | { step: 'error'; code: string; kind: OffErrorKind }

type CameraState = 'starting' | 'live' | CameraFailure | 'unsupported'

/**
 * Find a food by its barcode: read it with the camera where the browser can,
 * or type the number printed under the bars. Foods already on the device are
 * found without a connection; anything else is looked up on Open Food Facts.
 */
export function BarcodeSheet({ open, initialCode, ...rest }: BarcodeSheetProps) {
  const target = useMemo(() => (open ? { code: initialCode } : null), [open, initialCode])
  const sheet = useSheetTarget(target)
  if (!sheet) return null
  // Keyed by opening: every opening starts over.
  return <BarcodeSheetBody key={sheet.seq} open={sheet.open} initialCode={sheet.target.code} {...rest} />
}

function BarcodeSheetBody({ open, onOpenChange, initialCode, onFood, onProduct, onCreate }: BarcodeSheetProps) {
  const [phase, setPhase] = useState<Phase>(initialCode ? { step: 'lookup', code: initialCode } : { step: 'scan' })
  const [typed, setTyped] = useState(initialCode ?? '')
  const [camera, setCamera] = useState<CameraState>(() => (canScanBarcodes() ? 'starting' : 'unsupported'))
  const [torch, setTorchOn] = useState<'none' | 'off' | 'on'>('none')
  // The system setting or the app's own switch: motion's hook only knows the first.
  const reduced = usePrefersReducedMotion()
  // The video element arrives a moment after the sheet opens (it is rendered through a portal).
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [videoMounted, setVideoMounted] = useState(false)
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element
    setVideoMounted(element !== null)
  }, [])
  const streamRef = useRef<MediaStream | null>(null)
  const requestRef = useRef<AbortController | null>(null)

  /** Ask what a barcode is. Resolves to nothing when the question was dropped (the sheet closed, or another one was asked). */
  const ask = async (code: string): Promise<BarcodeResult | undefined> => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    try {
      const result = await resolveBarcode(code, { signal: controller.signal })
      return controller.signal.aborted ? undefined : result
    } catch (error) {
      if (!controller.signal.aborted) reportFailure(error)
      return controller.signal.aborted ? undefined : { kind: 'error', error: 'unavailable' }
    }
  }

  /** Act on the answer: open the food or the product, or say why there is none. */
  const settleLookup = (code: string, result: BarcodeResult | undefined) => {
    if (!result) return
    if (result.kind === 'food') {
      onOpenChange(false)
      onFood(result.food)
    } else if (result.kind === 'product') {
      onOpenChange(false)
      onProduct(result.product)
    } else if (result.kind === 'missing') {
      if (pageWasTouched()) haptics.warning()
      setPhase({ step: 'missing', code })
    } else {
      if (pageWasTouched()) haptics.error()
      setPhase({ step: 'error', code, kind: result.error })
    }
  }

  const lookup = (code: string) => {
    setPhase({ step: 'lookup', code })
    void ask(code).then((result) => settleLookup(code, result))
  }

  // A barcode handed in is looked up as the sheet opens. A request still running when it closes is dropped.
  useEffect(() => {
    if (initialCode) void ask(initialCode).then((result) => settleLookup(initialCode, result))
    return () => requestRef.current?.abort()
    // Once per opening: the body is keyed by it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Closing the sheet drops a look-up that is still on its way, so nothing opens after it.
  useEffect(() => {
    if (!open) requestRef.current?.abort()
  }, [open])

  // The camera runs only while the sheet is waiting for a barcode.
  const scanning = open && phase.step === 'scan' && camera !== 'unsupported' && videoMounted
  useEffect(() => {
    const video = videoRef.current
    if (!scanning || !video) return
    let cancelled = false
    let timer: number | undefined

    void (async () => {
      try {
        const [detector, stream] = await Promise.all([createBarcodeDetector(), openCamera()])
        if (cancelled || !detector) {
          stopCamera(stream)
          if (!cancelled && !detector) setCamera('unsupported')
          return
        }
        streamRef.current = stream
        video.srcObject = stream
        await video.play().catch(() => undefined)
        if (cancelled) return
        setCamera('live')
        setTorchOn(hasTorch(stream) ? 'off' : 'none')

        const tick = async () => {
          if (cancelled) return
          const code = video.readyState >= 2 ? await readBarcode(detector, video) : undefined
          if (cancelled) return
          if (code) {
            if (pageWasTouched()) haptics.success()
            setTyped(code)
            lookup(code)
            return
          }
          timer = window.setTimeout(() => void tick(), 160)
        }
        void tick()
      } catch (failure) {
        if (!cancelled) setCamera(failure === 'denied' ? 'denied' : 'unavailable')
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      stopCamera(streamRef.current)
      streamRef.current = null
      video.srcObject = null
    }
    // `lookup` reads only refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning])

  const toggleTorch = async () => {
    const stream = streamRef.current
    if (!stream || torch === 'none') return
    const next = torch === 'on' ? 'off' : 'on'
    if (await setTorch(stream, next === 'on')) setTorchOn(next)
  }

  const code = cleanBarcode(typed)
  const typedValid = isBarcodeLength(code)
  const again = () => {
    setTyped('')
    setPhase({ step: 'scan' })
    if (camera !== 'unsupported') setCamera('starting')
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Barcode"
      description={camera === 'unsupported' ? 'Type the number printed under the bars.' : 'Hold the barcode in the frame, or type its number.'}
    >
      <div className="flex flex-col gap-4 pt-1">
        {camera === 'unsupported' ? null : (
          <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line-strong bg-ground" data-scanner={camera}>
            <video
              ref={attachVideo}
              muted
              playsInline
              className={cn('size-full object-cover', camera !== 'live' && 'opacity-0')}
            />

            {camera === 'live' && phase.step === 'scan' ? (
              <>
                {/* Frame brackets and a sweep line: the camera is reading. */}
                <div aria-hidden className="pointer-events-none absolute inset-x-8 inset-y-10">
                  <span className="absolute top-0 left-0 size-6 rounded-tl-md border-t-2 border-l-2 border-fg" />
                  <span className="absolute top-0 right-0 size-6 rounded-tr-md border-t-2 border-r-2 border-fg" />
                  <span className="absolute bottom-0 left-0 size-6 rounded-bl-md border-b-2 border-l-2 border-fg" />
                  <span className="absolute right-0 bottom-0 size-6 rounded-br-md border-r-2 border-b-2 border-fg" />
                  {/* The line sweeps while the camera reads; with reduced motion it rests in the middle. */}
                  <motion.span
                    className="absolute inset-x-2 top-1/2 h-0.5 rounded-full bg-accent shadow-glow-sm"
                    animate={reduced ? undefined : { top: ['8%', '92%', '8%'] }}
                    transition={{ duration: 2.6, ease: 'easeInOut', repeat: Infinity }}
                  />
                </div>
                {torch === 'none' ? null : (
                  <IconButton
                    label={torch === 'on' ? 'Switch the light off' : 'Switch the light on'}
                    variant={torch === 'on' ? 'solid' : 'soft'}
                    className="absolute right-3 bottom-3"
                    onClick={() => void toggleTorch()}
                  >
                    {torch === 'on' ? <Flashlight /> : <FlashlightOff />}
                  </IconButton>
                )}
              </>
            ) : null}

            {camera === 'starting' && phase.step === 'scan' ? (
              <div className="absolute inset-0 grid place-items-center">
                <Spinner label="Starting the camera" />
              </div>
            ) : null}

            {camera === 'denied' || camera === 'unavailable' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
                <CameraOff aria-hidden className="size-7 text-fg-2" />
                <p className="text-sm font-medium text-fg">{camera === 'denied' ? 'Camera access is off' : 'No camera to use'}</p>
                <p className="text-xs text-pretty text-fg-2">
                  {camera === 'denied' ? "Allow the camera in the browser's site settings, or type the number below." : 'Type the number below instead.'}
                </p>
              </div>
            ) : null}

            {phase.step !== 'scan' ? (
              <div className="absolute inset-0 grid place-items-center bg-ground">
                <ScanBarcode aria-hidden className="size-9 text-fg-3" />
              </div>
            ) : null}
          </div>
        )}

        {phase.step === 'scan' ? (
          <>
            {camera === 'unsupported' ? null : <Divider label="or type it" />}
            <form
              className="flex items-end gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                if (typedValid) lookup(code)
              }}
            >
              <TextField
                className="min-w-0 flex-1"
                label="Barcode number"
                value={typed}
                onChange={setTyped}
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="search"
                placeholder="8 to 14 digits"
                maxLength={20}
              />
              <Button type="submit" variant="primary" disabled={!typedValid}>
                Look up
              </Button>
            </form>
            {typedValid && !hasValidCheckDigit(code) ? (
              <p className="-mt-1 text-xs text-fg-2">The last digit does not match the rest. Check the number before looking it up.</p>
            ) : null}
          </>
        ) : null}

        {phase.step === 'lookup' ? (
          <div role="status" className="flex items-center gap-3 rounded-md border border-line bg-surface-2 px-4 py-3.5" data-barcode-state="lookup">
            <Spinner size={20} />
            <div className="min-w-0">
              <p className="text-base font-medium text-fg">Looking it up</p>
              <p className="truncate font-mono text-xs text-fg-2">{phase.code}</p>
            </div>
          </div>
        ) : null}

        {phase.step === 'missing' || phase.step === 'error' ? (
          <div className="rounded-md border border-line bg-surface-2 p-4" data-barcode-state={phase.step}>
            <p className="text-base font-medium text-fg">{phase.step === 'missing' ? 'Not in Open Food Facts' : describeOffError(phase.kind).title}</p>
            <p className="mt-1 text-sm text-pretty text-fg-2">
              {phase.step === 'missing'
                ? 'No product is listed under this barcode, and none is saved on this device. Add it yourself from the label and the next scan will find it.'
                : describeOffError(phase.kind).body}
            </p>
            <p className="mt-2 font-mono text-xs text-fg-2">{phase.code}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="primary"
                leading={<PackagePlus className="size-4" />}
                onClick={() => {
                  onOpenChange(false)
                  onCreate(phase.code)
                }}
              >
                Add this food
              </Button>
              {phase.step === 'error' ? (
                <Button size="sm" leading={<RotateCcw className="size-4" />} onClick={() => lookup(phase.code)}>
                  Try again
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={again}>
                {camera === 'unsupported' ? 'Another number' : 'Scan another'}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Sheet>
  )
}
