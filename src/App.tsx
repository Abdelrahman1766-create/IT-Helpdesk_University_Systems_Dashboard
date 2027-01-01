import { MotionConfig } from 'framer-motion'
import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ThemeProvider } from './providers/ThemeProvider'
import { TicketStoreProvider } from './providers/TicketStoreProvider'
import { isPublicDemo } from './config/publicDemo'
import { useTicketStore } from './hooks/useTicketStore'

const CreateTicketPage = lazy(() => import('./pages/CreateTicketPage').then((module) => ({ default: module.CreateTicketPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const LandingPage = lazy(() => import('./pages/LandingPage').then((module) => ({ default: module.LandingPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })))
const TicketDetailsPage = lazy(() => import('./pages/TicketDetailsPage').then((module) => ({ default: module.TicketDetailsPage })))
const TicketsPage = lazy(() => import('./pages/TicketsPage').then((module) => ({ default: module.TicketsPage })))
const DataManagementPage = lazy(() => import('./pages/DataManagementPage').then((module) => ({ default: module.DataManagementPage })))
const TourPage = lazy(() => import('./pages/TourPage').then((module) => ({ default: module.TourPage })))
const KnowledgePage = lazy(() => import('./pages/KnowledgePage').then((module) => ({ default: module.KnowledgePage })))
const MonitoringPage = lazy(() => import('./pages/MonitoringPage').then((module) => ({ default: module.MonitoringPage })))

const AnimatedRoutes = () => {
  const { workspace } = useTicketStore()
  return (
      <Routes>
        <Route element={<Layout />}>
          <Route index element={isPublicDemo && workspace ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="tickets" element={<TicketsPage />} />
          <Route path="tickets/new" element={<CreateTicketPage />} />
          <Route path="tickets/:ticketId" element={<TicketDetailsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="data" element={<DataManagementPage />} />
          <Route path="knowledge" element={isPublicDemo ? <Navigate to="/dashboard" replace /> : <KnowledgePage />} />
          <Route path="monitoring" element={isPublicDemo ? <Navigate to="/dashboard" replace /> : <MonitoringPage />} />
          <Route path="tour" element={<TourPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
  )
}

function App() {
  return (
    <MotionConfig reducedMotion="user"><ThemeProvider>
      <TicketStoreProvider>
        <BrowserRouter>
          <AnimatedRoutes />
        </BrowserRouter>
      </TicketStoreProvider>
    </ThemeProvider></MotionConfig>
  )
}

export default App
