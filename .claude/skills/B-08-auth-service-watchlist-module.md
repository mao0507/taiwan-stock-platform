---
name: B-08-auth-service-watchlist-module
description: 建立 Auth Service 的自選股模組，實作 GET /api/watchlist、POST /api/watchlist、DELETE /api/watchlist/:stockId、PATCH /api/watchlist/:stockId 四支 API。包含重複加入防護、越權刪除防護、備註更新。需在 B-04 完成後執行。
---

# B-08｜自選股模組

## 角色
後端工程師 B — Auth Service

## 輸入
- B-04 完成（JwtAuthGuard）
- B-02 完成（WatchlistEntity）

## 輸出
- `GET /api/watchlist` — 取得自選股清單
- `POST /api/watchlist` — 新增自選股
- `DELETE /api/watchlist/:stockId` — 移除自選股
- `PATCH /api/watchlist/:stockId` — 更新備註

---

## 目錄結構

```
src/
└── watchlist/
    ├── watchlist.module.ts
    ├── watchlist.controller.ts
    ├── watchlist.service.ts
    └── dto/
        ├── watchlist-item.dto.ts
        ├── add-watchlist.dto.ts
        └── update-watchlist.dto.ts
```

---

## 執行步驟

### Step 1｜DTO

```typescript
// src/watchlist/dto/watchlist-item.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WatchlistItemDto {
  @ApiProperty({ example: 'uuid-v4' })
  id: string;

  @ApiProperty({ example: '2330' })
  stockId: string;

  @ApiPropertyOptional({ example: '長期持有，關注 AI 相關動態' })
  note: string | null;

  @ApiProperty({ example: '2025-01-01T08:00:00.000Z' })
  addedAt: string;
}
```

```typescript
// src/watchlist/dto/add-watchlist.dto.ts
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Length, IsOptional, MaxLength } from 'class-validator';

export class AddWatchlistDto {
  @ApiProperty({ example: '2330', description: '股票代號（4~6 碼）' })
  @IsString()
  @Length(4, 6, { message: '股票代號格式不正確' })
  stockId: string;

  @ApiPropertyOptional({ example: '長期持有', description: '備註（最多 200 字）' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
```

```typescript
// src/watchlist/dto/update-watchlist.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateWatchlistDto {
  @ApiPropertyOptional({ example: '更新的備註', description: '傳入 null 可清除備註' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string | null;
}
```

---

### Step 2｜WatchlistService

```typescript
// src/watchlist/watchlist.service.ts
import {
  Injectable, ConflictException,
  NotFoundException, ForbiddenException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WatchlistEntity } from '@/common/database/entities/watchlist.entity';
import { AddWatchlistDto } from './dto/add-watchlist.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';

@Injectable()
export class WatchlistService {
  private readonly logger = new Logger(WatchlistService.name);

  constructor(
    @InjectRepository(WatchlistEntity)
    private watchlistRepo: Repository<WatchlistEntity>,
  ) {}

  // ── 取得自選股清單 ──
  async getWatchlist(userId: string) {
    const items = await this.watchlistRepo.find({
      where: { userId },
      order: { addedAt: 'DESC' },
    });

    return items.map((item) => ({
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    }));
  }

  // ── 新增自選股 ──
  async addToWatchlist(userId: string, dto: AddWatchlistDto) {
    // 檢查是否已加入
    const existing = await this.watchlistRepo.findOne({
      where: { userId, stockId: dto.stockId },
    });

    if (existing) {
      throw new ConflictException(`${dto.stockId} 已在自選股清單中`);
    }

    const item = await this.watchlistRepo.save({
      userId,
      stockId: dto.stockId,
      note: dto.note ?? null,
    });

    this.logger.log(`User ${userId} added ${dto.stockId} to watchlist`);

    return {
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    };
  }

  // ── 移除自選股 ──
  async removeFromWatchlist(userId: string, stockId: string) {
    const item = await this.watchlistRepo.findOne({
      where: { userId, stockId },
    });

    // 找不到：可能不存在或屬於其他使用者
    // 統一回傳 404（不透露是否存在）
    if (!item) {
      throw new NotFoundException(`${stockId} 不在自選股清單中`);
    }

    // 防越權：再次確認屬於當前使用者
    if (item.userId !== userId) {
      throw new ForbiddenException('無權限刪除此自選股');
    }

    await this.watchlistRepo.remove(item);
    this.logger.log(`User ${userId} removed ${stockId} from watchlist`);
  }

  // ── 更新備註 ──
  async updateNote(userId: string, stockId: string, dto: UpdateWatchlistDto) {
    const item = await this.watchlistRepo.findOne({
      where: { userId, stockId },
    });

    if (!item) {
      throw new NotFoundException(`${stockId} 不在自選股清單中`);
    }

    if (item.userId !== userId) {
      throw new ForbiddenException('無權限更新此自選股');
    }

    // note 可傳 null 清除備註
    item.note = dto.note !== undefined ? dto.note : item.note;
    await this.watchlistRepo.save(item);

    return {
      id: item.id,
      stockId: item.stockId,
      note: item.note,
      addedAt: item.addedAt.toISOString(),
    };
  }
}
```

---

### Step 3｜WatchlistController

```typescript
// src/watchlist/watchlist.controller.ts
import {
  Controller, Get, Post, Delete, Patch,
  Body, Param, Request, UseGuards,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import {
  ApiTags, ApiOperation, ApiResponse,
  ApiBearerAuth, ApiParam,
} from '@nestjs/swagger';
import { WatchlistService } from './watchlist.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { AddWatchlistDto } from './dto/add-watchlist.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';
import { WatchlistItemDto } from './dto/watchlist-item.dto';
import { RequestUser } from '@/auth/interfaces/jwt-payload.interface';

@ApiTags('自選股')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)   // 所有路由需登入
@Controller('api/watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Get()
  @ApiOperation({ summary: '取得自選股清單' })
  @ApiResponse({ status: 200, type: [WatchlistItemDto] })
  getWatchlist(@Request() req: { user: RequestUser }) {
    return this.watchlistService.getWatchlist(req.user.userId);
  }

  @Post()
  @ApiOperation({ summary: '新增自選股' })
  @ApiResponse({ status: 201, type: WatchlistItemDto })
  @ApiResponse({ status: 409, description: '股票已在清單中' })
  addToWatchlist(
    @Request() req: { user: RequestUser },
    @Body() dto: AddWatchlistDto,
  ) {
    return this.watchlistService.addToWatchlist(req.user.userId, dto);
  }

  @Delete(':stockId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'stockId', example: '2330' })
  @ApiOperation({ summary: '移除自選股' })
  @ApiResponse({ status: 204, description: '移除成功' })
  @ApiResponse({ status: 404, description: '股票不在清單中' })
  async removeFromWatchlist(
    @Request() req: { user: RequestUser },
    @Param('stockId') stockId: string,
  ) {
    await this.watchlistService.removeFromWatchlist(req.user.userId, stockId);
  }

  @Patch(':stockId')
  @ApiParam({ name: 'stockId', example: '2330' })
  @ApiOperation({ summary: '更新自選股備註', description: '傳入 note: null 可清除備註。' })
  @ApiResponse({ status: 200, type: WatchlistItemDto })
  @ApiResponse({ status: 404, description: '股票不在清單中' })
  updateNote(
    @Request() req: { user: RequestUser },
    @Param('stockId') stockId: string,
    @Body() dto: UpdateWatchlistDto,
  ) {
    return this.watchlistService.updateNote(req.user.userId, stockId, dto);
  }
}
```

---

### Step 4｜WatchlistModule + 掛載

```typescript
// src/watchlist/watchlist.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WatchlistController } from './watchlist.controller';
import { WatchlistService } from './watchlist.service';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { WatchlistEntity } from '@/common/database/entities/watchlist.entity';

@Module({
  imports: [
    AuthCoreModule,
    TypeOrmModule.forFeature([WatchlistEntity]),
  ],
  controllers: [WatchlistController],
  providers: [WatchlistService],
})
export class WatchlistModule {}
```

---

### Step 5｜完整 AppModule（所有 Auth 模組掛載完成）

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { AuthCoreModule } from '@/auth/auth-core.module';
import { AuthModule } from '@/auth/auth.module';
import { GoogleOAuthModule } from '@/auth/google/google-oauth.module';
import { UsersModule } from '@/users/users.module';
import { WatchlistModule } from '@/watchlist/watchlist.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthCoreModule,
    AuthModule,
    GoogleOAuthModule,
    UsersModule,
    WatchlistModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## 驗收檢查

| API | 測試案例 | 預期結果 |
|-----|---------|---------|
| `GET /api/watchlist` | 有效 JWT | 200 + 自選股陣列 |
| `POST /api/watchlist` | `{ stockId: "2330" }` | 201 + 新增項目 |
| `POST /api/watchlist` | 重複加入 2330 | 409 ConflictException |
| `DELETE /api/watchlist/2330` | 已加入的股票 | 204 |
| `DELETE /api/watchlist/9999` | 未加入的股票 | 404 |
| `PATCH /api/watchlist/2330` | `{ note: "新備註" }` | 200 + 更新後項目 |
| `PATCH /api/watchlist/2330` | `{ note: null }` | 200 + note 為 null |
| 未登入呼叫任何路由 | 無 JWT | 401 |

---

## Auth Service API 總覽（B-08 完成後）

| 模組 | API 數 | Swagger Tag |
|------|-------|------------|
| 認證 | 4 支 | 認證 |
| Google OAuth | 2 支 | Google OAuth |
| 使用者 | 3 支 | 使用者 |
| 自選股 | 4 支 | 自選股 |
| 健康檢查 | 1 支 | 系統 |
| **合計** | **14 支** | |

---

## 注意事項
- `WHERE userId = ? AND stockId = ?` 同時查詢，確保每個使用者的自選股是獨立隔離的
- 刪除時先查詢再比對 userId（雖然 WHERE 已含 userId，多一層檢查更安全）
- `note: null` 傳入可清除備註（UpdateWatchlistDto 的 `note` 允許 null）
- 自選股清單依 `addedAt DESC` 排序，最新加入的排最前面


---