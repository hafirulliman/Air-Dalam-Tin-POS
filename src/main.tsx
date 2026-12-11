import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app/App'
import { startOutboxWorker } from './store/outbox'
import './store/install'
import './index.css'

// Offline app shell + installability. Updates install themselves in the background.
if (import.meta.env.PROD) registerSW({ immediate: true })

// Upload any sales that were saved on this device while offline
startOutboxWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
