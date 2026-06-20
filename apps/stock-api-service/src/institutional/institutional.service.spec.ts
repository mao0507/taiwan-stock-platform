import { InstitutionalService } from './institutional.service';
import { mockQueryBuilder } from '../test-utils/query-builder.mock';

describe('InstitutionalService', () => {
  let service: InstitutionalService;
  let instRepo: { createQueryBuilder: jest.Mock };
  let quoteRepo: { findOne: jest.Mock };

  beforeEach(() => {
    instRepo = { createQueryBuilder: jest.fn() };
    quoteRepo = { findOne: jest.fn() };
    service = new InstitutionalService(instRepo as never, {} as never, quoteRepo as never);
  });

  describe('getRanking', () => {
    it('無資料日期時回傳空陣列', async () => {
      instRepo.createQueryBuilder.mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: null }));
      const result = await service.getRanking(undefined, 'ALL', 'foreign', 'buy', 10);
      expect(result).toEqual([]);
    });

    it('回傳排行並轉成數字', async () => {
      instRepo.createQueryBuilder
        .mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: '2024-01-01' }))
        .mockReturnValueOnce(mockQueryBuilder('getRawMany', [
          { stockId: '2330', stockName: '台積電', market: 'TSE', buyAmount: '100', sellAmount: '50', netAmount: '50' },
        ]));

      const result = await service.getRanking(undefined, 'ALL', 'foreign', 'buy', 10);
      expect(result).toEqual([
        { stockId: '2330', stockName: '台積電', market: 'TSE', buyAmount: 100, sellAmount: 50, netAmount: 50 },
      ]);
    });

    it('market 非 ALL 時加上市場篩選', async () => {
      const qb = mockQueryBuilder('getRawMany', []);
      instRepo.createQueryBuilder
        .mockReturnValueOnce(mockQueryBuilder('getRawOne', { date: '2024-01-01' }))
        .mockReturnValueOnce(qb);

      await service.getRanking(undefined, 'TSE', 'foreign', 'sell', 10);
      expect(qb.andWhere).toHaveBeenCalledWith('s.market = :market', { market: 'TSE' });
    });
  });

  describe('getContinuous', () => {
    it('可用日期不足天數時回傳空陣列', async () => {
      instRepo.createQueryBuilder.mockReturnValueOnce(mockQueryBuilder('getRawMany', [{ date: '2024-01-03' }]));
      const result = await service.getContinuous(3, 'buy', 'foreign', 'ALL');
      expect(result).toEqual([]);
    });

    it('篩出連續買超股票並依總額排序', async () => {
      instRepo.createQueryBuilder
        .mockReturnValueOnce(mockQueryBuilder('getRawMany', [
          { date: '2024-01-03' }, { date: '2024-01-02' },
        ]))
        .mockReturnValueOnce(mockQueryBuilder('getRawMany', [
          { stockId: '2330', stockName: '台積電', date: '2024-01-03', net: '100' },
          { stockId: '2330', stockName: '台積電', date: '2024-01-02', net: '50' },
          { stockId: '2317', stockName: '鴻海', date: '2024-01-03', net: '-10' },
          { stockId: '2317', stockName: '鴻海', date: '2024-01-02', net: '-20' },
        ]));
      quoteRepo.findOne.mockResolvedValue({ close: 600 });

      const result = await service.getContinuous(2, 'buy', 'foreign', 'ALL');
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ stockId: '2330', totalNet: 150, latestClose: 600 });
    });

    it('market 非 ALL 時加上市場篩選', async () => {
      const datesQb = mockQueryBuilder('getRawMany', [{ date: '2024-01-01' }]);
      const mainQb = mockQueryBuilder('getRawMany', []);
      instRepo.createQueryBuilder.mockReturnValueOnce(datesQb).mockReturnValueOnce(mainQb);

      await service.getContinuous(1, 'sell', 'foreign', 'TSE');
      expect(mainQb.andWhere).toHaveBeenCalledWith('s.market = :market', { market: 'TSE' });
    });
  });
});
