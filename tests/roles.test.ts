import { describe, expect, it } from 'vitest'
import { canEdit, canManage, roleLabel } from '../src/lib/roles'

describe('roles', () => {
  it('only owners and editors can edit; only owners can manage', () => {
    expect(canEdit('owner')).toBe(true)
    expect(canEdit('editor')).toBe(true)
    expect(canEdit('viewer')).toBe(false)
    expect(canEdit(null)).toBe(false)
    expect(canManage('owner')).toBe(true)
    expect(canManage('editor')).toBe(false)
  })
  it('labels roles for people', () => {
    expect(roleLabel('viewer')).toBe('View only')
    expect(roleLabel('editor')).toBe('Can edit')
  })
})
