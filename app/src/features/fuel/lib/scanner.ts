/**
 * The browser's barcode reader (`BarcodeDetector`) and the camera, behind a
 * small typed surface. The Shape Detection API is not in TypeScript's DOM
 * library and not in every browser (Chrome on Android has it; desktop
 * Chromium on Linux does not), so everything here is checked at run time and
 * the app falls back to typing the number.
 */
import { cleanBarcode, hasValidCheckDigit } from './barcode'

interface DetectedBarcode {
  rawValue: string
  format: string
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike
  getSupportedFormats?: () => Promise<string[]>
}

/** Retail barcode symbologies the app reads. UPC-E is left out: its short form does not carry a checkable number. */
const WANTED_FORMATS = ['ean_13', 'ean_8', 'upc_a']

function detectorConstructor(): BarcodeDetectorConstructor | undefined {
  return (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector
}

/** True when this browser can read barcodes from the camera. */
export function canScanBarcodes(): boolean {
  return detectorConstructor() !== undefined && typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
}

/** A detector for retail barcodes, or `undefined` when the browser has none. */
export async function createBarcodeDetector(): Promise<BarcodeDetectorLike | undefined> {
  const Detector = detectorConstructor()
  if (!Detector) return undefined
  try {
    const supported = (await Detector.getSupportedFormats?.()) ?? WANTED_FORMATS
    const formats = WANTED_FORMATS.filter((format) => supported.includes(format))
    return new Detector(formats.length > 0 ? { formats } : undefined)
  } catch {
    return undefined
  }
}

/**
 * The barcode in a frame, if one can be read with a valid check digit. A
 * misread almost always breaks the check digit, so those frames are skipped
 * and the next one is tried.
 */
export async function readBarcode(detector: BarcodeDetectorLike, frame: CanvasImageSource): Promise<string | undefined> {
  try {
    const found = await detector.detect(frame)
    return found.map((code) => cleanBarcode(code.rawValue)).find(hasValidCheckDigit)
  } catch {
    // A frame that could not be decoded: not an error, just not yet.
    return undefined
  }
}

/** Why the camera is not showing. */
export type CameraFailure = 'denied' | 'unavailable'

/** Open the rear camera. Rejects with a `CameraFailure`. */
export async function openCamera(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    })
  } catch (error) {
    const name = (error as { name?: string } | null)?.name
    throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable') satisfies CameraFailure
  }
}

export function stopCamera(stream: MediaStream | null | undefined): void {
  for (const track of stream?.getTracks() ?? []) track.stop()
}

/** True when the camera's light can be switched on. */
export function hasTorch(stream: MediaStream): boolean {
  const track = stream.getVideoTracks()[0]
  const capabilities = track?.getCapabilities?.() as { torch?: boolean } | undefined
  return capabilities?.torch === true
}

/** Switch the camera's light. Resolves to whether it worked. */
export async function setTorch(stream: MediaStream, on: boolean): Promise<boolean> {
  const track = stream.getVideoTracks()[0]
  if (!track) return false
  try {
    await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })
    return true
  } catch {
    return false
  }
}

/**
 * True once the owner has touched the page. Chrome refuses to vibrate before
 * that and logs an error, which matters when the scanner is opened by a link
 * and a barcode is read before anything was tapped.
 */
export function pageWasTouched(): boolean {
  return typeof navigator === 'undefined' || navigator.userActivation?.hasBeenActive !== false
}
