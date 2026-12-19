import type { Analysis } from '../types/support'

const storageKey = 'ai-support-request-session-v1'
export const recentRequestLimit = 30

export type RequestSession = {
  recent: Analysis[]
  ratings: Record<string, boolean>
}

function isAnalysis(value: unknown): value is Analysis {
  if (!value || typeof value !== 'object') return false

  const analysis = value as Partial<Analysis>
  return typeof analysis.requestId === 'string' && typeof analysis.text === 'string'
    && (analysis.entities === undefined || (Array.isArray(analysis.entities)
      && analysis.entities.every((entity) => typeof entity === 'string')))
    && Array.isArray(analysis.recommendations) && analysis.recommendations.every((item) => (
      item && typeof item.articleId === 'string' && typeof item.title === 'string' && Number.isFinite(item.relevance)
    ))
}

export function readRequestSession(): RequestSession {
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as Partial<RequestSession> | null
    const recent = Array.isArray(data?.recent) ? data.recent.filter(isAnalysis).slice(0, recentRequestLimit) : []
    const ratings = Object.fromEntries(Object.entries(data?.ratings ?? {}).filter(([, value]) => typeof value === 'boolean'))
    return { recent, ratings }
  } catch {
    return { recent: [], ratings: {} }
  }
}

export function writeRequestSession(session: RequestSession) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(session))
  } catch {
    // Keep the in-memory session if storage is unavailable or full.
  }
}
