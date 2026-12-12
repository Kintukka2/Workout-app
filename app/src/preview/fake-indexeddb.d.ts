// The package's types are not reachable through its `exports` map. The module
// is imported only for its side effect: it defines `indexedDB` and friends.
declare module 'fake-indexeddb/auto'
