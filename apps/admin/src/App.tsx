import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAdmin } from './auth/RequireAdmin'
import { Shell } from './layout/Shell'
import { ToastProvider } from './ui/Toast'
import { AppRoutes } from './routes'

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <RequireAdmin>
            <Shell>
              <AppRoutes />
            </Shell>
          </RequireAdmin>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
