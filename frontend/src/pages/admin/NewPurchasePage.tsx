import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Save, ScanLine } from 'lucide-react';
import toast from 'react-hot-toast';

import { purchasesApi } from '@/api/purchases.api';
import { queryKeys } from '@/api/queryKeys';
import { apiClient } from '@/api/client';
import { formatCurrency } from '@/utils/formatCurrency';
import { Button, PageContainer } from '@/components/ui';
import { PurchaseCatalogSearch, type PurchaseCatalogHit } from '@/features/purchasing/components/PurchaseCatalogSearch';
import { PurchaseSelectedLines, type PurchaseLineDraft } from '@/features/purchasing/components/PurchaseSelectedLines';
import { PurchasePaymentDrawer, type PurchasePaymentPayload } from '@/features/purchasing/components/PurchasePaymentDrawer';
import drawerStyles from '@/styles/DetailDrawerShared.module.css';
import styles from './NewPurchasePage.module.css';

type ScannedLine = { description: string; sku: string | null; quantity: number; unitCost: number | null; brand: string | null; category: string | null; selected?: PurchaseCatalogHit; matches?: PurchaseCatalogHit[]; search?: string };

export default function NewPurchasePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: suppliers } = useQuery({
    queryKey: queryKeys.suppliers.all(),
    queryFn: () => purchasesApi.getSuppliers(),
  });

  const { data: warehouses } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiClient.get('/warehouses').then(res => res.data),
  });

  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [lines, setLines] = useState<PurchaseLineDraft[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [shippingCost, setShippingCost] = useState(0);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [scannedLines, setScannedLines] = useState<ScannedLine[]>([]);
  const [scanInfo, setScanInfo] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [scanBusy, setScanBusy] = useState(false);
  const [searchingIndex, setSearchingIndex] = useState<number | null>(null);

  const handleScan = async (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast.error('El archivo no puede superar 10 MB');
    setScanBusy(true);
    try {
      const result = await purchasesApi.scanDocument(file);
      setScannedLines(result.lines.map(line => ({ ...line, search: line.sku || line.description })));
      setOcrText(result.ocrText || '');
      setScanInfo(`${result.documentType}${result.documentNumber ? ` ${result.documentNumber}` : ''}${result.supplier ? ` · ${result.supplier}` : ''}`);
      toast.success(`${result.lines.length} renglones extraídos. Revisá los datos y vinculá cada artículo.`);
    } catch (err: any) { toast.error(err?.response?.data?.message || err?.message || 'No se pudo escanear el comprobante'); }
    finally { setScanBusy(false); if (fileInput.current) fileInput.current.value = ''; }
  };

  const updateScanned = (index: number, patch: Partial<ScannedLine>) =>
    setScannedLines(prev => prev.map((line, i) => i === index ? { ...line, ...patch } : line));

  const searchScanned = async (index: number) => {
    const term = scannedLines[index]?.search?.trim();
    if (!term || term.length < 3) return toast.error('Ingresá al menos 3 caracteres para buscar');
    setSearchingIndex(index);
    try {
      const rows = await purchasesApi.searchCatalog(term);
      updateScanned(index, { matches: (rows || []).slice(0, 15).map((p: any) => ({ id: p.id, sku: p.sku, name: p.name || p.productName || p.product?.name || p.sku, size: p.size, color: p.color, costPrice: p.costPrice })) });
    } catch { toast.error('No se pudo buscar el catálogo'); }
    finally { setSearchingIndex(null); }
  };

  const addScannedLines = () => {
    if (scannedLines.some(line => !line.selected || !Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unitCost) || (line.unitCost ?? -1) < 0))
      return toast.error('Vinculá todos los artículos y revisá cantidades y costos');
    setLines(prev => {
      const next = [...prev];
      for (const line of scannedLines) {
        const selected = line.selected!;
        const existing = next.findIndex(item => item.variantId === selected.id);
        if (existing >= 0) next[existing] = { ...next[existing], quantity: next[existing].quantity + line.quantity, unitCost: line.unitCost! };
        else next.push({ variantId: selected.id, variantSku: `${selected.name} · ${selected.sku}`, quantity: line.quantity, unitCost: line.unitCost!, discount: 0 });
      }
      return next;
    });
    setScannedLines([]);
    toast.success('Artículos agregados a la compra');
  };

  const handleAddToCart = (product: PurchaseCatalogHit) => {
    const label = `${product.name}${product.size ? ` (${product.size})` : ''}${product.color ? ` · ${product.color}` : ''}`;
    setLines(prev => {
      const exists = prev.find(i => i.variantId === product.id);
      if (exists) {
        return prev.map(i => i.variantId === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, {
        variantId: product.id,
        variantSku: label,
        quantity: 1,
        unitCost: product.costPrice || 0,
        discount: 0,
      }];
    });
  };

  const linesSubtotal = lines.reduce((acc, item) => acc + (item.unitCost * item.quantity), 0);
  const lineDiscounts = lines.reduce((acc, item) => acc + (item.discount || 0), 0);
  const afterLineDiscounts = linesSubtotal - lineDiscounts;
  const total = Math.max(0, afterLineDiscounts - (discountAmount || 0) + (shippingCost || 0));

  const purchaseMutation = useMutation({
    mutationFn: (data: unknown) => purchasesApi.processDirect(data),
    onSuccess: () => {
      toast.success('Compra registrada correctamente');
      queryClient.invalidateQueries({ queryKey: queryKeys.stock.all() });
      queryClient.invalidateQueries({ queryKey: queryKeys.purchases.all() });
      navigate('/admin/purchasing');
    },
    onError: (err: { message?: string }) => toast.error(err.message || 'Error al procesar compra'),
  });

  const handleSave = () => {
    if (!selectedSupplierId) return toast.error('Seleccioná un proveedor');
    if (!selectedWarehouseId) return toast.error('Seleccioná un depósito');
    if (lines.length === 0) return toast.error('El carrito está vacío');
    if (discountAmount > afterLineDiscounts) return toast.error('El descuento no puede superar el subtotal');
    setPaymentModalOpen(true);
  };

  const handleConfirmPayment = (payload: PurchasePaymentPayload) => {
    purchaseMutation.mutate({
      supplierId: selectedSupplierId,
      warehouseId: selectedWarehouseId,
      paymentAccountId: payload.paymentAccountId,
      paymentAmount: payload.paymentAmount,
      paymentReference: payload.paymentReference,
      notes: [scanInfo ? `Comprobante escaneado: ${scanInfo}` : '', payload.notes].filter(Boolean).join('\n').slice(0, 2000),
      discountAmount,
      shippingCost,
      lines: lines.map(i => ({
        variantId: i.variantId,
        quantity: i.quantity,
        unitCost: i.unitCost,
        discountAmount: i.discount,
      })),
    });
  };

  return (
    <PageContainer
      title="Nueva compra de mercadería"
      subtitle="Ingreso directo: buscá artículos, cargá cantidades y registrá pago o deuda."
      action={
        <div className={styles.headerActions}>
          <input ref={fileInput} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" capture={undefined} hidden onChange={e => void handleScan(e.target.files?.[0])} />
          <Button variant="secondary" icon={<ScanLine size={18} />} onClick={() => fileInput.current?.click()} disabled={scanBusy}>{scanBusy ? 'Analizando…' : 'Escanear comprobante'}</Button>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancelar</Button>
          <Button variant="primary" icon={<Save size={18} />} onClick={handleSave}>Procesar compra</Button>
        </div>
      }
    >
      {scannedLines.length > 0 && <section className={styles.scanPanel} aria-label="Revisar comprobante">
        <div className={styles.scanHeader}><div><h2>Revisar comprobante</h2><p>{scanInfo} · OCR local · {scannedLines.length} renglones detectados. Confirmá cada dato antes de agregarlos.</p></div><Button variant="secondary" onClick={() => { setScannedLines([]); setOcrText(''); }}>Descartar</Button></div>
        <div className={styles.scanSummary}>
          <span>{scannedLines.filter(line => line.selected).length}/{scannedLines.length} artículos vinculados</span>
          <span>{scannedLines.filter(line => line.unitCost === null).length} costos pendientes</span>
          <span>{scannedLines.filter(line => !line.selected || line.unitCost === null).length ? 'Revisión pendiente' : 'Listo para agregar'}</span>
        </div>
        <div className={styles.scanRows}>{scannedLines.map((line, index) => <div className={styles.scanRow} key={index}>
          <div className={styles.scanDescription}><strong>{line.description}</strong><small>{line.sku ? `Código leído: ${line.sku}` : 'Descripción reconocida por OCR'}</small>{(line.brand || line.category) && <small>Marca: {line.brand || '—'} · Categoría: {line.category || '—'}</small>}</div>
          <label>Cantidad<input type="number" min="0.001" step="any" value={line.quantity} onChange={e => updateScanned(index, { quantity: Number(e.target.value) })} /></label>
          <label>Costo unitario<input type="number" min="0" step="0.01" value={line.unitCost ?? ''} onChange={e => updateScanned(index, { unitCost: e.target.value === '' ? null : Number(e.target.value) })} /></label>
          <div className={styles.matchField}><label>Producto del catálogo<input value={line.search || ''} onChange={e => updateScanned(index, { search: e.target.value, selected: undefined })} /></label><Button variant="secondary" onClick={() => void searchScanned(index)} disabled={searchingIndex === index}>Buscar</Button>
            {line.selected && <small>Vinculado: {line.selected.name} · {line.selected.sku}</small>}
            {line.matches && <select aria-label={`Seleccionar producto para ${line.description}`} value={line.selected?.id || ''} onChange={e => updateScanned(index, { selected: line.matches?.find(m => m.id === e.target.value) })}><option value="">Seleccionar artículo…</option>{line.matches.map(m => <option key={m.id} value={m.id}>{m.name} · {m.sku}{m.size ? ` · ${m.size}` : ''}{m.color ? ` · ${m.color}` : ''}</option>)}</select>}
          </div>
        </div>)}</div>
        <div className={styles.scanFooter}><Button variant="primary" onClick={addScannedLines}>Agregar artículos revisados</Button>{ocrText && <details className={styles.ocrDetails}><summary>Ver texto reconocido por OCR</summary><pre>{ocrText}</pre></details>}</div>
      </section>}
      <div className={styles.pageShell}>
        <div className={drawerStyles.purchaseForm}>
          <PurchaseCatalogSearch
            autoFocus
            selectedVariantIds={lines.map(l => l.variantId)}
            onSelect={handleAddToCart}
            priorityContent={
              <PurchaseSelectedLines
                lines={lines}
                showLineDiscount
                onChange={setLines}
              />
            }
          />

          <div className={drawerStyles.purchaseSidebar}>
            <div className={drawerStyles.configPanel}>
              <h3 className={drawerStyles.configPanelTitle}>Configuración de ingreso</h3>
              <div className={drawerStyles.fieldGroupSm}>
                <label className={drawerStyles.selectLabel}>Proveedor *</label>
                <select
                  value={selectedSupplierId}
                  onChange={e => setSelectedSupplierId(e.target.value)}
                  className={drawerStyles.select}
                >
                  <option value="">Seleccionar Proveedor...</option>
                  {(suppliers?.data || []).map((s: { id: string; companyName: string }) => (
                    <option key={s.id} value={s.id}>{s.companyName}</option>
                  ))}
                </select>
              </div>

              <div className={drawerStyles.fieldGroupSm}>
                <label className={drawerStyles.selectLabel}>Destino (Depósito) *</label>
                <select
                  value={selectedWarehouseId}
                  onChange={e => setSelectedWarehouseId(e.target.value)}
                  className={drawerStyles.select}
                >
                  <option value="">Seleccionar Depósito...</option>
                  {(warehouses?.data || warehouses || []).map((w: { id: string; name: string }) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>

              <div className={drawerStyles.extrasGrid}>
                <div>
                  <label className={drawerStyles.inputLabelSm}>Desc. orden ($)</label>
                  <div className={drawerStyles.costInputWrap}>
                    <span className={drawerStyles.costPrefix}>$</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discountAmount}
                      onChange={e => setDiscountAmount(Number(e.target.value))}
                      className={`${drawerStyles.inputSm} ${drawerStyles.inputSmWithPrefix}`}
                    />
                  </div>
                </div>
                <div>
                  <label className={drawerStyles.inputLabelSm}>Envío / flete ($)</label>
                  <div className={drawerStyles.costInputWrap}>
                    <span className={drawerStyles.costPrefix}>$</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={shippingCost}
                      onChange={e => setShippingCost(Number(e.target.value))}
                      className={`${drawerStyles.inputSm} ${drawerStyles.inputSmWithPrefix}`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={drawerStyles.cartPanel}>
              <div className={drawerStyles.cartGrandTotal}>
                <div className={styles.totalMeta}>
                  <span>Subtotal {formatCurrency(linesSubtotal)}</span>
                </div>
                {(lineDiscounts > 0 || discountAmount > 0) && (
                  <div className={styles.totalMeta}>
                    <span className={styles.discountMeta}>
                      Descuentos - {formatCurrency(lineDiscounts + discountAmount)}
                    </span>
                  </div>
                )}
                {shippingCost > 0 && (
                  <div className={styles.totalMeta}>
                    <span>Envío {formatCurrency(shippingCost)}</span>
                  </div>
                )}
                <span className={drawerStyles.cartGrandTotalLabel}>Total compra</span>
                <span className={drawerStyles.cartGrandTotalValue}>{formatCurrency(total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PurchasePaymentDrawer
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        totalAmount={total}
        loading={purchaseMutation.isPending}
        confirmLabel="Generar orden y pago"
        onConfirm={handleConfirmPayment}
      />
    </PageContainer>
  );
}
