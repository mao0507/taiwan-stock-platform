import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from '../token/token.service';
import { GoogleProfile } from '../strategies/google.strategy';

@Injectable()
export class GoogleOAuthService {
  private readonly logger = new Logger(GoogleOAuthService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  async handleGoogleCallback(profile: GoogleProfile) {
    const { googleId, email, displayName, avatarUrl } = profile;

    let user = await this.userRepo.findOne({ where: { googleId } });

    if (user) {
      this.logger.log(`Google login (existing): ${email}`);
    }

    if (!user) {
      user = await this.userRepo.findOne({ where: { email } });

      if (user) {
        user.googleId = googleId;
        user.avatarUrl = avatarUrl;
        user.authProvider = AuthProvider.BOTH;
        await this.userRepo.save(user);
        this.logger.log(`Google binding (merged): ${email}`);
      }
    }

    if (!user) {
      user = await this.userRepo.save({
        email,
        passwordHash: null,
        nickname: displayName,
        googleId,
        avatarUrl,
        authProvider: AuthProvider.GOOGLE,
        isActive: true,
      });
      this.logger.log(`Google register (new): ${email}`);
    }

    const accessToken = this.tokenService.generateAccessToken(user.id, user.email);
    const refreshToken = await this.tokenService.generateRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        authProvider: user.authProvider,
      },
    };
  }
}
