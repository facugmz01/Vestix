import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '../../core/prisma/prisma.service';

type AnalyticsEvent = {
  visitorId: string;
  type: 'storefront_visit' | 'product_view';
  productId?: string;
  referrer?: string;
  device: string;
  country?: string;
  region?: string;
  city?: string;
};

const MAX_PENDING_EVENTS = 5_000;
const MAX_BATCH_SIZE = 500;

@Injectable()
export class StorefrontAnalyticsService {
  private readonly logger = new Logger(StorefrontAnalyticsService.name);
  private pending: AnalyticsEvent[] = [];
  private flushing = false;

  constructor(private readonly prisma: PrismaService) {}

  enqueue(input: {
    visitorId: string;
    visit: boolean;
    productId?: string;
    referrer?: string;
    device: string;
    country?: string;
    region?: string;
    city?: string;
  }): void {
    const common = {
      visitorId: input.visitorId,
      referrer: input.referrer,
      device: input.device,
      country: input.country,
      region: input.region,
      city: input.city,
    };

    if (input.visit) this.push({ ...common, type: 'storefront_visit' });
    if (input.productId) this.push({ ...common, type: 'product_view', productId: input.productId });
  }

  private push(event: AnalyticsEvent): void {
    if (this.pending.length >= MAX_PENDING_EVENTS) return;
    this.pending.push(event);
  }

  @Interval(10_000)
  async flushPending(): Promise<void> {
    if (this.flushing || this.pending.length === 0) return;
    this.flushing = true;
    const batch = this.pending.splice(0, MAX_BATCH_SIZE);
    try {
      await this.prisma.storefrontAnalyticsEvent.createMany({ data: batch });
    } catch (error) {
      // Analytics is best-effort: never retry or block the storefront on storage failures.
      this.logger.warn(`Dropped ${batch.length} storefront analytics events after a storage error: ${String(error)}`);
    } finally {
      this.flushing = false;
    }
  }

  async getSummary(from: Date, to: Date) {
    const [totals, daily, locations, groupedProducts] = await Promise.all([
      this.prisma.$queryRaw<Array<{ visits: bigint; productViews: bigint }>>`
        SELECT
          COUNT(DISTINCT "visitorId") FILTER (
            WHERE "type" = 'storefront_visit' AND COALESCE("device", '') <> 'bot'
          ) AS visits,
          COUNT(*) FILTER (
            WHERE "type" = 'product_view' AND COALESCE("device", '') <> 'bot'
          ) AS "productViews"
        FROM "sales"."StorefrontAnalyticsEvent"
        WHERE "createdAt" >= ${from} AND "createdAt" <= ${to}
      `,
      this.prisma.$queryRaw<Array<{ date: string; visits: bigint }>>`
        SELECT
          TO_CHAR(DATE_TRUNC('day', "createdAt" AT TIME ZONE 'America/Argentina/Buenos_Aires'), 'YYYY-MM-DD') AS date,
          COUNT(DISTINCT "visitorId") FILTER (
            WHERE "type" = 'storefront_visit' AND COALESCE("device", '') <> 'bot'
          ) AS visits
        FROM "sales"."StorefrontAnalyticsEvent"
        WHERE "createdAt" >= ${from} AND "createdAt" <= ${to}
        GROUP BY 1
        ORDER BY 1
      `,
      this.prisma.storefrontAnalyticsEvent.groupBy({
        by: ['country', 'region', 'city'],
        where: { createdAt: { gte: from, lte: to }, type: 'storefront_visit', device: { not: 'bot' }, country: { not: null } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
      this.prisma.storefrontAnalyticsEvent.groupBy({
        by: ['productId'],
        where: { createdAt: { gte: from, lte: to }, type: 'product_view', device: { not: 'bot' }, productId: { not: null } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
    ]);

    const productIds = groupedProducts.map(item => item.productId).filter((id): id is string => Boolean(id));
    const productRows = productIds.length
      ? await this.prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true } })
      : [];
    const productNames = new Map(productRows.map(product => [product.id, product.name]));

    return {
      visits: Number(totals[0]?.visits ?? 0),
      productViews: Number(totals[0]?.productViews ?? 0),
      daily: daily.map(item => ({ date: item.date, visits: Number(item.visits) })),
      locations: locations.map(item => ({
        country: item.country,
        region: item.region,
        city: item.city,
        visits: item._count.id,
      })),
      topProducts: groupedProducts.map(item => ({
        productId: item.productId,
        name: item.productId ? productNames.get(item.productId) || 'Producto eliminado' : 'Producto desconocido',
        views: item._count.id,
      })),
    };
  }
}
