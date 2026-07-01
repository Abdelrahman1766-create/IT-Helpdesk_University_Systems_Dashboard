import { motion } from 'framer-motion'
import { ArrowRight, Bell, Database, LockKeyhole, Workflow } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AnimatedPage } from '../components/AnimatedPage'
import { Card } from '../components/Card'

const features = [
  {
    icon: Bell,
    title: 'Единая очередь заявок',
    text: 'Все обращения по IT-поддержке, доступам и доработкам систем собраны в понятном рабочем пространстве.',
  },
  {
    icon: Workflow,
    title: 'Контроль статусов',
    text: 'Команда видит, какие заявки открыты, что находится в работе и какие задачи уже решены.',
  },
  {
    icon: Database,
    title: 'Локальное хранение',
    text: 'Данные сохраняются в браузере через LocalStorage, поэтому демо работает без сервера и backend.',
  },
  {
    icon: LockKeyhole,
    title: 'Аккуратный интерфейс',
    text: 'Адаптивная навигация, тёмная тема и плавные анимации делают систему удобной на разных устройствах.',
  },
]

export const LandingPage = () => (
  <AnimatedPage>
    <section className="landing-hero">
      <div className="hero-copy">
        <span className="eyebrow">IT Helpdesk Dashboard</span>
        <h2>Профессиональная панель для заявок и системных запросов</h2>
        <p>
          Управляйте обращениями сотрудников и студентов, отслеживайте приоритеты,
          фиксируйте комментарии и быстро оценивайте нагрузку службы поддержки.
        </p>
        <div className="hero-actions">
          <Link className="button button-primary button-md" to="/dashboard">
            <span>Открыть панель</span>
            <ArrowRight size={18} />
          </Link>
          <Link className="button button-secondary button-md" to="/tickets/new">
            Создать заявку
          </Link>
        </div>
      </div>

      <motion.div
        className="hero-visual"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1, duration: 0.45 }}
      >
        <div className="visual-topbar">
          <span />
          <span />
          <span />
        </div>
        <div className="visual-grid">
          <div className="visual-card large">
            <span>Открытые заявки</span>
            <strong>18</strong>
            <div className="mini-bars">
              <i style={{ height: '46%' }} />
              <i style={{ height: '72%' }} />
              <i style={{ height: '58%' }} />
              <i style={{ height: '86%' }} />
              <i style={{ height: '63%' }} />
            </div>
          </div>
          <div className="visual-card">
            <span>SLA</span>
            <strong>92%</strong>
          </div>
          <div className="visual-ticket high">Доступы</div>
          <div className="visual-ticket medium">Сеть</div>
          <div className="visual-ticket low">Доработки</div>
        </div>
      </motion.div>
    </section>

    <section className="section-heading">
      <span className="eyebrow">Возможности</span>
      <h2>Что умеет система</h2>
    </section>

    <section className="feature-grid">
      {features.map((feature, index) => (
        <Card animated className="feature-card" key={feature.title} style={{ transitionDelay: `${index * 60}ms` }}>
          <feature.icon size={24} />
          <h3>{feature.title}</h3>
          <p>{feature.text}</p>
        </Card>
      ))}
    </section>
  </AnimatedPage>
)
