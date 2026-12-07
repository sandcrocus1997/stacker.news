import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useField } from 'formik'
import { StorageKeyPrefixContext } from '@/components/form'
import { $getMarkdown } from '@/lib/lexical/utils'
import { applyEditorDraft, loadEditorDraft } from '@/lib/lexical/local-draft'
import { draftCopyKey, listDraftCopies, readDraft, saveEditorDraft, subscribeToDraft, writeDraft } from '@/lib/local-drafts'

export default function LocalDraftPlugin ({ name }) {
  const prefix = useContext(StorageKeyPrefixContext)
  if (!prefix) return null
  const storageKey = `${prefix}-${name}`
  return <EditorDrafts key={storageKey} name={name} storageKey={storageKey} />
}

function EditorDrafts ({ name, storageKey }) {
  const [editor] = useLexicalComposerContext()
  const [{ value }, , helpers] = useField(name)
  const initial = useRef(value)
  const previous = useRef(value)
  const [copies, setCopies] = useState([])
  const [selected, setSelected] = useState('')
  const [message, setMessage] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)
  const subscribe = useCallback(notify => subscribeToDraft(storageKey, notify), [storageKey])
  const saved = useSyncExternalStore(subscribe, () => readDraft(storageKey), () => null)

  useEffect(() => {
    if (initial.current) return
    const draft = readDraft(storageKey)
    if (draft) loadEditorDraft(editor, draft, { onUpdate: () => setMessage('local draft restored') })
  }, [editor, storageKey])

  useEffect(() => {
    if (previous.current === value) return
    previous.current = value
    setSaveFailed(!saveEditorDraft(storageKey, value))
  }, [storageKey, value])

  function refreshCopies () {
    const names = listDraftCopies(storageKey)
    setCopies(names ?? [])
    if (!names) setMessage('could not read local drafts')
  }

  function currentText () {
    return editor.getEditorState().read(() => $getMarkdown(editor))
  }

  function applyDraft (markdown) {
    if (!applyEditorDraft(editor, storageKey, markdown, helpers.setValue)) {
      setMessage('could not update local storage')
      return false
    }
    previous.current = markdown
    setSaveFailed(false)
    return true
  }

  function saveCopy () {
    const markdown = currentText()
    if (!markdown.trim()) return setMessage('write something before saving a copy')
    const name = window.prompt('Name this draft copy')?.trim()
    if (!name) return
    const key = draftCopyKey(storageKey, name)
    const existing = readDraft(key)
    if (existing === undefined) return setMessage('could not read local drafts')
    if (existing !== null && !window.confirm(`Replace the saved copy "${name}"?`)) return
    if (!writeDraft(key, markdown)) return setMessage('could not save the copy')
    refreshCopies()
    setSelected(name)
    setMessage('copy saved')
  }

  function restoreCopy () {
    const markdown = readDraft(draftCopyKey(storageKey, selected))
    if (markdown == null) {
      refreshCopies()
      setMessage('could not read this copy')
      return
    }
    const current = currentText()
    if (current && current !== markdown && !window.confirm('Replace the current editor text with this copy?')) return
    if (applyDraft(markdown)) setMessage('copy restored')
  }

  function deleteCopy () {
    if (!window.confirm(`Delete the saved copy "${selected}"?`)) return
    if (!writeDraft(draftCopyKey(storageKey, selected), null)) return setMessage('could not delete the copy')
    refreshCopies()
    setSelected('')
    setMessage('copy deleted')
  }

  function discardCurrent () {
    if (!window.confirm('Discard the current editor text on this device?')) return
    if (applyDraft('')) setMessage('current draft discarded')
  }

  let status = 'no current draft'
  if (saved) status = saved === value ? 'saved locally' : 'local draft available'
  if (saved === undefined || saveFailed) status = 'local save unavailable'
  return (
    <details className='small text-muted' onToggle={event => { if (event.currentTarget.open) refreshCopies() }}>
      <summary>local drafts · {status}</summary>
      <div className='d-flex flex-wrap align-items-center gap-2 py-1'>
        <button type='button' className='btn btn-sm btn-outline-secondary' onClick={saveCopy}>save a copy</button>
        <button type='button' className='btn btn-sm btn-outline-secondary' onClick={discardCurrent}>discard current</button>
        {copies.length > 0 && (
          <>
            <select aria-label='saved draft copies' value={selected} onChange={event => setSelected(event.target.value)}>
              <option value=''>choose a copy</option>
              {copies.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <button type='button' className='btn btn-sm btn-outline-secondary' disabled={!copies.includes(selected)} onClick={restoreCopy}>restore</button>
            <button type='button' className='btn btn-sm btn-outline-secondary' disabled={!copies.includes(selected)} onClick={deleteCopy}>delete copy</button>
          </>
        )}
      </div>
      <span role='status'>{message}</span>
    </details>
  )
}
