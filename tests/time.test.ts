import { describe, expect, it } from 'vitest'
import { formatRelative, initials } from '../src/lib/time'

const now = new Date('2026-11-26T12:00:00')

describe('formatRelative', () => {
  it('describes recent times', () => {
    expect(formatRelative(new Date('2026-11-26T11:59:40'), now)).toBe('Just now')
    expect(formatRelative(new Date('2026-11-26T11:55:00'), now)).toBe('5 min ago')
    expect(formatRelative(new Date('2026-11-26T09:00:00'), now)).toBe('3 h ago')
  })
  it('handles yesterday and older dates', () => {
    expect(formatRelative(new Date('2026-11-25T20:00:00'), now)).toBe('Yesterday')
    expect(formatRelative(new Date('2026-03-04T10:00:00'), now)).toBe('Mar 4')
    expect(formatRelative(new Date('2025-03-04T10:00:00'), now)).toBe('Mar 4, 2025')
  })
})

describe('initials', () => {
  it('takes up to two initials', () => {
    expect(initials('ada lovelace byron')).toBe('AL')
    expect(initials('Keshav')).toBe('K')
    expect(initials('   ')).toBe('?')
  })
})
