import { HocuspocusProvider } from '@hocuspocus/provider'
import { useEffect, useState } from 'react'
import { IndexeddbPersistence } from 'y-indexeddb'
import * as Y from 'yjs'
import { ensureFreshToken } from '../lib/api'
import type { SyncState, WsStatus } from '../lib/status'

export interface Collab {
  ydoc: Y.Doc
  provider: HocuspocusProvider
}

export interface CollabView {
  collab: Collab | null
  state: SyncState
  /** True once the server has told us this connection is read-only. */
  readOnly: boolean
  /** The local copy (IndexedDB) has been loaded into the document. */
  localReady: boolean
  deniedReason: string | null
}

const wsUrl = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/collab`

/**
 * One Yjs document, two providers:
 *  - IndexedDB: every change is saved on this device immediately (offline persistence).
 *  - Hocuspocus: syncs with the server and other people over a WebSocket, reconnecting automatically.
 * Because both are just Yjs updates, they merge cleanly in any order.
 */
export function useCollab(documentId: string, onSignal?: (type: string) => void): CollabView {
  const [collab, setCollab] = useState<Collab | null>(null)
  const [ws, setWs] = useState<WsStatus>('connecting')
  const [synced, setSynced] = useState(false)
  const [unsynced, setUnsynced] = useState(0)
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [readOnly, setReadOnly] = useState(false)
  const [localReady, setLocalReady] = useState(false)
  const [deniedReason, setDeniedReason] = useState<string | null>(null)

  useEffect(() => {
    const ydoc = new Y.Doc()
    const idb = new IndexeddbPersistence(`syncwrite-doc-${documentId}`, ydoc)
    idb.whenSynced.then(() => setLocalReady(true))

    const provider = new HocuspocusProvider({
      url: wsUrl(),
      name: documentId,
      document: ydoc,
      // A function, so every reconnect uses a fresh (auto-refreshed) access token.
      token: () => ensureFreshToken(),
    })
    provider.on('status', ({ status }: { status: WsStatus }) => setWs(status))
    provider.on('synced', ({ state }: { state: boolean }) => setSynced(state))
    provider.on('unsyncedChanges', () => setUnsynced(provider.unsyncedChanges))
    provider.on('authenticated', () => {
      // The server decides: viewers are authorized as 'readonly'. (Read it off the provider;
      // the event itself carries no payload in this version.)
      setDeniedReason(null)
      setReadOnly(provider.authorizedScope === 'readonly')
    })
    provider.on('authenticationFailed', ({ reason }: { reason: string }) => setDeniedReason(reason || 'permission-denied'))
    provider.on('stateless', ({ payload }: { payload: string }) => {
      try {
        onSignal?.(JSON.parse(payload).type)
      } catch {
        /* ignore */
      }
    })

    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)

    setCollab({ ydoc, provider })
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
      provider.destroy()
      idb.destroy()
      ydoc.destroy()
      setCollab(null)
      setSynced(false)
      setLocalReady(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId])

  return {
    collab,
    state: { online, ws, synced, unsynced, accessLost: deniedReason !== null },
    readOnly,
    localReady,
    deniedReason,
  }
}
