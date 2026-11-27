import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Spinner } from './components/ui'
import { useAuth } from './lib/auth'
import AuthPage from './pages/AuthPage'
import DashboardPage from './pages/DashboardPage'
import EditorPage from './pages/EditorPage'

function Protected({ children }: { children: JSX.Element }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') {
    return (
      <div className="center-fill">
        <Spinner />
      </div>
    )
  }
  if (status === 'anon') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

export default function App() {
  const { status } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={status === 'authed' ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="/" element={<Protected><DashboardPage /></Protected>} />
      <Route path="/d/:id" element={<Protected><EditorPage /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
