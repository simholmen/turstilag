import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AdminGate from './AdminGate.jsx'

const pathname = window.location.pathname
const isAdminRoute = pathname === '/admin' || pathname === '/admin/'

// Make it obvious in the tab that this is the local test database, not production
if (import.meta.env.VITE_LOCAL_DB) {
  document.title = `[LOKAL] ${document.title}`
  await import('./lib/localImages')
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdminRoute ? <AdminGate /> : <App />}
  </StrictMode>,
)
