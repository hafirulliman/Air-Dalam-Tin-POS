import { BrowserRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { CartProvider } from '@/store/cart'
import { SessionProvider } from '@/store/session'
import { AppRoutes } from './router'

export function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <CartProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </CartProvider>
      </SessionProvider>
    </BrowserRouter>
  )
}
