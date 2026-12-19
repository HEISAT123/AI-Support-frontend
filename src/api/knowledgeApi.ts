import { apiRequest } from '../lib/apiClient'
import { normalizeSearchText } from '../lib/searchText'
import type { Article, ArticleInput, ArticleList } from '../types/support'

export async function getArticles(q = '', category = '', signal?: AbortSignal): Promise<ArticleList> {
  const query = normalizeSearchText(q)
  if (q.trim() && !query) return { items: [], total: 0 }

  const params = new URLSearchParams()
  if (query) params.set('q', query)
  if (category) params.set('category', category)
  const result = await apiRequest<Article[] | ArticleList>(
    `/knowledge/articles${params.size ? '?' + params : ''}`, { signal },
  )
  const data = Array.isArray(result) ? { items: result, total: result.length } : result
  return { ...data, items: data.items.map((article) => ({ ...article, isActive: article.isActive ?? true })) }
}

export async function findArticle(id: string, signal?: AbortSignal) {
  const article = await apiRequest<Article>(`/knowledge/articles/${encodeURIComponent(id)}`, { signal })
  return article ? { ...article, isActive: article.isActive ?? true } : article
}

export function saveArticle(article: ArticleInput, apiKey: string, id?: string) {
  const path = id ? `/knowledge/articles/${encodeURIComponent(id)}` : '/knowledge/articles'
  return apiRequest<Article>(path, { method: id ? 'PUT' : 'POST', body: article, apiKey })
}

export function deactivateArticle(id: string, apiKey: string) {
  return apiRequest<void>(`/knowledge/articles/${encodeURIComponent(id)}`, { method: 'DELETE', apiKey })
}

export function importArticles(articles: ArticleInput[], apiKey: string) {
  return apiRequest<unknown>('/knowledge/import', { method: 'POST', body: { articles }, apiKey })
}
