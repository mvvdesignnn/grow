import { newState, stateSchema, type State } from './model'

declare global {
  interface Window {
    vectorStorage?: {
      read(): { ok: boolean; raw?: string | null }
      write(raw: string): { ok: boolean }
      export(raw: string): Promise<'saved' | 'cancelled' | 'error'>
    }
  }
}

const key = 'vector90.workspace.v1'
const objectStore = 'workspace'
const maxBytes = 32 * 1024 * 1024
let browserDatabase: Promise<IDBDatabase> | undefined

function openBrowserDatabase() {
  return browserDatabase ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('grow-local', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(objectStore)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => {
        database.close()
        browserDatabase = undefined
      }
      resolve(database)
    }
  }).catch((error: unknown) => {
    browserDatabase = undefined
    throw error
  })
}

async function readBrowserWorkspace() {
  const database = await openBrowserDatabase()
  return new Promise<string | undefined>((resolve, reject) => {
    const request = database.transaction(objectStore).objectStore(objectStore).get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function writeBrowserWorkspace(raw: string) {
  const database = await openBrowserDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(objectStore, 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
    transaction.objectStore(objectStore).put(raw, key)
  })
}

export async function loadWorkspace(): Promise<{ state: State; error: boolean }> {
  try {
    const result = window.vectorStorage?.read()
    if (result) {
      if (!result.ok) throw new Error('read')
      return { state: result.raw ? parseWorkspace(result.raw) : newState(), error: false }
    }
    const raw = await readBrowserWorkspace()
    if (raw !== undefined) return { state: parseWorkspace(raw), error: false }

    let legacy: string | null = null
    try { legacy = localStorage.getItem(key) } catch { /* IndexedDB is the primary store. */ }
    if (!legacy) return { state: newState(), error: false }
    const state = parseWorkspace(legacy)
    try { await writeBrowserWorkspace(legacy) } catch { /* The original copy remains readable. */ }
    return { state, error: false }
  } catch {
    return { state: newState(), error: true }
  }
}

export function parseWorkspace(raw: string) {
  return stateSchema.parse(JSON.parse(raw))
}

export function saveWorkspace(state: State): boolean | Promise<boolean> {
  try {
    const raw = JSON.stringify(state)
    if (window.vectorStorage) return window.vectorStorage.write(raw).ok
    if (new Blob([raw]).size > maxBytes) return false
    return writeBrowserWorkspace(raw).then(() => true, () => false)
  } catch {
    return false
  }
}

export async function exportWorkspace(state: State): Promise<'saved' | 'cancelled' | 'error'> {
  const raw = JSON.stringify(state)
  if (window.vectorStorage) return window.vectorStorage.export(raw)
  const file = new File([raw], 'Grow-backup.json', { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'saved'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      return 'error'
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'saved'
}
