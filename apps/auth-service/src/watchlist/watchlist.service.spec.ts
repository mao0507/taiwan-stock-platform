import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { WatchlistService } from './watchlist.service';

describe('WatchlistService', () => {
  let service: WatchlistService;
  let repo: { find: jest.Mock; findOne: jest.Mock; save: jest.Mock; remove: jest.Mock };

  beforeEach(() => {
    repo = { find: jest.fn(), findOne: jest.fn(), save: jest.fn(), remove: jest.fn() };
    service = new WatchlistService(repo as never);
  });

  describe('getWatchlist', () => {
    it('回傳格式化的自選股清單', async () => {
      repo.find.mockResolvedValue([
        { id: 'w1', stockId: '2330', note: null, addedAt: new Date('2024-01-01') },
      ]);
      const result = await service.getWatchlist('u1');
      expect(result[0].stockId).toBe('2330');
    });
  });

  describe('addToWatchlist', () => {
    it('已存在時丟 ConflictException', async () => {
      repo.findOne.mockResolvedValue({ id: 'w1' });
      await expect(service.addToWatchlist('u1', { stockId: '2330' })).rejects.toThrow(ConflictException);
    });

    it('新增成功回傳項目', async () => {
      repo.findOne.mockResolvedValue(null);
      repo.save.mockResolvedValue({ id: 'w1', stockId: '2330', note: null, addedAt: new Date('2024-01-01') });

      const result = await service.addToWatchlist('u1', { stockId: '2330' });
      expect(result.stockId).toBe('2330');
    });
  });

  describe('removeFromWatchlist', () => {
    it('不存在時丟 NotFoundException', async () => {
      repo.findOne.mockResolvedValue(null);
      await expect(service.removeFromWatchlist('u1', '2330')).rejects.toThrow(NotFoundException);
    });

    it('非本人時丟 ForbiddenException', async () => {
      repo.findOne.mockResolvedValue({ userId: 'other' });
      await expect(service.removeFromWatchlist('u1', '2330')).rejects.toThrow(ForbiddenException);
    });

    it('成功移除', async () => {
      const item = { userId: 'u1', stockId: '2330' };
      repo.findOne.mockResolvedValue(item);
      await service.removeFromWatchlist('u1', '2330');
      expect(repo.remove).toHaveBeenCalledWith(item);
    });
  });

  describe('updateNote', () => {
    it('不存在時丟 NotFoundException', async () => {
      repo.findOne.mockResolvedValue(null);
      await expect(service.updateNote('u1', '2330', { note: 'x' })).rejects.toThrow(NotFoundException);
    });

    it('非本人時丟 ForbiddenException', async () => {
      repo.findOne.mockResolvedValue({ userId: 'other' });
      await expect(service.updateNote('u1', '2330', { note: 'x' })).rejects.toThrow(ForbiddenException);
    });

    it('更新筆記', async () => {
      const item = { id: 'w1', userId: 'u1', stockId: '2330', note: 'old', addedAt: new Date('2024-01-01') };
      repo.findOne.mockResolvedValue(item);
      repo.save.mockImplementation((i) => i);

      const result = await service.updateNote('u1', '2330', { note: 'new' });
      expect(result.note).toBe('new');
    });
  });
});
