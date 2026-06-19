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

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id    ON refresh_tokens (user_id);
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
