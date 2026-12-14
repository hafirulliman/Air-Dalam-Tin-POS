import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app/App'
import { preventPinchZoom } from './lib/noZoom'
import { startOutboxWorker } from './store/outbox'
import { startPrinterAutoConnect } from './features/printing/printer'
import './store/install'
import './index.css'

// Offline app shell + installability. Updates install themselves in the background.
if (import.meta.env.PROD) registerSW({ immediate: true })

// Behave like an app: no pinch or double-tap zoom on phones and tablets
preventPinchZoom()

// Upload any sales that were saved on this device while offline
startOutboxWorker()

// Reconnect the Bluetooth printer chosen on this device (no picker when Chrome allows it)
startPrinterAutoConnect()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
