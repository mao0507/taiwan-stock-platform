---
name: B-07-auth-service-users-module
description: 建立 Auth Service 的使用者模組，實作 GET /api/users/me、PATCH /api/users/me、DELETE /api/users/me 三支 API。包含暱稱更新、密碼更新（bcrypt）、軟刪除、revoke 所有 token。需在 B-04、B-05 完成後執行。
---

# B-07｜使用者模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-04 完成（JwtAuthGuard、TokenService）
- B-05 完成（AuthService）

## 輸出
- `GET /api/users/me` — 取得個人資料
- `PATCH /api/users/me` — 更新暱稱 / 密碼
- `DELETE /api/users/me` — 刪除帳號

---

## 目錄結構

```
src/
└── users/
    ├── users.module.ts
    ├── users.controller.ts
    ├── users.service.ts
    └── dto/
        ├── user-profile.dto.ts
        └── update-user.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/users/dto/user-profile.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserProfileResponseDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: '王小明' })
  nickname: string;

  @ApiPropertyOptional({ example: 'https://lh3.googleusercontent.com/...' })
  avatarUrl: string | null;

  @ApiProperty({ enum: ['local', 'google', 'both'] })
  authProvider: string;

  @ApiProperty({ example: '2025-01-01T00:00:00.000Z' })
  createdAt: string;
}
```

```typescript
// src/users/dto/update-user.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional, IsString, MinLength, MaxLength,
} from 'class-validator';
import { IsStrongPassword } from '@/common/validators/is-strong-password.validator';

export class UpdateUserDto {
  // 更新暱稱
  @ApiPropertyOptional({ example: '新暱稱' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  nickname?: string;

  // 更新密碼需提供舊密碼
  @ApiPropertyOptional({ example: 'OldPassword123' })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiPropertyOptional({ example: 'NewPassword456' })
  @IsOptional()
  @IsString()
  @IsStrongPassword()
  newPassword?: string;
}
```

---

### Step 2｜UsersService

```typescript
// src/users/users.service.ts
import {
  Injectable, NotFoundException,
  UnauthorizedException, BadRequestException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserEntity, AuthProvider } from '@/common/database/entities/user.entity';
import { TokenService } from '@/auth/token/token.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(UserEntity)
    private userRepo: Repository<UserEntity>,
    private tokenService: TokenService,
  ) {}

  // ── 取得個人資料 ──
  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
      createdAt: user.createdAt.toISOString(),
    };
  }

  // ── 更新個人資料 ──
  async updateProfile(userId: string, dto: UpdateUserDto) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    // ── 更新暱稱 ──
    if (dto.nickname) {
      user.nickname = dto.nickname;
    }

    // ── 更新密碼 ──
    if (dto.newPassword) {
      // 需提供舊密碼
      if (!dto.currentPassword) {
        throw new BadRequestException('請提供目前的密碼');
      }

      // Google 帳號需先設定密碼（currentPassword 填任意值後設新密碼）
      if (user.authProvider === AuthProvider.GOOGLE && !user.passwordHash) {
        // 第一次設定密碼，不驗證舊密碼
        user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
        user.authProvider = AuthProvider.BOTH;
      } else {
        // 一般帳號：驗證舊密碼
        if (!user.passwordHash) {
          throw new BadRequestException('帳號設定異常，請聯絡客服');
        }
        const isValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
        if (!isValid) {
          throw new UnauthorizedException('目前密碼不正確');
        }
        user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
      }
    }

    await this.userRepo.save(user);
    this.logger.log(`User profile updated: ${user.email}`);

    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
      createdAt: user.createdAt.toISOString(),
    };
  }

  // ── 刪除帳號（軟刪除）──
  async deleteAccount(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId, isActive: true },
    });
    if (!user) throw new NotFoundException('使用者不存在');

    // 軟刪除：標記為不活躍
    user.isActive = false;
    await this.userRepo.save(user);

    // Revoke 所有 refresh token
    await this.tokenService.revokeAllUserTokens(userId);

    this.logger.log(`User account deleted: ${user.email}`);
  }
}
```

---

### Step 3｜UsersController

```typescript
// src/users/users.controller.ts
import {
  Controller, Get, Patch, Delete,
  Body, Request, UseGuards,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserProfileResponseDto } from './dto/user-profile.dto';
import { RequestUser } from '@/auth/interfaces/jwt-payload.interface';

@ApiTags('使用者')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)   // 所有路由都需要 JWT
@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: '取得個人資料' })
  @ApiResponse({ status: 200, type: UserProfileResponseDto })
  @ApiResponse({ status: 401, description: '未登入' })
  getProfile(@Request() req: { user: RequestUser }) {
    return this.usersService.getProfile(req.user.userId);
  }

  @Patch('me')
  @ApiOperation({ summary: '更新個人資料', description: '更新暱稱或密碼，所有欄位皆為 optional。' })
  @ApiResponse({ status: 200, type: UserProfileResponseDto })
  @ApiResponse({ status: 400, description: '請提供目前的密碼' })
  @ApiResponse({ status: 401, description: '目前密碼不正確' })
  updateProfile(
    @Request() req: { user: RequestUser },
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateProfile(req.user.userId, dto);
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '刪除帳號', description: '軟刪除，同時 revoke 所有 Refresh Token。' })
  @ApiResponse({ status: 204, description: '帳號刪除成功' })
  async deleteAccount(@Request() req: { user: RequestUser }) {
    await this.usersService.deleteAccount(req.user.userId);
  }
}
```

---

### Step 4｜UsersModule + 掛載

```typescript
// src/users/users.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { UserEntity } from '@/common/database/entities/user.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([UserEntity]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
```

在 `app.module.ts` 加入 `UsersModule`。

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/users/me` | 有效 JWT | 200 + 個人資料 |
| `GET /api/users/me` | 無 JWT | 401 |
| `PATCH /api/users/me` | `{ nickname: "新名字" }` | 200 + 更新後資料 |
| `PATCH /api/users/me` | `{ newPassword: "New456", currentPassword: "Old123" }` | 舊密碼正確則 200 |
| `PATCH /api/users/me` | 舊密碼錯誤 | 401 |
| `DELETE /api/users/me` | 有效 JWT | 204，is_active = false |
| 刪除後登入 | 用已刪除帳號登入 | 401 |

---

## 注意事項
- `DELETE` 使用軟刪除（`is_active = false`），不直接從 DB 移除，保留審計記錄
- Google 帳號第一次設定密碼時，`auth_provider` 從 `google` 改為 `both`
- `updateProfile` 只更新有傳入的欄位（partial update），未傳入的欄位保持不變
- 刪除帳號後立即 revoke 所有 refresh token，防止已登入的裝置繼續使用


---