import {
  Controller, Get, UseGuards,
  Request, Res, Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { GoogleAuthGuard } from '../guards/google-auth.guard';
import { GoogleOAuthService } from './google-oauth.service';
import { GoogleProfile } from '../strategies/google.strategy';

@ApiTags('Google OAuth')
@Controller('api/auth/google')
export class GoogleOAuthController {
  private readonly logger = new Logger(GoogleOAuthController.name);

  constructor(
    private readonly googleOAuthService: GoogleOAuthService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: '發起 Google OAuth 授權',
    description: '此 API 會重導向至 Google 授權頁面，無法在 Swagger 直接測試。請用瀏覽器訪問。',
  })
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  initiateGoogleAuth(): void {}

  @Get('callback')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: 'Google OAuth Callback',
    description: 'Google 授權後的 callback，處理完成後 redirect 前端帶 token。',
  })
  async googleCallback(
    @Request() req: { user: GoogleProfile },
    @Res() res: Response,
  ): Promise<void> {
    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');

    try {
      const { accessToken, refreshToken } = await this.googleOAuthService.handleGoogleCallback(
        req.user,
      );

      const redirectUrl = `${frontendUrl}/auth/callback?access_token=${accessToken}&refresh_token=${refreshToken}`;
      res.redirect(redirectUrl);
    } catch (error) {
      this.logger.error('Google OAuth callback failed', error);
      res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
    }
  }
}
