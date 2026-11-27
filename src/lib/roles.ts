import type { Role } from './types'

export const canEdit = (role: Role | null | undefined) => role === 'owner' || role === 'editor'
export const canManage = (role: Role | null | undefined) => role === 'owner'
export const roleLabel = (role: Role) => (role === 'owner' ? 'Owner' : role === 'editor' ? 'Can edit' : 'View only')
