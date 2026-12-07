import { saveEditorDraft } from '@/lib/local-drafts'
import { isMarkdownMode } from './commands/utils'
import { $setText } from './utils'
import { $markdownToLexical } from './utils/mdast'

export function loadEditorDraft (editor, markdown, options) {
  editor.update(() => {
    if (!markdown || isMarkdownMode(editor)) $setText(markdown)
    else $markdownToLexical(markdown)
  }, options)
}

export function applyEditorDraft (editor, key, markdown, setFieldValue) {
  if (!saveEditorDraft(key, markdown)) return false
  // A pending rich-text save reads the committed editor state when it fires.
  loadEditorDraft(editor, markdown, { discrete: true })
  setFieldValue(markdown)
  return true
}
