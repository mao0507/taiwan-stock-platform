import { NotFoundException } from '@nestjs/common';
import { StocksService } from './stocks.service';
import { mockQueryBuilder } from '../test-utils/query-builder.mock';

describe('StocksService', () => {
  let service: StocksService;
  let stockRepo: { findOne: jest.Mock; createQueryBuilder: jest.Mock };
  let quoteRepo: { findOne: jest.Mock; createQueryBuilder: jest.Mock };
  let instRepo: { find: jest.Mock };
  let marginRepo: { find: jest.Mock };
  let newsRepo: { createQueryBuilder: jest.Mock };

  beforeEach(() => {
    stockRepo = { findOne: jest.fn(), createQueryBuilder: jest.fn() };
    quoteRepo = { findOne: jest.fn(), createQueryBuilder: jest.fn() };
    instRepo = { find: jest.fn() };
    marginRepo = { find: jest.fn() };
    newsRepo = { createQueryBuilder: jest.fn() };

    service = new StocksService(
      stockRepo as never,
      quoteRepo as never,
      instRepo as never,
      marginRepo as never,
      newsRepo as never,
      {} as never,
    );
  });

  describe('search', () => {
    it('回傳查詢結果', async () => {
      const rows = [{ id: '2330', name: '台積電' }];
      stockRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.search('23', 'ALL', 10);
      expect(result).toEqual(rows);
    });

    it('market 非 ALL 時加上市場篩選', async () => {
      const qb = mockQueryBuilder('getMany', []);
      stockRepo.createQueryBuilder.mockReturnValue(qb);

      await service.search('23', 'TSE', 10);
      expect(qb.andWhere).toHaveBeenCalledWith('s.market = :market', { market: 'TSE' });
    });
  });

  describe('findOne', () => {
    it('股票不存在丟 NotFoundException', async () => {
      stockRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('9999')).rejects.toThrow(NotFoundException);
    });

    it('回傳股票與最新報價', async () => {
      stockRepo.findOne.mockResolvedValue({ id: '2330', name: '台積電' });
      quoteRepo.findOne.mockResolvedValue({ close: 600 });

      const result = await service.findOne('2330');
      expect(result).toEqual({ id: '2330', name: '台積電', latestQuote: { close: 600 } });
    });

    it('沒有報價時 latestQuote 為 null', async () => {
      stockRepo.findOne.mockResolvedValue({ id: '2330', name: '台積電' });
      quoteRepo.findOne.mockResolvedValue(null);

      const result = await service.findOne('2330');
      expect(result.latestQuote).toBeNull();
    });
  });

  describe('getQuote', () => {
    beforeEach(() => {
      stockRepo.findOne.mockResolvedValue({ id: '2330' });
      quoteRepo.findOne.mockResolvedValue(null);
    });

    it('無 interval 時回傳日線資料（時間升序）', async () => {
      const rows = [
        { date: '2024-01-02', open: 10, high: 12, low: 9, close: 11, volume: 100, changePct: 1 },
        { date: '2024-01-01', open: 9, high: 10, low: 8, close: 9.5, volume: 50, changePct: null },
      ];
      quoteRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.getQuote('2330', {});
      expect(result).toEqual([
        { date: '2024-01-01', open: 9, high: 10, low: 8, close: 9.5, volume: 50, changePct: null },
        { date: '2024-01-02', open: 10, high: 12, low: 9, close: 11, volume: 100, changePct: 1 },
      ]);
    });

    it('weekly interval 依週聚合', async () => {
      const rows = [
        { date: '2024-01-03', open: 11, high: 13, low: 10, close: 12, volume: 200 },
        { date: '2024-01-02', open: 10, high: 12, low: 9, close: 11, volume: 100 },
      ];
      quoteRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.getQuote('2330', { interval: 'weekly' });
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ open: 10, close: 12, high: 13, low: 9, volume: 300 });
    });

    it('monthly interval 依月聚合', async () => {
      const rows = [
        { date: '2024-01-15', open: 11, high: 14, low: 10, close: 13, volume: 200 },
        { date: '2024-01-02', open: 10, high: 12, low: 9, close: 11, volume: 100 },
      ];
      quoteRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.getQuote('2330', { interval: 'monthly' });
      expect(result).toEqual([
        { date: '2024-01-15', open: 10, high: 14, low: 9, close: 13, volume: 300, changePct: null },
      ]);
    });

    it('支援 from/to 篩選日期區間', async () => {
      const qb = mockQueryBuilder('getMany', []);
      quoteRepo.createQueryBuilder.mockReturnValue(qb);

      await service.getQuote('2330', { from: '2024-01-01', to: '2024-01-31' });
      expect(qb.andWhere).toHaveBeenCalledWith('q.date >= :from', { from: '2024-01-01' });
      expect(qb.andWhere).toHaveBeenCalledWith('q.date <= :to', { to: '2024-01-31' });
    });

    it('monthly interval 跨多月時依月份排序', async () => {
      const rows = [
        { date: '2024-02-01', open: 20, high: 22, low: 19, close: 21, volume: 100 },
        { date: '2024-01-01', open: 10, high: 12, low: 9, close: 11, volume: 100 },
      ];
      quoteRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', rows));

      const result = await service.getQuote('2330', { interval: 'monthly' });
      expect(result.map((r) => r.date)).toEqual(['2024-01-01', '2024-02-01']);
    });
  });

  describe('getInstitutional', () => {
    it('回傳時間升序的三大法人資料', async () => {
      stockRepo.findOne.mockResolvedValue({ id: '2330' });
      quoteRepo.findOne.mockResolvedValue(null);
      instRepo.find.mockResolvedValue([
        { date: '2024-01-02', foreignNet: 100, trustNet: 1, dealerNet: 2, totalNet: 103 },
        { date: '2024-01-01', foreignNet: 50, trustNet: 0, dealerNet: 1, totalNet: 51 },
      ]);

      const result = await service.getInstitutional('2330', 2);
      expect(result[0].date).toBe('2024-01-01');
      expect(result[1].date).toBe('2024-01-02');
    });
  });

  describe('getMargin', () => {
    beforeEach(() => {
      stockRepo.findOne.mockResolvedValue({ id: '2330' });
      quoteRepo.findOne.mockResolvedValue(null);
    });

    it('計算融資融券 ratio', async () => {
      marginRepo.find.mockResolvedValue([
        { date: '2024-01-01', marginBalance: 1000, marginChange: 10, shortBalance: 100, shortChange: 5 },
      ]);

      const result = await service.getMargin('2330', 1);
      expect(result[0].ratio).toBe(10);
    });

    it('marginBalance 為 0 時 ratio 為 null', async () => {
      marginRepo.find.mockResolvedValue([
        { date: '2024-01-01', marginBalance: 0, marginChange: 0, shortBalance: 0, shortChange: 0 },
      ]);

      const result = await service.getMargin('2330', 1);
      expect(result[0].ratio).toBeNull();
    });
  });

  describe('getNews', () => {
    it('回傳分頁的相關新聞', async () => {
      stockRepo.findOne.mockResolvedValue({ id: '2330' });
      quoteRepo.findOne.mockResolvedValue(null);

      const items = [{ id: 'n1', title: 't', summary: 's', source: 'cnyes', url: 'u', publishedAt: 'd', category: 'c' }];
      newsRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getManyAndCount', [items, 1]));

      const result = await service.getNews('2330', 1, 20);
      expect(result.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
      expect(result.items).toHaveLength(1);
    });

    it('支援 source/category 篩選', async () => {
      stockRepo.findOne.mockResolvedValue({ id: '2330' });
      quoteRepo.findOne.mockResolvedValue(null);

      const qb = mockQueryBuilder('getManyAndCount', [[], 0]);
      newsRepo.createQueryBuilder.mockReturnValue(qb);

      await service.getNews('2330', 1, 20, 'cnyes', 'market');
      expect(qb.andWhere).toHaveBeenCalledWith('n.source = :source', { source: 'cnyes' });
      expect(qb.andWhere).toHaveBeenCalledWith('n.category = :category', { category: 'market' });
    });
  });
});
