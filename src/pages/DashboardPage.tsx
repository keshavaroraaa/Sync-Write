import * as Menu from '@radix-ui/react-dropdown-menu'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ConfirmDialog, Avatar, Modal, Spinner, useToast } from '../components/ui'
import { ProfileDialog } from '../components/ProfileDialog'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { roleLabel } from '../lib/roles'
import { formatRelative } from '../lib/time'
import type { DocSummary } from '../lib/types'

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [docs, setDocs] = useState<DocSummary[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState<DocSummary | null>(null)
  const [deleting, setDeleting] = useState<DocSummary | null>(null)
  const [leaving, setLeaving] = useState<DocSummary | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    try {
      setLoadError(null)
      setDocs((await api<{ documents: DocSummary[] }>('/documents')).documents)
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load your documents.')
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (docs ?? []).filter((d) => !q || d.title.toLowerCase().includes(q))
  }, [docs, query])

  async function createDoc() {
    setCreating(true)
    try {
      const { document } = await api<{ document: DocSummary }>('/documents', { method: 'POST', body: {} })
      navigate(`/d/${document.id}`)
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not create the document.', 'error')
      setCreating(false)
    }
  }

  return (
    <>
      <header className="topbar">
        <span className="wordmark">Syncwrite</span>
        <Menu.Root>
          <Menu.Trigger asChild>
            <button className="avatar-button" aria-label="Account menu">
              <Avatar name={user!.displayName} color={user!.color} />
            </button>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className="menu" align="end" sideOffset={8}>
              <div className="menu-label">{user!.email}</div>
              <Menu.Item className="menu-item" onSelect={() => setProfileOpen(true)}>Profile</Menu.Item>
              <div className="menu-separator" />
              <Menu.Item className="menu-item" onSelect={() => void logout()}>Sign out</Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </header>

      <main className="page">
        <div className="page-head">
          <h1>Documents</h1>
          <button className="btn btn-primary" onClick={createDoc} disabled={creating}>New document</button>
        </div>

        {docs && docs.length > 5 && (
          <div className="search">
            <input className="input" type="search" placeholder="Search documents" aria-label="Search documents" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        )}

        {loadError && (
          <div className="form-error" role="alert" style={{ marginTop: 24 }}>
            {loadError}{' '}
            <button className="link-button" onClick={() => void load()}>Try again</button>
          </div>
        )}
        {!docs && !loadError && (
          <div className="center-fill"><Spinner /></div>
        )}
        {docs && docs.length === 0 && (
          <div className="empty">
            <h2>No documents yet</h2>
            <p>Create a document, then invite people to write in it with you.</p>
            <button className="btn btn-primary" onClick={createDoc} disabled={creating}>New document</button>
          </div>
        )}
        {docs && docs.length > 0 && shown.length === 0 && <div className="panel-empty">Nothing matches “{query}”.</div>}

        {shown.length > 0 && (
          <ul className="doc-list">
            {shown.map((d) => (
              <li key={d.id} className="doc-row">
                <Link to={`/d/${d.id}`} className="doc-link">
                  <span className="doc-title">{d.title}</span>
                  <span className="doc-sub doc-sub-mobile">
                    {d.role === 'owner' ? '' : `${d.ownerName}, `}{formatRelative(d.updatedAt)}
                  </span>
                  {d.role !== 'owner' && <span className="doc-sub hide-mobile">Shared by {d.ownerName}</span>}
                </Link>
                <span className="doc-role">{d.role === 'owner' ? (d.memberCount > 1 ? `${d.memberCount} people` : '') : roleLabel(d.role)}</span>
                <span className="doc-time">{formatRelative(d.updatedAt)}</span>
                <Menu.Root>
                  <Menu.Trigger asChild>
                    <button className="icon-btn" aria-label={`Actions for ${d.title}`}>⋯</button>
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Content className="menu" align="end" sideOffset={4}>
                      <Menu.Item className="menu-item" onSelect={() => navigate(`/d/${d.id}`)}>Open</Menu.Item>
                      {d.role !== 'viewer' && (
                        <Menu.Item className="menu-item" onSelect={() => setRenaming(d)}>Rename</Menu.Item>
                      )}
                      <div className="menu-separator" />
                      {d.role === 'owner' ? (
                        <Menu.Item className="menu-item danger" onSelect={() => setDeleting(d)}>Delete</Menu.Item>
                      ) : (
                        <Menu.Item className="menu-item danger" onSelect={() => setLeaving(d)}>Leave</Menu.Item>
                      )}
                    </Menu.Content>
                  </Menu.Portal>
                </Menu.Root>
              </li>
            ))}
          </ul>
        )}
      </main>

      {renaming && (
        <RenameDialog
          doc={renaming}
          onClose={() => setRenaming(null)}
          onSaved={(title) => {
            setDocs((x) => x && x.map((d) => (d.id === renaming.id ? { ...d, title } : d)))
            setRenaming(null)
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this document?"
        description={`“${deleting?.title ?? ''}” and its comments and history will be deleted for everyone. This cannot be undone.`}
        confirmLabel="Delete document"
        danger
        onConfirm={async () => {
          try {
            await api(`/documents/${deleting!.id}`, { method: 'DELETE' })
            setDocs((x) => x && x.filter((d) => d.id !== deleting!.id))
            toast('Document deleted')
          } catch (err) {
            toast(err instanceof ApiError ? err.message : 'Could not delete the document.', 'error')
          }
        }}
      />
      <ConfirmDialog
        open={!!leaving}
        onOpenChange={(o) => !o && setLeaving(null)}
        title="Leave this document?"
        description={`You will lose access to “${leaving?.title ?? ''}” until the owner invites you again.`}
        confirmLabel="Leave"
        danger
        onConfirm={async () => {
          try {
            await api(`/documents/${leaving!.id}/members/${user!.id}`, { method: 'DELETE' })
            setDocs((x) => x && x.filter((d) => d.id !== leaving!.id))
          } catch (err) {
            toast(err instanceof ApiError ? err.message : 'Could not leave the document.', 'error')
          }
        }}
      />
      {profileOpen && <ProfileDialog open onOpenChange={setProfileOpen} />}
    </>
  )
}

function RenameDialog({ doc, onClose, onSaved }: { doc: DocSummary; onClose(): void; onSaved(title: string): void }) {
  const toast = useToast()
  const [title, setTitle] = useState(doc.title)
  const [busy, setBusy] = useState(false)
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title="Rename document">
      <form
        className="dialog-body"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          try {
            await api(`/documents/${doc.id}`, { method: 'PATCH', body: { title: title.trim() } })
            onSaved(title.trim())
          } catch (err) {
            toast(err instanceof ApiError ? err.message : 'Could not rename the document.', 'error')
            setBusy(false)
          }
        }}
      >
        <div className="field">
          <label htmlFor="rename">Title</label>
          <input id="rename" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus onFocus={(e) => e.currentTarget.select()} />
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !title.trim()}>Save</button>
        </div>
      </form>
    </Modal>
  )
}
