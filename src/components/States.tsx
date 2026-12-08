import type { ReactNode } from 'react'
import { Refresh, SearchIcon } from './Icons'

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="loading-row">
      <span className="spinner" aria-hidden />
      {label}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
  glyph,
}: {
  title: string
  description: string
  action?: ReactNode
  glyph?: ReactNode
}) {
  return (
    <div className="state">
      <div className="state__glyph">{glyph ?? <SearchIcon />}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
  title = 'Something went wrong',
}: {
  message: string
  onRetry?: () => void
  title?: string
}) {
  return (
    <div className="state">
      <div className="state__glyph">
        <Refresh />
      </div>
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn--outline btn--sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
