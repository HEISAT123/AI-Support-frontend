import { useEffect, useRef, useState, type ReactNode } from 'react'
import { sendFeedback } from '../api/requestsApi'
import { readRequestSession, recentRequestLimit, writeRequestSession, type RequestSession } from './request-session'
import { defaultProfile, WorkspaceContext, type Profile } from './workspace-context'
import type { Analysis } from '../types/support'

const profileKey = 'ai-support-profile'

function readProfile(): Profile {
  try {
    return { ...defaultProfile, ...JSON.parse(localStorage.getItem(profileKey) || '{}') }
  } catch {
    return defaultProfile
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [requestSession, setRequestSession] = useState(readRequestSession)
  const currentSession = useRef(requestSession)
  const { recent, ratings } = requestSession
  const [profile, setProfile] = useState(readProfile)
  const pending = useRef(new Set<string>())
  const [pendingRatings, setPendingRatings] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    document.documentElement.dataset.theme = profile.dark ? 'dark' : 'light'
  }, [profile.dark])

  function updateProfile(next: Profile) {
    localStorage.setItem(profileKey, JSON.stringify(next))
    setProfile(next)
  }

  function saveRequestSession(next: RequestSession) {
    currentSession.current = next
    setRequestSession(next)
    writeRequestSession(next)
  }

  function remember(result: Analysis) {
    const previous = currentSession.current
    const entries = [result, ...previous.recent.filter(({ requestId }) => requestId !== result.requestId)].slice(0, recentRequestLimit)
    const keys = new Set(entries.flatMap(({ requestId, recommendations }) => recommendations.map(({ articleId }) => `${requestId}:${articleId}`)))
    const savedRatings = Object.fromEntries(Object.entries(previous.ratings).filter(([key]) => keys.has(key)))
    saveRequestSession({ recent: entries, ratings: savedRatings })
  }

  async function rate(requestId: string, articleId: string, helpful: boolean) {
    const key = `${requestId}:${articleId}`
    if (pending.current.has(key)) return
    pending.current.add(key)
    setPendingRatings(new Set(pending.current))
    try {
      await sendFeedback(requestId, articleId, helpful)
      const previous = currentSession.current
      saveRequestSession({ ...previous, ratings: { ...previous.ratings, [key]: helpful } })
    } finally {
      pending.current.delete(key)
      setPendingRatings(new Set(pending.current))
    }
  }

  return (
    <WorkspaceContext.Provider value={{ profile, updateProfile, recent, remember, rate, ratings, pendingRatings }}>
      {children}
    </WorkspaceContext.Provider>
  )
}
