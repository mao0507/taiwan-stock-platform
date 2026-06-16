---
name: D-02-members-db-init
description: 建立 members DB（PostgreSQL）的完整初始化腳本，包含 users/watchlists/user_alerts/refresh_tokens 表建立、唯一索引（含 partial index）、TypeORM migration 設定。需在 Phase 0 完成後執行，與 D-01 可並行。
---

# D-02｜members DB 初始化腳本

## 角色
DevOps / 基礎設施工程師

## 輸入
- Phase 0 完成（docker-compose.yml 已設定 postgres-members）
- members DB Schema 設計確認

## 輸出
- `db/members/init.sql` — 完整冪等初始化腳本
- Auth Service TypeORM migration 設定

---

## 執行步驟

### Step 1｜db/members/init.sql

```sql
-- ============================================================
-- 台股盤後資料站 — members DB 初始化腳本
-- PostgreSQL 15+
-- 冪等：可重複執行不報錯
-- ============================================================

-- ── Extension ──
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Enum 型別 ──
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'auth_provider_enum') THEN
    CREATE TYPE auth_provider_enum AS ENUM ('local', 'google', 'both');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'alert_type_enum') THEN
    CREATE TYPE alert_type_enum AS ENUM (
      'price_above', 'price_below', 'volume_above'
    );
  END IF;
END $$;

-- ── users 表 ──
CREATE TABLE IF NOT EXISTS users (
  id            UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255)      NOT NULL,
  password_hash VARCHAR(255),                    -- Google 登入為 NULL
  nickname      VARCHAR(50)       NOT NULL,
  google_id     VARCHAR(100),                    -- Google OAuth ID
  avatar_url    VARCHAR(500),
  auth_provider auth_provider_enum NOT NULL DEFAULT 'local',
  is_active     BOOLEAN           NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_users_email UNIQUE (email)
);

-- Google ID 唯一索引（只在非 NULL 時生效）
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id
  ON users (google_id)
  WHERE google_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_users_is_active
  ON users (is_active)
  WHERE is_active = TRUE;

-- ── watchlists 表 ──
CREATE TABLE IF NOT EXISTS watchlists (
  id       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id  UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stock_id VARCHAR(10) NOT NULL,
  note     TEXT,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_watchlist_user_stock UNIQUE (user_id, stock_id)
);

CREATE INDEX IF NOT EXISTS idx_watchlists_user_id ON watchlists (user_id);

-- ── user_alerts 表 ──
CREATE TABLE IF NOT EXISTS user_alerts (
  id           UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID             NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stock_id     VARCHAR(10)      NOT NULL,
  alert_type   alert_type_enum  NOT NULL,
  threshold    NUMERIC(12,2)    NOT NULL,
  is_triggered BOOLEAN          NOT NULL DEFAULT FALSE,
  is_active    BOOLEAN          NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_alerts_user_stock
  ON user_alerts (user_id, stock_id);

CREATE INDEX IF NOT EXISTS idx_user_alerts_active
  ON user_alerts (is_active)
  WHERE is_active = TRUE;

-- ── refresh_tokens 表 ──
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,              -- SHA-256 hash of raw token
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,                        -- NULL = 未撤銷
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_refresh_token_hash UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id   ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens (expires_at);

-- ── updated_at 自動更新觸發器 ──
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_updated_at ON users;
CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 完成
-- ============================================================
DO $$
BEGIN
  RAISE NOTICE 'members DB initialized successfully';
END $$;
```

---

### Step 2｜TypeORM Migration 設定（Auth Service）

```typescript
// apps/auth-service/src/common/database/database.module.ts
// 補充 migration 設定
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule, ConfigService } from '@nestjs/config'

TypeOrmModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    type: 'postgres',
    url: config.get<string>('DATABASE_URL'),
    entities: [__dirname + '/entities/*.entity{.ts,.js}'],
    migrations: [__dirname + '/migrations/*{.ts,.js}'],
    synchronize: false,
    migrationsRun: false,    // 不自動執行 migration（手動控制）
    logging: ['error', 'warn'],
  }),
})
```

建立 `data-source.ts`（TypeORM CLI 用）：
```typescript
// apps/auth-service/data-source.ts
import { DataSource } from 'typeorm'
import * as dotenv from 'dotenv'

dotenv.config()

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env['DATABASE_URL'],
  entities: ['src/common/database/entities/*.entity.ts'],
  migrations: ['src/common/database/migrations/*.ts'],
  synchronize: false,
})
```

`package.json` 加入 migration scripts：
```json
{
  "scripts": {
    "migration:generate": "typeorm-ts-node-commonjs migration:generate -d data-source.ts",
    "migration:run": "typeorm-ts-node-commonjs migration:run -d data-source.ts",
    "migration:revert": "typeorm-ts-node-commonjs migration:revert -d data-source.ts"
  }
}
```

---

### Step 3｜初始 Migration（src/common/database/migrations/）

```typescript
// src/common/database/migrations/1700000000000-InitialSchema.ts
import type { MigrationInterface, QueryRunner } from 'typeorm'

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 執行 init.sql 的內容（避免重複，直接執行 SQL 檔案）
    const fs = await import('fs')
    const path = await import('path')
    const sql = fs.readFileSync(
      path.join(__dirname, '../../../../../../db/members/init.sql'),
      'utf8',
    )
    await queryRunner.query(sql)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS refresh_tokens;
      DROP TABLE IF EXISTS user_alerts;
      DROP TABLE IF EXISTS watchlists;
      DROP TABLE IF EXISTS users;
      DROP TYPE IF EXISTS alert_type_enum;
      DROP TYPE IF EXISTS auth_provider_enum;
    `)
  }
}
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 腳本冪等 | 執行兩次 init.sql | 第二次無錯誤 |
| 表建立確認 | `\dt` | 顯示 4 個表 |
| Partial index | `\d users` | google_id 有 partial unique index |
| CASCADE 刪除 | 刪除 user → 查 watchlists | watchlists 自動刪除 |
| 觸發器 | UPDATE users SET nickname='test' | updated_at 更新 |
| Migration run | `pnpm migration:run` | 成功執行無錯誤 |
| Migration revert | `pnpm migration:revert` | 所有表被刪除 |

---

## 注意事項
- `password_hash` 允許 NULL，Google 登入使用者無密碼
- `google_id` 的 partial unique index（`WHERE google_id IS NOT NULL`）允許多個 NULL 值，但非 NULL 值必須唯一
- `refresh_tokens` 存 SHA-256 hash，即使 DB 洩漏也無法直接使用 token
- TypeORM `migrationsRun: false` 確保不自動執行 migration，由 `make migrate` 指令控制


---