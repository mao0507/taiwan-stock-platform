import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { createHash, randomUUID } from 'crypto';
import { RefreshTokenEntity } from '@/common/database/entities/refresh-token.entity';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly refreshExpiresDays: number;

  constructor(
    private jwtService: JwtService,
    private config: ConfigService,
    @InjectRepository(RefreshTokenEntity)
    private tokenRepo: Repository<RefreshTokenEntity>,
  ) {
    this.refreshExpiresDays = parseInt(
      this.config.get<string>('JWT_REFRESH_EXPIRES_DAYS', '7'),
      10,
    );
  }

  generateAccessToken(userId: string, email: string): string {
    const payload: JwtPayload = { sub: userId, email };
    return this.jwtService.sign(payload);
  }

  async generateRefreshToken(userId: string): Promise<string> {
    const rawToken = randomUUID();
    const tokenHash = this.hash(rawToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshExpiresDays);

    await this.tokenRepo.save({ userId, tokenHash, expiresAt, revokedAt: null });

    return rawToken;
  }

  async verifyRefreshToken(rawToken: string): Promise<RefreshTokenEntity> {
    const tokenHash = this.hash(rawToken);
    const token = await this.tokenRepo.findOne({ where: { tokenHash } });

    if (!token) throw new UnauthorizedException('Refresh Token 不存在或已失效');
    if (token.revokedAt) throw new UnauthorizedException('Refresh Token 已被撤銷');
    if (token.expiresAt < new Date()) throw new UnauthorizedException('Refresh Token 已過期');

    return token;
  }

  async revokeToken(rawToken: string): Promise<void> {
    const tokenHash = this.hash(rawToken);
    await this.tokenRepo.update({ tokenHash }, { revokedAt: new Date() });
  }

  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.tokenRepo.update(
      { userId, revokedAt: undefined },
      { revokedAt: new Date() },
    );
    this.logger.log(`Revoked all tokens for user ${userId}`);
  }

  async rotateTokens(rawRefreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const existing = await this.verifyRefreshToken(rawRefreshToken);
    await this.revokeToken(rawRefreshToken);

    const accessToken = this.generateAccessToken(existing.userId, '');
    const refreshToken = await this.generateRefreshToken(existing.userId);

    return { accessToken, refreshToken };
  }

  async deleteExpiredTokens(): Promise<number> {
    const result = await this.tokenRepo.delete({ expiresAt: LessThan(new Date()) });
    return result.affected ?? 0;
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
