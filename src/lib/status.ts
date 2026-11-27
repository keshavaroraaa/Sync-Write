export type WsStatus = 'connecting' | 'connected' | 'disconnected'

export interface SyncState {
  online: boolean
  ws: WsStatus
  synced: boolean
  unsynced: number
  accessLost: boolean
}

export interface StatusView {
  label: string
  tone: 'normal' | 'warn' | 'error'
}

/** One place that decides what the little status text in the top bar says. */
export function describeStatus(s: SyncState): StatusView {
  if (s.accessLost) return { label: 'Access removed', tone: 'error' }
  if (!s.online || s.ws === 'disconnected') {
    return {
      label: s.unsynced > 0 ? 'Offline, changes saved on this device' : 'Offline, saved on this device',
      tone: 'warn',
    }
  }
  if (s.ws === 'connecting') return { label: 'Connecting…', tone: 'normal' }
  if (!s.synced || s.unsynced > 0) return { label: 'Saving…', tone: 'normal' }
  return { label: 'Saved', tone: 'normal' }
}
