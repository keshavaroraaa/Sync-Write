import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import { formatRelative } from '../lib/time'
import type { Thread } from '../lib/types'
import { Avatar, useToast } from './ui'

export interface PendingComment {
  quote: string
  from: number
  to: number
}

export function CommentsPanel({
  documentId,
  threads,
  canWrite,
  activeId,
  pending,
  onClose,
  onActivate,
  onCreated,
  onCancelPending,
  onChanged,
}: {
  documentId: string
  threads: Thread[] | null
  canWrite: boolean
  activeId: string | null
  pending: PendingComment | null
  onClose(): void
  onActivate(id: string | null): void
  onCreated(thread: Thread, range: PendingComment): void
  onCancelPending(): void
  onChanged(): void
}) {
  const [tab, setTab] = useState<'open' | 'resolved'>('open')
  const open = (threads ?? []).filter((t) => !t.resolved)
  const resolved = (threads ?? []).filter((t) => t.resolved)
  const list = tab === 'open' ? open : resolved

  return (
    <aside className="panel" aria-label="Comments">
      <div className="panel-head">
        <h2>Comments</h2>
        <button className="btn btn-quiet btn-sm" onClick={onClose}>Close</button>
      </div>
      <div className="tabs" role="tablist">
        <button role="tab" className="tab" aria-selected={tab === 'open'} onClick={() => setTab('open')}>Open{open.length ? ` ${open.length}` : ''}</button>
        <button role="tab" className="tab" aria-selected={tab === 'resolved'} onClick={() => setTab('resolved')}>Resolved{resolved.length ? ` ${resolved.length}` : ''}</button>
      </div>
      <div className="panel-body">
        {pending && (
          <NewThread documentId={documentId} pending={pending} onCancel={onCancelPending} onCreated={(t) => { setTab('open'); onCreated(t, pending) }} />
        )}
        {!threads && <div className="panel-empty">Loading…</div>}
        {threads && list.length === 0 && !pending && (
          <div className="panel-empty">
            {tab === 'open'
              ? canWrite ? 'No open comments. Select some text and choose Comment.' : 'No open comments.'
              : 'Nothing resolved yet.'}
          </div>
        )}
        {list.map((t) => (
          <ThreadView key={t.id} thread={t} canWrite={canWrite} active={t.id === activeId} onActivate={() => onActivate(t.id)} documentId={documentId} onChanged={onChanged} />
        ))}
      </div>
    </aside>
  )
}

function NewThread({ documentId, pending, onCancel, onCreated }: { documentId: string; pending: PendingComment; onCancel(): void; onCreated(t: Thread): void }) {
  const toast = useToast()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="thread"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          const { thread } = await api<{ thread: Thread }>(`/documents/${documentId}/comments`, {
            method: 'POST',
            body: { body: body.trim(), quote: pending.quote.slice(0, 500) },
          })
          onCreated(thread)
        } catch (err) {
          toast(err instanceof ApiError ? err.message : 'Could not add the comment.', 'error')
          setBusy(false)
        }
      }}
    >
      <div className="thread-quote">{pending.quote}</div>
      <div className="composer">
        <textarea className="textarea" placeholder="Add a comment" aria-label="Comment" value={body} onChange={(e) => setBody(e.target.value)} autoFocus maxLength={4000} />
        <div className="composer-actions">
          <button type="button" className="btn btn-quiet btn-sm" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary btn-sm" disabled={busy || !body.trim()}>Comment</button>
        </div>
      </div>
    </form>
  )
}

function ThreadView({ thread, canWrite, active, onActivate, documentId, onChanged }: { thread: Thread; canWrite: boolean; active: boolean; onActivate(): void; documentId: string; onChanged(): void }) {
  const toast = useToast()
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(`/documents/${documentId}/comments/${thread.id}/replies`, { method: 'POST', body: { body: reply.trim() } })
      setReply('')
      onChanged()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not send the reply.', 'error')
    } finally {
      setBusy(false)
    }
  }
  async function toggle() {
    try {
      await api(`/documents/${documentId}/comments/${thread.id}`, { method: 'PATCH', body: { resolved: !thread.resolved } })
      onChanged()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not update the thread.', 'error')
    }
  }

  return (
    <section className={`thread${active ? ' active' : ''}`} onClick={onActivate} aria-label="Comment thread">
      {thread.quote && <div className="thread-quote">{thread.quote}</div>}
      {thread.comments.map((c) => (
        <div className="comment" key={c.id}>
          <Avatar small name={c.authorName} color={c.authorColor} />
          <div className="comment-head">
            <span className="comment-author">{c.authorName}</span>
            <span className="comment-time">{formatRelative(c.createdAt)}</span>
          </div>
          <div className="comment-body">{c.body}</div>
        </div>
      ))}
      {canWrite && !thread.resolved && (
        <form className="composer" onSubmit={send} style={{ marginLeft: 30 }}>
          <textarea className="textarea" placeholder="Reply" aria-label="Reply" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={4000} style={{ minHeight: 40 }} />
          {reply.trim() && (
            <div className="composer-actions">
              <button className="btn btn-primary btn-sm" disabled={busy}>Reply</button>
            </div>
          )}
        </form>
      )}
      {canWrite && (
        <div className="thread-actions">
          <button className="btn btn-quiet btn-sm" onClick={(e) => { e.stopPropagation(); void toggle() }}>
            {thread.resolved ? 'Reopen' : 'Resolve'}
          </button>
        </div>
      )}
    </section>
  )
}
