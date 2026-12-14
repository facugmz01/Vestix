import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, HelpCircle, Menu, Moon, Search, Sun, X } from 'lucide-react';
import clsx from 'clsx';
import { REDESIGN_NAV_SEGMENTS } from '@/navigation/redesignNav';
import { useBreadcrumbs } from '@/navigation/useBreadcrumbs';
import { useGlobalSearchStore } from '@/store/globalSearch.store';
import { useThemeStore } from '@/store/theme.store';
import { useAuthStore } from '@/store/auth.store';
import { usePermissions } from '@/rbac/usePermissions';
import { APP_CONFIG } from '@/config/app.config';
import { authApi } from '@/api/auth.api';
import { SyncStatusIndicator } from '@/features/offline/components/SyncStatusIndicator';
import { GlobalSearchModal } from './GlobalSearchModal';
import styles from './RedesignAdminLayout.module.css';

export function RedesignAdminLayout() {
  const location = useLocation();
  const { can, canAny } = usePermissions();
  const segments = REDESIGN_NAV_SEGMENTS
    .map((segment) => ({ ...segment, items: segment.items.filter((item) => canAny(...item.permissions)) }))
    .filter((segment) => segment.items.length > 0);
  const breadcrumbs = useBreadcrumbs();
  const user = useAuthStore((state) => state.user);
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const openSearch = useGlobalSearchStore((state) => state.open);
  const { theme, toggleTheme } = useThemeStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);

  useEffect(() => {
    document.documentElement.classList.add('redesign-active');
    return () => document.documentElement.classList.remove('redesign-active');
  }, []);

  useEffect(() => {
    const main = document.getElementById('redesign-main-content');
    if (main) main.scrollTop = 0;
    window.dispatchEvent(new Event('resize'));
  }, [location.pathname]);
  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  const handleLogout = () => { void authApi.logout(); clearAuth(); };
  const destinationFor = (id: string, fallback: string) => {
    if (id === 'customers-returns' && !can('read', 'Customers')) return '/admin/returns';
    if (id === 'advanced-admin') {
      if (can('manage', 'Users')) return '/admin/users';
      if (can('manage', 'Settings')) return '/admin/roles';
      return '/admin/backups';
    }
    return fallback;
  };

  return (
    <div className={styles.root}>
      <GlobalSearchModal />
      {mobileOpen && <button type="button" className={styles.backdrop} aria-label="Cerrar navegación" onClick={() => setMobileOpen(false)} />}
      <aside className={clsx(styles.sidebar, mobileOpen && styles.sidebarOpen)} aria-label="Navegación principal">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            <svg viewBox="0 0 32 32" focusable="false"><path d="M6 7h20L21 25H11L6 7Z" /><path d="m11 12 5 10 5-10M10 9h12" /></svg>
          </span>
          <span className={styles.brandWord}>{APP_CONFIG.appName}</span>
          <button type="button" className={styles.mobileClose} onClick={() => setMobileOpen(false)} aria-label="Cerrar menú"><X size={18} /></button>
        </div>
        <div className={styles.branch}>
          <span className={styles.branchMark} aria-hidden="true">{user?.branchId ? 'S' : 'C'}</span>
          <span className={styles.branchCopy}><strong>{user?.branchId ? 'Sucursal activa' : 'Casa central'}</strong><small>Vestix ERP</small></span>
          <ChevronDown size={15} aria-hidden="true" />
        </div>
        <nav className={styles.navigation} aria-label="Secciones">
          {segments.map((segment) => (
            <section className={styles.segment} key={segment.id}>
              <h2>{segment.label}</h2>
              <div className={styles.segmentItems}>
                {segment.items.map((item) => {
                  const active = item.id === 'home'
                    ? location.pathname === '/admin'
                    : item.activePaths.some((path) => location.pathname === path || location.pathname.startsWith(path + '/'));
                  return (
                    <NavLink
                      key={item.id}
                      to={destinationFor(item.id, item.to)}
                      end={item.id === 'home'}
                      aria-current={active ? 'page' : undefined}
                      className={clsx(styles.navItem, active && styles.navItemActive)}
                      onClick={() => setMobileOpen(false)}
                    >
                      <item.icon size={16} aria-hidden="true" /><span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          <div className={styles.syncCopy}>
            <span className={styles.syncDot} aria-hidden="true" />
            <span><strong>Sincronización</strong><small>Estado de la conexión</small></span>
            <SyncStatusIndicator />
          </div>
          <div className={styles.sidebarUser}>
            <Link to="/admin/profile" className={styles.sidebarUserLink} title={user?.fullName ?? 'Mi perfil'}>
              <span className={styles.userAvatar}>{user?.fullName?.[0]?.toUpperCase() ?? user?.email?.[0]?.toUpperCase() ?? 'U'}</span>
              <span className={styles.sidebarUserCopy}><strong>{user?.fullName ?? 'Usuario'}</strong><small>{user?.role ?? user?.email ?? 'Cuenta ERP'}</small></span>
            </Link>
            <button type="button" className={styles.logoutButton} onClick={handleLogout} aria-label="Cerrar sesión" title="Cerrar sesión"><span aria-hidden="true">↗</span></button>
          </div>
        </div>
      </aside>
      <div className={styles.canvas}>
        <header className={styles.topbar}>
          <button type="button" className={styles.menuButton} onClick={() => setMobileOpen(true)} aria-label="Abrir menú"><Menu size={19} /></button>
          <nav className={styles.breadcrumbs} aria-label="Ruta de navegación">
            <Link to="/admin">Vestix</Link>
            {breadcrumbs.slice(-2).map((crumb, index, list) => (
              <span className={styles.crumbItem} key={crumb.to + '-' + index}>
                <ChevronRight size={13} aria-hidden="true" />
                {index === list.length - 1 ? <strong>{crumb.label}</strong> : <Link to={crumb.to}>{crumb.label}</Link>}
              </span>
            ))}
          </nav>
          <button type="button" className={styles.searchButton} onClick={openSearch} aria-label="Buscar productos y ventas (Ctrl K)">
            <Search size={15} aria-hidden="true" /><span>Buscar productos, ventas...</span><kbd>Ctrl K</kbd>
          </button>
          <div className={styles.topbarActions}>
            <button type="button" className={styles.iconButton} onClick={toggleTheme} aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}>
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <span className={clsx(styles.topbarStatus, !isOnline && styles.topbarStatusOffline)} aria-live="polite">
              <span className={styles.topbarStatusDot} aria-hidden="true" />{isOnline ? 'En línea' : 'Sin conexión'}
            </span>
            <button type="button" className={clsx(styles.iconButton, styles.helpButton)} onClick={openSearch} aria-label="Ayuda y búsqueda" title="Ayuda">
              <HelpCircle size={18} aria-hidden="true" />
            </button>
          </div>
        </header>
        <main className={styles.main} id="redesign-main-content" tabIndex={-1}>
          <div className={styles.mainSheet}><div key={location.pathname} className={styles.pageTransition}><Outlet /></div></div>
        </main>
      </div>
    </div>
  );
}
