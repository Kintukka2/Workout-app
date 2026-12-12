/**
 * Built as its own classic script (`assets/fake-idb.js`) and loaded by
 * `preview/app.html` only where the frame has no working IndexedDB: it defines
 * an in-memory `indexedDB` before the app's script runs. Data then lasts for
 * the visit, which is all a preview on sample data needs.
 */
import 'fake-indexeddb/auto'
