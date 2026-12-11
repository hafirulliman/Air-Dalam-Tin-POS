import {
  Boxes,
  ChartColumnBig,
  Clock,
  LayoutDashboard,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/types'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles: Role[]
}

/** Sidebar items (tablet, laptop, desktop) */
export const SIDEBAR_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner'] },
  { to: '/pos', label: 'POS', icon: ShoppingCart, roles: ['owner', 'cashier'] },
  { to: '/sales', label: 'Sales', icon: ReceiptText, roles: ['owner', 'cashier'] },
  { to: '/shifts', label: 'Shifts', icon: Clock, roles: ['owner', 'cashier'] },
  { to: '/products', label: 'Products', icon: Package, roles: ['owner'] },
  { to: '/inventory', label: 'Stock', icon: Boxes, roles: ['owner'] },
  { to: '/reports', label: 'Reports', icon: ChartColumnBig, roles: ['owner'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['owner', 'cashier'] },
]

/** Bottom bar items (phones). "More" opens the settings hub with everything else. */
export const BOTTOM_NAV: Record<Role, NavItem[]> = {
  owner: [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['owner'] },
    { to: '/pos', label: 'Cashier', icon: ShoppingCart, roles: ['owner'] },
    { to: '/sales', label: 'Sales', icon: ReceiptText, roles: ['owner'] },
    { to: '/products', label: 'Products', icon: Package, roles: ['owner'] },
    { to: '/settings', label: 'More', icon: Menu, roles: ['owner'] },
  ],
  cashier: [
    { to: '/pos', label: 'POS', icon: ShoppingCart, roles: ['cashier'] },
    { to: '/sales', label: 'Sales', icon: ReceiptText, roles: ['cashier'] },
    { to: '/shifts', label: 'Shifts', icon: Clock, roles: ['cashier'] },
    { to: '/settings', label: 'More', icon: Menu, roles: ['cashier'] },
  ],
}

/** Page titles for the top bar */
export function titleForPath(pathname: string): string {
  const map: [string, string][] = [
    ['/dashboard', 'Dashboard'],
    ['/pos', 'Cashier Mode'],
    ['/sales/', 'Transaction'],
    ['/sales', 'Sales History'],
    ['/shifts', 'Shifts'],
    ['/products', 'Products'],
    ['/categories', 'Categories'],
    ['/inventory', 'Inventory'],
    ['/reports', 'Sales Reports'],
    ['/settings/printer', 'Printer Settings'],
    ['/settings/users', 'Users & Permissions'],
    ['/settings/business', 'Business Settings'],
    ['/settings/sample-data', 'Sample Data'],
    ['/sync', 'Connection'],
    ['/settings', 'Settings'],
  ]
  return map.find(([p]) => pathname.startsWith(p))?.[1] ?? 'Air Dalam Tin'
}
