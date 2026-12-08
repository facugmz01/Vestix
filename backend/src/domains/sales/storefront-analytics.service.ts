import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';

@Injectable()
export class StorefrontAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: {
    visitorId: string;
    type: 'storefront_visit' | 'product_view';
    productId?: string;
    country?: string;
    region?: string;
    city?: string;
    referrer?: string;
    device?: string;
  }) {
    if (input.type === 'product_view' && input.productId) {
      const product = await this.prisma.product.findFirst({
        where: { id: input.productId, isActive: true, isPublished: true },
        select: { id: true },
      });
      if (!product) return;
    }
    await this.prisma.storefrontAnalyticsEvent.create({
      data: {
        visitorId: input.visitorId,
        type: input.type,
        productId: input.productId,
        country: input.country,
        region: input.region,
        city: input.city,
        referrer: input.referrer,
        device: input.device,
      },
    });
  }

  async getSummary(from: Date, to: Date) {
    const where = { createdAt: { gte: from, lte: to }, device: { not: 'bot' } };
    const [events, productViews, countries, products] = await Promise.all([
      this.prisma.storefrontAnalyticsEvent.findMany({
        where: { ...where, type: 'storefront_visit' },
        select: { visitorId: true, createdAt: true },
      }),
      this.prisma.storefrontAnalyticsEvent.count({ where: { ...where, type: 'product_view' } }),
      this.prisma.storefrontAnalyticsEvent.groupBy({
        by: ['country', 'region', 'city'],
        where: { ...where, type: 'storefront_visit', country: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { country: 'desc' } },
        take: 10,
      }),
      this.prisma.storefrontAnalyticsEvent.groupBy({
        by: ['productId'],
        where: { ...where, type: 'product_view', productId: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { productId: 'desc' } },
        take: 10,
      }),
    ]);

    const daily = new Map<string, Set<string>>();
    for (const event of events) {
      const date = event.createdAt.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
      if (!daily.has(date)) daily.set(date, new Set());
      daily.get(date)!.add(event.visitorId);
    }
    const uniqueVisits = new Set(events.map(event => event.visitorId)).size;
    const productIds = products.map(item => item.productId).filter((id): id is string => Boolean(id));
    const productRows = productIds.length
      ? await this.prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true } })
      : [];
    const productNames = new Map(productRows.map(product => [product.id, product.name]));

    return {
      visits: uniqueVisits,
      productViews,
      daily: Array.from(daily.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([date, visitors]) => ({ date, visits: visitors.size })),
      locations: countries.map(item => ({
        country: item.country,
        region: item.region,
        city: item.city,
        views: item._count._all,
      })),
      topProducts: products.map(item => ({ productId: item.productId, name: productNames.get(item.productId!) || 'Producto eliminado', views: item._count._all })),
    };
  }
}
