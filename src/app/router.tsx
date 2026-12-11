import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Role } from '@/types'
import { AppShell } from '@/components/layout/AppShell'
import { LoginPage } from '@/features/auth/LoginPage'
import { CategoriesPage } from '@/features/categories/CategoriesPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { InventoryPage } from '@/features/inventory/InventoryPage'
import { PosPage } from '@/features/pos/PosPage'
import { ProductsPage } from '@/features/products/ProductsPage'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { SalesHistoryPage } from '@/features/sales/SalesHistoryPage'
import { TransactionDetailPage } from '@/features/sales/TransactionDetailPage'
import { BusinessSettingsPage } from '@/features/settings/BusinessSettingsPage'
import { PrinterSettingsPage } from '@/features/settings/PrinterSettingsPage'
import { SettingsHub } from '@/features/settings/SettingsHub'
import { UsersPage } from '@/features/settings/UsersPage'
import { SampleDataPage } from '@/features/sample/SampleDataPage'
import { SyncPage } from '@/features/sync/SyncPage'
import { ShiftsPage } from '@/features/shifts/ShiftsPage'
import { SplashScreen } from '@/features/auth/SplashScreen'
import { homePathFor, useSession } from '@/store/session'

/**
 * Hides pages a role may not open. This is only for a tidy interface — the
 * real protection is the database's Row Level Security, which refuses the
 * data no matter what the browser does.
 */
function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useSession()
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={homePathFor(user.role)} replace />
  return children
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

const OWNER: Role[] = ['owner']
const ALL: Role[] = ['owner', 'cashier']

export function AppRoutes() {
  const { user, status } = useSession()
  if (status === 'loading') return <SplashScreen />
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={homePathFor(user.role)} replace /> : <LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={user ? <Navigate to={homePathFor(user.role)} replace /> : null} />
        <Route path="dashboard" element={<RequireRole roles={OWNER}><DashboardPage /></RequireRole>} />
        <Route path="pos" element={<RequireRole roles={ALL}><PosPage /></RequireRole>} />
        <Route path="shifts" element={<RequireRole roles={ALL}><ShiftsPage /></RequireRole>} />
        <Route path="sales" element={<RequireRole roles={ALL}><SalesHistoryPage /></RequireRole>} />
        <Route path="sales/:id" element={<RequireRole roles={ALL}><TransactionDetailPage /></RequireRole>} />
        <Route path="products" element={<RequireRole roles={OWNER}><ProductsPage /></RequireRole>} />
        <Route path="categories" element={<RequireRole roles={OWNER}><CategoriesPage /></RequireRole>} />
        <Route path="inventory" element={<RequireRole roles={OWNER}><InventoryPage /></RequireRole>} />
        <Route path="reports" element={<RequireRole roles={OWNER}><ReportsPage /></RequireRole>} />
        <Route path="settings" element={<RequireRole roles={ALL}><SettingsHub /></RequireRole>} />
        <Route path="settings/printer" element={<RequireRole roles={ALL}><PrinterSettingsPage /></RequireRole>} />
        <Route path="settings/users" element={<RequireRole roles={OWNER}><UsersPage /></RequireRole>} />
        <Route path="settings/business" element={<RequireRole roles={OWNER}><BusinessSettingsPage /></RequireRole>} />
        <Route path="settings/sample-data" element={<RequireRole roles={OWNER}><SampleDataPage /></RequireRole>} />
        <Route path="sync" element={<RequireRole roles={ALL}><SyncPage /></RequireRole>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
