import { BubbleMenu, type Editor } from '@tiptap/react'

export function BubbleToolbar({ editor, canComment, onComment }: { editor: Editor; canComment: boolean; onComment(): void }) {
  const btn = (label: string, aria: string, active: boolean, run: () => void) => (
    <button type="button" aria-label={aria} aria-pressed={active} onMouseDown={(e) => e.preventDefault()} onClick={run}>
      {label}
    </button>
  )
  return (
    <BubbleMenu editor={editor} tippyOptions={{ duration: 120, placement: 'top', maxWidth: 'none' }} shouldShow={({ editor: e, state }) => e.isEditable && !state.selection.empty}>
      <div className="bubble" role="toolbar" aria-label="Formatting">
        {btn('Bold', 'Bold', editor.isActive('bold'), () => editor.chain().focus().toggleBold().run())}
        {btn('Italic', 'Italic', editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run())}
        <span className="sep" />
        {btn('H1', 'Heading 1', editor.isActive('heading', { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run())}
        {btn('H2', 'Heading 2', editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        {btn('List', 'Bulleted list', editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run())}
        {btn('Numbered', 'Numbered list', editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run())}
        {btn('Quote', 'Quote', editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run())}
        {canComment && (
          <>
            <span className="sep" />
            {btn('Comment', 'Add comment', false, onComment)}
          </>
        )}
      </div>
    </BubbleMenu>
  )
}
