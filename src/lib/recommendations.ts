import type { Analysis, Recommendation } from '../types/support'
import { normalizeSearchText, searchWords } from './searchText'

const commonWords = new Set([
  'без', 'бы', 'был', 'были', 'вам', 'вас', 'вот', 'вы', 'для', 'до', 'его', 'если', 'есть', 'ещё', 'же',
  'за', 'из', 'или', 'им', 'как', 'ли', 'мне', 'мы', 'на', 'над', 'не', 'него', 'нет', 'ни', 'но', 'об',
  'она', 'они', 'оно', 'от', 'по', 'под', 'при', 'про', 'со', 'так', 'там', 'то', 'уже', 'что', 'это', 'этот',
])

type ArticleEvidence = { title: string; body?: string | null; tags?: string[]; category?: string | null }

export function explainRelevance(text: string, category: Analysis['category'], article: ArticleEvidence) {
  const articleWords = new Set(searchWords(`${article.title} ${article.body ?? ''}`.normalize('NFC').toLowerCase()))
  const matches = new Map<string, string>()
  for (const word of searchWords(text)) {
    const key = word.normalize('NFC').toLowerCase()
    if (key.length >= 2 && !commonWords.has(key) && articleWords.has(key) && !matches.has(key)) matches.set(key, word)
  }

  const query = ` ${normalizeSearchText(text).normalize('NFC').toLowerCase()} `
  const tags = (article.tags ?? []).filter((tag) => {
    const label = normalizeSearchText(tag).normalize('NFC').toLowerCase()
    return label && query.includes(` ${label} `)
  })

  return {
    terms: [...matches.values()].slice(0, 6),
    tags: [...new Set(tags)].slice(0, 4),
    matchedCategory: category && category !== 'other' && category === article.category ? category : undefined,
  }
}

export function rankRecommendations({ recommendations, relevanceScale }: Analysis): Recommendation[] {
  const scale = relevanceScale ?? (recommendations.some(({ relevance }) => relevance > 1) ? 'percent' : 'fraction')
  const multiplier = scale === 'percent' ? 1 : 100

  return recommendations
    .map((item) => ({ ...item, relevance: Math.max(0, Math.min(100, item.relevance * multiplier)) }))
    .sort((a, b) => b.relevance - a.relevance)
}
