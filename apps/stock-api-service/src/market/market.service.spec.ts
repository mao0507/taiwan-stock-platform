import { MarketService } from './market.service';
import { mockQueryBuilder } from '../test-utils/query-builder.mock';

describe('MarketService', () => {
  let service: MarketService;
  let marketIndexRepo: { findOne: jest.Mock; createQueryBuilder: jest.Mock };
  let sectorRepo: { find: jest.Mock };
  let stockRepo: { createQueryBuilder: jest.Mock };
  let quoteRepo: { createQueryBuilder: jest.Mock };

  beforeEach(() => {
    marketIndexRepo = { findOne: jest.fn(), createQueryBuilder: jest.fn() };
    sectorRepo = { find: jest.fn() };
    stockRepo = { createQueryBuilder: jest.fn() };
    quoteRepo = { createQueryBuilder: jest.fn() };
    service = new MarketService(
      marketIndexRepo as never,
      sectorRepo as never,
      stockRepo as never,
      quoteRepo as never,
    );
  });

  describe('getOverview', () => {
    it('無資料時回傳 null', async () => {
      marketIndexRepo.findOne.mockResolvedValue(null);
      expect(await service.getOverview()).toBeNull();
    });

    it('回傳格式化的大盤資料', async () => {
      marketIndexRepo.findOne.mockResolvedValue({
        date: '2024-01-01', taiexClose: 18000, taiexChange: 100, taiexChangePct: 0.5,
        totalValue: 1000000, totalVolume: 5000, upCount: 500, downCount: 300,
        flatCount: 50, limitUpCount: 1, limitDownCount: 0,
      });

      const result = await service.getOverview();
      expect(result).toMatchObject({ taiexClose: 18000, upCount: 500 });
    });
  });

  describe('getHeatmap', () => {
    it('無最新日期時回傳空清單', async () => {
      marketIndexRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getRawOne', { date: null }));
      expect(await service.getHeatmap()).toEqual({ date: null, sectors: [] });
    });

    it('回傳該日各產業表現', async () => {
      marketIndexRepo.createQueryBuilder.mockReturnValue(
        mockQueryBuilder('getRawOne', { date: '2024-01-01' }),
      );
      sectorRepo.find.mockResolvedValue([
        { sectorName: '半導體', changePct: 2.1, value: 1000, volume: 200 },
      ]);

      const result = await service.getHeatmap();
      expect(result.date).toBe('2024-01-01');
      expect(result.sectors).toEqual([{ sectorName: '半導體', changePct: 2.1, value: 1000, volume: 200 }]);
    });
  });

  describe('getHistory', () => {
    it('無 interval 時回傳時間升序資料', async () => {
      const rows = [
        { date: '2024-01-02', taiexClose: 18100, taiexChange: 100, taiexChangePct: 0.5, totalValue: 100 },
        { date: '2024-01-01', taiexClose: 18000, taiexChange: 50, taiexChangePct: 0.3, totalValue: 90 },
      ];
      marketIndexRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.getHistory({});
      expect(result[0].date).toBe('2024-01-01');
      expect(result[1].date).toBe('2024-01-02');
    });

    it('weekly interval 依週聚合並計算漲跌', async () => {
      const rows = [
        { date: '2024-01-01', taiexClose: 18000, totalValue: 100 },
        { date: '2024-01-02', taiexClose: 18200, totalValue: 150 },
      ];
      marketIndexRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.getHistory({ interval: 'weekly' });
      expect(result).toHaveLength(1);
      expect(result[0].close).toBe(18200);
      expect(result[0].change).toBe(200);
      expect(result[0].totalValue).toBe(250);
    });

    it('monthly interval 依月聚合並計算漲跌', async () => {
      const rows = [
        { date: '2024-01-01', taiexClose: 18000, totalValue: 100 },
        { date: '2024-02-01', taiexClose: 18500, totalValue: 200 },
      ];
      marketIndexRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.getHistory({ interval: 'monthly' });
      expect(result).toHaveLength(2);
      expect(result[1].close).toBe(18500);
    });

    it('支援 from/to 篩選日期區間', async () => {
      const qb = mockQueryBuilder('getMany', []);
      marketIndexRepo.createQueryBuilder.mockReturnValue(qb);

      await service.getHistory({ from: '2024-01-01', to: '2024-01-31' });
      expect(qb.andWhere).toHaveBeenCalledWith('m.date >= :from', { from: '2024-01-01' });
      expect(qb.andWhere).toHaveBeenCalledWith('m.date <= :to', { to: '2024-01-31' });
    });
  });
});
