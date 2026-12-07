const CHANGE_EVENT = 'sn-local-draft-change'

function withStorage (operation) {
  try {
    const storage = globalThis.window?.localStorage
    if (storage) return operation(storage)
  } catch {
    // Access, reads and writes can each be blocked by the browser.
  }
}

export function readDraft (key) {
  return withStorage(storage => storage.getItem(key))
}

// Keep the working draft compatible with existing form cleanup.
export function writeDraft (key, value) {
  return withStorage(storage => {
    if (value === null) storage.removeItem(key)
    else storage.setItem(key, value)
    window.dispatchEvent(new window.CustomEvent(CHANGE_EVENT, { detail: key }))
    return true
  })
}

export function saveEditorDraft (key, markdown) {
  return writeDraft(key, markdown?.trim() ? markdown : null)
}

export function subscribeToDraft (key, notify) {
  if (typeof window === 'undefined') return () => {}
  const onStorage = event => {
    if (event.key === null || event.key === key) notify()
  }
  const onLocalChange = event => {
    if (event.detail === key) notify()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(CHANGE_EVENT, onLocalChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(CHANGE_EVENT, onLocalChange)
  }
}

export function draftCopyKey (key, name) {
  return `draft-copy:${encodeURIComponent(key)}:${name}`
}

export function listDraftCopies (key) {
  return withStorage(storage => {
    const prefix = draftCopyKey(key, '')
    const names = []
    for (let i = 0; i < storage.length; i++) {
      const entry = storage.key(i)
      if (entry?.startsWith(prefix) && entry.length > prefix.length) {
        names.push(entry.slice(prefix.length))
      }
    }
    return names.sort()
  })
}
