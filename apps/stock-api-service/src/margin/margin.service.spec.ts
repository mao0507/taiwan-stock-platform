import { MarginService } from './margin.service';
import { mockQueryBuilder } from '../test-utils/query-builder.mock';

describe('MarginService', () => {
  let service: MarginService;
  let marginRepo: { createQueryBuilder: jest.Mock };

  beforeEach(() => {
    marginRepo = { createQueryBuilder: jest.fn() };
    service = new MarginService(marginRepo as never, {} as never, {} as never);
  });

  describe('getRanking', () => {
    it('無資料日期時回傳空陣列', async () => {
      marginRepo.createQueryBuilder.mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: null }));
      const result = await service.getRanking(undefined, 'increase', 'ALL', 10);
      expect(result).toEqual([]);
    });

    it('計算融資變動率', async () => {
      marginRepo.createQueryBuilder.mockReturnValueOnce(mockQueryBuilder('getRawMany', [
        { stockId: '2330', stockName: '台積電', market: 'TSE', marginBalance: '1100', marginChange: '100', latestClose: '600' },
      ]));

      const result = await service.getRanking('2024-01-01', 'increase', 'ALL', 10);
      expect(result[0].marginChangeRate).toBe(10);
      expect(result[0].latestClose).toBe(600);
    });

    it('market 非 ALL 時加上市場篩選', async () => {
      const qb = mockQueryBuilder('getRawMany', []);
      marginRepo.createQueryBuilder.mockReturnValueOnce(qb);

      await service.getRanking('2024-01-01', 'decrease', 'TSE', 10);
      expect(qb.andWhere).toHaveBeenCalledWith('s.market = :market', { market: 'TSE' });
    });
  });

  describe('getHighRatio', () => {
    it('無資料日期時回傳空陣列', async () => {
      marginRepo.createQueryBuilder.mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: null }));
      const result = await service.getHighRatio(50, 'ALL', 10);
      expect(result).toEqual([]);
    });

    it('計算融券比率', async () => {
      marginRepo.createQueryBuilder
        .mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: '2024-01-01' }))
        .mockReturnValueOnce(mockQueryBuilder('getRawMany', [
          { stockId: '2330', stockName: '台積電', market: 'TSE', marginBalance: '1000', shortBalance: '100', latestClose: '600' },
        ]));

      const result = await service.getHighRatio(5, 'ALL', 10);
      expect(result[0].ratio).toBe(10);
    });

    it('market 非 ALL 時加上市場篩選', async () => {
      const qb = mockQueryBuilder('getRawMany', []);
      marginRepo.createQueryBuilder
        .mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: '2024-01-01' }))
        .mockReturnValueOnce(qb);

      await service.getHighRatio(5, 'TSE', 10);
      expect(qb.andWhere).toHaveBeenCalledWith('s.market = :market', { market: 'TSE' });
    });
  });
});
