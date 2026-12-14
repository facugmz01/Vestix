import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Package, LayoutGrid, List, TableProperties,
  Edit2, Trash2, Tag, Globe, Archive, Copy, ImageIcon,
  Maximize2, X, MoreHorizontal, Download, Eye, Layers, Search
} from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';

import {
  PageContainer, Pagination, EmptyState, ApiErrorDisplay,
  TableSkeleton, ConfirmDialog, SearchInput, Button, SafeImage
} from '@/components/ui';

import { productsApi } from '@/api/products.api';
import { branchesApi } from '@/api/branches.api';
import { priceListsApi } from '@/api/priceLists.api';
import { queryKeys } from '@/api/queryKeys';
import { normalizeImageUrl, resolveFirstProductImage } from '@/utils/imageUrl';
import { formatCurrency } from '@/utils/formatCurrency';
import type { Product, ProductVariant, PriceList } from '@/types';
import { ActionGuard } from '@/rbac/ActionGuard';
import { useInterfaceStore } from '@/store/interface.store';
import { useAuthStore } from '@/store/auth.store';

import { ProductDetailDrawer } from '@/features/products/components/ProductDetailDrawer';
import { ProductTable } from '@/features/products/components/ProductTable';
import { ProductUnifiedTable, calculateVariantPriceInList } from '@/features/products/components/ProductUnifiedTable';
import { ImportProductsModal } from '@/features/products/components/ImportProductsModal';
import { BulkPriceUpdaterModal } from '@/features/products/components/BulkPriceUpdaterModal';
import styles from './CatalogPage.module.css';

function StatusPill({ isActive, isPublished }: { isActive: boolean; isPublished: boolean }) {
  if (!isActive) {
    return (
      <span className={clsx(styles.pill, styles.pillInactive)}>
        <Archive size={10} /> Inactivo
      </span>
    );
  }
  if (isPublished) {
    return (
      <span className={clsx(styles.pill, styles.pillPublished)}>
        <Globe size={10} /> Publicado
      </span>
    );
  }
  return (
    <span className={clsx(styles.pill, styles.pillDraft)}>
      <Tag size={10} /> Borrador
    </span>
  );
}

function getProductCostLabel(product: Product): string | null {
  const minCost = product.priceRange?.minCost ?? product.costPrice ?? 0;
  const maxCost = product.priceRange?.maxCost ?? product.costPrice ?? 0;
  if (maxCost <= 0) return null;
  return minCost === maxCost
    ? formatCurrency(minCost)
    : `${formatCurrency(minCost)} - ${formatCurrency(maxCost)}`;
}

function ProductCard({
  product,
  priceLists,
  selectedPriceListId,
  onView,
  onEdit,
  onDelete,
  onDuplicate,
  onPreviewImage,
}: {
  product: Product;
  priceLists: PriceList[];
  selectedPriceListId?: string;
  onView: (p: Product) => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onDuplicate?: (p: Product) => void;
  onPreviewImage?: (src: string, name: string, sku?: string, images?: string[]) => void;
}) {
  const cat = (product as any).category?.name || '—';
  const totalStock = product.totalStock ?? (product.variants || []).reduce((acc, v) => acc + (v.stock?.available ?? 0), 0);
  const imgSrc = resolveFirstProductImage(product.images);
  const firstVariant = product.variants?.[0] || ({
    id: '',
    productId: product.id,
    sku: product.baseSku,
    basePrice: product.basePrice,
    costPrice: product.costPrice,
  } as any);
  const costLabel = getProductCostLabel(product);

  // Active price lists to display: if a filter is chosen, show only that one; otherwise show up to 2 active lists
  const activeLists = selectedPriceListId
    ? priceLists.filter(pl => pl.id === selectedPriceListId)
    : priceLists.slice(0, 2);

  return (
    <div className={styles.card} onClick={() => onView(product)}>
      <div className={styles.cardImage}>
        <SafeImage
          src={imgSrc}
          alt={product.name}
          className={styles.cardImg}
          fallback={
            <div className={styles.cardPlaceholder}>
              <Package size={36} />
            </div>
          }
        />

        <div className={styles.cardActions}>
          {imgSrc && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const images = (product.images || []).map(normalizeImageUrl).filter((image): image is string => Boolean(image));
                onPreviewImage?.(imgSrc, product.name, product.baseSku, images.length ? images : [imgSrc]);
              }}
              className={clsx(styles.cardActionBtn, styles.cardActionBtnZoom)}
              title="Ver imagen en tamaño completo"
              aria-label={`Ver foto de ${product.name}`}
            >
              <Maximize2 size={14} />
            </button>
          )}
          <ActionGuard action="create" subject="Catalog">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDuplicate?.(product); }}
              className={clsx(styles.cardActionBtn, styles.cardActionBtnDuplicate)}
              title="Duplicar producto"
              aria-label={`Duplicar ${product.name}`}
            >
              <Copy size={14} />
            </button>
          </ActionGuard>
          <ActionGuard action="manage" subject="Catalog">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onEdit(product); }}
              className={clsx(styles.cardActionBtn, styles.cardActionBtnEdit)}
              title="Editar producto"
              aria-label={`Editar ${product.name}`}
            >
              <Edit2 size={14} />
            </button>
          </ActionGuard>
          <ActionGuard action="manage" subject="Catalog">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDelete(product); }}
              className={clsx(styles.cardActionBtn, styles.cardActionBtnDanger)}
              title="Eliminar producto"
              aria-label={`Eliminar ${product.name}`}
            >
              <Trash2 size={14} />
            </button>
          </ActionGuard>
        </div>
      </div>

      <div className={styles.cardBody}>
        <p className={styles.cardName}>{product.name}</p>
        <p className={styles.cardCategory}>
          <Tag size={11} /> {cat}
        </p>

        <div className={styles.cardPricesRow}>
          {activeLists.length > 0 ? (
            activeLists.map(pl => {
              const variantPrices = (product.variants?.length ? product.variants : [firstVariant])
                .map(variant => calculateVariantPriceInList(variant, product.basePrice, pl).price);
              const minPrice = Math.min(...variantPrices);
              const maxPrice = Math.max(...variantPrices);
              return (
                <div key={pl.id} className={styles.cardPriceListItem}>
                  <span className={styles.cardPriceListLabel}>{pl.name}:</span>
                  <span className={styles.cardPriceListValue}>
                    {minPrice === maxPrice
                      ? formatCurrency(minPrice)
                      : `${formatCurrency(minPrice)} – ${formatCurrency(maxPrice)}`}
                  </span>
                </div>
              );
            })
          ) : (
            product.basePrice != null && product.basePrice > 0 ? (
              <span className={styles.cardPrice}>
                Venta: {formatCurrency(product.basePrice)}
              </span>
            ) : null
          )}
          {costLabel ? (
            <span className={styles.cardCost}>
              Costo: {costLabel}
            </span>
          ) : null}
        </div>

        <div className={styles.cardFooter}>
          <StatusPill isActive={product.isActive} isPublished={product.isPublished} />
          <span className={clsx(
            styles.cardStock,
            totalStock > 5 ? styles.cardStockOk : totalStock > 0 ? styles.cardStockLow : styles.cardStockZero
          )}>
            {totalStock > 0 ? `${totalStock} en stock` : 'Agotado'}
          </span>
        </div>
      </div>

      {product.variants && product.variants.length > 0 && (
        <div className={styles.variantChip}>
          {product.variants.length} variantes
        </div>
      )}
    </div>
  );
}

function SummaryBar({ products, globalTotal }: { products: Product[]; globalTotal: number }) {
  const inStock = products.filter(p => (p.totalStock ?? 0) > 0).length;
  const outOfStock = products.filter(p => (p.totalStock ?? 0) === 0).length;
  const totalUnits = products.reduce((acc, p) => acc + (p.totalStock ?? 0), 0);

  const stats = [
    { label: 'Total (Catálogo)', value: globalTotal, valueClass: styles.statValueAccent, boxClass: styles.statAccent },
    { label: 'Con Stock (pág)', value: inStock, valueClass: styles.statValueGreen, boxClass: styles.statGreen },
    { label: 'Sin Stock (pág)', value: outOfStock, valueClass: styles.statValueRed, boxClass: styles.statRed },
    { label: 'Unidades Disp. (pág)', value: totalUnits, valueClass: styles.statValueBlue, boxClass: styles.statBlue },
  ];

  return (
    <div className={styles.summary}>
      {stats.map(s => (
        <div key={s.label} className={clsx(styles.stat, s.boxClass)}>
          <span className={clsx(styles.statValue, s.valueClass)}>{s.value}</span>
          <span className={styles.statLabel}>{s.label}</span>
        </div>
      ))}
    </div>
  );
}

type RedesignCatalogViewProps = {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  categories: Array<{ id: string; name: string }>;
  brands: Array<{ id: string; name: string }>;
  priceLists: PriceList[];
  categoryId: string;
  setCategoryId: (value: string) => void;
  brandId: string;
  setBrandId: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  stockFilter: string;
  setStockFilter: (value: string) => void;
  selectedPriceListId: string;
  setSelectedPriceListId: (value: string) => void;
  search: string;
  setSearch: (value: string) => void;
  branchName: string;
  onNew: () => void;
  onImport: () => void;
  onBulkUpdate: () => void;
  onPublishAll: () => void;
  publishing: boolean;
  onExport: () => void;
  onView: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onDuplicate: (product: Product) => void;
  onOpenProductPhotos: (product: Product) => void;
};

function getProductSwatch(color?: string) {
  const value = (color || '').toLocaleLowerCase('es-AR');
  if (/verde|green|petroleo|petróleo/.test(value)) return '#28636b';
  if (/azul|blue|navy/.test(value)) return '#507a9f';
  if (/arena|beige|natural|camel/.test(value)) return '#aa9f8b';
  if (/blanco|white|tiza|gris|silver/.test(value)) return '#c5c8c5';
  if (/bordo|rojo|red|borgoña|violeta/.test(value)) return '#815064';
  if (/cuero|marrón|marron|brown|suela/.test(value)) return '#9a6b50';
  if (/negro|black/.test(value)) return '#34383a';
  return '#657c78';
}

function getProductImageUrls(images: unknown): string[] {
  let candidates: unknown[] = [];
  if (Array.isArray(images)) candidates = images;
  else if (typeof images === 'string' && images.trim()) {
    try {
      const parsed: unknown = JSON.parse(images);
      candidates = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      candidates = [images];
    }
  }
  return candidates.map(normalizeImageUrl).filter((image): image is string => Boolean(image));
}

function getCatalogProductImages(product: Product): string[] {
  const productImages = getProductImageUrls(product.images);
  const variantImages = (product.variants || [])
    .map((variant) => normalizeImageUrl(variant.imageUrl))
    .filter((image): image is string => Boolean(image));
  return Array.from(new Set([...productImages, ...variantImages]));
}

function RedesignCatalogView(props: RedesignCatalogViewProps) {
  const {
    products, total, page, pageSize, setPage, isLoading, error, onRetry,
    categories, brands, priceLists, categoryId, setCategoryId, brandId, setBrandId,
    statusFilter, setStatusFilter, stockFilter, setStockFilter,
    selectedPriceListId, setSelectedPriceListId, search, setSearch, branchName,
    onNew, onImport, onBulkUpdate, onPublishAll, publishing, onExport,
    onView, onEdit, onDelete, onDuplicate, onOpenProductPhotos,
  } = props;
  const navigate = useNavigate();
  const [draftSearch, setDraftSearch] = useState(search);

  useEffect(() => setDraftSearch(search), [search]);
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (draftSearch !== search) {
        setSearch(draftSearch);
        setPage(1);
      }
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [draftSearch, search, setSearch, setPage]);

  const activeCount = products.filter((product) => product.isActive).length;
  const variantCount = products.reduce((count, product) => count + (product.variants?.length || 0), 0);
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const shownPriceLists = selectedPriceListId && selectedPriceListId !== 'base'
    ? priceLists.filter((list) => list.id === selectedPriceListId)
    : selectedPriceListId === 'base' ? [] : priceLists;
  const showBasePrice = selectedPriceListId === 'base' || shownPriceLists.length === 0;

  const getDisplayPrice = (product: Product, list?: PriceList) => {
    const variants = product.variants || [];
    const prices = variants.length
      ? variants.map((variant) => list
        ? calculateVariantPriceInList(variant, product.basePrice, list).price
        : (variant.basePrice || product.basePrice || 0))
      : [list ? calculateVariantPriceInList({
        id: '', productId: product.id, sku: '', costPrice: product.costPrice || 0,
        basePrice: product.basePrice || 0, isActive: true,
      }, product.basePrice, list).price : (product.basePrice || 0)];
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    if (max <= 0) return '—';
    return min === max ? formatCurrency(min) : `${formatCurrency(min)} – ${formatCurrency(max)}`;
  };

  const renderActions = (product: Product) => (
    <div className={styles.redesignRowActions}>
      <ActionGuard action="manage" subject="Catalog">
        <button type="button" className={styles.redesignEditAction} onClick={() => onEdit(product)}>Editar</button>
      </ActionGuard>
      <details className={styles.redesignActionMenu}>
        <summary aria-label={`Más acciones para ${product.name}`} title="Más acciones"><MoreHorizontal size={18} /></summary>
        <div className={styles.redesignActionPopover} role="menu">
          <button type="button" role="menuitem" onClick={() => onView(product)}><Eye size={14} /> Ver ficha</button>
          <ActionGuard action="create" subject="Catalog"><button type="button" role="menuitem" onClick={() => onDuplicate(product)}><Copy size={14} /> Duplicar</button></ActionGuard>
          <ActionGuard action="manage" subject="Catalog"><button type="button" role="menuitem" onClick={() => navigate(`/admin/catalog/${product.id}/variants`)}><Layers size={14} /> Gestionar variantes</button></ActionGuard>
          <ActionGuard action="manage" subject="Catalog">
            <button type="button" role="menuitem" className={styles.redesignDeleteAction} onClick={() => onDelete(product)}><Trash2 size={14} /> Eliminar</button>
          </ActionGuard>
        </div>
      </details>
    </div>
  );

  const renderProductMeta = (product: Product) => {
    const variants = product.variants || [];
    const color = variants.find((variant) => variant.color)?.color;
    const images = getCatalogProductImages(product);
    const image = images[0] || resolveFirstProductImage(product.images);
    return (
      <div className={styles.redesignProductCell}>
        {image ? (
          <button type="button" className={styles.redesignProductThumbnail} onClick={() => onOpenProductPhotos(product)} aria-label={`Abrir galería de ${product.name}, ${images.length || 1} fotos`} title={`Ver ${images.length || 1} foto${images.length === 1 ? '' : 's'}`}>
            <SafeImage src={image} alt={`Miniatura de ${product.name}`} className={styles.redesignProductThumbnailImage} fallback={<Package size={17} />} />
            {images.length > 1 && <span>{images.length}</span>}
          </button>
        ) : (
          <span className={styles.redesignSwatch} style={{ backgroundColor: getProductSwatch(color) }} aria-hidden="true" />
        )}
        <span className={styles.redesignProductCopy}>
          <button type="button" className={styles.redesignProductName} onClick={() => onView(product)}>{product.name}</button>
          <small>{[product.baseSku, color].filter(Boolean).join(' · ') || 'Sin SKU'}</small>
        </span>
      </div>
    );
  };

  const renderStatus = (product: Product) => (
    <span className={clsx(styles.redesignStatus, !product.isActive && styles.redesignStatusInactive, product.isActive && !product.isPublished && styles.redesignStatusDraft)}>
      <i aria-hidden="true" />{!product.isActive ? 'Inactivo' : product.isPublished ? 'Publicado' : 'Borrador'}
    </span>
  );

  return (
    <section className={styles.redesignCatalog} aria-labelledby="redesignCatalogTitle">
      <header className={styles.redesignCatalogHeader}>
        <div className={styles.redesignCatalogHeading}>
          <p className={styles.redesignBreadcrumb}>Catálogo / <span>Productos</span></p>
          <h1 id="redesignCatalogTitle">Productos</h1>
          <p className={styles.redesignSubtitle}>Productos y variantes · {branchName} · datos actuales</p>
        </div>
        <div className={styles.redesignTitleActions}>
          <ActionGuard action="create" subject="Catalog"><button type="button" onClick={onImport}>Importar CSV</button></ActionGuard>
          <ActionGuard action="update" subject="Catalog"><button type="button" onClick={onBulkUpdate}>Actualización masiva</button></ActionGuard>
          <ActionGuard action="update" subject="Catalog"><button type="button" onClick={onPublishAll} disabled={publishing}>{publishing ? 'Publicando…' : 'Publicar todos'}</button></ActionGuard>
          <ActionGuard action="create" subject="Catalog"><button type="button" className={styles.redesignPrimaryAction} onClick={onNew}>Nuevo producto <Plus size={15} /></button></ActionGuard>
        </div>
      </header>

      <div className={styles.redesignCatalogSummary}>
        <strong>{activeCount}</strong><span>productos activos en página</span><i aria-hidden="true" /><strong>{variantCount}</strong><span>variantes en página</span>
      </div>

      <div className={styles.redesignCatalogFilters} aria-label="Filtros de productos">
        <div className={styles.redesignSearch}>
          <Search size={15} aria-hidden="true" />
          <input type="search" placeholder="Buscar" value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} aria-label="Buscar productos" />
        </div>
        <select value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1); }} aria-label="Filtrar por categoría">
          <option value="">Todas las categorías</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <select value={brandId} onChange={(event) => { setBrandId(event.target.value); setPage(1); }} aria-label="Filtrar por marca">
          <option value="">Todas las marcas</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option><option value="PUBLISHED">Publicado</option><option value="DRAFT">Borrador</option><option value="INACTIVE">Inactivo</option>
        </select>
        <select value={stockFilter} onChange={(event) => { setStockFilter(event.target.value); setPage(1); }} aria-label="Filtrar por stock">
          <option value="">Todo el stock</option><option value="IN_STOCK">Con stock</option><option value="LOW_STOCK">Stock bajo (≤ 5)</option><option value="OUT_OF_STOCK">Agotados</option>
        </select>
        <select value={selectedPriceListId} onChange={(event) => setSelectedPriceListId(event.target.value)} aria-label="Lista de precios visible">
          <option value="">Todas las listas</option><option value="base">Precio base</option>{priceLists.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}
        </select>
        <button type="button" className={styles.redesignClearFilters} onClick={() => { setSearch(''); setCategoryId(''); setBrandId(''); setStatusFilter(''); setStockFilter(''); setSelectedPriceListId(''); setPage(1); }}>Limpiar filtros</button>
        <button type="button" className={styles.redesignExportAction} onClick={onExport}><Download size={14} /> Exportar vista</button>
      </div>

      {isLoading ? <TableSkeleton rows={6} /> : error ? <ApiErrorDisplay error={error} onRetry={onRetry} /> : products.length === 0 ? (
        <div className={styles.redesignEmpty}>No hay productos que coincidan con esos filtros.</div>
      ) : (
        <section className={styles.redesignProductTablePanel} aria-label="Listado de productos">
          <div className={styles.redesignTableScroll}>
            <table className={styles.redesignProductTable}>
              <thead><tr><th>Producto</th><th>Categoría</th><th>Variantes</th><th>Stock disponible</th>{showBasePrice ? <th className={styles.redesignNumeric}>Precio base</th> : shownPriceLists.map((list) => <th key={list.id} className={styles.redesignNumeric}>{list.name}</th>)}<th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>{products.map((product) => (
                <tr key={product.id}>
                  <td>{renderProductMeta(product)}</td>
                  <td>{(product as any).category?.name || '—'}</td>
                  <td>{product.variants?.length || 0}</td>
                  <td>{product.totalStock ?? (product.variants || []).reduce((sum, variant) => sum + (variant.stock?.available || 0), 0)} unid.</td>
                  {showBasePrice ? <td className={styles.redesignNumeric}>{getDisplayPrice(product)}</td> : shownPriceLists.map((list) => <td key={list.id} className={styles.redesignNumeric}>{getDisplayPrice(product, list)}</td>)}
                  <td>{renderStatus(product)}</td>
                  <td>{renderActions(product)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className={styles.redesignMobileProducts}>
            {products.map((product) => (
              <article key={product.id} className={styles.redesignMobileProduct}>
                <div className={styles.redesignMobileProductTop}>{renderProductMeta(product)}{renderStatus(product)}</div>
                <div className={styles.redesignMobileProductDetails}>
                  <span>{(product as any).category?.name || 'Sin categoría'}</span>
                  <span>{product.variants?.length || 0} variantes</span>
                  <span>{product.totalStock ?? (product.variants || []).reduce((sum, variant) => sum + (variant.stock?.available || 0), 0)} unid.</span>
                  <div className={styles.redesignMobilePrices}>
                    {showBasePrice ? <div><span>Precio base</span><strong>{getDisplayPrice(product)}</strong></div> : shownPriceLists.map((list) => <div key={list.id}><span>{list.name}</span><strong>{getDisplayPrice(product, list)}</strong></div>)}
                  </div>
                </div>
                <div className={styles.redesignMobileProductActions}>{renderActions(product)}</div>
              </article>
            ))}
          </div>
          <footer className={styles.redesignTableFooter}>
            <span>{from}–{to} de {total} productos</span>
            <div>
              <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}>Anterior</button>
              <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pageCount}>Siguiente</button>
            </div>
          </footer>
        </section>
      )}
    </section>
  );
}

export default function CatalogPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const isRedesign = useInterfaceStore((state) => state.version === 'redesign');
  const userBranchId = useAuthStore((state) => state.user?.branchId);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [selectedPriceListId, setSelectedPriceListId] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pageSize] = useState(24);

  useEffect(() => {
    if (isRedesign && userBranchId && !branchId) setBranchId(userBranchId);
  }, [isRedesign, userBranchId, branchId]);
  const [viewMode, setViewMode] = useState<'unified' | 'grid' | 'list'>(() => {
    const saved = localStorage.getItem('vestix_catalog_view') as 'unified' | 'grid' | 'list' | null;
    return saved || (window.innerWidth <= 600 ? 'grid' : 'unified');
  });

  const handleSetViewMode = (mode: 'unified' | 'grid' | 'list') => {
    setViewMode(mode);
    localStorage.setItem('vestix_catalog_view', mode);
  };

  useEffect(() => {
    const q = searchParams.get('search');
    if (q != null && q !== search) {
      setSearch(q);
      setPage(1);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkUpdaterOpen, setBulkUpdaterOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string; sku?: string; images: string[] } | null>(null);
  const [previewImageIndex, setPreviewImageIndex] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && previewImage) {
        setPreviewImage(null);
      }
      if (previewImage?.images.length && e.key === 'ArrowRight') {
        setPreviewImageIndex((index) => (index + 1) % previewImage.images.length);
      }
      if (previewImage?.images.length && e.key === 'ArrowLeft') {
        setPreviewImageIndex((index) => (index - 1 + previewImage.images.length) % previewImage.images.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewImage]);

  const apiFilters = {
    page, pageSize, search, categoryId, brandId,
    branchId: branchId || undefined,
    isActive: ['ACTIVE', 'PUBLISHED', 'DRAFT'].includes(statusFilter) ? true : statusFilter === 'INACTIVE' ? false : undefined,
    isPublished: statusFilter === 'PUBLISHED' ? true : statusFilter === 'DRAFT' ? false : undefined,
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.products.all(apiFilters),
    queryFn: () => productsApi.getProducts(apiFilters),
  });

  const { data: categories } = useQuery({
    queryKey: queryKeys.categories.all(),
    queryFn: () => productsApi.getCategories(),
  });

  const { data: brands } = useQuery({
    queryKey: queryKeys.brands.all(),
    queryFn: () => productsApi.getBrands(),
  });

  const { data: branchesData } = useQuery({
    queryKey: ['branches', 'list'],
    queryFn: () => branchesApi.getBranches({ pageSize: 50 }),
  });

  const { data: priceListsData } = useQuery({
    queryKey: ['price-lists', 'list'],
    queryFn: () => priceListsApi.getPriceLists({ pageSize: 50, isActive: true }),
  });

  const branches = branchesData?.data || [];
  const priceLists: PriceList[] = (priceListsData?.data || []).filter((pl: PriceList) => pl.isActive !== false);
  const selectedPriceList = priceLists.find(pl => pl.id === selectedPriceListId) || null;

  const deleteMutation = useMutation({
    mutationFn: (id: string) => productsApi.deleteProduct(id),
    onSuccess: () => {
      toast.success('Producto eliminado');
      queryClient.invalidateQueries({ queryKey: queryKeys.products.all() });
      setDeleteOpen(false);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Error al eliminar. Verificá que no tenga stock o facturas vinculadas.');
    },
  });

  const publishAllMutation = useMutation({
    mutationFn: () => productsApi.publishAll(),
    onSuccess: (data) => {
      toast.success(`¡${data.count} productos publicados con éxito!`);
      queryClient.invalidateQueries({ queryKey: queryKeys.products.all() });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Error al publicar los productos.');
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => productsApi.duplicateProduct(id),
    onSuccess: (product) => {
      toast.success('Producto duplicado');
      queryClient.invalidateQueries({ queryKey: queryKeys.products.all() });
      navigate(`/admin/catalog/${product.id}/edit`);
    },
    onError: (err: any) => toast.error(err.message || 'Error al duplicar'),
  });

  const migrateImagesMutation = useMutation({
    mutationFn: () => productsApi.migrateBase64Images(),
    onSuccess: (res) => {
      toast.success(`Migradas ${res.migratedImages} imágenes en ${res.migratedProducts} productos`);
      queryClient.invalidateQueries({ queryKey: queryKeys.products.all() });
    },
    onError: (err: any) => toast.error(err.message || 'Error en migración'),
  });

  const rawProducts = Array.isArray(data) ? data : (data?.data ?? []);
  const total = Array.isArray(data) ? data.length : (data?.total ?? 0);

  // Client-side stock filtering when selected
  const products = rawProducts.filter((p: Product) => {
    const stock = p.totalStock ?? 0;
    if (stockFilter === 'IN_STOCK') return stock > 0;
    if (stockFilter === 'LOW_STOCK') return stock > 0 && stock <= 5;
    if (stockFilter === 'OUT_OF_STOCK') return stock === 0;
    return true;
  });

  const handleEdit = (p: Product) => { navigate(`/admin/catalog/${p.id}/edit`); };
  const handleView = (p: Product) => { setDetailProduct(p); };
  const handleDeletePrompt = (p: Product) => { setSelectedProduct(p); setDeleteOpen(true); };
  const handleDuplicate = (p: Product) => duplicateMutation.mutate(p.id);
  const exportVisibleProducts = () => {
    const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const exportPriceLists = selectedPriceListId && selectedPriceListId !== 'base'
      ? priceLists.filter((list) => list.id === selectedPriceListId)
      : selectedPriceListId === 'base' ? [] : priceLists;
    const exportBasePrice = selectedPriceListId === 'base' || exportPriceLists.length === 0;
    const getCsvPrice = (product: Product, list?: PriceList) => {
      const prices = (product.variants?.length ? product.variants : [{
        id: '', productId: product.id, sku: '', costPrice: product.costPrice || 0,
        basePrice: product.basePrice || 0, isActive: true,
      }]).map((variant) => list
        ? calculateVariantPriceInList(variant, product.basePrice, list).price
        : variant.basePrice || product.basePrice || 0);
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      return min === max ? min : `${min}-${max}`;
    };
    const lines = [
      ['Producto', 'SKU', 'Categoría', 'Variantes', 'Stock disponible', ...(exportBasePrice ? ['Precio base'] : exportPriceLists.map((list) => list.name)), 'Estado'],
      ...products.map((product) => [
        product.name,
        product.baseSku || '',
        (product as any).category?.name || '',
        product.variants?.length || 0,
        product.totalStock ?? product.variants?.reduce((sum: number, variant: ProductVariant) => sum + (variant.stock?.available || 0), 0) ?? 0,
        ...(exportBasePrice ? [getCsvPrice(product)] : exportPriceLists.map((list) => getCsvPrice(product, list))),
        !product.isActive ? 'Inactivo' : product.isPublished ? 'Publicado' : 'Borrador',
      ]),
    ];
    const blob = new Blob([`\uFEFF${lines.map((line) => line.map(csvCell).join(';')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'productos-vista.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(`${products.length} productos exportados`);
  };

  const branchName = branches.find((branch) => branch.id === branchId)?.name || 'Todas las sucursales';

  return (
    <PageContainer
      title={isRedesign ? undefined : 'Catálogo Maestro'}
      subtitle={isRedesign ? undefined : 'Gestioná los productos, variantes, precios y existencias de stock de forma consolidada.'}
      className={clsx(styles.catalogRoot, isRedesign && styles.redesignCatalogRoot)}
      action={
        <div className={styles.toolbar}>
          <div className={styles.viewToggle}>
            <button
              type="button"
              onClick={() => handleSetViewMode('unified')}
              className={clsx(styles.viewBtn, viewMode === 'unified' && styles.viewBtnActive)}
              title="Vista Unificada (Precios y Stock)"
              aria-label="Vista Unificada (Precios y Stock)"
            >
              <TableProperties size={16} />
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              className={clsx(styles.viewBtn, viewMode === 'grid' && styles.viewBtnActive)}
              title="Vista Cuadrícula"
              aria-label="Vista Cuadrícula"
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('list')}
              className={clsx(styles.viewBtn, viewMode === 'list' && styles.viewBtnActive)}
              title="Vista Lista simple"
              aria-label="Vista Lista simple"
            >
              <List size={16} />
            </button>
          </div>

          <ActionGuard action="update" subject="Catalog">
            <div className={styles.toolGroup}>
              <button type="button" onClick={() => setBulkUpdaterOpen(true)} className={styles.toolBtn}>
                Actualización Masiva
              </button>
              <button
                type="button"
                onClick={() => migrateImagesMutation.mutate()}
                disabled={migrateImagesMutation.isPending}
                className={styles.toolBtn}
              >
                <ImageIcon size={15} /> Migrar imágenes
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Estás seguro de que querés publicar todos los productos en el ecommerce?')) {
                    publishAllMutation.mutate();
                  }
                }}
                className={clsx(styles.toolBtn, styles.toolBtnInfo)}
                disabled={publishAllMutation.isPending}
              >
                <Globe size={15} /> Publicar Todos
              </button>
            </div>
          </ActionGuard>

          <ActionGuard action="create" subject="Catalog">
            <div className={styles.toolGroup}>
              <button type="button" onClick={() => setImportOpen(true)} className={styles.toolBtn}>
                <Package size={15} /> Importar CSV
              </button>
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => navigate('/admin/catalog/new')}>
                Nuevo Producto
              </Button>
            </div>
          </ActionGuard>
        </div>
      }
    >
      {isRedesign ? (
        <RedesignCatalogView
          products={products} total={total} page={page} pageSize={pageSize} setPage={setPage}
          isLoading={isLoading} error={error} onRetry={() => { void refetch(); }}
          categories={categories || []} brands={brands || []} priceLists={priceLists}
          categoryId={categoryId} setCategoryId={setCategoryId} brandId={brandId} setBrandId={setBrandId}
          statusFilter={statusFilter} setStatusFilter={setStatusFilter} stockFilter={stockFilter} setStockFilter={setStockFilter}
          selectedPriceListId={selectedPriceListId} setSelectedPriceListId={setSelectedPriceListId}
          search={search} setSearch={setSearch} branchName={branchName}
          onNew={() => navigate('/admin/catalog/new')} onImport={() => setImportOpen(true)}
          onBulkUpdate={() => setBulkUpdaterOpen(true)} onPublishAll={() => {
            if (window.confirm('¿Estás seguro de que querés publicar todos los productos en el ecommerce?')) publishAllMutation.mutate();
          }} publishing={publishAllMutation.isPending} onExport={exportVisibleProducts}
          onView={handleView} onEdit={handleEdit} onDelete={handleDeletePrompt} onDuplicate={handleDuplicate}
          onOpenProductPhotos={(product) => {
            const images = getCatalogProductImages(product);
            if (!images.length) return;
            setPreviewImage({ src: images[0], name: product.name, sku: product.baseSku, images });
            setPreviewImageIndex(0);
          }}
        />
      ) : <>
      <div className={styles.filters}>
        <div className={styles.searchGrow}>
          <SearchInput
            placeholder="Buscar por nombre, SKU o código de barras..."
            onSearch={(v) => { setSearch(v); setPage(1); }}
            value={search}
          />
        </div>

        <select
          value={categoryId}
          onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
          className={styles.select}
          aria-label="Filtrar por categoría"
        >
          <option value="">Todas las Categorías</option>
          {categories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        <select
          value={brandId}
          onChange={(e) => { setBrandId(e.target.value); setPage(1); }}
          className={styles.select}
          aria-label="Filtrar por marca"
        >
          <option value="">Todas las Marcas</option>
          {brands?.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>

        <select
          value={branchId}
          onChange={(e) => { setBranchId(e.target.value); setPage(1); }}
          className={styles.select}
          aria-label="Filtrar stock por sucursal"
          title="Sucursal para stock"
        >
          <option value="">Todas las Sucursales</option>
          {branches.map(b => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>

        <select
          value={selectedPriceListId}
          onChange={(e) => setSelectedPriceListId(e.target.value)}
          className={styles.select}
          aria-label="Seleccionar lista de precios"
          title="Lista de precios para visualización"
        >
          <option value="">Todas las Listas de Precios</option>
          {priceLists.map(pl => (
            <option key={pl.id} value={pl.id}>
              Solo {pl.name} {pl.currency ? `(${pl.currency})` : ''}
            </option>
          ))}
        </select>

        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className={styles.select}
          aria-label="Filtrar por nivel de stock"
        >
          <option value="">Todo el Stock</option>
          <option value="IN_STOCK">Con Stock</option>
          <option value="LOW_STOCK">Stock Bajo (≤ 5)</option>
          <option value="OUT_OF_STOCK">Agotados (0)</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className={styles.select}
          aria-label="Filtrar por estado"
        >
          <option value="">Todos los Estados</option>
          <option value="ACTIVE">Activos</option>
          <option value="PUBLISHED">Publicados (Web)</option>
          <option value="INACTIVE">Inactivos / Archivados</option>
        </select>

        <span className={styles.totalCount}>{total} productos</span>
      </div>

      {!isLoading && !error && products.length > 0 && (
        <SummaryBar products={products} globalTotal={total} />
      )}

      {isLoading ? (
        <TableSkeleton rows={8} />
      ) : error ? (
        <ApiErrorDisplay error={error} onRetry={refetch} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package size={40} />}
          title="No se encontraron productos"
          message="Probá cambiando los filtros de búsqueda, categoría, marca, sucursal o stock."
        />
      ) : viewMode === 'unified' ? (
        <ProductUnifiedTable
          products={products}
          priceLists={priceLists}
          selectedPriceListId={selectedPriceListId}
          onView={handleView}
          onEdit={handleEdit}
          onDelete={handleDeletePrompt}
          onDuplicate={handleDuplicate}
          onPreviewImage={(src, name, sku) => {
            setPreviewImage({ src, name, sku, images: [src] });
            setPreviewImageIndex(0);
          }}
        />
      ) : viewMode === 'grid' ? (
        <div className={styles.grid}>
          {products.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              priceLists={priceLists}
              selectedPriceListId={selectedPriceListId}
              onView={handleView}
              onEdit={handleEdit}
              onDelete={handleDeletePrompt}
              onDuplicate={handleDuplicate}
              onPreviewImage={(src, name, sku, images) => {
                setPreviewImage({ src, name, sku, images: images?.length ? images : [src] });
                setPreviewImageIndex(0);
              }}
            />
          ))}
        </div>
      ) : (
        <div className={styles.listWrap}>
          <ProductTable
            products={products}
            onView={handleView}
            onEdit={handleEdit}
            onDelete={handleDeletePrompt}
          />
        </div>
      )}

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </>}

      {detailProduct && (
        <ProductDetailDrawer
          open={!!detailProduct}
          onClose={() => setDetailProduct(null)}
          product={detailProduct}
        />
      )}
      <ConfirmDialog
        open={deleteOpen}
        title="Eliminar Producto Madre"
        message={`¿Estás seguro de que querés eliminar "${selectedProduct?.name}"? Esta acción borrará todas sus variantes asociadas. Fallará si ya existen movimientos de stock o facturas vinculadas a sus SKUs.`}
        confirmLabel="Eliminar Definitivamente"
        variant="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => selectedProduct && deleteMutation.mutate(selectedProduct.id)}
        onCancel={() => setDeleteOpen(false)}
      />

      <ImportProductsModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={() => {
          setImportOpen(false);
          refetch();
        }}
      />

      {bulkUpdaterOpen && (
        <BulkPriceUpdaterModal
          open={bulkUpdaterOpen}
          onClose={() => setBulkUpdaterOpen(false)}
        />
      )}

      {previewImage && createPortal((
        <div
          className={styles.lightbox}
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa de imagen"
        >
          <div className={styles.lightboxBackdrop} />
          <div className={styles.lightboxContent} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.lightboxClose}
              onClick={() => setPreviewImage(null)}
              title="Cerrar (Esc)"
              aria-label="Cerrar vista previa"
            >
              <X size={20} />
            </button>
            <img
              src={previewImage.images[previewImageIndex] || previewImage.src}
              alt={previewImage.name}
              className={styles.lightboxImg}
            />
            {previewImage.images.length > 1 && (
              <>
                <button
                  type="button"
                  className={clsx(styles.lightboxNav, styles.lightboxPrev)}
                  onClick={() => setPreviewImageIndex((index) => (index - 1 + previewImage.images.length) % previewImage.images.length)}
                  aria-label="Ver foto anterior"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className={clsx(styles.lightboxNav, styles.lightboxNext)}
                  onClick={() => setPreviewImageIndex((index) => (index + 1) % previewImage.images.length)}
                  aria-label="Ver foto siguiente"
                >
                  ›
                </button>
              </>
            )}
            <div className={styles.lightboxFooter}>
              <h3 className={styles.lightboxTitle}>{previewImage.name}</h3>
              <p className={styles.lightboxSubtitle}>Foto {previewImageIndex + 1} de {previewImage.images.length}</p>
              {previewImage.sku && (
                <p className={styles.lightboxSubtitle}>SKU: {previewImage.sku}</p>
              )}
            </div>
          </div>
        </div>
      ), document.body)}
    </PageContainer>
  );
}
