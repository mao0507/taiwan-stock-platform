import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthProvider } from '@/common/database/entities/user.entity';

jest.mock('bcrypt', () => ({
  hash: jest.fn((pw: string) => Promise.resolve(`hashed:${pw}`)),
  compare: jest.fn((pw: string, hash: string) => Promise.resolve(hash === `hashed:${pw}`)),
}));

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: { findOne: jest.Mock; save: jest.Mock };
  let tokenService: { generateAccessToken: jest.Mock; generateRefreshToken: jest.Mock; rotateTokens: jest.Mock; revokeToken: jest.Mock };

  beforeEach(() => {
    userRepo = { findOne: jest.fn(), save: jest.fn() };
    tokenService = {
      generateAccessToken: jest.fn().mockReturnValue('access-token'),
      generateRefreshToken: jest.fn().mockResolvedValue('refresh-token'),
      rotateTokens: jest.fn(),
      revokeToken: jest.fn(),
    };
    service = new AuthService(userRepo as never, tokenService as never);
  });

  describe('register', () => {
    it('email 已被註冊時丟 ConflictException', async () => {
      userRepo.findOne.mockResolvedValue({ id: 'u1' });
      await expect(
        service.register({ email: 'a@a.com', password: 'Aa123456', nickname: 'a' }),
      ).rejects.toThrow(ConflictException);
    });

    it('成功註冊回傳 token 與使用者資訊', async () => {
      userRepo.findOne.mockResolvedValue(null);
      userRepo.save.mockResolvedValue({
        id: 'u1', email: 'a@a.com', nickname: 'a', avatarUrl: null, authProvider: AuthProvider.LOCAL,
      });

      const result = await service.register({ email: 'a@a.com', password: 'Aa123456', nickname: 'a' });
      expect(result.access_token).toBe('access-token');
      expect(result.refresh_token).toBe('refresh-token');
      expect(result.user.email).toBe('a@a.com');
    });
  });

  describe('login', () => {
    it('帳號不存在丟 UnauthorizedException', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.login({ email: 'a@a.com', password: 'x' })).rejects.toThrow(UnauthorizedException);
    });

    it('Google 帳號無密碼時丟 UnauthorizedException', async () => {
      userRepo.findOne.mockResolvedValue({ id: 'u1', email: 'a@a.com', passwordHash: null });
      await expect(service.login({ email: 'a@a.com', password: 'x' })).rejects.toThrow(UnauthorizedException);
    });

    it('密碼錯誤時丟 UnauthorizedException', async () => {
      userRepo.findOne.mockResolvedValue({ id: 'u1', email: 'a@a.com', passwordHash: 'hashed:correct-pw' });
      await expect(service.login({ email: 'a@a.com', password: 'wrong-pw' })).rejects.toThrow(UnauthorizedException);
    });

    it('密碼正確時回傳 token', async () => {
      userRepo.findOne.mockResolvedValue({
        id: 'u1', email: 'a@a.com', passwordHash: 'hashed:correct-pw', nickname: 'a',
        avatarUrl: null, authProvider: AuthProvider.LOCAL,
      });

      const result = await service.login({ email: 'a@a.com', password: 'correct-pw' });
      expect(result.access_token).toBe('access-token');
    });
  });

  describe('refresh', () => {
    it('委派給 tokenService.rotateTokens', async () => {
      tokenService.rotateTokens.mockResolvedValue({ accessToken: 'a2', refreshToken: 'r2' });
      const result = await service.refresh('raw-token');
      expect(tokenService.rotateTokens).toHaveBeenCalledWith('raw-token');
      expect(result).toEqual({ access_token: 'a2', refresh_token: 'r2' });
    });
  });

  describe('logout', () => {
    it('撤銷 refresh token', async () => {
      await service.logout('u1', 'raw-token');
      expect(tokenService.revokeToken).toHaveBeenCalledWith('raw-token');
    });
  });
});
