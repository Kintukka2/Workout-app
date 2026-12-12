import { customAlphabet } from 'nanoid'

const generate = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 16)

/**
 * A new unique id for any stored entity: 16 lowercase letters and digits,
 * safe in URLs and in composite keys.
 */
export function newId(): string {
  return generate()
}

/** Prefix that marks a user-created exercise (see `Exercise.id`). */
export const CUSTOM_EXERCISE_PREFIX = 'custom_'

/** A new id for a custom exercise: `custom_<id>`. */
export function newCustomExerciseId(): string {
  return `${CUSTOM_EXERCISE_PREFIX}${generate()}`
}

export function isCustomExerciseId(id: string): boolean {
  return id.startsWith(CUSTOM_EXERCISE_PREFIX)
}
