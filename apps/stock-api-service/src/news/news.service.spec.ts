import { NewsService } from './news.service';
import { mockQueryBuilder } from '../test-utils/query-builder.mock';

describe('NewsService', () => {
  let service: NewsService;
  let newsRepo: { createQueryBuilder: jest.Mock };
  let relationRepo: { createQueryBuilder: jest.Mock };

  beforeEach(() => {
    newsRepo = { createQueryBuilder: jest.fn() };
    relationRepo = { createQueryBuilder: jest.fn() };
    service = new NewsService(newsRepo as never, relationRepo as never);
  });

  describe('getLatest', () => {
    it('附帶相關股票清單', async () => {
      newsRepo.createQueryBuilder.mockReturnValue(
        mockQueryBuilder('getManyAndCount', [[{ id: 'n1', title: 't', summary: 's', source: 'cnyes', url: 'u', publishedAt: 'd', category: 'c', isMopsPermanent: false }], 1]),
      );
      relationRepo.createQueryBuilder.mockReturnValue(
        mockQueryBuilder('getMany', [{ newsId: 'n1', stockId: '2330' }]),
      );

      const result = await service.getLatest({});
      expect(result.items[0].relatedStocks).toEqual(['2330']);
    });

    it('無新聞時不查 relation', async () => {
      newsRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getManyAndCount', [[], 0]));

      const result = await service.getLatest({});
      expect(result.items).toEqual([]);
      expect(relationRepo.createQueryBuilder).not.toHaveBeenCalled();
    });
  });

  describe('getMops', () => {
    it('回傳分頁結果', async () => {
      newsRepo.createQueryBuilder.mockReturnValue(
        mockQueryBuilder('getManyAndCount', [
          [{ id: 'n1', title: 't', summary: 's', source: 'mops', url: 'u', publishedAt: 'd', category: 'c', isMopsPermanent: true }],
          1,
        ]),
      );
      relationRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', []));

      const result = await service.getMops({});
      expect(result.total).toBe(1);
      expect(result.items[0].relatedStocks).toEqual([]);
    });

    it('支援 from/to/stockId 篩選', async () => {
      const qb = mockQueryBuilder('getManyAndCount', [[], 0]);
      newsRepo.createQueryBuilder.mockReturnValue(qb);

      await service.getMops({ from: '2024-01-01', to: '2024-01-31', stockId: '2330' });

      expect(qb.andWhere).toHaveBeenCalledWith('n.published_at >= :from', { from: '2024-01-01' });
      expect(qb.andWhere).toHaveBeenCalledWith('n.published_at <= :to', { to: '2024-01-31T23:59:59' });
      expect(qb.innerJoin).toHaveBeenCalled();
    });
  });
});
