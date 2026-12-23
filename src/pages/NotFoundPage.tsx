import { Link } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { useLocale } from '../hooks/useLocale'
import { Card } from '../components/Card'

export const NotFoundPage = () => {
  const { t } = useLocale()
  return (
  <AnimatedPage>
    <Card className="empty-state">
      <h2>{t('notFound.title')}</h2>
      <p>{t('notFound.body')}</p>
      <Link className="button button-primary button-md" to="/dashboard">
        {t('landing.open')}
      </Link>
    </Card>
  </AnimatedPage>
)
}
