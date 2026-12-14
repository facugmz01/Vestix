import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../core/prisma/prisma.service';
import {
  StockValuationReport,
  LowStockAlert,
  LowStockSizeRun,
} from './models/report.model';

const DEFAULT_REORDER_POINT = 5;

@Injectable()
export class StockReportService {
  private readonly logger = new Logger(StockReportService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getStockValuation(branchId?: string): Promise<StockValuationReport> {
    this.logger.log(`[StockReport] Valuation requested${branchId ? ` for branch ${branchId}` : ' (all branches)'}`);

    let warehouseCondition = Prisma.empty;
    if (branchId) {
      const warehouses = await this.prisma.warehouse.findMany({
        where: { branchId },
        select: { id: true },
      });
      const warehouseIds = warehouses.map(w => w.id);
      if (warehouseIds.length > 0) {
        warehouseCondition = Prisma.sql`WHERE sl."warehouseId" IN (${Prisma.join(warehouseIds)})`;
      }
    }

    const lines: Array<{
      variantId: string;
      sku: string;
      availableQty: number;
      reservedQty: number;
      unitCostWac: number;
      unitRetailPrice: number;
      totalCostValue: number;
      totalRetailValue: number;
    }> = await this.prisma.$queryRaw`
      SELECT 
        sl."variantId",
        COALESCE(pv.sku, 'Unknown') AS sku,
        sl."availableQuantity"::int AS "availableQty",
        sl."reservedQuantity"::int AS "reservedQty",
        COALESCE(pv."costPrice", 0)::float AS "unitCostWac",
        COALESCE(pv."basePrice", 0)::float AS "unitRetailPrice",
        ROUND((sl."availableQuantity" * COALESCE(pv."costPrice", 0))::numeric, 2)::float AS "totalCostValue",
        ROUND((sl."availableQuantity" * COALESCE(pv."basePrice", 0))::numeric, 2)::float AS "totalRetailValue"
      FROM "inventory"."StockLevel" sl
      JOIN "catalog"."ProductVariant" pv ON pv.id = sl."variantId"
      ${warehouseCondition};
    `;

    let totalUnits = 0;
    let totalCost = 0;
    let totalRetail = 0;

    for (const l of lines || []) {
      totalUnits += Number(l.availableQty) || 0;
      totalCost += Number(l.totalCostValue) || 0;
      totalRetail += Number(l.totalRetailValue) || 0;
    }

    totalCost = Math.round(totalCost * 100) / 100;
    totalRetail = Math.round(totalRetail * 100) / 100;

    const potentialMargin = totalRetail > 0
      ? parseFloat((((totalRetail - totalCost) / totalRetail) * 100).toFixed(2))
      : 0;

    return {
      generatedAt: new Date(),
      branchId,
      totalSKUs: (lines || []).length,
      totalUnits,
      totalValueAtCost: totalCost,
      totalValueAtRetail: totalRetail,
      potentialMargin,
      lines: lines || [],
    };
  }

  async getLowStockAlerts(branchId?: string, reorderPoint = DEFAULT_REORDER_POINT, limit = 50): Promise<LowStockAlert[]> {
    let warehouseCondition = Prisma.empty;
    if (branchId) {
      const warehouses = await this.prisma.warehouse.findMany({
        where: { branchId },
        select: { id: true },
      });
      const warehouseIds = warehouses.map(w => w.id);
      if (warehouseIds.length > 0) {
        warehouseCondition = Prisma.sql`AND sl."warehouseId" IN (${Prisma.join(warehouseIds)})`;
      }
    }

    const rows: Array<{
      variantId: string;
      sku: string;
      name: string;
      branchId: string;
      availableQuantity: number;
      reorderPoint: number;
    }> = await this.prisma.$queryRaw`
      SELECT 
        sl."variantId",
        COALESCE(pv.sku, 'Unknown') AS sku,
        COALESCE(p.name, 'Unknown') AS name,
        COALESCE(sl."branchId", ${branchId || ''}) AS "branchId",
        sl."availableQuantity"::int AS "availableQuantity",
        ${reorderPoint}::int AS "reorderPoint"
      FROM "inventory"."StockLevel" sl
      JOIN "catalog"."ProductVariant" pv ON pv.id = sl."variantId"
      LEFT JOIN "catalog"."Product" p ON p.id = pv."productId"
      WHERE sl."availableQuantity" <= ${reorderPoint}
        ${warehouseCondition}
      ORDER BY sl."availableQuantity" ASC
      LIMIT ${limit};
    `;

    return (rows || []).map(r => ({
      variantId: r.variantId,
      sku: r.sku,
      name: r.name,
      branchId: r.branchId || branchId || 'General',
      availableQuantity: Number(r.availableQuantity),
      reorderPoint: Number(r.reorderPoint),
    }));
  }

  /** Selects one product-color with low sizes and returns its complete size run. */
  async getLowStockSizeRun(branchId?: string): Promise<LowStockSizeRun | null> {
    const warehouseCondition = branchId
      ? Prisma.sql`AND sl."warehouseId" IN (
          SELECT w.id FROM "core"."Warehouse" w WHERE w."branchId" = ${branchId}
        )`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<Array<{
      productId: string;
      productName: string;
      color: string | null;
      warehouseName: string | null;
      branchName: string | null;
      variantId: string;
      sku: string;
      size: string;
      availableQuantity: number;
      reorderPoint: number;
    }>>`
      WITH variant_stock AS (
        SELECT
          pv."productId",
          COALESCE(p.name, 'Producto') AS "productName",
          pv.color,
          pv.id AS "variantId",
          pv.sku,
          pv.size,
          COALESCE(SUM(sl."availableQuantity"), 0)::int AS "availableQuantity",
          ${DEFAULT_REORDER_POINT}::int AS "reorderPoint",
          MAX(w.name) AS "warehouseName",
          MAX(b.name) AS "branchName"
        FROM "catalog"."ProductVariant" pv
        LEFT JOIN "catalog"."Product" p ON p.id = pv."productId"
        LEFT JOIN "inventory"."StockLevel" sl
          ON sl."variantId" = pv.id ${warehouseCondition}
        LEFT JOIN "core"."Warehouse" w ON w.id = sl."warehouseId"
        LEFT JOIN "core"."Branch" b ON b.id = w."branchId"
        WHERE pv."isActive" = true AND pv.size IS NOT NULL
        GROUP BY pv."productId", p.name, pv.color, pv.id, pv.sku, pv.size
      ), candidates AS (
        SELECT "productId", "productName", color
        FROM variant_stock
        GROUP BY "productId", "productName", color
        HAVING COUNT(*) FILTER (WHERE "availableQuantity" <= "reorderPoint") > 0
        ORDER BY
          COUNT(*) FILTER (WHERE "availableQuantity" <= "reorderPoint") DESC,
          COUNT(*) DESC,
          "productName" ASC
        LIMIT 1
      )
      SELECT
        v."productId", v."productName", v.color, v."warehouseName", v."branchName",
        v."variantId", v.sku, v.size, v."availableQuantity", v."reorderPoint"
      FROM variant_stock v
      INNER JOIN candidates c
        ON c."productId" = v."productId"
        AND c.color IS NOT DISTINCT FROM v.color
      ORDER BY
        CASE UPPER(v.size)
          WHEN 'XXS' THEN 1 WHEN 'XS' THEN 2 WHEN 'S' THEN 3 WHEN 'M' THEN 4
          WHEN 'L' THEN 5 WHEN 'XL' THEN 6 WHEN 'XXL' THEN 7 WHEN 'XXXL' THEN 8
          ELSE 20
        END,
        v.size
      LIMIT 5;
    `;

    if (!rows?.length) return null;
    const first = rows[0];
    return {
      productId: first.productId,
      productName: first.productName,
      color: first.color,
      warehouseName: first.warehouseName,
      branchName: first.branchName,
      variants: rows.map(row => ({
        variantId: row.variantId,
        sku: row.sku,
        size: row.size,
        availableQuantity: Number(row.availableQuantity),
        reorderPoint: Number(row.reorderPoint),
      })),
    };
  }
}
