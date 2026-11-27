import type { HocuspocusProvider } from '@hocuspocus/provider'
import { useEffect, useState } from 'react'

export interface Peer {
  key: string
  name: string
  color: string
}

/** Everyone else currently in the document, derived from Yjs awareness (ephemeral, never stored). */
export function usePresence(provider: HocuspocusProvider | null, selfUserId: string): Peer[] {
  const [peers, setPeers] = useState<Peer[]>([])
  useEffect(() => {
    const awareness = provider?.awareness
    if (!awareness) return
    const update = () => {
      const seen = new Map<string, Peer>()
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === awareness.clientID) return
        const u = state.user as { name?: string; color?: string; userId?: string } | undefined
        if (!u?.name) return
        // Never list yourself, including a stale ghost of your own previous tab/session.
        if (u.userId === selfUserId) return
        const key = u.userId ?? String(clientId) // one avatar per person even with several tabs
        seen.set(key, { key, name: u.name, color: u.color ?? '#6b7a90' })
      })
      setPeers([...seen.values()])
    }
    awareness.on('change', update)
    update()
    return () => awareness.off('change', update)
  }, [provider, selfUserId])
  return peers
}
