import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import { formatRelative } from '../lib/time'
import type { VersionItem } from '../lib/types'
import { ConfirmDialog, useToast } from './ui'

export function VersionsPanel({
  documentId,
  versions,
  canWrite,
  onClose,
  onChanged,
}: {
  documentId: string
  versions: VersionItem[] | null
  canWrite: boolean
  onClose(): void
  onChanged(): void
}) {
  const toast = useToast()
  const [label, setLabel] = useState('')
  const [saving, setSaving] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [restoring, setRestoring] = useState<VersionItem | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api(`/documents/${documentId}/versions`, { method: 'POST', body: { label: label.trim() || undefined } })
      setLabel('')
      toast('Version saved')
      onChanged()
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not save a version.', 'error')
    } finally {
      setSaving(false)
    }
  }
  async function toggle(v: VersionItem) {
    if (openId === v.id) return setOpenId(null)
    setOpenId(v.id)
    setPreview(null)
    try {
      const res = await api<{ version: { text: string } }>(`/documents/${documentId}/versions/${v.id}`)
      setPreview(res.version.text)
    } catch {
      setPreview('Could not load a preview.')
    }
  }

  return (
    <aside className="panel" aria-label="Version history">
      <div className="panel-head">
        <h2>Version history</h2>
        <button className="btn btn-quiet btn-sm" onClick={onClose}>Close</button>
      </div>
      <div className="panel-body">
        {canWrite && (
          <form className="composer" onSubmit={save} style={{ margin: '12px 0 8px' }}>
            <input className="input" style={{ height: 32, fontSize: 13 }} placeholder="Name this version (optional)" aria-label="Version name" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} />
            <div className="composer-actions">
              <button className="btn btn-secondary btn-sm" disabled={saving}>Save version</button>
            </div>
          </form>
        )}
        {!versions && <div className="panel-empty">Loading…</div>}
        {versions && versions.length === 0 && <div className="panel-empty">No saved versions yet. Save one to keep a point you can return to.</div>}
        {versions?.map((v) => (
          <div key={v.id}>
            <button className="version" aria-expanded={openId === v.id} onClick={() => void toggle(v)}>
              <span className="version-name">{v.label ?? 'Saved version'}</span>
              <span className="version-meta">{v.authorName}, {formatRelative(v.createdAt)}</span>
            </button>
            {openId === v.id && (
              <div className="version-preview">
                <pre>{preview === null ? 'Loading preview…' : preview || '(empty document)'}</pre>
                {canWrite && <button className="btn btn-secondary btn-sm" onClick={() => setRestoring(v)}>Restore this version</button>}
              </div>
            )}
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={!!restoring}
        onOpenChange={(o) => !o && setRestoring(null)}
        title="Restore this version?"
        description="The document will go back to this version for everyone. Your current content is saved first as “Before restore”, so you can come back to it."
        confirmLabel="Restore"
        onConfirm={async () => {
          try {
            await api(`/documents/${documentId}/versions/${restoring!.id}/restore`, { method: 'POST' })
            toast('Version restored')
            setOpenId(null)
            onChanged()
          } catch (err) {
            toast(err instanceof ApiError ? err.message : 'Could not restore this version.', 'error')
          }
        }}
      />
    </aside>
  )
}
