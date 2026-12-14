import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  TrendingUp, ShoppingBag, Package, Wallet,
  BarChart2, AlertCircle, ArrowUpRight,
} from 'lucide-react';

import { PageContainer, Section } from '@/components/ui';
import { formatCurrency } from '@/utils/formatCurrency';
import {
  KpiCardSkeleton,
  EmptyState,
  ErrorState,
} from '@/features/reports/components/ChartPrimitives';
import { ReportFilterBar } from '@/features/reports/components/ReportFilterBar';
import { SalesReportPanel }     from '@/features/reports/components/SalesReportPanel';
import { StockReportPanel }     from '@/features/reports/components/StockReportPanel';
import { PurchasesReportPanel } from '@/features/reports/components/PurchasesReportPanel';
import { CashReportPanel }      from '@/features/reports/components/CashReportPanel';
import { useDashboard }         from '@/features/reports/hooks/useDashboard';
import { useDashboardFilters }  from '@/features/reports/hooks/useDashboardFilters';
import { OnboardingQuickStart } from '@/components/dashboard/OnboardingQuickStart';
import { useInterfaceStore } from '@/store/interface.store';
import { useAuthStore } from '@/store/auth.store';
import { branchesApi } from '@/api/branches.api';
import { queryKeys } from '@/api/queryKeys';
import styles from './ReportsPage.module.css';

type ReportTab = 'overview' | 'sales' | 'stock' | 'purchases' | 'cash';

const TABS: { id: ReportTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview',  label: 'Dashboard', icon: <BarChart2   size={14} /> },
  { id: 'sales',     label: 'Ventas',    icon: <TrendingUp  size={14} /> },
  { id: 'stock',     label: 'Stock',     icon: <Package     size={14} /> },
  { id: 'purchases', label: 'Compras',   icon: <ShoppingBag size={14} /> },
  { id: 'cash',      label: 'Caja',      icon: <Wallet      size={14} /> },
];

function TabNav({ activeTab, onChange }: { activeTab: ReportTab; onChange: (t: ReportTab) => void }) {
  return (
    <nav className={styles.tabNav} aria-label="Reportes">
      {TABS.map(t => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={clsx(styles.tabBtn, activeTab === t.id && styles.tabBtnActive)}
        >
          {t.icon}{t.label}
        </button>
      ))}
    </nav>
  );
}

function OverviewTab({ branchId, onTabChange }: { branchId?: string; onTabChange: (tab: ReportTab) => void }) {
  const navigate = useNavigate();
  const { dashboard, isLoading, isError, refetch } = useDashboard(branchId, true);

  if (isLoading) {
    return (
      <div className={styles.kpiSkeletonGrid}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
          <KpiCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message="No se pudieron cargar los datos del dashboard."
        onRetry={refetch}
      />
    );
  }

  if (!dashboard) {
    return <EmptyState message="No hay datos disponibles para el período." icon={<AlertCircle size={32} />} />;
  }

  const money = (value?: number) => value == null ? '—' : formatCurrency(value);
  const sellers = [...(dashboard.topSellers ?? [])].sort((a, b) => b.totalUnitsSold - a.totalUnitsSold).slice(0, 5);
  const maxUnits = Math.max(1, ...sellers.map(item => item.totalUnitsSold));
  const alerts = dashboard.lowStockAlerts ?? [];
  const updatedAt = new Date(dashboard.generatedAt);

  return (
    <div className={styles.overview}>
      <div className={styles.overviewHeading}><h2>La operación de hoy</h2>{!Number.isNaN(updatedAt.getTime()) && <span>Actualizado {updatedAt.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>}</div>
      <div className={styles.metricsWrap}>
        <div className={clsx(styles.metricBlock, styles.leadMetric)}><span>Ventas de hoy</span><strong>{money(dashboard.today?.revenue)}</strong><small>{dashboard.today?.orders ?? '—'} pedidos · pesos argentinos</small></div>
        <div className={styles.metricBlock}><span>Efectivo en cajas</span><strong>{money(dashboard.today?.cashInDrawers)}</strong><small>Saldo disponible hoy</small></div>
        <div className={styles.metricBlock}><span>Compras de hoy</span><strong>{money(dashboard.today?.purchasesTotal)}</strong><small>Pagos a proveedores: {money(dashboard.today?.supplierPayments)}</small></div>
      </div>
      <div className={styles.dashboardGrid}>
        <section className={styles.panel} aria-labelledby="sellers-heading"><div className={styles.panelHeading}><div><h2 id="sellers-heading">Lo más vendido</h2><p>Este mes · unidades por variante</p></div><button className={styles.textAction} onClick={() => onTabChange('sales')}>Ver ventas <ArrowUpRight size={15} /></button></div>
          {sellers.length ? <ol className={styles.sellerList}>{sellers.map(item => <li key={item.variantId}><div className={styles.sellerRow}><div><span>{item.name}</span><small>{item.sku}</small></div><strong>{item.totalUnitsSold.toLocaleString('es-AR')} <small>un.</small></strong></div><div className={styles.barTrack}><div style={{ width: (item.totalUnitsSold / maxUnits * 100) + '%' }} /></div></li>)}</ol> : <p className={styles.emptyMessage}>Todavía no hay productos vendidos este mes. Las ventas aparecerán acá cuando se registren.</p>}
        </section>
        <section className={styles.panel} aria-labelledby="pending-heading"><div className={styles.panelHeading}><div><h2 id="pending-heading">Para resolver</h2><p>Despachos, reposición y proveedores</p></div></div>
          <button className={styles.taskRow} onClick={() => navigate('/admin/delivery')}><div><span>Pedidos por despachar</span><small>{dashboard.pendingOrders ? 'Continuar con la preparación' : 'Sin despachos pendientes'}</small></div><strong>{dashboard.pendingOrders ?? '—'}</strong><ArrowUpRight size={16} /></button>
          <button className={styles.taskRow} onClick={() => onTabChange('stock')}><div><span>Variantes con stock bajo</span><small>{alerts.length ? 'Revisar talles y colores' : 'Sin alertas de reposición'}</small></div><strong className={alerts.length ? styles.warning : undefined}>{alerts.length}</strong><ArrowUpRight size={16} /></button>
          <div className={styles.payable}><span>Deuda con proveedores</span><strong>{money(dashboard.supplierPayableBalance)}</strong><small>Deuda de compras del mes: {money(dashboard.thisMonth?.purchasesDebt)}</small></div>
        </section>
      </div>
      <section className={styles.monthPanel} aria-labelledby="month-heading"><div className={styles.panelHeading}><h2 id="month-heading">El mes en números</h2><span>Mes actual · ARS</span></div><div className={styles.monthMetrics}><div className={styles.metricBlock}><span>Ventas del mes</span><strong>{money(dashboard.thisMonth?.revenue)}</strong><small>{dashboard.thisMonth?.orders ?? '—'} pedidos</small></div><div className={styles.metricBlock}><span>Compras del mes</span><strong>{money(dashboard.thisMonth?.purchasesTotal)}</strong><small>Pagado: {money(dashboard.thisMonth?.purchasesPaid)}</small></div><div className={styles.metricBlock}><span>Egresos de tesorería</span><strong>{money(dashboard.thisMonth?.cashExpenses)}</strong><small>Neto: {money(dashboard.thisMonth?.netCash)}</small></div></div></section>
    </div>
  );
}

type HomeMetric = 'revenue' | 'orders' | 'units';

function getCurrentArgentinaHour() {
  return Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    hour12: false,
  }).format(new Date()));
}

function HourlySalesChart({ metric, buckets }: { metric: HomeMetric; buckets: { hour: number; revenue: number; orders: number; units: number }[] }) {
  const currentHour = getCurrentArgentinaHour();
  const endHour = Math.min(23, Math.max(14, currentHour));
  const valuesByHour = new Map(buckets.map(bucket => [bucket.hour, bucket]));
  const points = Array.from({ length: endHour - 8 }, (_, index) => {
    const hour = index + 9;
    const row = valuesByHour.get(hour);
    return { hour, value: row?.[metric] ?? 0 };
  });
  const values = points.map(point => point.value);
  const rawMax = Math.max(0, ...values);
  const stepBase = rawMax > 0 ? 10 ** Math.floor(Math.log10(rawMax / 3)) : 1;
  const step = rawMax > 0 ? Math.ceil(rawMax / (stepBase * 3)) * stepBase : 1;
  const chartMax = step * 3;
  const width = 640;
  const height = 164;
  const left = metric === 'revenue' ? 82 : 54;
  const right = 12;
  const top = 12;
  const bottom = 26;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const xAt = (index: number) => points.length <= 1 ? left + plotWidth / 2 : left + (index / (points.length - 1)) * plotWidth;
  const yAt = (value: number) => top + plotHeight - (chartMax > 0 ? value / chartMax : 0) * plotHeight;
  const polyline = points.map((point, index) => `${xAt(index)},${yAt(point.value)}`).join(' ');
  const fmt = metric === 'revenue'
    ? (value: number) => formatCurrency(value).replace(',00', '')
    : (value: number) => Math.round(value).toLocaleString('es-AR');

  return (
    <svg className={styles.salesChart} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${metric === 'revenue' ? 'Ventas' : metric === 'orders' ? 'Operaciones' : 'Unidades'} por hora`} preserveAspectRatio="none">
      {[3, 2, 1, 0].map(tick => {
        const value = step * tick;
        const y = yAt(value);
        return <g key={tick}>
          <line x1={left} x2={width - right} y1={y} y2={y} className={styles.chartGridLine} />
          <text x={left - 8} y={y + 3} textAnchor="end" className={styles.chartAxisLabel}>{fmt(value)}</text>
        </g>;
      })}
      {points.length > 1 && <polyline points={polyline} className={styles.chartLine} />}
      {points.map((point, index) => <text key={point.hour} x={xAt(index)} y={height - 5} textAnchor="middle" className={styles.chartAxisLabel}>{String(point.hour).padStart(2, '0')}:00</text>)}
    </svg>
  );
}

function RedesignHome({ branchId }: { branchId?: string }) {
  const navigate = useNavigate();
  const { dashboard, isLoading, isError, refetch } = useDashboard(branchId, true);
  const [metric, setMetric] = useState<HomeMetric>('revenue');
  const { data: branchResponse } = useQuery({
    queryKey: queryKeys.branches.all(),
    queryFn: () => branchesApi.getBranches({ pageSize: 100 }),
    staleTime: 1000 * 60 * 10,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F9') {
        event.preventDefault();
        navigate('/pos');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  if (isLoading) return <div className={styles.homeSkeleton} aria-label="Cargando operación de hoy"><div /><div /></div>;
  if (isError) return <ErrorState message="No se pudieron cargar los datos de hoy." onRetry={refetch} />;
  if (!dashboard) return <EmptyState message="No hay datos disponibles para el día de hoy." icon={<AlertCircle size={32} />} />;

  const money = (value?: number) => value == null ? '—' : formatCurrency(value);
  const alerts = dashboard.lowStockAlerts ?? [];
  const sizeRun = dashboard.lowStockSizeRun;
  const branchName = branchResponse?.data?.find(branch => branch.id === branchId)?.name;
  const locationLabel = branchName || (branchId ? 'Sucursal activa' : 'Casa central');
  const updatedAt = new Date(dashboard.generatedAt);
  const updatedLabel = Number.isNaN(updatedAt.getTime()) ? '' : updatedAt.toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit' });
  const todayLabel = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const unitTotal = dashboard.today?.units ?? (dashboard.today?.hourlySales ?? []).reduce((sum, bucket) => sum + bucket.units, 0);
  const pendingOrders = dashboard.pendingOrders ?? 0;
  const supplierBalance = dashboard.supplierPayableBalance ?? 0;
  const queueCount = pendingOrders + alerts.length + (supplierBalance > 0 ? 1 : 0);
  const lowQuantities = alerts.map(alert => alert.availableQuantity);
  const lowRange = lowQuantities.length ? `${Math.min(...lowQuantities)}–${Math.max(...lowQuantities)}` : '0';
  const sizeCells = Array.from({ length: 5 }, (_, index) => sizeRun?.variants[index] ?? null);

  return (
    <div className={styles.redesignHome}>
      <header className={styles.homeHeading}>
        <div className={styles.homeTitleCopy}>
          <p className={styles.homeEyebrow}>Operación / <strong>Hoy</strong></p>
          <h1>Operación de hoy</h1>
          <p className={styles.homeSubtitle}>{locationLabel} · {todayLabel}{dashboard.today?.openCashShift != null ? ` · turno de caja ${dashboard.today.openCashShift ? 'abierto' : 'cerrado'}` : ''}</p>
        </div>
        <button type="button" className={styles.homePrimaryAction} onClick={() => navigate('/pos')}><span>Iniciar venta</span><kbd>F9</kbd></button>
      </header>

      <div className={styles.homeMainGrid}>
        <section className={clsx(styles.homePanel, styles.salesPanel)} aria-labelledby="today-sales-title">
          <header className={styles.homePanelHeading}>
            <div><h2 id="today-sales-title">Ritmo de ventas</h2><p>{metric === 'revenue' ? `Importe por hora · ${locationLabel}` : `${metric === 'orders' ? 'Operaciones' : 'Unidades'} por hora · ${locationLabel}`}</p></div>
            <span className={styles.freshness}>{updatedLabel ? `Actualizado ${updatedLabel}` : 'Actualizado recientemente'}</span>
          </header>
          <div className={styles.chartCopy}><span>{metric === 'revenue' ? 'Importe de ventas por hora · ARS' : `${metric === 'orders' ? 'Operaciones registradas' : 'Unidades vendidas'} por hora`}</span></div>
          <HourlySalesChart metric={metric} buckets={dashboard.today?.hourlySales ?? []} />
          <div className={styles.chartLegend}><span><i /> Hoy</span><span>09:00 <b>·</b> {`${Math.min(23, Math.max(14, getCurrentArgentinaHour())).toString().padStart(2, '0')}:00`}</span></div>
          <div className={styles.salesTabs} role="tablist" aria-label="Métrica del gráfico">
            <button type="button" role="tab" aria-selected={metric === 'revenue'} onClick={() => setMetric('revenue')}><span>Ventas</span><strong>{money(dashboard.today?.revenue)}</strong></button>
            <button type="button" role="tab" aria-selected={metric === 'orders'} onClick={() => setMetric('orders')}><span>Operaciones</span><strong>{dashboard.today?.orders.toLocaleString('es-AR') ?? '—'}</strong></button>
            <button type="button" role="tab" aria-selected={metric === 'units'} onClick={() => setMetric('units')}><span>Unidades</span><strong>{unitTotal.toLocaleString('es-AR')}</strong></button>
          </div>
        </section>

        <section className={clsx(styles.homePanel, styles.workQueue)} aria-labelledby="home-queue-title">
          <header className={styles.homePanelHeading}>
            <div><h2 id="home-queue-title">Para resolver</h2><p>Tareas abiertas en esta sucursal</p></div>
            <span className={styles.queueCount}>{queueCount} abiertas</span>
          </header>
          <button type="button" className={styles.homeQueueRow} onClick={() => navigate('/admin/delivery')}>
            <span className={styles.queueIndicator} />
            <span className={styles.queueCopy}><strong>{pendingOrders} pedidos por preparar</strong><small>{pendingOrders ? 'Prioridad: los más antiguos primero' : 'No hay pedidos pendientes de despacho'}</small></span>
            <span className={styles.queueArrow} aria-hidden="true">→</span>
          </button>
          <button type="button" className={styles.homeQueueRow} onClick={() => navigate('/admin/inventory')}>
            <span className={clsx(styles.queueIndicator, alerts.length > 0 && styles.queueIndicatorWarn)} />
            <span className={styles.queueCopy}><strong>{alerts.length} variantes para revisar</strong><small>{alerts.length ? `Quedan ${lowRange} unidades disponibles` : 'No hay variantes bajo el punto de reposición'}</small></span>
            <span className={styles.queueArrow} aria-hidden="true">→</span>
          </button>
          <button type="button" className={styles.homeQueueRow} onClick={() => navigate('/admin/finance/current-accounts')}>
            <span className={styles.queueIndicator} />
            <span className={styles.queueCopy}><strong>Deuda con proveedores</strong><small>{supplierBalance > 0 ? `Saldo pendiente · ${money(supplierBalance)}` : 'Sin saldo pendiente informado'}</small></span>
            <span className={styles.queueArrow} aria-hidden="true">→</span>
          </button>
          <button type="button" className={styles.homeTextAction} onClick={() => navigate('/admin/sales')}>Ver todas las tareas <span aria-hidden="true">→</span></button>
        </section>
      </div>

      <section className={clsx(styles.homePanel, styles.stockPanel)} aria-labelledby="home-stock-title">
        <header className={styles.homePanelHeading}>
          <h2 id="home-stock-title">Talles con poca disponibilidad</h2>
          <button type="button" className={styles.homeTextAction} onClick={() => navigate('/admin/inventory')}>Abrir inventario <span aria-hidden="true">→</span></button>
        </header>
        {sizeRun ? <>
          <div className={styles.sizeFocus}>
            <div><span className={styles.sizeSwatch} /><span><strong>{sizeRun.productName}</strong><small>{sizeRun.color || 'Color sin especificar'} · SKU {sizeRun.variants[0]?.sku}</small></span></div>
            <span className={styles.stockLocation}>{branchId ? `Depósito ${sizeRun.branchName || locationLabel}` : 'Todos los depósitos'}</span>
          </div>
          <div className={styles.sizeRun} aria-label="Disponibilidad por talle">
            {sizeCells.map((variant, index) => variant ? <div key={variant.variantId} className={clsx(styles.sizeCell, variant.availableQuantity <= variant.reorderPoint && styles.sizeCellLow)}>
              <span>{variant.size}</span><strong>{variant.availableQuantity.toLocaleString('es-AR')}</strong><small>{variant.availableQuantity <= variant.reorderPoint ? 'Revisar' : 'unid.'}</small>
            </div> : <div key={`empty-size-${index}`} className={styles.sizeCell}><span>—</span><strong>—</strong><small> </small></div>)}
          </div>
        </> : <p className={styles.homeEmpty}>No hay talles disponibles para mostrar en esta selección.</p>}
      </section>
    </div>
  );
}

export default function ReportsPage() {
  const location = useLocation();
  const requestedTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState<ReportTab>(requestedTab && TABS.some(tab => tab.id === requestedTab) ? requestedTab as ReportTab : 'overview');
  const filters = useDashboardFilters();
  const { branchId, from, to } = filters;
  const interfaceVersion = useInterfaceStore((state) => state.version);
  const userBranchId = useAuthStore((state) => state.user?.branchId);
  const isRedesignHome = interfaceVersion === 'redesign' && location.pathname === '/admin';
  const dashboardBranchId = branchId || (isRedesignHome ? userBranchId || '' : '');

  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['reports'] });
    setTimeout(() => setIsRefreshing(false), 400);
  };

  return (
    <PageContainer
      title={isRedesignHome ? undefined : 'Dashboard'}
      className={clsx(styles.page, isRedesignHome && styles.redesignPage)}
      subtitle="Ventas, stock y caja de tu negocio. Hora Argentina."
    >

      {!isRedesignHome && <TabNav activeTab={activeTab} onChange={setActiveTab} />}
      {!isRedesignHome && <ReportFilterBar
        filters={filters}
        showDates={activeTab !== 'overview' && activeTab !== 'stock'}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />}

      {activeTab === 'overview' && isRedesignHome && <RedesignHome branchId={dashboardBranchId || undefined} />}
      {activeTab === 'overview' && !isRedesignHome && <Section><OverviewTab branchId={branchId || undefined} onTabChange={setActiveTab} /></Section>}
      {activeTab === 'sales'     && <Section><SalesReportPanel from={from} to={to} branchId={branchId || undefined} /></Section>}
      {activeTab === 'stock'     && <Section><StockReportPanel branchId={branchId || undefined} /></Section>}
      {activeTab === 'purchases' && <Section><PurchasesReportPanel from={from} to={to} branchId={branchId || undefined} /></Section>}
      {activeTab === 'cash'      && <Section><CashReportPanel from={from} to={to} branchId={branchId || undefined} /></Section>}
      {!isRedesignHome && <OnboardingQuickStart />}
    </PageContainer>
  );
}
