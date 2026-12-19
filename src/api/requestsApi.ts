import { ApiError, apiRequest } from '../lib/apiClient'
import { normalizeSearchText } from '../lib/searchText'
import type { Analysis } from '../types/support'

type AnalysisResponse = Omit<Analysis, 'requestId' | 'text'> & {
  id?: string
  requestId?: string
  text?: string
  classification?: {
    category?: string | null
    confidence?: number | null
    entities?: Record<string, string | string[]>
  } | null
  meta?: { degraded?: boolean }
}

function toAnalysis(response: AnalysisResponse, submittedText?: string): Analysis {
  const requestId = response?.requestId || response?.id
  if (typeof requestId !== 'string' || !Array.isArray(response.recommendations)
    || response.recommendations.some((item) => !item || typeof item.articleId !== 'string'
      || typeof item.title !== 'string' || !Number.isFinite(item.relevance))) {
    throw new ApiError('Сервер вернул результат анализа в неожиданном формате.', 200)
  }
  const { classification, meta } = response
  const entities = classification?.entities
    ? Object.values(classification.entities).flat().filter((entity) => typeof entity === 'string' && entity.trim())
    : response.entities

  return {
    ...response,
    requestId,
    text: submittedText ?? response.text ?? 'Текст обращения недоступен.',
    category: classification?.category ?? response.category,
    confidence: classification?.confidence ?? response.confidence,
    entities,
    degraded: meta?.degraded ?? response.degraded,
  }
}

export async function analyzeRequest(text: string, signal?: AbortSignal) {
  const response = await apiRequest<AnalysisResponse>('/requests/analyze', {
    method: 'POST', body: { text: normalizeSearchText(text) }, signal,
  })
  return toAnalysis(response, text)
}

export async function getRequest(id: string, signal?: AbortSignal) {
  const response = await apiRequest<AnalysisResponse>(`/requests/${encodeURIComponent(id)}`, { signal })
  return toAnalysis(response)
}

export function sendFeedback(requestId: string, articleId: string, helpful: boolean) {
  return apiRequest<unknown>(`/requests/${encodeURIComponent(requestId)}/feedback`, {
    method: 'POST',
    body: { articleId, helpful },
  })
}
