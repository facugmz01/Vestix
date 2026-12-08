import { useQuery } from '@tanstack/react-query';
import { Eye, MapPin, PackageSearch, Users } from 'lucide-react';
import { reportsApi } from '@/api/reports.api';
import styles from './StorefrontReportPanel.module.css';

export function StorefrontReportPanel({ from, to }: { from: string; to: string }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', 'storefront', from, to],
    queryFn: () => reportsApi.getStorefrontAnalytics(from, to),
  });

  if (isLoading) return <p className={styles.message}>Cargando métricas de la tienda…</p>;
  if (isError) return <div className={styles.message}>No se pudieron cargar las métricas. <button onClick={() => void refetch()}>Reintentar</button></div>;

  const maxDaily = Math.max(1, ...(data?.daily ?? []).map(item => item.visits));
  return <div className={styles.root}>
    <div className={styles.kpis}>
      <article className={styles.kpi}><Users /><span>Visitas</span><strong>{data?.visits ?? 0}</strong></article>
      <article className={styles.kpi}><Eye /><span>Vistas de productos</span><strong>{data?.productViews ?? 0}</strong></article>
    </div>
    <div className={styles.grid}>
      <section className={styles.panel}>
        <h2>Visitas por día</h2>
        {data?.daily.length ? <div className={styles.daily}>{data.daily.map(item => <div className={styles.day} key={item.date} title={`${item.visits} visitas`}><div className={styles.bar}><i style={{ height: `${Math.max(5, item.visits / maxDaily * 100)}%` }} /></div><span>{new Date(`${item.date}T12:00:00`).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })}</span></div>)}</div> : <p className={styles.empty}>Todavía no hay visitas para este período.</p>}
      </section>
      <section className={styles.panel}>
        <h2><PackageSearch size={17} /> Productos más vistos</h2>
        {data?.topProducts.length ? <ol className={styles.list}>{data.topProducts.map(item => <li key={item.productId}><span>{item.name}</span><strong>{item.views}</strong></li>)}</ol> : <p className={styles.empty}>Todavía no hay vistas de productos.</p>}
      </section>
      <section className={styles.panel}>
        <h2><MapPin size={17} /> Ubicaciones aproximadas</h2>
        {data?.locations.length ? <ol className={styles.list}>{data.locations.map((item, index) => <li key={`${item.country}-${item.region}-${item.city}-${index}`}><span>{[item.city, item.region, item.country].filter(Boolean).join(', ') || 'Ubicación desconocida'}</span><strong>{item.views}</strong></li>)}</ol> : <p className={styles.empty}>El servidor todavía no recibe datos de ubicación.</p>}
        <p className={styles.note}>La ubicación depende de los datos aproximados que entrega el proxy de la tienda.</p>
      </section>
    </div>
  </div>;
}
