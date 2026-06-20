import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { UsersService } from './users.service';
import { AuthProvider } from '@/common/database/entities/user.entity';

jest.mock('bcrypt', () => ({
  hash: jest.fn((pw: string) => Promise.resolve(`hashed:${pw}`)),
  compare: jest.fn((pw: string, hash: string) => Promise.resolve(hash === `hashed:${pw}`)),
}));

describe('UsersService', () => {
  let service: UsersService;
  let userRepo: { findOne: jest.Mock; save: jest.Mock };
  let tokenService: { revokeAllUserTokens: jest.Mock };

  beforeEach(() => {
    userRepo = { findOne: jest.fn(), save: jest.fn() };
    tokenService = { revokeAllUserTokens: jest.fn() };
    service = new UsersService(userRepo as never, tokenService as never);
  });

  describe('getProfile', () => {
    it('使用者不存在丟 NotFoundException', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.getProfile('u1')).rejects.toThrow(NotFoundException);
    });

    it('回傳使用者資料', async () => {
      userRepo.findOne.mockResolvedValue({
        id: 'u1', email: 'a@a.com', nickname: 'a', avatarUrl: null,
        authProvider: AuthProvider.LOCAL, createdAt: new Date('2024-01-01'),
      });
      const result = await service.getProfile('u1');
      expect(result.email).toBe('a@a.com');
    });
  });

  describe('updateProfile', () => {
    const baseUser = () => ({
      id: 'u1', email: 'a@a.com', nickname: 'old', avatarUrl: null,
      authProvider: AuthProvider.LOCAL, passwordHash: 'hashed',
      createdAt: new Date('2024-01-01'),
    });

    it('使用者不存在丟 NotFoundException', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.updateProfile('u1', {})).rejects.toThrow(NotFoundException);
    });

    it('更新暱稱', async () => {
      userRepo.findOne.mockResolvedValue(baseUser());
      userRepo.save.mockImplementation((u) => u);

      const result = await service.updateProfile('u1', { nickname: 'new' });
      expect(result.nickname).toBe('new');
    });

    it('改密碼時沒提供 currentPassword 丟 BadRequestException', async () => {
      userRepo.findOne.mockResolvedValue(baseUser());
      await expect(
        service.updateProfile('u1', { newPassword: 'Newpass123' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('currentPassword 錯誤丟 UnauthorizedException', async () => {
      const user = baseUser();
      user.passwordHash = 'hashed:correct-pw';
      userRepo.findOne.mockResolvedValue(user);

      await expect(
        service.updateProfile('u1', { newPassword: 'Newpass123', currentPassword: 'wrong-pw' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('Google 帳號無密碼時直接設定新密碼並升級為 BOTH', async () => {
      const user = baseUser();
      user.authProvider = AuthProvider.GOOGLE;
      user.passwordHash = null as never;
      userRepo.findOne.mockResolvedValue(user);
      userRepo.save.mockImplementation((u) => u);

      const result = await service.updateProfile('u1', { newPassword: 'Newpass123', currentPassword: 'unused' });
      expect(result.authProvider).toBe(AuthProvider.BOTH);
    });
  });

  describe('deleteAccount', () => {
    it('使用者不存在丟 NotFoundException', async () => {
      userRepo.findOne.mockResolvedValue(null);
      await expect(service.deleteAccount('u1')).rejects.toThrow(NotFoundException);
    });

    it('停用帳號並撤銷所有 token', async () => {
      const user = { id: 'u1', email: 'a@a.com', isActive: true };
      userRepo.findOne.mockResolvedValue(user);

      await service.deleteAccount('u1');
      expect(user.isActive).toBe(false);
      expect(tokenService.revokeAllUserTokens).toHaveBeenCalledWith('u1');
    });
  });
});
