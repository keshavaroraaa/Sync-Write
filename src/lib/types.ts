export type Role = 'owner' | 'editor' | 'viewer'

export interface User {
  id: string
  email: string
  displayName: string
  color: string
}
export interface DocSummary {
  id: string
  title: string
  role: Role
  ownerName: string
  memberCount: number
  createdAt: string
  updatedAt: string
}
export interface DocDetail {
  id: string
  title: string
  role: Role
  ownerName: string
  updatedAt: string
}
export interface Member {
  userId: string
  role: Role
  displayName: string
  email: string
  color: string
}
export interface CommentItem {
  id: string
  body: string
  createdAt: string
  authorId: string | null
  authorName: string
  authorColor: string
}
export interface Thread {
  id: string
  quote: string
  resolved: boolean
  createdAt: string
  comments: CommentItem[]
}
export interface VersionItem {
  id: string
  label: string | null
  createdAt: string
  authorName: string
}
