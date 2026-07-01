import { Link } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Card } from '../components/Card'

export const NotFoundPage = () => (
  <AnimatedPage>
    <Card className="empty-state">
      <h2>Страница не найдена</h2>
      <p>Проверьте адрес или вернитесь на панель управления.</p>
      <Link className="button button-primary button-md" to="/dashboard">
        Открыть панель
      </Link>
    </Card>
  </AnimatedPage>
)
