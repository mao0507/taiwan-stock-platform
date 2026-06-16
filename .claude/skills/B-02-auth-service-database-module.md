---
name: B-02-auth-service-database-module
description: 建立 Auth Service 的 DatabaseModule 與所有 TypeORM Entity。當需要連接 members DB、建立 users/watchlists/user_alerts/refresh_tokens entity、設定 password_hash nullable 支援 Google 登入時使用此 skill。需在 B-01 完成後執行。
---

# B-02｜資料庫模組 + Member Entity

## 角色
後端工程師 B — Auth Service

## 輸入
- B-01 完成（Auth Service 骨架）
- members DB Schema 設計
- `.env` 中的 `DATABASE_URL`（指向 postgres-members:5433）

## 輸出
- `DatabaseModule`（連接 members DB）
- 4 個 TypeORM Entity（User、Watchlist、UserAlert、RefreshToken）

---

## 目錄結構

```
src/
└── common/
    └── database/
        ├── database.module.ts
        └── entities/
            ├── user.entity.ts
            ├── watchlist.entity.ts
            ├── user-alert.entity.ts
            └── refresh-token.entity.ts
```

---

## 執行步驟

### Step 1｜DatabaseModule

```typescript
// src/common/database/database.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        entities: [__dirname + '/entities/*.entity{.ts,.js}'],
        synchronize: false,
        logging: ['error', 'warn'],
        extra: {
          max: 10,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        },
        ssl: config.get('NODE_ENV') === 'production'
          ? { rejectUnauthorized: false }
          : false,
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
```

---

### Step 2｜UserEntity

```typescript
// src/common/database/entities/user.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, UpdateDateColumn, Index,
} from 'typeorm';

export enum AuthProvider {
  LOCAL = 'local',
  GOOGLE = 'google',
  BOTH = 'both',
}

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  email: string;

  // nullable：Google 登入無密碼
  @Column({ type: 'varchar', length: 255, nullable: true, name: 'password_hash' })
  passwordHash: string | null;

  @Column({ type: 'varchar', length: 50 })
  nickname: string;

  // Google OAuth ID
  @Index({ unique: true, where: 'google_id IS NOT NULL' })
  @Column({ type: 'varchar', length: 100, nullable: true, name: 'google_id' })
  googleId: string | null;

  // Google 大頭貼 URL
  @Column({ type: 'varchar', length: 500, nullable: true, name: 'avatar_url' })
  avatarUrl: string | null;

  @Column({
    type: 'enum',
    enum: AuthProvider,
    default: AuthProvider.LOCAL,
    name: 'auth_provider',
  })
  authProvider: AuthProvider;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
```

---

### Step 3｜WatchlistEntity

```typescript
// src/common/database/entities/watchlist.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, Index, ManyToOne, JoinColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('watchlists')
@Index(['userId', 'stockId'], { unique: true }) // 同一使用者不能重複加同一股票
export class WatchlistEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'added_at' })
  addedAt: Date;
}
```

---

### Step 4｜UserAlertEntity

```typescript
// src/common/database/entities/user-alert.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

export enum AlertType {
  PRICE_ABOVE = 'price_above',
  PRICE_BELOW = 'price_below',
  VOLUME_ABOVE = 'volume_above',
}

@Entity('user_alerts')
export class UserAlertEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'enum', enum: AlertType, name: 'alert_type' })
  alertType: AlertType;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  threshold: number;

  @Column({ type: 'boolean', default: false, name: 'is_triggered' })
  isTriggered: boolean;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
```

---

### Step 5｜RefreshTokenEntity

```typescript
// src/common/database/entities/refresh-token.entity.ts
import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('refresh_tokens')
export class RefreshTokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  @Index()
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  // 儲存 hash 而非明文（安全性）
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255, name: 'token_hash' })
  tokenHash: string;

  @Index()
  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  // revoke 時設定此欄位
  @Column({ type: 'timestamptz', nullable: true, name: 'revoked_at' })
  revokedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
```

---

### Step 6｜掛載至 AppModule

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| DB 連線 | `pnpm dev` 啟動 | 無 connection error |
| Entity 欄位 | 對照 members DB Schema | 所有欄位名稱/型別一致 |
| nullable 設定 | 查看 UserEntity | `passwordHash` 為 `nullable: true` |
| 唯一索引 | 查看 WatchlistEntity | `(userId, stockId)` 複合唯一 |
| 型別 | `pnpm type-check` | 無錯誤 |

---

## 注意事項
- `passwordHash` 必須設 `nullable: true`，Google 登入使用者無密碼
- `googleId` 的 unique index 加上 `WHERE google_id IS NOT NULL`，避免多個 null 值衝突
- `RefreshToken` 儲存 hash 不儲存明文，即使資料庫洩漏也無法直接使用 token
- `onDelete: 'CASCADE'` 確保刪除使用者時，相關的 watchlist / alert / token 自動清除
- `synchronize: false` 必須設定，Schema 由 init.sql + migration 管理


---