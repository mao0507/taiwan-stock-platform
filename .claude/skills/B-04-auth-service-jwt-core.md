---
name: B-04-auth-service-jwt-core
description: 建立 Auth Service 的 JWT 認證核心，包含 JwtStrategy、JwtAuthGuard、TokenService（產生/驗證 access_token 與 refresh_token）、Refresh Token Rotation、定期清除過期 token。需在 B-02、B-03 完成後執行。
---

# B-04｜JWT 認證核心

## 角色
後端工程師 B — Auth Service

## 輸入
- B-02 完成（UserEntity、RefreshTokenEntity）
- B-03 完成（基礎設施模組）
- `.env` 中的 `JWT_SECRET`、`JWT_ACCESS_EXPIRES_IN`、`JWT_REFRESH_EXPIRES_DAYS`

## 輸出
- `JwtStrategy`（驗證 Bearer token）
- `JwtAuthGuard`（保護需登入的路由）
- `TokenService`（產生 / 驗證 / Revoke token）
- `TokenCleanupService`（定期清除過期 token）

---

## 目錄結構

```
src/
└── auth/
    ├── strategies/
    │   └── jwt.strategy.ts
    ├── guards/
    │   └── jwt-auth.guard.ts
    └── token/
        ├── token.service.ts
        └── token-cleanup.service.ts
```

---

## 執行步驟

### Step 1｜JWT Payload 型別

```typescript
// src/auth/interfaces/jwt-payload.interface.ts
export interface JwtPayload {
  sub: string;   // userId
  email: string;
  iat?: number;  // issued at（JWT 自動填入）
  exp?: number;  // expires at（JWT 自動填入）
}

// request.user 掛載的型別
export interface RequestUser {
  userId: string;
  email: string;
}
```

---

### Step 2｜JwtStrategy

```typescript
// src/auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload, RequestUser } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      // 從 Authorization: Bearer <token> 取出 token
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET')!,
    });
  }

  // JWT 驗證通過後，此方法回傳的值會掛載至 request.user
  validate(payload: JwtPayload): RequestUser {
    if (!payload.sub || !payload.email) {
      throw new UnauthorizedException('無效的 Token');
    }
    return { userId: payload.sub, email: payload.email };
  }
}
```

---

### Step 3｜JwtAuthGuard

```typescript
// src/auth/guards/jwt-auth.guard.ts
import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
    return super.canActivate(context);
  }

  // 統一錯誤格式
  handleRequest<T>(err: Error | null, user: T): T {
    if (err || !user) {
      throw new UnauthorizedException('請先登入或 Token 已過期');
    }
    return user;
  }
}
```

---

### Step 4｜TokenService

```typescript
// src/auth/token/token.service.ts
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

  // ── Access Token ──
  generateAccessToken(userId: string, email: string): string {
    const payload: JwtPayload = { sub: userId, email };
    return this.jwtService.sign(payload);
  }

  // ── Refresh Token（UUID → hash → 存 DB）──
  async generateRefreshToken(userId: string): Promise<string> {
    const rawToken = randomUUID();           // 明文（回給使用者）
    const tokenHash = this.hash(rawToken);  // hash（存 DB）

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshExpiresDays);

    await this.tokenRepo.save({
      userId,
      tokenHash,
      expiresAt,
      revokedAt: null,
    });

    return rawToken;
  }

  // ── 驗證 Refresh Token ──
  async verifyRefreshToken(rawToken: string): Promise<RefreshTokenEntity> {
    const tokenHash = this.hash(rawToken);
    const token = await this.tokenRepo.findOne({ where: { tokenHash } });

    if (!token) {
      throw new UnauthorizedException('Refresh Token 不存在或已失效');
    }
    if (token.revokedAt) {
      throw new UnauthorizedException('Refresh Token 已被撤銷');
    }
    if (token.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh Token 已過期');
    }

    return token;
  }

  // ── Revoke 單一 Token（Refresh Token Rotation）──
  async revokeToken(rawToken: string): Promise<void> {
    const tokenHash = this.hash(rawToken);
    await this.tokenRepo.update(
      { tokenHash },
      { revokedAt: new Date() },
    );
  }

  // ── Revoke 使用者所有 Token（登出全部裝置 / 刪除帳號）──
  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.tokenRepo.update(
      { userId, revokedAt: undefined },
      { revokedAt: new Date() },
    );
    this.logger.log(`Revoked all tokens for user ${userId}`);
  }

  // ── Rotation：revoke 舊 token，產生新 access + refresh ──
  async rotateTokens(
    rawRefreshToken: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const existing = await this.verifyRefreshToken(rawRefreshToken);

    // Revoke 舊 token
    await this.revokeToken(rawRefreshToken);

    // 產生新 token pair
    const accessToken = this.generateAccessToken(existing.userId, '');
    const refreshToken = await this.generateRefreshToken(existing.userId);

    return { accessToken, refreshToken };
  }

  // ── 清除過期 token（由 TokenCleanupService 呼叫）──
  async deleteExpiredTokens(): Promise<number> {
    const result = await this.tokenRepo.delete({
      expiresAt: LessThan(new Date()),
    });
    return result.affected ?? 0;
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
```

---

### Step 5｜TokenCleanupService（定期清除）

```typescript
// src/auth/token/token-cleanup.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { TokenService } from './token.service';

@Injectable()
export class TokenCleanupService {
  private readonly logger = new Logger(TokenCleanupService.name);

  constructor(private tokenService: TokenService) {}

  // 每天凌晨 2 點清除過期 token
  @Cron(CronExpression.EVERY_DAY_AT_2AM, { timeZone: 'Asia/Taipei' })
  async handleCleanup(): Promise<void> {
    const count = await this.tokenService.deleteExpiredTokens();
    this.logger.log(`Cleaned up ${count} expired refresh tokens`);
  }
}
```

---

### Step 6｜AuthCoreModule

```typescript
// src/auth/auth-core.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TokenService } from './token/token.service';
import { TokenCleanupService } from './token/token-cleanup.service';
import { RefreshTokenEntity } from '@/common/database/entities/refresh-token.entity';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m'),
        },
      }),
    }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([RefreshTokenEntity]),
  ],
  providers: [JwtStrategy, JwtAuthGuard, TokenService, TokenCleanupService],
  exports: [JwtAuthGuard, TokenService, JwtModule],
})
export class AuthCoreModule {}
```

---

### Step 7｜掛載至 AppModule

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthCoreModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## Refresh Token Rotation 流程

```
使用者 → POST /api/auth/refresh { refresh_token: "xxx" }
           │
           ├─ 1. hash("xxx") 查 DB
           ├─ 2. 驗證未過期、未 revoke
           ├─ 3. revokedAt = now()（舊 token 失效）
           ├─ 4. 產生新 access_token（15 分鐘）
           ├─ 5. 產生新 refresh_token（7 天），存 DB
           └─ 回傳 { access_token, refresh_token }
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| Access Token 產生 | `generateAccessToken()` | 回傳有效 JWT |
| Refresh Token 產生 | `generateRefreshToken()` | DB 新增一筆 hash 記錄 |
| Token 驗證 | `verifyRefreshToken()` | 過期 / revoked 拋出 401 |
| Rotation | 呼叫兩次 refresh | 第一個 token revoke，第二個有效 |
| 定期清除 | 手動呼叫 `deleteExpiredTokens()` | 過期筆數被刪除 |
| JwtAuthGuard | 不帶 token 呼叫受保護路由 | 401 統一錯誤格式 |

---

## 注意事項
- DB 只儲存 `sha256(token)`，即使 DB 洩漏也無法偽造 token
- `rotateTokens()` 中的 userId 取自 DB 記錄，不信任 request 傳入的 userId
- `@Cron` 需要 `ScheduleModule.forRoot()` 才能運作
- `revokeAllUserTokens()` 使用 `update` 而非 `delete`，保留審計記錄


---