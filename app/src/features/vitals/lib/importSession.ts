/**
 * The PDF picked on the overview, handed to the import screen. It lives in
 * memory only: a reload forgets it and the import screen asks for the file
 * again.
 */
import { create } from 'zustand'

interface ImportSession {
  file: File | null
  setFile: (file: File | null) => void
}

export const useImportSession = create<ImportSession>()((set) => ({
  file: null,
  setFile: (file) => set({ file }),
}))
