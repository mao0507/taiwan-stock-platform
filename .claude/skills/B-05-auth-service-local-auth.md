---
name: B-05-auth-service-local-auth
description: 建立 Auth Service 的一般認證模組，實作 POST /api/auth/register、POST /api/auth/login、POST /api/auth/refresh、POST /api/auth/logout 四支 API。包含 bcrypt 密碼加密、email 唯一性驗證、Refresh Token Rotation。需在 B-02、B-04 完成後執行。
---

# B-05｜一般認證模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-02 完成（UserEntity、RefreshTokenEntity）
- B-04 完成（JwtAuthGuard、TokenService）
- B-03 完成（IsStrongPassword validator）

## 輸出
- `POST /api/auth/register` — 註冊
- `POST /api/auth/login` — 登入
- `POST /api/auth/refresh` — Token 刷新
- `POST /api/auth/logout` — 登出

---

## 目錄結構

```
src/
└── auth/
    ├── auth.module.ts
    ├── auth.controller.ts
    ├── auth.service.ts
    └── dto/
        ├── register.dto.ts
        ├── login.dto.ts
        ├── refresh-token.dto.ts
        └── auth-response.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/auth/dto/register.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, MaxLength, IsOptional } from 'class-validator';
import { IsStrongPassword } from '@/common/validators/is-strong-password.validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: '請輸入有效的電子郵件' })
  email: string;

  // Google 登入不需要密碼（optional）
  @ApiProperty({ example: 'Abc12345', required: false })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @IsStrongPassword()
  password?: string;

  @ApiProperty({ example: '王小明' })
  @IsString()
  @MinLength(2, { message: '暱稱至少 2 個字元' })
  @MaxLength(20, { message: '暱稱最多 20 個字元' })
  nickname: string;
}
```

```typescript
// src/auth/dto/login.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Abc12345' })
  @IsString()
  @MinLength(1)
  password: string;
}
```

```typescript
// src/auth/dto/refresh-token.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: 'uuid-refresh-token' })
  @IsString()
  @IsNotEmpty()
  refresh_token: string;
}
```

```typescript
// src/auth/dto/auth-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class AuthUserDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: '王小明' })
  nickname: string;

  @ApiProperty({ example: null, nullable: true })
  avatarUrl: string | null;

  @ApiProperty({ enum: ['local', 'google', 'both'] })
  authProvider: string;
}

export class AuthResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  access_token: string;

  @ApiProperty({ example: 'uuid-refresh-token' })
  refresh_token: string;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}
```

---

### Step 2｜AuthService

```typescript
// src/auth/auth.service.ts
import {
  Injectable, ConflictException,
  UnauthorizedException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from './token/token.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  // ── 建立回應物件的輔助方法 ──
  private toUserDto(user: UserEntity) {
    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
    };
  }

  private async issueTokens(userId: string, email: string) {
    const accessToken = this.tokenService.generateAccessToken(userId, email);
    const refreshToken = await this.tokenService.generateRefreshToken(userId);
    return { accessToken, refreshToken };
  }

  // ── 註冊 ──
  async register(dto: RegisterDto) {
    // 1. 檢查 email 是否已存在
    const existing = await this.userRepo.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('此 Email 已被註冊');
    }

    // 2. hash 密碼
    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : null;

    // 3. 建立使用者
    const user = await this.userRepo.save({
      email: dto.email,
      passwordHash,
      nickname: dto.nickname,
      authProvider: AuthProvider.LOCAL,
      isActive: true,
    });

    // 4. 產生 token
    const { accessToken, refreshToken } = await this.issueTokens(user.id, user.email);

    this.logger.log(`User registered: ${user.email}`);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: this.toUserDto(user),
    };
  }

  // ── 登入 ──
  async login(dto: LoginDto) {
    // 1. 查詢使用者（email 不存在 or 密碼錯誤都回相同訊息，防止資訊洩漏）
    const user = await this.userRepo.findOne({
      where: { email: dto.email, isActive: true },
    });

    const GENERIC_ERROR = '帳號或密碼不正確';

    if (!user) throw new UnauthorizedException(GENERIC_ERROR);

    // 2. Google 帳號沒有密碼，無法用一般方式登入
    if (!user.passwordHash) {
      throw new UnauthorizedException('此帳號使用 Google 登入，請點擊「使用 Google 登入」');
    }

    // 3. 驗證密碼
    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) throw new UnauthorizedException(GENERIC_ERROR);

    // 4. 產生 token
    const { accessToken, refreshToken } = await this.issueTokens(user.id, user.email);

    this.logger.log(`User logged in: ${user.email}`);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: this.toUserDto(user),
    };
  }

  // ── Refresh Token Rotation ──
  async refresh(rawRefreshToken: string) {
    // verifyRefreshToken 會驗證有效性，rotateTokens 會 revoke 舊 token
    const { accessToken, refreshToken } = await this.tokenService.rotateTokens(rawRefreshToken);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  // ── 登出（revoke refresh token）──
  async logout(userId: string, rawRefreshToken: string) {
    await this.tokenService.revokeToken(rawRefreshToken);
    this.logger.log(`User logged out: ${userId}`);
  }
}
```

---

### Step 3｜AuthController

```typescript
// src/auth/auth.controller.ts
import {
  Controller, Post, Body, HttpCode, HttpStatus,
  UseGuards, Request,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { RequestUser } from './interfaces/jwt-payload.interface';

@ApiTags('認證')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: '使用者註冊' })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  @ApiResponse({ status: 409, description: 'Email 已被註冊' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '使用者登入' })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  @ApiResponse({ status: 401, description: '帳號或密碼不正確' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刷新 Access Token', description: '使用 Refresh Token 取得新 token pair（Rotation 機制）。' })
  @ApiResponse({ status: 200, description: '新的 access_token 與 refresh_token' })
  @ApiResponse({ status: 401, description: 'Refresh Token 無效或已過期' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refresh_token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: '登出', description: 'Revoke Refresh Token，需帶 Bearer token。' })
  @ApiResponse({ status: 204, description: '登出成功' })
  async logout(
    @Request() req: { user: RequestUser },
    @Body() dto: RefreshTokenDto,
  ) {
    await this.authService.logout(req.user.userId, dto.refresh_token);
  }
}
```

---

### Step 4｜AuthModule

```typescript
// src/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthCoreModule } from './auth-core.module';
import { UserEntity } from '@/common/database/entities/user.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
```

在 `app.module.ts` 加入 `AuthModule`。

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `POST /api/auth/register` | 新 email | 201 + access_token + refresh_token + user |
| `POST /api/auth/register` | 重複 email | 409 ConflictException |
| `POST /api/auth/login` | 正確帳密 | 200 + token pair |
| `POST /api/auth/login` | 錯誤密碼 | 401（不透露是密碼錯還是帳號不存在）|
| `POST /api/auth/refresh` | 有效 token | 200 + 新 token pair，舊 token 失效 |
| `POST /api/auth/refresh` | 已使用 token | 401 |
| `POST /api/auth/logout` | 有效 JWT | 204，refresh token revoked |
| `POST /api/auth/logout` | 無 JWT | 401 |

---

## 注意事項
- 登入失敗統一回傳「帳號或密碼不正確」，不透露帳號是否存在（防帳號枚舉攻擊）
- `bcrypt.hash(password, 10)` 的 salt rounds = 10，平衡安全性與效能
- `logout` 需要帶 `refresh_token` 在 body，因為同一帳號可能有多個裝置的 token
- `POST /refresh` 不需要帶 JWT（使用者 access_token 已過期），只需帶 refresh_token


---