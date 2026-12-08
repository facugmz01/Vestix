import { StorefrontAnalyticsService } from './storefront-analytics.service';
import { PrismaService } from '../../core/prisma/prisma.service';

describe('StorefrontAnalyticsService', () => {
  let prisma: { storefrontAnalyticsEvent: { createMany: jest.Mock } };
  let service: StorefrontAnalyticsService;

  beforeEach(() => {
    prisma = { storefrontAnalyticsEvent: { createMany: jest.fn().mockResolvedValue({ count: 1 }) } };
    service = new StorefrontAnalyticsService(prisma as unknown as PrismaService);
  });

  it('batches a visit and product view without database work during enqueue', async () => {
    service.enqueue({ visitorId: 'session-1', visit: true, productId: 'product-1', device: 'mobile' });
    expect(prisma.storefrontAnalyticsEvent.createMany).not.toHaveBeenCalled();

    await service.flushPending();

    expect(prisma.storefrontAnalyticsEvent.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ visitorId: 'session-1', type: 'storefront_visit', device: 'mobile' }),
        expect.objectContaining({ visitorId: 'session-1', type: 'product_view', productId: 'product-1' }),
      ],
    });
  });

  it('drops events on storage failure instead of retrying into the store workload', async () => {
    prisma.storefrontAnalyticsEvent.createMany.mockRejectedValueOnce(new Error('database unavailable'));
    service.enqueue({ visitorId: 'session-1', visit: true, device: 'desktop' });

    await expect(service.flushPending()).resolves.toBeUndefined();
    await service.flushPending();

    expect(prisma.storefrontAnalyticsEvent.createMany).toHaveBeenCalledTimes(1);
  });

  it('caps the in-memory buffer and writes bounded batches', async () => {
    for (let i = 0; i < 5_100; i++) {
      service.enqueue({ visitorId: `session-${i}`, visit: true, device: 'desktop' });
    }

    for (let i = 0; i < 10; i++) await service.flushPending();

    const written = prisma.storefrontAnalyticsEvent.createMany.mock.calls
      .reduce((sum, [args]) => sum + args.data.length, 0);
    expect(written).toBe(5_000);
    expect(prisma.storefrontAnalyticsEvent.createMany.mock.calls.every(([args]) => args.data.length <= 500)).toBe(true);
  });
});
