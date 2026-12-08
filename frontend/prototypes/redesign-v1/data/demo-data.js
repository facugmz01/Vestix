/* Datos sintéticos para revisar jerarquía, densidad y flujos. No representan información real. */
window.VESTIX_DEMO = {
  branch: 'Palermo · Sucursal 01',
  warehouse: 'Depósito Palermo',
  lowStockThreshold: 2,
  priceLists: [
    { id: 'minorista', name: 'Minorista', code: 'MIN', currency: 'ARS', type: 'BASE', isActive: true, isDefault: true, modifierPercentage: 0 },
    { id: 'mayorista', name: 'Mayorista', code: 'MAY', currency: 'ARS', type: 'BASE', isActive: true, isDefault: false, modifierPercentage: 0 },
  ],
  taxonomy: {
    categories: [
      { id: 'cat-indumentaria', name: 'Indumentaria', parentId: '' },
      { id: 'cat-remeras', name: 'Remeras', parentId: 'cat-indumentaria' },
      { id: 'cat-camisas', name: 'Camisas', parentId: 'cat-indumentaria' },
      { id: 'cat-abrigos', name: 'Abrigos', parentId: 'cat-indumentaria' },
      { id: 'cat-pantalones', name: 'Pantalones', parentId: 'cat-indumentaria' },
      { id: 'cat-accesorios', name: 'Accesorios', parentId: '' },
    ],
    suppliers: [
      { id: 'sup-textil-sur', companyName: 'Textil Sur S.R.L.', contactName: 'Paula Méndez', taxId: '30-71824563-2', email: 'ventas@textilsur.com.ar' },
      { id: 'sup-denim-pampa', companyName: 'Denim Pampeano S.A.', contactName: 'Diego Ríos', taxId: '30-70987654-1', email: 'pedidos@denimpampa.com.ar' },
      { id: 'sup-bruma', companyName: 'Distribuidora Bruma', contactName: 'Sofía Leiva', taxId: '27-30123456-8', email: 'comercial@bruma.com.ar' },
    ],
    brands: [
      { id: 'brand-taller-sur', name: 'Taller Sur', supplierId: 'sup-textil-sur' },
      { id: 'brand-pampa-denim', name: 'Pampa Denim', supplierId: 'sup-denim-pampa' },
      { id: 'brand-casa-bruma', name: 'Casa Bruma', supplierId: 'sup-bruma' },
    ],
    attributes: [
      { id: 'attr-talle', name: 'Talle', values: ['XS', 'S', 'M', 'L', 'XL', 'Único', '36', '38', '40', '42', '44', '85', '95', '105'] },
      { id: 'attr-color', name: 'Color', values: ['Negro', 'Blanco tiza', 'Verde petróleo', 'Azul medio', 'Arena', 'Borgoña', 'Cuero suela'] },
      { id: 'attr-material', name: 'Material', values: ['Algodón', 'Denim', 'Lana', 'Lino', 'Cuero'] },
    ],
  },
  products: [
    { id: 'RN-042', name: 'Remera Nube', brand: 'Taller Sur', color: 'Verde petróleo', category: 'Remeras', sizes: ['XS', 'S', 'M', 'L', 'XL'], stock: [2, 4, 8, 2, 0], price: 28500, variants: 5, status: 'Publicado', swatch: '#28636b' },
    { id: 'JP-108', name: 'Jean Pampa', brand: 'Pampa Denim', color: 'Azul medio', category: 'Pantalones', sizes: ['36', '38', '40', '42', '44'], stock: [1, 3, 6, 4, 1], price: 63900, variants: 5, status: 'Publicado', swatch: '#597c9c' },
    { id: 'BS-016', name: 'Buzo Sur', brand: 'Taller Sur', color: 'Arena', category: 'Abrigos', sizes: ['S', 'M', 'L', 'XL'], stock: [0, 2, 4, 3], price: 47000, variants: 4, status: 'Publicado', swatch: '#b6a68f' },
    { id: 'CB-031', name: 'Camisa Bruma', brand: 'Casa Bruma', color: 'Blanco tiza', category: 'Camisas', sizes: ['XS', 'S', 'M', 'L'], stock: [2, 6, 8, 3], price: 50000, variants: 4, status: 'Publicado', swatch: '#d9d5cb' },
    { id: 'BP-009', name: 'Bufanda Pampa', brand: 'Pampa Denim', color: 'Borgoña', category: 'Accesorios', sizes: ['Único'], stock: [12], price: 28000, variants: 1, status: 'Publicado', swatch: '#824c58' },
    { id: 'CR-022', name: 'Cinto Riel', brand: 'Casa Bruma', color: 'Cuero suela', category: 'Accesorios', sizes: ['85', '95', '105'], stock: [7, 4, 1], price: 10000, variants: 3, status: 'Borrador', swatch: '#9a6644' },
  ],
  sales: [
    { id: 'V-10482', at: '09:18', customer: 'Consumidor final', method: 'Débito', lines: [{ productId: 'RN-042', size: 'M', qty: 1 }, { productId: 'CB-031', size: 'S', qty: 1 }] },
    { id: 'V-10483', at: '10:12', customer: 'Lucía Fernández', method: 'Crédito', lines: [{ productId: 'JP-108', size: '40', qty: 1 }] },
    { id: 'V-10484', at: '11:44', customer: 'Consumidor final', method: 'Efectivo', lines: [{ productId: 'BS-016', size: 'M', qty: 2 }] },
    { id: 'V-10485', at: '12:05', customer: 'Micaela Torres', method: 'Transferencia', lines: [{ productId: 'RN-042', size: 'S', qty: 1 }, { productId: 'BP-009', size: 'Único', qty: 1 }] },
    { id: 'V-10486', at: '13:21', customer: 'Consumidor final', method: 'Débito', lines: [{ productId: 'JP-108', size: '42', qty: 1 }, { productId: 'RN-042', size: 'L', qty: 1 }, { productId: 'CR-022', size: '95', qty: 1 }] },
    { id: 'V-10487', at: '14:06', customer: 'Ana Belén Ríos', method: 'Efectivo', lines: [{ productId: 'CB-031', size: 'M', qty: 1 }, { productId: 'BP-009', size: 'Único', qty: 1 }, { productId: 'CR-022', size: '85', qty: 1 }] },
  ],
  // Datos inventados para explorar las nuevas pantallas. No son saldos fiscales ni contables reales.
  purchases: [
    { id: 'OC-00318', supplierId: 'sup-textil-sur', createdAt: '2026-12-02', dueAt: '2026-12-08', status: 'Parcial', lines: [{ productId: 'RN-042', qty: 24, received: 16, unitCost: 13680 }, { productId: 'BS-016', qty: 12, received: 12, unitCost: 22560 }] },
    { id: 'OC-00317', supplierId: 'sup-denim-pampa', createdAt: '2026-12-01', dueAt: '2026-12-10', status: 'Pendiente', lines: [{ productId: 'JP-108', qty: 18, received: 0, unitCost: 30672 }] },
    { id: 'OC-00316', supplierId: 'sup-bruma', createdAt: '2026-11-28', dueAt: '2026-12-03', status: 'Recibida', lines: [{ productId: 'CB-031', qty: 20, received: 20, unitCost: 24000 }, { productId: 'CR-022', qty: 16, received: 16, unitCost: 4800 }] },
    { id: 'OC-00315', supplierId: 'sup-textil-sur', createdAt: '2026-11-25', dueAt: '2026-12-02', status: 'Recibida', lines: [{ productId: 'BP-009', qty: 30, received: 30, unitCost: 13440 }] },
  ],
  finance: {
    session: { id: 'T-00842', openedAt: '2026-12-08 09:02', cashier: 'Mariana López', opening: 85000 },
    cashMovements: [
      { time: '09:18', detail: 'Venta V-10482', kind: 'Ingreso', method: 'Débito', amount: 78500 },
      { time: '10:12', detail: 'Venta V-10483', kind: 'Ingreso', method: 'Crédito', amount: 63900 },
      { time: '11:30', detail: 'Cambio de billetes', kind: 'Egreso', method: 'Efectivo', amount: -12000 },
      { time: '11:44', detail: 'Venta V-10484', kind: 'Ingreso', method: 'Efectivo', amount: 94000 },
      { time: '12:05', detail: 'Venta V-10485', kind: 'Ingreso', method: 'Transferencia', amount: 56500 },
      { time: '13:21', detail: 'Venta V-10486', kind: 'Ingreso', method: 'Débito', amount: 102400 },
      { time: '14:06', detail: 'Venta V-10487', kind: 'Ingreso', method: 'Efectivo', amount: 88000 },
    ],
    expenses: [
      { id: 'G-00124', date: '2026-12-08', detail: 'Flete proveedor', category: 'Logística', account: 'Caja Palermo', amount: 18500, status: 'Pagado' },
      { id: 'G-00123', date: '2026-12-07', detail: 'Servicio de internet', category: 'Servicios', account: 'Banco Galicia', amount: 28900, status: 'Pagado' },
      { id: 'G-00122', date: '2026-12-05', detail: 'Bolsas y packaging', category: 'Operación', account: 'Caja Palermo', amount: 42600, status: 'Pendiente' },
    ],
    payments: [
      { id: 'P-00781', date: '2026-12-08', counterparty: 'Textil Sur S.R.L.', detail: 'Pago a cuenta · OC-00318', method: 'Transferencia', amount: 180000, status: 'Aprobado' },
      { id: 'P-00780', date: '2026-12-07', counterparty: 'Distribuidora Bruma', detail: 'Cancelación · OC-00316', method: 'Transferencia', amount: 556800, status: 'Aprobado' },
      { id: 'P-00779', date: '2026-12-06', counterparty: 'Denim Pampeano S.A.', detail: 'Anticipo · OC-00317', method: 'Transferencia', amount: 125000, status: 'Pendiente' },
    ],
    invoices: [
      { id: 'FC-A-0004-0001842', date: '2026-12-08', customer: 'Lucía Fernández', total: 63900, type: 'Factura A', status: 'Autorizada' },
      { id: 'FC-B-0004-0001841', date: '2026-12-08', customer: 'Consumidor final', total: 78500, type: 'Factura B', status: 'Autorizada' },
      { id: 'FC-B-0004-0001840', date: '2026-12-08', customer: 'Consumidor final', total: 94000, type: 'Factura B', status: 'En cola' },
    ],
  },
  reports: {
    sales: { label: 'Ventas netas', unit: 'ARS', values: [184000, 236500, 198000, 312000, 286500, 405300], labels: ['Mié 02', 'Jue 03', 'Vie 04', 'Sáb 05', 'Dom 06', 'Lun 07'], periods: { month: { labels: ['1–7 dic', '8–14 dic', '15–21 dic', '22–28 dic'], values: [1622300, 1160000, 1212000, 1380000] }, quarter: { labels: ['Octubre', 'Noviembre', 'Diciembre'], values: [3880000, 4100000, 2154300] } } },
    purchases: { label: 'Compras recibidas', unit: 'ARS', values: [0, 556800, 0, 328320, 0, 0], labels: ['Mié 02', 'Jue 03', 'Vie 04', 'Sáb 05', 'Dom 06', 'Lun 07'], periods: { month: { labels: ['1–7 dic', '8–14 dic', '15–21 dic', '22–28 dic'], values: [885120, 1320000, 860000, 1550000] }, quarter: { labels: ['Octubre', 'Noviembre', 'Diciembre'], values: [4200000, 3800000, 1100000] } } },
    stock: { label: 'Unidades disponibles', unit: 'unidades', values: [82, 80, 79, 76, 75, 74], labels: ['Mié 02', 'Jue 03', 'Vie 04', 'Sáb 05', 'Dom 06', 'Lun 07'], periods: { month: { labels: ['1–7 dic', '8–14 dic', '15–21 dic', '22–28 dic'], values: [74, 86, 79, 74] }, quarter: { labels: ['Octubre', 'Noviembre', 'Diciembre'], values: [118, 94, 74] } } },
    cash: { label: 'Ingresos de caja', unit: 'ARS', values: [184000, 236500, 198000, 312000, 286500, 405300], labels: ['Mié 02', 'Jue 03', 'Vie 04', 'Sáb 05', 'Dom 06', 'Lun 07'], periods: { month: { labels: ['1–7 dic', '8–14 dic', '15–21 dic', '22–28 dic'], values: [1622300, 1140000, 1080000, 1622300] }, quarter: { labels: ['Octubre', 'Noviembre', 'Diciembre'], values: [3610000, 3970000, 1922300] } } },
    tax: { label: 'Comprobantes autorizados', unit: 'comprobantes', values: [6, 8, 7, 11, 9, 13], labels: ['Mié 02', 'Jue 03', 'Vie 04', 'Sáb 05', 'Dom 06', 'Lun 07'], periods: { month: { labels: ['1–7 dic', '8–14 dic', '15–21 dic', '22–28 dic'], values: [54, 136, 151, 188] }, quarter: { labels: ['Octubre', 'Noviembre', 'Diciembre'], values: [460, 526, 62] } } },
  },
  settings: {
    business: { legalName: 'Vestix Palermo S.R.L.', tradeName: 'Vestix Palermo', taxId: '30-71824563-2', address: 'Thames 1842, Palermo, CABA', phone: '+54 11 4567-8901' },
    operation: { currency: 'ARS · Peso argentino', timezone: 'America/Argentina/Buenos_Aires', lowStock: 2, allowNegativeStock: false, requireOpenShift: true },
    integrations: [{ name: 'ARCA / Facturación electrónica', status: 'Conectado', detail: 'Certificado vigente · último control 08:42' }, { name: 'Mercado Pago', status: 'Conectado', detail: 'Cuenta de cobros activa' }, { name: 'Tienda online', status: 'Revisar', detail: 'Sincronización pendiente · 2 productos' }],
  },
  queue: [
    { count: 4, noun: 'pedidos por preparar', context: 'Prioridad: los más antiguos primero', screen: 'sales', tone: 'warn' },
    { count: 9, noun: 'variantes para revisar', context: 'Quedan 0–2 unidades disponibles', screen: 'inventory', tone: 'warn' },
    { count: 1, noun: 'recepción pendiente', context: 'Orden OC-00318 · Proveedor Sur', screen: 'purchases', tone: 'neutral' },
  ],
  sizeRunProductId: 'RN-042',
};

(() => {
  const data = window.VESTIX_DEMO;
  const byId = new Map(data.products.map((product) => [product.id, product]));
  const categoryByName = new Map(data.taxonomy.categories.map((category) => [category.name, category]));
  const brandByName = new Map(data.taxonomy.brands.map((brand) => [brand.name, brand]));
  data.products.forEach((product) => {
    product.categoryId = categoryByName.get(product.category)?.id || '';
    product.brandId = brandByName.get(product.brand)?.id || '';
    product.cost ||= Math.round(product.price * 0.48);
    product.priceListPrices ||= [
      { priceListId: 'minorista', price: product.price },
      { priceListId: 'mayorista', price: Math.round(product.price * 0.85) },
    ];
    product.variantDetails ||= product.sizes.map((size, index) => ({
      sku: `${product.id}-${size}`,
      barcode: '',
      size,
      color: product.color,
      attributes: { Talle: size, Color: product.color },
      stock: product.stock[index] || 0,
      isActive: true,
    }));
  });
  data.sales.forEach((sale) => {
    sale.total = sale.lines.reduce((sum, line) => sum + byId.get(line.productId).price * line.qty, 0);
    sale.units = sale.lines.reduce((sum, line) => sum + line.qty, 0);
  });
  data.todayRevenue = data.sales.reduce((sum, sale) => sum + sale.total, 0);
  data.todayUnits = data.sales.reduce((sum, sale) => sum + sale.units, 0);
  data.todayOrders = data.sales.length;
  data.variantCount = data.products.reduce((sum, product) => sum + product.variants, 0);
  data.queueCount = data.queue.reduce((sum, task) => sum + task.count, 0);
  data.products.forEach((product) => {
    product.available = product.stock.reduce((sum, units) => sum + units, 0);
    product.lowSizes = product.stock.filter((units) => units <= data.lowStockThreshold).length;
  });

  data.sales.forEach((sale) => {
    const lineValue = sale.lines.reduce((sum, line) => sum + byId.get(line.productId).price * line.qty, 0);
    console.assert(lineValue === sale.total, `El total de ${sale.id} debe coincidir con sus prendas.`);
  });
  console.assert(data.todayRevenue === 483300, 'La suma diaria debe corresponder a las ventas del ejemplo.');
  console.assert(data.todayOrders === 6 && data.todayUnits === 13, 'Operaciones y unidades deben derivarse de las filas.');
  console.assert(data.queueCount === 14, 'El resumen de tareas debe coincidir con la cola de ejemplo.');
  console.assert(data.purchases.every((order) => order.lines.every((line) => line.received <= line.qty)), 'Una recepción no puede superar la cantidad pedida.');
  console.assert(data.reports.sales.periods.month.values[0] >= data.reports.sales.values.reduce((total, value) => total + value, 0), 'La primera semana del reporte mensual debe cubrir el reporte diario de muestra.');
  console.assert(data.reports.purchases.periods.month.values[0] >= data.reports.purchases.values.reduce((total, value) => total + value, 0), 'La primera semana mensual debe cubrir las compras recibidas del período diario.');
  console.assert(data.reports.stock.periods.month.values[0] === data.reports.stock.values.at(-1), 'El stock al cierre de la primera semana debe coincidir con el último dato diario.');
  console.assert(data.finance.session.opening + data.finance.cashMovements.filter((item) => item.method === 'Efectivo').reduce((total, item) => total + item.amount, 0) === 255000, 'El efectivo esperado debe derivarse de apertura y movimientos en efectivo.');
  console.assert(data.finance.cashMovements.filter((item) => item.detail.startsWith('Venta')).reduce((total, item) => total + item.amount, 0) === data.todayRevenue, 'Los ingresos del turno deben coincidir con las ventas de muestra.');
})();
