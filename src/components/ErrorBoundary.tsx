import { Component, type ReactNode } from 'react'
import { useLocale } from '../hooks/useLocale'
import { LanguageNotice, LanguageSelector } from './LanguageSelector'
import { Button } from './Button'

const ErrorScreen = () => {
  const { t } = useLocale()
  return <main className="empty-state" role="alert">
    <LanguageSelector />
    <LanguageNotice />
    <h1>{t('error.title')}</h1>
    <p>{t('error.body')}</p>
    <Button onClick={() => window.location.reload()}>{t('error.reload')}</Button>
  </main>
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <ErrorScreen /> : this.props.children
  }
}
