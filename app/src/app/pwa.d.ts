/// <reference types="vite-plugin-pwa/react" />
/// <reference types="vite-plugin-pwa/info" />

interface ImportMetaEnv {
  /** Set by vite.preview.config.ts: the build that runs inside a sandboxed frame on sample data. */
  readonly VITE_SOMA_PREVIEW?: string
  /** The day a production build was made, `YYYY-MM-DD`. Absent in development. */
  readonly VITE_SOMA_BUILD?: string
}
