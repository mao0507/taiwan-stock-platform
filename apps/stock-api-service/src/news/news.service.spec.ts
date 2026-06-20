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
        mockQueryBuilder('getMany', [{ id: 'n1', title: 't', summary: 's', source: 'cnyes', url: 'u', publishedAt: 'd', category: 'c', isMopsPermanent: false }]),
      );
      relationRepo.createQueryBuilder.mockReturnValue(
        mockQueryBuilder('getMany', [{ newsId: 'n1', stockId: '2330' }]),
      );

      const result = await service.getLatest({});
      expect(result[0].relatedStocks).toEqual(['2330']);
    });

    it('無新聞時不查 relation', async () => {
      newsRepo.createQueryBuilder.mockReturnValue(mockQueryBuilder('getMany', []));

      const result = await service.getLatest({});
      expect(result).toEqual([]);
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
  });
});
