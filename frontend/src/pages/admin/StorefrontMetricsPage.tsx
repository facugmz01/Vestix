import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PageContainer, Section } from '@/components/ui';
import { ReportFilterBar } from '@/features/reports/components/ReportFilterBar';
import { StorefrontReportPanel } from '@/features/reports/components/StorefrontReportPanel';
import { useDashboardFilters } from '@/features/reports/hooks/useDashboardFilters';
import styles from './ReportsPage.module.css';

export default function StorefrontMetricsPage() {
  const filters = useDashboardFilters();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ['reports', 'storefront'] });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <PageContainer
      title="Métricas de tienda"
      className={styles.page}
      subtitle="Visitas, ubicaciones aproximadas y productos más vistos."
    >
      <ReportFilterBar
        filters={filters}
        showBranch={false}
        showDates
        onRefresh={() => void refresh()}
        isRefreshing={isRefreshing}
      />
      <Section>
        <StorefrontReportPanel from={filters.from} to={filters.to} />
      </Section>
    </PageContainer>
  );
}
