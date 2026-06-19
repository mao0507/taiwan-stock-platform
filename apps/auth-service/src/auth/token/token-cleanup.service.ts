import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { TokenService } from './token.service';

@Injectable()
export class TokenCleanupService {
  private readonly logger = new Logger(TokenCleanupService.name);

  constructor(private tokenService: TokenService) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM, { timeZone: 'Asia/Taipei' })
  async handleCleanup(): Promise<void> {
    const count = await this.tokenService.deleteExpiredTokens();
    this.logger.log(`Cleaned up ${count} expired refresh tokens`);
  }
}
