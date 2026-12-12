/**
 * Retail barcodes (EAN-8, UPC-A, EAN-13, GTIN-14): cleaning up what was
 * typed or scanned, and checking the check digit. Pure.
 */

/** Lengths a retail barcode can have. */
const LENGTHS = new Set([8, 12, 13, 14])

/** The digits of whatever was typed or scanned: spaces and dashes removed. */
export function cleanBarcode(input: string): string {
  return input.replace(/[^0-9]/g, '')
}

/** True when the text could be a barcode: 8, 12, 13 or 14 digits. */
export function isBarcodeLength(code: string): boolean {
  return /^\d+$/.test(code) && LENGTHS.has(code.length)
}

/**
 * True when the last digit is the right GS1 check digit for the rest. A
 * mistyped or misread digit almost always breaks it.
 */
export function hasValidCheckDigit(code: string): boolean {
  if (!isBarcodeLength(code)) return false
  let sum = 0
  // From the digit left of the check digit, leftwards: weights 3, 1, 3, 1...
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1])
}

/**
 * The same barcode in the forms it may have been saved under: a 12-digit
 * UPC-A is the 13-digit EAN with a leading zero, and scanners report either.
 */
export function barcodeVariants(code: string): string[] {
  const variants = [code]
  if (code.length === 12) variants.push(`0${code}`)
  if (code.length === 13 && code.startsWith('0')) variants.push(code.slice(1))
  return variants
}

/** Text that is only digits and long enough to be a barcode being typed into the search field. */
export function looksLikeBarcode(text: string): boolean {
  const trimmed = text.trim()
  return /^[\d\s-]+$/.test(trimmed) && isBarcodeLength(cleanBarcode(trimmed))
}
