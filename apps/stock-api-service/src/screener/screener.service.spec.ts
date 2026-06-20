import { ScreenerService } from './screener.service';
import { mockQueryBuilder } from '../test-utils/query-builder.mock';

describe('ScreenerService', () => {
  let service: ScreenerService;
  let quoteRepo: { createQueryBuilder: jest.Mock };

  beforeEach(() => {
    quoteRepo = { createQueryBuilder: jest.fn() };
    service = new ScreenerService(quoteRepo as never, {} as never, {} as never, {} as never);
  });

  it('無最新日期時回傳空結果', async () => {
    quoteRepo.createQueryBuilder.mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: null }));
    const result = await service.screen({});
    expect(result).toEqual({ total: 0, items: [] });
  });

  it('回傳篩選後的股票清單', async () => {
    quoteRepo.createQueryBuilder
      .mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: '2024-01-01' }))
      .mockReturnValueOnce(mockQueryBuilder('getRawMany', [
        {
          stockId: '2330', stockName: '台積電', market: 'TSE', sector: '半導體',
          close: '600', changePct: '1.5', volume: '1000', foreignNet: '100', marginChange: null,
        },
      ]));

    const result = await service.screen({ market: 'TSE', priceMin: 100 });
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      stockId: '2330', close: 600, changePct: 1.5, foreignNet: 100, marginChange: null,
    });
  });
});
