import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary'
import Loading from './components/Loading'
import SetupMessage from './components/SetupMessage'

const ClerkAuthProvider = lazy(() => import('./auth/ClerkAuthProvider'))
const DemoAuthProvider = lazy(() => import('./auth/DemoAuthProvider'))

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Asking again helps when the connection drops, but not when the server has said no.
      retry: (failures, error) => failures < 2 && !(error.status >= 400 && error.status < 500),
    },
  },
})

const AuthProvider = DEMO_MODE ? DemoAuthProvider : ClerkAuthProvider

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      {DEMO_MODE || PUBLISHABLE_KEY ? (
        <Suspense fallback={<Loading />}>
          <AuthProvider publishableKey={PUBLISHABLE_KEY}>
            <QueryClientProvider client={queryClient}>
              <BrowserRouter>
                <App />
              </BrowserRouter>
            </QueryClientProvider>
          </AuthProvider>
        </Suspense>
      ) : (
        <SetupMessage />
      )}
    </ErrorBoundary>
  </StrictMode>,
)
