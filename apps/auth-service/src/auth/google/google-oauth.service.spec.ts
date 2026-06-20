import { GoogleOAuthService } from './google-oauth.service';
import { AuthProvider } from '@/common/database/entities/user.entity';

describe('GoogleOAuthService', () => {
  let service: GoogleOAuthService;
  let userRepo: { findOne: jest.Mock; save: jest.Mock };
  let tokenService: { generateAccessToken: jest.Mock; generateRefreshToken: jest.Mock };

  const profile = { googleId: 'g1', email: 'a@a.com', displayName: 'A', avatarUrl: 'url' };

  beforeEach(() => {
    userRepo = { findOne: jest.fn(), save: jest.fn() };
    tokenService = {
      generateAccessToken: jest.fn().mockReturnValue('access-token'),
      generateRefreshToken: jest.fn().mockResolvedValue('refresh-token'),
    };
    service = new GoogleOAuthService(userRepo as never, tokenService as never);
  });

  it('既有 google 帳號直接登入', async () => {
    userRepo.findOne.mockResolvedValueOnce({
      id: 'u1', email: 'a@a.com', nickname: 'A', avatarUrl: 'url', authProvider: AuthProvider.GOOGLE,
    });

    const result = await service.handleGoogleCallback(profile);
    expect(result.accessToken).toBe('access-token');
    expect(userRepo.save).not.toHaveBeenCalled();
  });

  it('既有 email 帳號（本地註冊）則綁定 google 並升級為 BOTH', async () => {
    userRepo.findOne
      .mockResolvedValueOnce(null) // by googleId
      .mockResolvedValueOnce({ id: 'u1', email: 'a@a.com', authProvider: AuthProvider.LOCAL }); // by email
    userRepo.save.mockImplementation((u) => u);

    const result = await service.handleGoogleCallback(profile);
    expect(result.user.authProvider).toBe(AuthProvider.BOTH);
  });

  it('全新使用者建立 google 帳號', async () => {
    userRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    userRepo.save.mockResolvedValue({
      id: 'u1', email: 'a@a.com', nickname: 'A', avatarUrl: 'url', authProvider: AuthProvider.GOOGLE,
    });

    const result = await service.handleGoogleCallback(profile);
    expect(result.user.authProvider).toBe(AuthProvider.GOOGLE);
    expect(result.refreshToken).toBe('refresh-token');
  });
});
