import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Building2,
  Grid,
  LayoutDashboard,
  Package,
  PanelsTopLeft,
  Percent,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type PermissionCheck = [action: string, subject: string];

export interface RedesignNavItem {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  permissions: PermissionCheck[];
  activePaths: string[];
}

export interface RedesignNavSegment {
  id: string;
  label: string;
  items: RedesignNavItem[];
}

/** Navigation order and labels mirror frontend/prototypes/redesign-v1/index.html. */
export const REDESIGN_NAV_SEGMENTS: RedesignNavSegment[] = [
  {
    id: 'operation',
    label: 'Operación',
    items: [
      { id: 'home', label: 'Inicio', to: '/admin', icon: LayoutDashboard, permissions: [['read', 'Reports']], activePaths: ['/admin'] },
      { id: 'catalog', label: 'Catálogo', to: '/admin/catalog', icon: BookOpen, permissions: [['read', 'Catalog']], activePaths: ['/admin/catalog'] },
      { id: 'inventory', label: 'Inventario', to: '/admin/inventory', icon: Package, permissions: [['read', 'Inventory']], activePaths: ['/admin/inventory'] },
      { id: 'catalog-data', label: 'Datos del catálogo', to: '/admin/attributes', icon: Grid, permissions: [['read', 'Catalog']], activePaths: ['/admin/attributes'] },
      { id: 'price-lists', label: 'Listas de precios', to: '/admin/price-lists', icon: Building2, permissions: [['read', 'Catalog']], activePaths: ['/admin/price-lists'] },
    ],
  },
  {
    id: 'more-modules',
    label: 'Más módulos',
    items: [
      {
        id: 'promotions-labels', label: 'Promos y etiquetas', to: '/admin/promotions', icon: Tag,
        permissions: [['read', 'Catalog']],
        activePaths: ['/admin/promotions', '/admin/collections', '/admin/barcodes', '/admin/label-templates', '/admin/pricing-calculator', '/admin/price-inquiry', '/admin/scanner'],
      },
      {
        id: 'movements-warehouses', label: 'Movimientos y depósitos', to: '/admin/inventory/movements', icon: Warehouse,
        permissions: [['read', 'Inventory']],
        activePaths: ['/admin/inventory/movements', '/admin/inventory/transfers', '/admin/inventory/reservations', '/admin/warehouses', '/admin/locations'],
      },
    ],
  },
  {
    id: 'attention',
    label: 'Atención',
    items: [
      { id: 'sales', label: 'Ventas y pedidos', to: '/admin/sales', icon: ShoppingCart, permissions: [['read', 'Sales']], activePaths: ['/admin/sales'] },
      { id: 'purchases', label: 'Compras', to: '/admin/purchasing', icon: ShoppingBag, permissions: [['read', 'Purchasing']], activePaths: ['/admin/purchasing'] },
      { id: 'suppliers', label: 'Proveedores', to: '/admin/suppliers', icon: Building2, permissions: [['read', 'Purchasing']], activePaths: ['/admin/suppliers'] },
      {
        id: 'customers-returns', label: 'Clientes y devoluciones', to: '/admin/customers', icon: Users,
        permissions: [['read', 'Customers'], ['read', 'Sales']], activePaths: ['/admin/customers', '/admin/returns', '/admin/loyalty', '/admin/gift-cards'],
      },
      { id: 'shipping', label: 'Envíos y carriers', to: '/admin/delivery', icon: Truck, permissions: [['read', 'Delivery']], activePaths: ['/admin/delivery'] },
      { id: 'finance', label: 'Caja y finanzas', to: '/admin/finance/treasury', icon: Wallet, permissions: [['read', 'Finance']], activePaths: ['/admin/finance', '/admin/cash-registers'] },
    ],
  },
  {
    id: 'management',
    label: 'Gestión',
    items: [
      {
        id: 'reports', label: 'Reportes', to: '/admin/reports', icon: BarChart3,
        permissions: [['read', 'Reports']], activePaths: ['/admin/reports', '/admin/audit', '/admin/sync', '/admin/storefront-metrics'],
      },
      {
        id: 'settings', label: 'Configuración', to: '/admin/settings', icon: Settings,
        permissions: [['manage', 'Settings']], activePaths: ['/admin/settings', '/admin/integrations', '/admin/notifications', '/admin/branches'],
      },
      {
        id: 'advanced-admin', label: 'Administración avanzada', to: '/admin/users', icon: PanelsTopLeft,
        permissions: [['manage', 'Users'], ['manage', 'Settings'], ['read', 'Backups']],
        activePaths: ['/admin/users', '/admin/roles', '/admin/backups'],
      },
    ],
  },
];
