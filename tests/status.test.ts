import { describe, expect, it } from 'vitest'
import { describeStatus, type SyncState } from '../src/lib/status'

const base: SyncState = { online: true, ws: 'connected', synced: true, unsynced: 0, accessLost: false }

describe('describeStatus', () => {
  it('shows Saved when connected, synced and nothing is pending', () => {
    expect(describeStatus(base)).toEqual({ label: 'Saved', tone: 'normal' })
  })
  it('shows Saving while changes are unsynced or the first sync is running', () => {
    expect(describeStatus({ ...base, unsynced: 2 }).label).toBe('Saving…')
    expect(describeStatus({ ...base, synced: false }).label).toBe('Saving…')
  })
  it('shows Connecting while the socket is opening', () => {
    expect(describeStatus({ ...base, ws: 'connecting' }).label).toBe('Connecting…')
  })
  it('reports offline, and says changes are kept on the device', () => {
    expect(describeStatus({ ...base, ws: 'disconnected' })).toEqual({ label: 'Offline, saved on this device', tone: 'warn' })
    expect(describeStatus({ ...base, online: false, unsynced: 3 }).label).toBe('Offline, changes saved on this device')
  })
  it('access loss wins over everything else', () => {
    expect(describeStatus({ ...base, ws: 'disconnected', accessLost: true })).toEqual({ label: 'Access removed', tone: 'error' })
  })
})
