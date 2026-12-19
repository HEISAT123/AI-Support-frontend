import { useCallback } from 'react'
import { getRequest } from '../api/requestsApi'
import { useWorkspace } from '../context/workspace-context'
import { ApiError } from '../lib/apiClient'
import { useResource } from './useResource'

export function useAnalysis(id: string) {
  const { recent } = useWorkspace()
  const cached = recent.find(({ requestId }) => requestId === id)
  const load = useCallback(async (signal: AbortSignal) => {
    if (cached) return cached

    try {
      return await getRequest(id, signal)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        throw new ApiError('В этой вкладке нет сохранённого результата. Отправьте обращение заново.', 404)
      }
      throw error
    }
  }, [cached, id])
  return useResource(load)
}
