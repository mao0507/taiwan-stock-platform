---
name: B-06-auth-service-google-oauth
description: 建立 Auth Service 的 Google OAuth 模組，實作 GET /api/auth/google 與 GET /api/auth/google/callback。包含 GoogleStrategy、三種帳號情境處理（新帳號/綁定/已存在）、Redirect 前端帶 token。需在 B-02、B-04、B-05 完成後執行。
---

# B-06｜Google OAuth 模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-02 完成（UserEntity）
- B-04 完成（TokenService）
- B-05 完成（AuthService）
- Google Cloud Console 憑證（CLIENT_ID、CLIENT_SECRET）

## 輸出
- `GET /api/auth/google` — 導向 Google 授權頁
- `GET /api/auth/google/callback` — 處理 callback，redirect 前端帶 token

---

## 目錄結構

```
src/
└── auth/
    ├── strategies/
    │   └── google.strategy.ts
    ├── guards/
    │   └── google-auth.guard.ts
    └── google/
        └── google-oauth.controller.ts
```

---

## 執行步驟

### Step 1｜Google Cloud Console 設定

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 建立新專案（或使用現有）
3. 左側選單：**APIs & Services → Credentials**
4. 點擊 **+ CREATE CREDENTIALS → OAuth 2.0 Client IDs**
5. Application type 選 **Web application**
6. 設定 Authorized redirect URIs：
   - 開發：`http://localhost:3001/api/auth/google/callback`
   - 正式：`https://yourdomain.com/api/auth/google/callback`
7. 取得 **CLIENT_ID** 與 **CLIENT_SECRET** 填入 `.env`

8. 前往 **OAuth consent screen** 設定：
   - App name：台股盤後資料站
   - User support email
   - Scopes：`email`、`profile`（openid）

---

### Step 2｜GoogleStrategy

```typescript
// src/auth/strategies/google.strategy.ts
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback, Profile } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';

export interface GoogleProfile {
  googleId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>('GOOGLE_CLIENT_ID')!,
      clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET')!,
      callbackURL: config.get<string>('GOOGLE_CALLBACK_URL')!,
      scope: ['email', 'profile'],
    });
  }

  // Passport 驗證通過後，此方法回傳的值掛載至 request.user
  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      done(new Error('Google 帳號未提供 Email'), undefined);
      return;
    }

    const googleProfile: GoogleProfile = {
      googleId: profile.id,
      email,
      displayName: profile.displayName,
      avatarUrl: profile.photos?.[0]?.value ?? null,
    };

    done(null, googleProfile);
  }
}
```

---

### Step 3｜GoogleAuthGuard

```typescript
// src/auth/guards/google-auth.guard.ts
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {}
```

---

### Step 4｜GoogleOAuthService（帳號處理邏輯）

```typescript
// src/auth/google/google-oauth.service.ts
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

    // ── 情境一：查詢 DB by google_id ──
    let user = await this.userRepo.findOne({ where: { googleId } });

    if (user) {
      this.logger.log(`Google login (existing): ${email}`);
    }

    // ── 情境二：查詢 DB by email（本地帳號綁定 Google）──
    if (!user) {
      user = await this.userRepo.findOne({ where: { email } });

      if (user) {
        // 綁定 Google 資訊
        user.googleId = googleId;
        user.avatarUrl = avatarUrl;
        user.authProvider = AuthProvider.BOTH;
        await this.userRepo.save(user);
        this.logger.log(`Google binding (merged): ${email}`);
      }
    }

    // ── 情境三：全新 Google 使用者 ──
    if (!user) {
      user = await this.userRepo.save({
        email,
        passwordHash: null,              // Google 登入無密碼
        nickname: displayName,
        googleId,
        avatarUrl,
        authProvider: AuthProvider.GOOGLE,
        isActive: true,
      });
      this.logger.log(`Google register (new): ${email}`);
    }

    // 產生 token pair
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
```

---

### Step 5｜GoogleOAuthController

```typescript
// src/auth/google/google-oauth.controller.ts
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

  // 此路由會觸發 Google 授權頁重導向
  // 無法直接在 Swagger 測試，需用瀏覽器訪問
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

      // Redirect 前端帶 token（query string）
      // 前端 /auth/callback 頁面負責解析並存入 store
      const redirectUrl = `${frontendUrl}/auth/callback?access_token=${accessToken}&refresh_token=${refreshToken}`;
      res.redirect(redirectUrl);
    } catch (error) {
      this.logger.error('Google OAuth callback failed', error);
      res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
    }
  }
}
```

---

### Step 6｜GoogleOAuthModule

```typescript
// src/auth/google/google-oauth.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GoogleOAuthController } from './google-oauth.controller';
import { GoogleOAuthService } from './google-oauth.service';
import { GoogleStrategy } from '../strategies/google.strategy';
import { GoogleAuthGuard } from '../guards/google-auth.guard';
import { AuthCoreModule } from '../auth-core.module';
import { UserEntity } from '@/common/database/entities/user.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [GoogleOAuthController],
  providers: [GoogleOAuthService, GoogleStrategy, GoogleAuthGuard],
})
export class GoogleOAuthModule {}
```

在 `app.module.ts` 加入 `GoogleOAuthModule`。

---

## 三種登入情境對照

| 情境 | 條件 | 處理方式 |
|------|------|---------|
| 新使用者 | email 和 google_id 都不在 DB | 建立新帳號（auth_provider: google，password_hash: null）|
| 本地帳號同 email | email 存在但 google_id 為 null | 綁定 google_id，auth_provider 改為 both |
| 已存在 Google 帳號 | google_id 在 DB | 直接登入，更新 avatar_url |

---

## 驗收檢查

| 步驟 | 方式 | 預期結果 |
|------|------|---------|
| 1 | 瀏覽器訪問 `GET /api/auth/google` | 重導向至 Google 授權頁 |
| 2 | Google 授權同意 | 重導向至 `FRONTEND_URL/auth/callback?access_token=...` |
| 3 | 新使用者情境 | DB 新增一筆 user（auth_provider: google）|
| 4 | 相同 email 的本地帳號 | DB 更新 google_id，auth_provider 改為 both |
| 5 | 已登入過的 Google 帳號 | 直接產生 token，不新增 user |
| 6 | Google 授權失敗 | 重導向至 `FRONTEND_URL/login?error=google_auth_failed` |

---

## 注意事項
- `GOOGLE_CALLBACK_URL` 必須與 Google Console 設定的 Redirect URI 完全一致（含協議、port）
- 正式環境換域名時，記得同步更新 Google Console 的 Redirect URI
- access_token 以 query string 傳遞有安全風險（可能洩漏於 server log）；進階作法改用 httpOnly cookie，但需前端配合調整
- `avatarUrl` 為 Google 大頭貼 URL，Google 可能定期更換，不建議存到本地


---