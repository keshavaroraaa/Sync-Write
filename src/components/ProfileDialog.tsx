import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { ApiError } from '../lib/api'
import { Avatar, Modal, useToast } from './ui'

const COLORS = ['#5b7fb5', '#6a9a8b', '#b0794f', '#8a6fa8', '#a8607a', '#6f8f4e', '#4f8f9a', '#a38b3f']

export function ProfileDialog({ open, onOpenChange }: { open: boolean; onOpenChange(o: boolean): void }) {
  const { user, updateProfile } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(user?.displayName ?? '')
  const [color, setColor] = useState(user?.color ?? COLORS[0])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!user) return null

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Profile" description="Your name and cursor color are what collaborators see.">
      <form
        className="dialog-body"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError(null)
          try {
            await updateProfile({ displayName: name.trim(), color })
            toast('Profile saved')
            onOpenChange(false)
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Could not save your profile.')
          } finally {
            setBusy(false)
          }
        }}
      >
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="field">
          <label htmlFor="profile-name">Name</label>
          <input id="profile-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
        </div>
        <div className="field">
          <label htmlFor="profile-email">Email</label>
          <input id="profile-email" className="input" value={user.email} readOnly />
        </div>
        <div className="field">
          <span className="label" id="color-label">Cursor color</span>
          <div role="radiogroup" aria-labelledby="color-label" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className="avatar-button"
                style={{ boxShadow: color === c ? `0 0 0 2px var(--surface), 0 0 0 4px ${c}` : 'none' }}
              >
                <Avatar name={name || user.displayName} color={c} />
              </button>
            ))}
          </div>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={() => onOpenChange(false)}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !name.trim()}>Save</button>
        </div>
      </form>
    </Modal>
  )
}
