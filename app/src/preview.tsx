/**
 * Entry of the live preview build: the same app, started inside a sandboxed
 * frame on sample data. `preview/app.html` loads this as one script after it
 * has made sure a database is there. See `scripts/build-preview.mjs`.
 */
import '@/ui/styles.css'
import { start } from './preview/start'

void start()
