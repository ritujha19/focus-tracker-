// Tiny IndexedDB wrapper (no library). One database, one object store per record type.
const NAME = 'focus-tracker'
const STORES = ['tasks', 'events', 'categories', 'sessions', 'rules', 'commitments', 'projects'] as const
export type StoreName = (typeof STORES)[number]

let dbPromise: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 4)
    req.onupgradeneeded = () => {
      // Creates any store that is missing, so upgrading from an older version just adds the new ones.
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

/** Runs fn inside a transaction; resolves with the request's result once the transaction has committed. */
async function tx(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void) {
  const db = await open()
  return new Promise<any>((resolve, reject) => {
    const t = db.transaction(store, mode)
    const req = fn(t.objectStore(store))
    t.oncomplete = () => resolve(req ? req.result : undefined)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  })
}

export const getAll = <T>(s: StoreName) => tx(s, 'readonly', (st) => st.getAll()) as Promise<T[]>
export const put = (s: StoreName, v: unknown) => tx(s, 'readwrite', (st) => { st.put(v) })
export const putMany = (s: StoreName, vs: unknown[]) => tx(s, 'readwrite', (st) => { vs.forEach((v) => st.put(v)) })
export const remove = (s: StoreName, id: string) => tx(s, 'readwrite', (st) => { st.delete(id) })

export async function replaceAll(data: Record<StoreName, unknown[]>) {
  const db = await open()
  return new Promise<void>((resolve, reject) => {
    const t = db.transaction(STORES, 'readwrite')
    for (const name of STORES) {
      const store = t.objectStore(name)
      store.clear()
      for (const value of data[name]) store.put(value)
    }
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  })
}
