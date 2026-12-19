const wordPattern = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu

export function searchWords(text: string) {
  return text.match(wordPattern) ?? []
}

// The search API passes space-separated terms to SQLite FTS.
export function normalizeSearchText(text: string) {
  return searchWords(text).join(' ')
}

export function findEntityMatches(text: string, entities: string[]) {
  const phrases = [...new Set(entities.map((entity) => entity.trim()).filter(Boolean))]
  if (!phrases.length) return []

  const alternatives = phrases.sort((a, b) => b.length - a.length)
    .map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  const word = '[\\p{L}\\p{N}\\p{M}]'
  return [...text.matchAll(new RegExp(`(?<!${word})(?:${alternatives})(?!${word})`, 'giu'))]
}
