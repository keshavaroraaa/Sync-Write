import { Mark, mergeAttributes } from '@tiptap/core'

/**
 * A mark that anchors a comment thread to a range of text.
 * It lives inside the Yjs document, so the anchor moves correctly as people
 * type before, inside or after it, with no position bookkeeping on our side.
 * The discussion itself is stored in Postgres, keyed by `threadId`.
 */
export const CommentMark = Mark.create({
  name: 'comment',
  inclusive: false,
  excludes: '', // allow overlapping comments on the same text
  addAttributes() {
    return {
      threadId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-thread-id'),
        renderHTML: (attrs) => (attrs.threadId ? { 'data-thread-id': attrs.threadId } : {}),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'span[data-thread-id]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ class: 'comment-anchor' }, HTMLAttributes), 0]
  },
})
