import type { Day, Timestamps, Ts } from './common'

/** Tape-measurement sites. Limbs are measured left and right. */
export const MEASUREMENT_SITES = [
  'neck',
  'shoulders',
  'chest',
  'waist',
  'abdomen',
  'hips',
  'bicepLeft',
  'bicepRight',
  'forearmLeft',
  'forearmRight',
  'thighLeft',
  'thighRight',
  'calfLeft',
  'calfRight',
] as const

export type MeasurementSite = (typeof MEASUREMENT_SITES)[number]

export interface MeasurementSiteInfo {
  id: MeasurementSite
  /** Full label, e.g. `Left bicep`. */
  name: string
  /** Label without the side, e.g. `Bicep`. Equal to `name` for unpaired sites. */
  base: string
  side?: 'left' | 'right'
  /** The same site on the other side. */
  pair?: MeasurementSite
  /** Where the tape goes. */
  hint: string
}

export const MEASUREMENT_SITE_INFO: Record<MeasurementSite, MeasurementSiteInfo> = {
  neck: { id: 'neck', name: 'Neck', base: 'Neck', hint: 'Just below the larynx, tape level' },
  shoulders: {
    id: 'shoulders',
    name: 'Shoulders',
    base: 'Shoulders',
    hint: 'Around the widest point of the deltoids',
  },
  chest: { id: 'chest', name: 'Chest', base: 'Chest', hint: 'At nipple height after a normal breath out' },
  waist: { id: 'waist', name: 'Waist', base: 'Waist', hint: 'Narrowest point between ribs and hips' },
  abdomen: { id: 'abdomen', name: 'Abdomen', base: 'Abdomen', hint: 'At the navel, relaxed' },
  hips: { id: 'hips', name: 'Hips', base: 'Hips', hint: 'Around the widest point of the glutes' },
  bicepLeft: {
    id: 'bicepLeft',
    name: 'Left bicep',
    base: 'Bicep',
    side: 'left',
    pair: 'bicepRight',
    hint: 'Flexed, at the peak',
  },
  bicepRight: {
    id: 'bicepRight',
    name: 'Right bicep',
    base: 'Bicep',
    side: 'right',
    pair: 'bicepLeft',
    hint: 'Flexed, at the peak',
  },
  forearmLeft: {
    id: 'forearmLeft',
    name: 'Left forearm',
    base: 'Forearm',
    side: 'left',
    pair: 'forearmRight',
    hint: 'Widest point, fist clenched',
  },
  forearmRight: {
    id: 'forearmRight',
    name: 'Right forearm',
    base: 'Forearm',
    side: 'right',
    pair: 'forearmLeft',
    hint: 'Widest point, fist clenched',
  },
  thighLeft: {
    id: 'thighLeft',
    name: 'Left thigh',
    base: 'Thigh',
    side: 'left',
    pair: 'thighRight',
    hint: 'Midway between hip and knee, standing',
  },
  thighRight: {
    id: 'thighRight',
    name: 'Right thigh',
    base: 'Thigh',
    side: 'right',
    pair: 'thighLeft',
    hint: 'Midway between hip and knee, standing',
  },
  calfLeft: {
    id: 'calfLeft',
    name: 'Left calf',
    base: 'Calf',
    side: 'left',
    pair: 'calfRight',
    hint: 'Widest point, standing',
  },
  calfRight: {
    id: 'calfRight',
    name: 'Right calf',
    base: 'Calf',
    side: 'right',
    pair: 'calfLeft',
    hint: 'Widest point, standing',
  },
}

export type Measurements = Partial<Record<MeasurementSite, number>>

/**
 * One body log: any mix of weight, body-fat % and tape measurements taken at
 * the same moment. Several entries may share a day; series helpers in
 * `@/domain/trend` pick the last value of each day.
 */
export interface BodyEntry extends Timestamps {
  id: string
  day: Day
  /** When the measurement was taken. */
  ts: Ts
  weightKg?: number
  /** 0-100. */
  bodyFatPct?: number
  /** Circumferences by site, cm. */
  measurementsCm?: Measurements
  note?: string
}

export const PHOTO_POSES = ['front', 'side', 'back', 'other'] as const
export type PhotoPose = (typeof PHOTO_POSES)[number]

/** A progress photo. The image is stored as a Blob in IndexedDB and never leaves the device. */
export interface ProgressPhoto {
  id: string
  day: Day
  ts: Ts
  pose: PhotoPose
  /** Full image. */
  blob: Blob
  /** Small preview for grids (about 320px on the long edge). Optional. */
  thumb?: Blob
  width?: number
  height?: number
  /** Body weight at the time, for captions and comparisons. */
  weightKg?: number
  note?: string
  createdAt: Ts
}

/** `ProgressPhoto` without its image data, for lists that only need metadata. */
export type ProgressPhotoMeta = Omit<ProgressPhoto, 'blob' | 'thumb'>

export const ATTACHMENT_OWNERS = ['scan', 'labReport', 'other'] as const
export type AttachmentOwner = (typeof ATTACHMENT_OWNERS)[number]

/** An original document kept next to the record parsed from it (a scan or lab-report PDF). */
export interface Attachment {
  id: string
  ownerType: AttachmentOwner
  ownerId: string
  name: string
  mime: string
  size: number
  blob: Blob
  createdAt: Ts
}
