import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withDOM } from '@lexical/headless/dom'
import { draftCopyKey, listDraftCopies, readDraft, saveEditorDraft, subscribeToDraft, writeDraft } from './local-drafts'

const field = 'reply-42-text'

test('reads legacy Markdown verbatim, including text that looks like broken JSON', () => withDOM(win => {
  const markdown = '  {"draft": **unfinished**\n'
  win.localStorage.setItem(field, markdown)
  assert.equal(readDraft(field), markdown)
  assert.equal(saveEditorDraft(field, markdown), true)
  assert.equal(win.localStorage.getItem(field), markdown)
  assert.equal(saveEditorDraft(field, ' \n '), true)
  assert.equal(readDraft(field), null)
}))

test('named copies are independent of the current field and of other editors', () => withDOM(win => {
  const other = 'reply-420-text'
  saveEditorDraft(field, 'working')
  writeDraft(draftCopyKey(field, 'first'), 'one')
  writeDraft(draftCopyKey(field, 'another:copy'), 'two')
  writeDraft(draftCopyKey(other, 'first'), 'another reply')
  win.localStorage.setItem('unrelated', '{broken')
  // Form removes the working key after a successful submission.
  win.localStorage.removeItem(field)
  assert.deepEqual(listDraftCopies(field), ['another:copy', 'first'])
  writeDraft(draftCopyKey(field, 'first'), null)
  assert.deepEqual(listDraftCopies(field), ['another:copy'])
  assert.equal(readDraft(draftCopyKey(field, 'another:copy')), 'two')
  assert.equal(readDraft(draftCopyKey(other, 'first')), 'another reply')
  assert.equal(win.localStorage.getItem('unrelated'), '{broken')
}))

test('SSR and denied storage access leave drafts unavailable', () => {
  assert.equal(readDraft(field), undefined)
  assert.equal(saveEditorDraft(field, 'text'), undefined)
  assert.equal(listDraftCopies(field), undefined)
  assert.doesNotThrow(subscribeToDraft(field, () => {}))
  withDOM(win => {
    Object.defineProperty(win, 'localStorage', { get () { throw new Error('blocked') } })
    assert.equal(readDraft(field), undefined)
    assert.equal(saveEditorDraft(field, ''), undefined)
    assert.equal(listDraftCopies(field), undefined)
  })
})

test('failed writes, reads, enumeration and removals are reported without throwing', () => withDOM(win => {
  function denied () { throw new Error('denied') }
  Object.defineProperty(win, 'localStorage', {
    value: { length: 1, key: denied, getItem: denied, setItem: denied, removeItem: denied }
  })
  assert.equal(readDraft(field), undefined)
  assert.equal(writeDraft(field, 'text'), undefined)
  assert.equal(writeDraft(field, null), undefined)
  assert.equal(listDraftCopies(field), undefined)
}))

test('subscribers can observe successful local writes and unsubscribe', () => withDOM(() => {
  const observed = []
  const stop = subscribeToDraft(field, () => observed.push(readDraft(field)))
  saveEditorDraft(field, 'one')
  saveEditorDraft('another-field', 'unrelated')
  saveEditorDraft(field, '')
  stop()
  saveEditorDraft(field, 'two')
  assert.deepEqual(observed, ['one', null])
}))
