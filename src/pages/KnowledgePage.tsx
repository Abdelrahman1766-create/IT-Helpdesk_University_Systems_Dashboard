import { useEffect, useState, type FormEvent } from 'react'
import { BookOpen, Eye, FilePlus2, RotateCw, Search, Trash2, Upload } from 'lucide-react'
import { AnimatedPage } from '../components/AnimatedPage'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Input } from '../components/Input'
import { Select } from '../components/Select'
import { useLocale } from '../hooks/useLocale'
import { useTicketStore } from '../hooks/useTicketStore'
import { languageNames } from '../i18n/preferences'
import { isKnowledgeListResponse, isKnowledgeSource, isKnowledgeSummary, KNOWLEDGE_LIMITS, type KnowledgeDocument, type KnowledgeSource, type KnowledgeSummary } from '../domain/knowledge'
import { supportedLocales, type SupportedLocale } from '../types/locale'
import { requestApi } from '../services/apiClient'

export const KnowledgePage = () => {
  const { t, locale, date, number } = useLocale()
  const { workspace, dataMode, locked } = useTicketStore()
  const template = workspace?.templateId
  const [documents, setDocuments] = useState<KnowledgeSummary[]>([])
  const [searchText, setSearchText] = useState('')
  const [results, setResults] = useState<KnowledgeSource[] | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [language, setLanguage] = useState<SupportedLocale>(locale)
  const [format, setFormat] = useState<'text' | 'markdown'>('text')
  const [privacyApproved, setPrivacyApproved] = useState(false)
  const [preview, setPreview] = useState<KnowledgeDocument | null>(null)
  const [pendingDelete, setPendingDelete] = useState<KnowledgeSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const enabled = Boolean(template && dataMode === 'live')

  useEffect(() => {
    if (!template || !enabled) return
    let active = true
    requestApi(`/api/knowledge?template=${encodeURIComponent(template)}`).then(async (response) => {
      if (!response.ok) throw new Error('offline')
      const payload: unknown = await response.json()
      if (!isKnowledgeListResponse(payload)) throw new Error('invalid')
      if (active) { setDocuments(payload.documents); setError(null) }
    }).catch(() => { if (active) setError(t('kb.offline')) })
    return () => { active = false }
  }, [enabled, reload, t, template])

  const search = async (event: FormEvent) => {
    event.preventDefault()
    if (!template || !searchText.trim()) { setResults(null); return }
    setBusy(true); setError(null)
    try {
      const response = await requestApi(`/api/knowledge/search?template=${encodeURIComponent(template)}&q=${encodeURIComponent(searchText.trim())}`)
      const payload: unknown = await response.json()
      if (!response.ok || !payload || typeof payload !== 'object' ||
        (payload as Record<string, unknown>).kind !== 'helpdesk-knowledge-search' ||
        (payload as Record<string, unknown>).schemaVersion !== 1 ||
        !Array.isArray((payload as Record<string, unknown>).sources) ||
        !(payload as { sources: unknown[] }).sources.every(isKnowledgeSource)) throw new Error('invalid')
      setResults((payload as { sources: KnowledgeSource[] }).sources)
    } catch { setError(t('kb.offline')) }
    finally { setBusy(false) }
  }

  const ingest = async (event: FormEvent) => {
    event.preventDefault()
    if (!template || !enabled || busy || locked || !privacyApproved) return
    if (!title.trim() || content.trim().length < 20 || title.length > KNOWLEDGE_LIMITS.title || content.length > KNOWLEDGE_LIMITS.content) {
      setError(t('kb.invalid')); return
    }
    setBusy(true); setError(null); setNotice(null)
    try {
      const response = await requestApi('/api/knowledge', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), content, language, templateId: template, format, privacyApproved: true }) })
      if (!response.ok) throw new Error(response.status === 409 ? 'limit' : response.status === 400 ? 'invalid' : 'offline')
      if (response.status !== 201 || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('offline')
      const payload: unknown = await response.json()
      if (!isKnowledgeSummary(payload) || payload.templateId !== template || payload.title !== title.trim()) throw new Error('offline')
      setTitle(''); setContent(''); setFormat('text'); setPrivacyApproved(false); setResults(null)
      setNotice(t('kb.saved')); setReload((value) => value + 1)
    } catch (cause) { setError(t(cause instanceof Error && cause.message === 'limit' ? 'kb.limit' :
      cause instanceof Error && cause.message === 'invalid' ? 'kb.invalid' : 'kb.offline')) }
    finally { setBusy(false) }
  }

  const readFile = async (file?: File) => {
    if (!file) return
    if (!/\.(txt|md)$/iu.test(file.name) || file.size > KNOWLEDGE_LIMITS.content * 4) { setError(t('kb.fileError')); return }
    try {
      const text = await file.text()
      if (text.length > KNOWLEDGE_LIMITS.content) throw new Error('limit')
      setContent(text); setTitle((current) => current || file.name.replace(/\.(txt|md)$/iu, '')); setPrivacyApproved(false)
      setFormat(file.name.toLowerCase().endsWith('.md') ? 'markdown' : 'text'); setError(null)
    } catch { setError(t('kb.fileError')) }
  }

  const view = async (doc: KnowledgeSummary) => {
    if (!template) return
    setBusy(true); setError(null)
    try {
      const response = await requestApi(`/api/knowledge/${doc.id}?template=${encodeURIComponent(template)}`)
      if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('offline')
      const payload = await response.json() as KnowledgeDocument
      if (payload.id !== doc.id || payload.templateId !== template || typeof payload.content !== 'string' ||
        payload.content.length > KNOWLEDGE_LIMITS.content) throw new Error('invalid')
      setPreview(payload)
    } catch { setError(t('kb.offline')) }
    finally { setBusy(false) }
  }

  const remove = async () => {
    if (!template || !pendingDelete) return
    const doc = pendingDelete
    setPendingDelete(null); setBusy(true); setError(null)
    try {
      const response = await requestApi(`/api/knowledge/${doc.id}?template=${encodeURIComponent(template)}`, { method: 'DELETE' })
      if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('offline')
      const payload: unknown = await response.json()
      if (!payload || typeof payload !== 'object' || (payload as Record<string, unknown>).status !== 'deleted') throw new Error('offline')
      if (preview?.id === doc.id) setPreview(null)
      setResults(null); setNotice(t('kb.deleted')); setReload((value) => value + 1)
    } catch { setError(t('kb.offline')) }
    finally { setBusy(false) }
  }

  return <AnimatedPage>
    <ConfirmDialog open={Boolean(pendingDelete)} title={t('kb.deleteTitle')} body={t('kb.deleteConfirm', { title: pendingDelete?.title ?? '' })}
      confirmLabel={t('kb.delete')} onCancel={() => setPendingDelete(null)} onConfirm={() => void remove()} />
    <div className="page-intro"><div><span className="eyebrow">{t('kb.eyebrow')}</span><h2>{t('kb.nav')}</h2></div></div>
    {!workspace ? <p className="kb-state">{t('kb.noWorkspace')}</p> : dataMode === 'demo' ?
      <p className="kb-state">{t('kb.demoReadOnly')}</p> : <>
      <p className="data-warning kb-privacy">{t('kb.privacy')}</p>
      {error && <div role="alert" className="kb-error"><p className="field-error">{error}</p>
        <Button variant="secondary" icon={<RotateCw size={17} />} onClick={() => setReload((value) => value + 1)}>{t('kb.retry')}</Button></div>}
      {notice && <p role="status" className="inline-success">{notice}</p>}
      <section className="kb-section" aria-labelledby="kb-search-title">
        <div className="section-heading"><h3 id="kb-search-title">{t('kb.searchTitle')}</h3></div>
        <form className="kb-search" onSubmit={(event) => void search(event)}>
          <Input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={t('kb.searchPlaceholder')}
            aria-label={t('kb.searchTitle')} maxLength={KNOWLEDGE_LIMITS.query} />
          <Button type="submit" icon={<Search size={18} />} disabled={busy || !searchText.trim()}>{t('kb.search')}</Button>
        </form>
        {results && <div className="kb-results" role="status"><h4>{t('kb.results', { count: number(results.length) })}</h4>
          {results.length ? results.map((source) => <article key={`${source.documentId}:${source.chunkId}`} className="kb-result">
            <strong dir="auto">{source.title}</strong><p dir="auto">{source.excerpt}</p>
          </article>) : <p className="muted">{t('kb.noResults')}</p>}
        </div>}
      </section>
      <section className="kb-section" aria-labelledby="kb-documents-title">
        <div className="section-heading"><h3 id="kb-documents-title">{t('kb.documents')}</h3><span className="muted">{number(documents.length)} {t('kb.of')} {number(KNOWLEDGE_LIMITS.documents)}</span></div>
        {documents.length ? <div className="kb-list">{documents.map((doc) => <div className="kb-row" key={doc.id}>
          <div className="kb-row-main"><BookOpen size={19} aria-hidden="true" /><div><strong dir="auto">{doc.title}</strong>
            <small>{languageNames[doc.language]} · {date(doc.createdAt)} · {number(doc.length)} {t('kb.characters')}</small></div></div>
          <div className="kb-row-actions">
            <Button variant="ghost" icon={<Eye size={18} />} title={t('kb.view')} onClick={() => void view(doc)} disabled={busy} />
            <Button variant="ghost" icon={<Trash2 size={18} />} title={t('kb.delete')} onClick={() => setPendingDelete(doc)} disabled={busy || locked} />
          </div>
        </div>)}</div> : <p className="kb-state">{t('kb.empty')}</p>}
        {preview && <div className="kb-preview"><div className="section-heading"><h4 dir="auto">{preview.title}</h4>
          <Button variant="ghost" onClick={() => setPreview(null)}>{t('kb.hide')}</Button></div><pre dir="auto">{preview.content}</pre></div>}
      </section>
      <section className="kb-section" aria-labelledby="kb-add-title">
        <div className="section-heading"><h3 id="kb-add-title"><FilePlus2 size={19} aria-hidden="true" /> {t('kb.add')}</h3></div>
        <form className="kb-form" onSubmit={(event) => void ingest(event)}>
          <Input label={t('kb.documentTitle')} value={title} onChange={(event) => { setTitle(event.target.value); setPrivacyApproved(false) }} maxLength={KNOWLEDGE_LIMITS.title} required />
          <Select label={t('kb.language')} value={language} onValueChange={setLanguage} options={supportedLocales.map((value) => ({ value, label: languageNames[value] }))} />
          <div className="field kb-file"><label className="field-label" htmlFor="kb-file">{t('kb.file')}</label><input id="kb-file" type="file" accept=".txt,.md,text/plain,text/markdown" onChange={(event) => void readFile(event.target.files?.[0])} /></div>
          <div className="field kb-content"><label className="field-label" htmlFor="kb-content">{t('kb.content')}</label>
            <textarea id="kb-content" className="field-control textarea" value={content} onChange={(event) => { setContent(event.target.value); setPrivacyApproved(false) }} maxLength={KNOWLEDGE_LIMITS.content} required />
            <small className="muted">{number(content.length)} {t('kb.of')} {number(KNOWLEDGE_LIMITS.content)} {t('kb.characters')}</small></div>
          <label className="kb-approval"><input type="checkbox" checked={privacyApproved} onChange={(event) => setPrivacyApproved(event.target.checked)} />{t('kb.privacyApproval')}</label>
          <Button type="submit" icon={<Upload size={18} />} disabled={busy || locked || !privacyApproved || documents.length >= KNOWLEDGE_LIMITS.documents}>{t('kb.save')}</Button>
        </form>
      </section>
    </>}
  </AnimatedPage>
}
