import { Fragment, useCallback, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { findArticle } from '../../../api/knowledgeApi'
import { useAnalysis } from '../../../hooks/useAnalysis'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useResource } from '../../../hooks/useResource'
import { categoryLabel, scorePercent } from '../../../lib/format'
import { explainRelevance, rankRecommendations } from '../../../lib/recommendations'
import { findEntityMatches } from '../../../lib/searchText'
import type { Analysis, Recommendation } from '../../../types/support'
import { CopyButton } from '../../widgets/ui/CopyButton'
import { FeedbackButtons } from '../../widgets/ui/FeedbackButtons'
import { Status } from '../../widgets/ui/Status'
import ui from '../../widgets/ui/ui.module.scss'
import styles from './ResultsPage.module.scss'

type Explanation = ReturnType<typeof explainRelevance> & { category?: string | null; detailsAvailable: boolean }

function RelevanceExplanation({ explanation, loading }: { explanation?: Explanation; loading: boolean }) {
  const { terms = [], tags = [], matchedCategory } = explanation ?? {}
  const reasons = [
    terms.length ? `Слова из запроса — ${terms.join(', ')}` : '',
    tags.length ? `Совпавшие теги — ${tags.join(', ')}` : '',
    matchedCategory ? `Совпала категория — ${categoryLabel(matchedCategory)}` : '',
  ].filter(Boolean)

  return (
    <div className={styles.explanation}>
      <h4>Почему подходит</h4>
      {reasons.length ? <ul>{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
        : <p>{loading ? 'Ищем совпадения…' : explanation?.detailsAvailable
          ? 'Точные совпадения в тексте, тегах и категории не найдены.' : 'Пояснение недоступно.'}</p>}
    </div>
  )
}

function HighlightedRequest({ text, entities }: { text: string; entities: string[] }) {
  let previousEnd = 0
  const parts = findEntityMatches(text, entities).map((match) => {
    const before = text.slice(previousEnd, match.index)
    previousEnd = match.index + match[0].length
    return <Fragment key={match.index}>{before}<mark className={styles.entity}>{match[0]}</mark></Fragment>
  })
  return <>{parts}{text.slice(previousEnd)}</>
}

function RecommendationCard({ item, requestId, first, explanation, loading }: {
  item: Recommendation; requestId: string; first: boolean; explanation?: Explanation; loading: boolean
}) {
  const relevance = Math.round(item.relevance)
  const category = explanation?.category || item.category
  return (
    <li className={`${styles.card} ${first ? styles.featured : ''}`}>
      <span className={styles.score} data-level={relevance >= 75 ? 'high' : relevance >= 50 ? 'medium' : 'low'} aria-label={`Релевантность ${relevance}%`}>
        {relevance}%
      </span>
      <div className={styles.summary}>
        <h3>{item.title}</h3>
        {category?.trim() && <p className={ui.muted}>{categoryLabel(category)}</p>}
        {item.snippet?.trim() && <p>{item.snippet}</p>}
        <RelevanceExplanation explanation={explanation} loading={loading} />
        <div className={styles.feedback}><FeedbackButtons requestId={requestId} articleId={item.articleId} helpful={item.helpful} /></div>
      </div>
      <Link className={ui.outline} to={`articles/${encodeURIComponent(item.articleId)}`}>Открыть<span className="visuallyHidden"> статью «{item.title}»</span></Link>
    </li>
  )
}

export default function ResultsPage() {
  const { requestId = '' } = useParams()
  const result = useAnalysis(requestId)
  useDocumentTitle('Рекомендации')

  if (result.status !== 'success') {
    return <><Link className={ui.back} to="/">← Назад</Link><section className={ui.panel}>
      {result.status === 'error' ? <Status error onRetry={result.retry}>{result.message}</Status> : <Status>Загрузка обращения…</Status>}
    </section></>
  }

  return <ResultsContent entry={result.data} requestId={requestId} />
}

function ResultsContent({ entry, requestId }: { entry: Analysis; requestId: string }) {
  const recommendations = useMemo(() => rankRecommendations(entry).slice(0, 10), [entry])
  const loadExplanations = useCallback(async (signal: AbortSignal) => {
    const entries = await Promise.all(recommendations.map(async (item) => {
      const article = await findArticle(item.articleId, signal).catch(() => {
        signal.throwIfAborted()
        return undefined
      })
      const details = article ?? { ...item, body: item.body || item.snippet }
      const explanation: Explanation = {
        ...explainRelevance(entry.text, entry.category, details),
        category: details.category,
        detailsAvailable: Boolean(article || item.body),
      }
      return [item.articleId, explanation] as const
    }))
    return new Map(entries)
  }, [recommendations, entry.text, entry.category])
  const explanations = useResource(loadExplanations)
  const evidence = explanations.status === 'success' ? explanations.data : undefined
  const entityLabels = [
    ...(entry.entities ?? []),
    ...[...(evidence?.values() ?? [])].flatMap(({ terms, tags }) => [...terms, ...tags]),
  ]
  const entities = [...new Map(entityLabels.map((label) => [label.toLowerCase(), label])).values()]
  const confidence = entry.confidence == null ? null : scorePercent(entry.confidence)
  return (
    <>
      <Link to="/" className={ui.back}>← Назад</Link>
      <div className={ui.columns}>
        <div className={ui.stack}>
          <section className={ui.panel} aria-labelledby="recommendations">
            <h1 id="recommendations" className={styles.title}>Рекомендуемые статьи</h1>
            {entry.degraded && <p className={styles.degraded} role="status">ИИ-анализ временно недоступен. Показаны результаты поиска по базе знаний.</p>}
            {recommendations.length > 0 ? (
              <ul className={styles.recommendations}>
                  {recommendations.map((item, index) => <RecommendationCard key={item.articleId} requestId={requestId}
                    item={item} first={index === 0} explanation={evidence?.get(item.articleId)} loading={explanations.status === 'loading'} />)}
              </ul>
            ) : <Status>Подходящих рекомендаций нет. Попробуйте уточнить обращение или воспользоваться базой знаний.</Status>}
          </section>
          {entry.suggestedReply && (
            <section className={`${ui.panel} ${ui.tint} ${styles.reply}`}>
              <h2>Предлагаемый ответ</h2>
              <p>{entry.suggestedReply}</p>
              <CopyButton text={entry.suggestedReply} />
            </section>
          )}
        </div>
        <aside className={ui.stack}>
          <section className={`${ui.panel} ${styles.context}`}>
            <h2>Ваш запрос</h2>
            <p className={styles.requestText}><HighlightedRequest text={entry.text} entities={entities} /></p>
            <h2>Категория</h2>
            <p className={`${ui.chip} ${ui.positive}`}>{categoryLabel(entry.category)}</p>
            {confidence != null && <div className={styles.confidence}>
              <h2>Уверенность классификации</h2>
              <strong>{confidence}%</strong>
              <progress max={100} value={confidence} aria-label="Уверенность классификации" />
            </div>}
            {entities.length > 0 && <>
              <h2>Ключевые сущности</h2>
              <div className={ui.actions}>{entities.map((entity) => <span key={entity} className={`${ui.chip} ${ui.positive}`}>{entity}</span>)}</div>
            </>}
          </section>
          {recommendations.length > 0 && <p className={`${ui.panel} ${ui.muted}`}>Найдено статей: {recommendations.length}. Откройте статью, чтобы посмотреть полную информацию.</p>}
        </aside>
      </div>
    </>
  )
}
