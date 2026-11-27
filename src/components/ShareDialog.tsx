import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { roleLabel } from '../lib/roles'
import type { Member, Role } from '../lib/types'
import { Avatar, Modal, useToast } from './ui'

export function ShareDialog({
  documentId,
  title,
  isOwner,
  selfId,
  open,
  onOpenChange,
}: {
  documentId: string
  title: string
  isOwner: boolean
  selfId: string
  open: boolean
  onOpenChange(o: boolean): void
}) {
  const toast = useToast()
  const [members, setMembers] = useState<Member[] | null>(null)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'editor' | 'viewer'>('editor')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setMembers((await api<{ members: Member[] }>(`/documents/${documentId}/members`)).members)
    } catch {
      setError('Could not load the people with access.')
    }
  }, [documentId])
  useEffect(() => {
    if (open) void load()
  }, [open, load])

  async function invite(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await api(`/documents/${documentId}/members`, { method: 'POST', body: { email: email.trim(), role } })
      setEmail('')
      await load()
      toast('Invitation sent. They now have access.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not invite that person.')
    } finally {
      setBusy(false)
    }
  }
  async function changeRole(m: Member, next: 'editor' | 'viewer') {
    try {
      await api(`/documents/${documentId}/members/${m.userId}`, { method: 'PATCH', body: { role: next } })
      setMembers((x) => x && x.map((y) => (y.userId === m.userId ? { ...y, role: next } : y)))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not change the role.', 'error')
    }
  }
  async function remove(m: Member) {
    try {
      await api(`/documents/${documentId}/members/${m.userId}`, { method: 'DELETE' })
      setMembers((x) => x && x.filter((y) => y.userId !== m.userId))
      toast(`${m.displayName} no longer has access`)
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not remove that person.', 'error')
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={`Share “${title}”`} description={isOwner ? 'People need a Syncwrite account to be invited.' : 'People who can open this document.'}>
      <div className="dialog-body">
        {isOwner && (
          <form onSubmit={invite} style={{ display: 'grid', gap: 8 }}>
            <div className="invite-row">
              <input className="input" type="email" placeholder="Email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <select className="select" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')} style={{ width: 120 }}>
                <option value="editor">Can edit</option>
                <option value="viewer">View only</option>
              </select>
              <button className="btn btn-primary" style={{ height: 40 }} disabled={busy || !email.trim()}>Invite</button>
            </div>
            {error && <div className="field-error" role="alert">{error}</div>}
          </form>
        )}
        {!isOwner && error && <div className="field-error" role="alert">{error}</div>}

        <div>
          <div className="label" style={{ marginBottom: 4 }}>People with access</div>
          {!members && <div className="panel-empty">Loading…</div>}
          {members?.map((m) => (
            <div className="member" key={m.userId}>
              <Avatar name={m.displayName} color={m.color} />
              <div style={{ minWidth: 0 }}>
                <div className="member-name">{m.displayName}{m.userId === selfId ? ' (you)' : ''}</div>
                <div className="member-email">{m.email}</div>
              </div>
              {isOwner && m.role !== 'owner' ? (
                <>
                  <select className="select select-sm" aria-label={`Role for ${m.displayName}`} value={m.role} onChange={(e) => void changeRole(m, e.target.value as 'editor' | 'viewer')}>
                    <option value="editor">Can edit</option>
                    <option value="viewer">View only</option>
                  </select>
                  <button className="btn btn-quiet btn-sm" onClick={() => void remove(m)}>Remove</button>
                </>
              ) : (
                <>
                  <span className="member-role">{roleLabel(m.role as Role)}</span>
                  <span />
                </>
              )}
            </div>
          ))}
        </div>
        <div className="dialog-actions" style={{ marginTop: 0 }}>
          <button className="btn btn-secondary" onClick={() => onOpenChange(false)}>Done</button>
        </div>
      </div>
    </Modal>
  )
}
