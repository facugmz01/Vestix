import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { Sidebar }     from './Sidebar';
import { TopBar }      from './TopBar';
import { MobileNav }   from './MobileNav';
import { GlobalSearchModal } from './GlobalSearchModal';
import { useSidebarStore } from '@/store/sidebar.store';
import { useInterfaceStore } from '@/store/interface.store';
import { RedesignAdminLayout } from './RedesignAdminLayout';
import styles from './AdminLayout.module.css';

export function AdminLayout() {
  const isCollapsed = useSidebarStore((s) => s.isCollapsed);
  const interfaceVersion = useInterfaceStore((s) => s.version);
  const location = useLocation();

  // Trigger window resize event when sidebar collapses or expands
  // This allows charts (Recharts) and data grids to resize smoothly without layout shift
  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 320); // match sidebar transition duration
    return () => clearTimeout(timer);
  }, [isCollapsed]);

  // Reset scroll to top on route change
  useEffect(() => {
    const mainEl = document.getElementById('main-content-area');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
  }, [location.pathname]);

  if (interfaceVersion === 'redesign') return <RedesignAdminLayout />;

  return (
    <div className={clsx('spatial-workspace', styles.workspace)}>
      <GlobalSearchModal />

      {/* Desktop Sidebar Container */}
      <aside className={clsx(styles.sidebarWrapper, isCollapsed && styles.sidebarWrapperCollapsed)}>
        <Sidebar />
      </aside>

      {/* Main content canvas */}
      <div className={styles.canvas}>
        <TopBar />
        <main className={styles.content} id="main-content-area" tabIndex={-1}>
          <div key={location.pathname} className={clsx('page-transition', styles.pageTransition)}>
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile bottom nav & slide-over drawer */}
      <MobileNav />
    </div>
  );
}
