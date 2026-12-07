import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { createHeadlessEditor } from '@lexical/headless'
import { withDOM } from '@lexical/headless/dom'
import { $createParagraphNode, $createTextNode, $getRoot } from 'lexical'
import { readDraft, saveEditorDraft } from '../local-drafts'

// The rich Markdown converters pull in UI nodes. Clearing uses the same empty
// paragraph in both editors and must not call either converter.
mock.module(new URL('./utils/mdast.js', import.meta.url).href, {
  namedExports: {
    removeZeroWidthSpace: text => text.replaceAll('\u200b', ''),
    $lexicalToMarkdown: assert.fail,
    $markdownToLexical: assert.fail
  }
})
const { applyEditorDraft } = await import('./local-draft')

for (const namespace of ['sn-markdown', 'sn-rich']) {
  test(`discard clears storage, the ${namespace} editor and its form before a pending save`, () => withDOM(() => {
    const editor = createHeadlessEditor({ namespace })
    const key = 'reply-42-text'
    let value = 'previous draft'
    editor.update(() => {
      $getRoot().append($createParagraphNode().append($createTextNode(value)))
    }, { discrete: true })
    saveEditorDraft(key, value)
    assert.equal(applyEditorDraft(editor, key, '', next => { value = next }), true)
    assert.equal(value, '')
    assert.equal(readDraft(key), null)
    const committed = editor.getEditorState().read(() => $getRoot().getTextContent())
    assert.equal(committed, '')
    saveEditorDraft(key, committed)
    assert.equal(readDraft(key), null)
  }))
}

test('a failed removal preserves the editor and form', () => {
  const editor = createHeadlessEditor()
  editor.update(() => {
    $getRoot().append($createParagraphNode().append($createTextNode('keep me')))
  }, { discrete: true })
  assert.equal(applyEditorDraft(editor, 'reply-42-text', '', assert.fail), false)
  assert.equal(editor.getEditorState().read(() => $getRoot().getTextContent()), 'keep me')
})
