import { UnauthorizedException } from '@nestjs/common';
import { TokenService } from './token.service';

describe('TokenService', () => {
  let service: TokenService;
  let jwtService: { sign: jest.Mock };
  let config: { get: jest.Mock };
  let tokenRepo: { save: jest.Mock; findOne: jest.Mock; update: jest.Mock; delete: jest.Mock };

  beforeEach(() => {
    jwtService = { sign: jest.fn().mockReturnValue('signed-jwt') };
    config = { get: jest.fn().mockReturnValue('7') };
    tokenRepo = { save: jest.fn(), findOne: jest.fn(), update: jest.fn(), delete: jest.fn() };
    service = new TokenService(jwtService as never, config as never, tokenRepo as never);
  });

  it('generateAccessToken 簽發 JWT', () => {
    const token = service.generateAccessToken('u1', 'a@a.com');
    expect(token).toBe('signed-jwt');
    expect(jwtService.sign).toHaveBeenCalledWith({ sub: 'u1', email: 'a@a.com' });
  });

  it('generateRefreshToken 儲存 hash 後的 token', async () => {
    const raw = await service.generateRefreshToken('u1');
    expect(typeof raw).toBe('string');
    expect(tokenRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', revokedAt: null }),
    );
  });

  describe('verifyRefreshToken', () => {
    it('token 不存在丟 UnauthorizedException', async () => {
      tokenRepo.findOne.mockResolvedValue(null);
      await expect(service.verifyRefreshToken('raw')).rejects.toThrow(UnauthorizedException);
    });

    it('token 已撤銷丟 UnauthorizedException', async () => {
      tokenRepo.findOne.mockResolvedValue({ revokedAt: new Date(), expiresAt: new Date(Date.now() + 10000) });
      await expect(service.verifyRefreshToken('raw')).rejects.toThrow(UnauthorizedException);
    });

    it('token 已過期丟 UnauthorizedException', async () => {
      tokenRepo.findOne.mockResolvedValue({ revokedAt: null, expiresAt: new Date(Date.now() - 10000) });
      await expect(service.verifyRefreshToken('raw')).rejects.toThrow(UnauthorizedException);
    });

    it('有效 token 回傳該紀錄', async () => {
      const record = { revokedAt: null, expiresAt: new Date(Date.now() + 10000), userId: 'u1' };
      tokenRepo.findOne.mockResolvedValue(record);
      const result = await service.verifyRefreshToken('raw');
      expect(result).toBe(record);
    });
  });

  it('revokeToken 更新撤銷時間', async () => {
    await service.revokeToken('raw');
    expect(tokenRepo.update).toHaveBeenCalledWith(
      { tokenHash: expect.any(String) },
      { revokedAt: expect.any(Date) },
    );
  });

  it('rotateTokens 驗證、撤銷舊 token 並發新 token', async () => {
    tokenRepo.findOne.mockResolvedValue({ revokedAt: null, expiresAt: new Date(Date.now() + 10000), userId: 'u1' });
    const result = await service.rotateTokens('raw');
    expect(result.accessToken).toBe('signed-jwt');
    expect(tokenRepo.update).toHaveBeenCalled();
    expect(tokenRepo.save).toHaveBeenCalled();
  });

  it('deleteExpiredTokens 回傳刪除筆數', async () => {
    tokenRepo.delete.mockResolvedValue({ affected: 3 });
    const result = await service.deleteExpiredTokens();
    expect(result).toBe(3);
  });

  it('deleteExpiredTokens 無 affected 時回傳 0', async () => {
    tokenRepo.delete.mockResolvedValue({ affected: undefined });
    const result = await service.deleteExpiredTokens();
    expect(result).toBe(0);
  });
});
