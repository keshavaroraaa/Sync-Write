import * as Menu from '@radix-ui/react-dropdown-menu'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import Placeholder from '@tiptap/extension-placeholder'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CommentsPanel, type PendingComment } from '../components/CommentsPanel'
import { ShareDialog } from '../components/ShareDialog'
import { Avatar, useToast } from '../components/ui'
import { VersionsPanel } from '../components/VersionsPanel'
import { BubbleToolbar } from '../editor/BubbleToolbar'
import { CommentMark } from '../editor/CommentMark'
import { useCollab, type Collab } from '../editor/useCollab'
import { usePresence } from '../editor/usePresence'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { canEdit } from '../lib/roles'
import { describeStatus } from '../lib/status'
import type { DocDetail, Thread, VersionItem } from '../lib/types'

type PanelName = 'comments' | 'versions' | null

export default function EditorPage() {
  const { id = '' } = useParams()
  const [doc, setDoc] = useState<DocDetail | null>(null)
  const [error, setError] = useState<{ status: number; message: string } | null>(null)

  const loadDoc = useCallback(async () => {
    try {
      setDoc((await api<{ document: DocDetail }>(`/documents/${id}`)).document)
    } catch (err) {
      if (err instanceof ApiError) setError({ status: err.status, message: err.message })
      else setError({ status: 0, message: 'Could not reach the server.' })
    }
  }, [id])
  useEffect(() => {
    setDoc(null)
    setError(null)
    void loadDoc()
  }, [loadDoc])

  if (error) {
    return (
      <div className="access-lost">
        <h1>{error.status === 404 ? 'Document not found' : 'Could not open this document'}</h1>
        <p>{error.status === 404 ? 'It may have been deleted, or you may not have access.' : error.message}</p>
        <Link className="btn btn-primary" to="/">Back to documents</Link>
      </div>
    )
  }
  if (!doc) {
    return (
      <div className="canvas">
        <div className="skeleton" aria-busy="true"><span style={{ width: '55%', height: 36 }} /><span /><span style={{ width: '80%' }} /></div>
      </div>
    )
  }
  return <EditorSession key={id} doc={doc} reloadDoc={loadDoc} />
}

function EditorSession({ doc, reloadDoc }: { doc: DocDetail; reloadDoc(): Promise<void> }) {
  const { user } = useAuth()
  const [panel, setPanel] = useState<PanelName>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [threads, setThreads] = useState<Thread[] | null>(null)
  const [versions, setVersions] = useState<VersionItem[] | null>(null)

  const refreshThreads = useCallback(async () => {
    try { setThreads((await api<{ threads: Thread[] }>(`/documents/${doc.id}/comments`)).threads) } catch { /* keep last */ }
  }, [doc.id])
  const refreshVersions = useCallback(async () => {
    try { setVersions((await api<{ versions: VersionItem[] }>(`/documents/${doc.id}/versions`)).versions) } catch { /* keep last */ }
  }, [doc.id])

  // Other collaborators changed comments/versions/title: refetch (the REST API re-checks permissions).
  const onSignal = useCallback((type: string) => {
    if (type === 'comments') void refreshThreads()
    if (type === 'versions') void refreshVersions()
    if (type === 'title') void reloadDoc()
  }, [refreshThreads, refreshVersions, reloadDoc])

  const { collab, state, readOnly, localReady, deniedReason } = useCollab(doc.id, onSignal)
  const signal = useCallback((type: 'comments' | 'versions' | 'title') => {
    collab?.provider.sendStateless(JSON.stringify({ type }))
  }, [collab])

  useEffect(() => { void refreshThreads() }, [refreshThreads])
  useEffect(() => { if (panel === 'versions') void refreshVersions() }, [panel, refreshVersions])

  const editable = canEdit(doc.role) && !readOnly
  const peers = usePresence(collab?.provider ?? null, user!.id)
  const status = describeStatus(state)
  const [typing, setTyping] = useState(false)
  const typingTimer = useRef<number>()
  const pulseTyping = useCallback(() => {
    setTyping(true)
    window.clearTimeout(typingTimer.current)
    typingTimer.current = window.setTimeout(() => setTyping(false), 1800)
  }, [])

  const [pending, setPending] = useState<PendingComment | null>(null)
  const [activeThread, setActiveThread] = useState<string | null>(null)
  const editorRef = useRef<Editor | null>(null)

  // Ready when the local copy is loaded and either the server has synced or we are clearly offline.
  const [waited, setWaited] = useState(false)
  useEffect(() => { const t = setTimeout(() => setWaited(true), 2500); return () => clearTimeout(t) }, [])
  const ready = localReady && (state.synced || waited || state.accessLost)

  // Resolved threads stop being highlighted (pure CSS; the mark stays in the document).
  const resolvedCss = useMemo(
    () => (threads ?? []).filter((t) => t.resolved).map((t) => `.comment-anchor[data-thread-id="${t.id}"]{background:none;cursor:text}`).join('\n'),
    [threads],
  )

  if (state.accessLost) {
    const expired = deniedReason === 'unauthorized'
    return (
      <div className="access-lost">
        <h1>{expired ? 'Your session expired' : 'You no longer have access'}</h1>
        <p>{expired ? 'Sign in again to keep editing. Changes you made are saved on this device.' : 'The owner removed your access to this document.'}</p>
        <Link className="btn btn-primary" to={expired ? '/login' : '/'}>{expired ? 'Sign in' : 'Back to documents'}</Link>
      </div>
    )
  }

  return (
    <div className={`editor-shell${panel ? ' panel-open' : ''}${typing ? ' typing' : ''}`}>
      <style>{resolvedCss}</style>
      <header className="topbar">
        <div className="topbar-group">
          <Link to="/" className="back" aria-label="Back to documents">‹ Documents</Link>
        </div>
        <div className="topbar-group">
          <span className="save-status" data-tone={status.tone} role="status" aria-live="polite">
            {!editable && state.ws === 'connected' ? 'View only' : status.label}
          </span>
          {peers.length > 0 && (
            <div className="presence" aria-label={`${peers.length} other ${peers.length === 1 ? 'person' : 'people'} here`}>
              {peers.slice(0, 4).map((p) => <Avatar key={p.key} name={p.name} color={p.color} title={p.name} />)}
              {peers.length > 4 && <span className="presence-more">+{peers.length - 4}</span>}
            </div>
          )}
          <button className="btn btn-quiet hide-mobile" aria-pressed={panel === 'comments'} onClick={() => setPanel(panel === 'comments' ? null : 'comments')}>
            Comments{threads && threads.filter((t) => !t.resolved).length ? ` ${threads.filter((t) => !t.resolved).length}` : ''}
          </button>
          <button className="btn btn-quiet hide-mobile" aria-pressed={panel === 'versions'} onClick={() => setPanel(panel === 'versions' ? null : 'versions')}>History</button>
          <Menu.Root>
            <Menu.Trigger asChild><button className="icon-btn only-mobile" aria-label="More">⋯</button></Menu.Trigger>
            <Menu.Portal>
              <Menu.Content className="menu" align="end" sideOffset={6}>
                <Menu.Item className="menu-item" onSelect={() => setPanel('comments')}>Comments</Menu.Item>
                <Menu.Item className="menu-item" onSelect={() => setPanel('versions')}>History</Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
          <button className="btn btn-secondary" onClick={() => setShareOpen(true)}>Share</button>
        </div>
      </header>

      <main className="canvas">
        <TitleField doc={doc} editable={canEdit(doc.role)} onSaved={() => { signal('title'); void reloadDoc() }} onEnter={() => editorRef.current?.commands.focus('start')} />
        {!editable && <div className="notice">You have view-only access. You can read and follow along, but not edit.</div>}
        {!ready || !collab ? (
          <div className="skeleton" aria-busy="true"><span style={{ width: '90%' }} /><span /><span style={{ width: '70%' }} /></div>
        ) : (
          <RichEditor
            collab={collab}
            user={{ name: user!.displayName, color: user!.color, userId: user!.id }}
            editable={editable}
            canComment={editable}
            activeThread={activeThread}
            editorRef={editorRef}
            onUpdate={pulseTyping}
            onComment={(range) => { setPending(range); setPanel('comments') }}
            onAnchorClick={(threadId) => { setActiveThread(threadId); setPanel((p) => p ?? 'comments') }}
          />
        )}
      </main>

      {panel === 'comments' && (
        <CommentsPanel
          documentId={doc.id}
          threads={threads}
          canWrite={editable}
          activeId={activeThread}
          pending={pending}
          onClose={() => { setPanel(null); setPending(null) }}
          onActivate={setActiveThread}
          onCancelPending={() => setPending(null)}
          onCreated={(thread, range) => {
            // Anchor the thread to the selected text with a mark. This is an ordinary document edit,
            // so it is synced to everyone and survives later edits around it.
            editorRef.current?.chain().setTextSelection({ from: range.from, to: range.to }).setMark('comment', { threadId: thread.id }).run()
            setPending(null)
            setActiveThread(thread.id)
            void refreshThreads()
            signal('comments')
          }}
          onChanged={() => { void refreshThreads(); signal('comments') }}
        />
      )}
      {panel === 'versions' && (
        <VersionsPanel
          documentId={doc.id}
          versions={versions}
          canWrite={editable}
          onClose={() => setPanel(null)}
          onChanged={() => { void refreshVersions(); signal('versions') }}
        />
      )}
      <ShareDialog documentId={doc.id} title={doc.title} isOwner={doc.role === 'owner'} selfId={user!.id} open={shareOpen} onOpenChange={setShareOpen} />
    </div>
  )
}

function TitleField({ doc, editable, onSaved, onEnter }: { doc: DocDetail; editable: boolean; onSaved(): void; onEnter(): void }) {
  const toast = useToast()
  const [value, setValue] = useState(doc.title)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => setValue(doc.title), [doc.title])
  useEffect(() => {
    const el = ref.current
    if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px` }
  }, [value])

  async function commit() {
    const next = value.trim()
    if (!next) return setValue(doc.title)
    if (next === doc.title) return
    try {
      await api(`/documents/${doc.id}`, { method: 'PATCH', body: { title: next } })
      onSaved()
    } catch (err) {
      setValue(doc.title)
      toast(err instanceof ApiError ? err.message : 'Could not rename the document.', 'error')
    }
  }
  return (
    <textarea
      ref={ref}
      className="doc-title-input"
      rows={1}
      value={value}
      readOnly={!editable}
      placeholder="Untitled"
      aria-label="Document title"
      maxLength={200}
      onChange={(e) => setValue(e.target.value.replace(/\n/g, ''))}
      onBlur={() => void commit()}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void commit(); onEnter() } }}
    />
  )
}

function RichEditor({
  collab, user, editable, canComment, activeThread, editorRef, onUpdate, onComment, onAnchorClick,
}: {
  collab: Collab
  user: { name: string; color: string; userId: string }
  editable: boolean
  canComment: boolean
  activeThread: string | null
  editorRef: React.MutableRefObject<Editor | null>
  onUpdate(): void
  onComment(range: PendingComment): void
  onAnchorClick(threadId: string): void
}) {
  const anchorClick = useRef(onAnchorClick)
  anchorClick.current = onAnchorClick
  // Fade the top bar only while THIS user is typing (not when remote edits or the initial sync arrive).
  const keyPulse = useRef(onUpdate)
  keyPulse.current = onUpdate

  const editor = useEditor({
    editable,
    extensions: [
      StarterKit.configure({ history: false }), // undo/redo come from Yjs, so each user undoes only their own edits
      Placeholder.configure({ placeholder: 'Start writing…' }),
      CommentMark,
      Collaboration.configure({ document: collab.ydoc }),
      CollaborationCursor.configure({
        provider: collab.provider,
        user,
        render: (u: { name: string; color: string }) => {
          const caret = document.createElement('span')
          caret.className = 'collab-caret'
          caret.style.setProperty('--caret-color', u.color)
          const label = document.createElement('span')
          label.className = 'collab-caret-label'
          label.textContent = u.name
          caret.appendChild(label)
          return caret
        },
      }),
    ],
    editorProps: {
      attributes: { 'aria-label': 'Document body', 'aria-multiline': 'true', role: 'textbox' },
      handleKeyDown: () => {
        keyPulse.current()
        return false
      },
      handleClick: (view, pos) => {
        const mark = view.state.doc.resolve(pos).marks().find((m) => m.type.name === 'comment')
        if (mark?.attrs.threadId) anchorClick.current(mark.attrs.threadId)
        return false
      },
    },
  }, [collab])

  useEffect(() => { editorRef.current = editor }, [editor, editorRef])
  useEffect(() => { editor?.setEditable(editable) }, [editor, editable])
  useEffect(() => {
    document.querySelectorAll('.comment-anchor.active').forEach((el) => el.classList.remove('active'))
    if (activeThread) document.querySelectorAll(`.comment-anchor[data-thread-id="${activeThread}"]`).forEach((el) => el.classList.add('active'))
  }, [activeThread, editor?.state])

  if (!editor) return null
  // Tiptap's BubbleMenu moves its element out of React's tree (into a popper). It must therefore be
  // the LAST child of a wrapper that nothing else gets inserted around, otherwise React can try to
  // insert a node "before" an element that is no longer there and crash the page.
  return (
    <div className="editor-wrap">
      <EditorContent editor={editor} />
      <BubbleToolbar
        editor={editor}
        canComment={canComment}
        onComment={() => {
          const { from, to } = editor.state.selection
          if (from === to) return
          onComment({ from, to, quote: editor.state.doc.textBetween(from, to, ' ') })
        }}
      />
    </div>
  )
}
