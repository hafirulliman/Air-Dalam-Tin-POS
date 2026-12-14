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
if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
    // An installed app on a tablet is often only resumed, never reloaded, so it
    // would not notice an update. Check when it comes back to the front and every 30 minutes.
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => undefined)
      }
      setInterval(check, 30 * 60 * 1000)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })
}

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
