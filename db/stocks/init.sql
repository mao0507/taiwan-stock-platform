-- ============================================================
-- 台股盤後資料站 — stocks DB 初始化腳本
-- TimescaleDB 版本
-- 冪等：可重複執行不報錯
-- ============================================================

-- ── 啟用 TimescaleDB Extension ──
CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- 供 gen_random_uuid() 使用

-- ── Enum 型別 ──
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'market_enum') THEN
    CREATE TYPE market_enum AS ENUM ('TWSE', 'TPEX');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'news_source_enum') THEN
    CREATE TYPE news_source_enum AS ENUM ('mops', 'cnyes', 'yahoo', 'moneydj', 'twse');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'news_category_enum') THEN
    CREATE TYPE news_category_enum AS ENUM (
      'major_announcement', 'market_news', 'analyst', 'official'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'crawler_status_enum') THEN
    CREATE TYPE crawler_status_enum AS ENUM ('success', 'failed', 'partial');
  END IF;
END $$;

-- ── stocks 表（股票基本資料）──
CREATE TABLE IF NOT EXISTS stocks (
  id           VARCHAR(10)   PRIMARY KEY,
  name         VARCHAR(50)   NOT NULL,
  market       market_enum   NOT NULL,
  sector       VARCHAR(50),
  listing_date DATE,
  is_active    BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stocks_market    ON stocks (market);
CREATE INDEX IF NOT EXISTS idx_stocks_sector    ON stocks (sector);
CREATE INDEX IF NOT EXISTS idx_stocks_is_active ON stocks (is_active) WHERE is_active = TRUE;

-- ── daily_quotes 表（每日行情）──
CREATE TABLE IF NOT EXISTS daily_quotes (
  date              DATE          NOT NULL,
  stock_id          VARCHAR(10)   NOT NULL,
  open              NUMERIC(12,2) NOT NULL,
  high              NUMERIC(12,2) NOT NULL,
  low               NUMERIC(12,2) NOT NULL,
  close             NUMERIC(12,2) NOT NULL,
  volume            BIGINT        NOT NULL,
  value             BIGINT        NOT NULL,
  change            NUMERIC(8,2),
  change_pct        NUMERIC(8,2),
  transaction_count INTEGER,
  PRIMARY KEY (date, stock_id)
);

-- TimescaleDB hypertable
SELECT create_hypertable(
  'daily_quotes', 'date',
  chunk_time_interval => INTERVAL '7 days',
  if_not_exists => TRUE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_quotes_stock_date
  ON daily_quotes (stock_id, date DESC);

-- ── market_index 表（大盤指數）──
CREATE TABLE IF NOT EXISTS market_index (
  date             DATE          PRIMARY KEY,
  taiex_close      NUMERIC(12,2) NOT NULL,
  taiex_change     NUMERIC(10,2) NOT NULL,
  taiex_change_pct NUMERIC(8,2)  NOT NULL,
  total_volume     BIGINT        NOT NULL,
  total_value      BIGINT        NOT NULL,
  up_count         INTEGER       NOT NULL,
  down_count       INTEGER       NOT NULL,
  flat_count       INTEGER       NOT NULL,
  limit_up_count   INTEGER       NOT NULL,
  limit_down_count INTEGER       NOT NULL
);

SELECT create_hypertable(
  'market_index', 'date',
  chunk_time_interval => INTERVAL '30 days',
  if_not_exists => TRUE
);

-- ── institutional_trading 表（三大法人）──
CREATE TABLE IF NOT EXISTS institutional_trading (
  date         DATE        NOT NULL,
  stock_id     VARCHAR(10) NOT NULL,
  foreign_buy  BIGINT      NOT NULL,
  foreign_sell BIGINT      NOT NULL,
  foreign_net  BIGINT      NOT NULL,
  trust_buy    BIGINT      NOT NULL,
  trust_sell   BIGINT      NOT NULL,
  trust_net    BIGINT      NOT NULL,
  dealer_buy   BIGINT      NOT NULL,
  dealer_sell  BIGINT      NOT NULL,
  dealer_net   BIGINT      NOT NULL,
  total_net    BIGINT      NOT NULL,
  PRIMARY KEY (date, stock_id)
);

SELECT create_hypertable(
  'institutional_trading', 'date',
  chunk_time_interval => INTERVAL '7 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_inst_stock_date
  ON institutional_trading (stock_id, date DESC);

-- ── margin_trading 表（融資融券）──
CREATE TABLE IF NOT EXISTS margin_trading (
  date           DATE        NOT NULL,
  stock_id       VARCHAR(10) NOT NULL,
  margin_balance BIGINT      NOT NULL,
  margin_change  BIGINT      NOT NULL,
  margin_limit   BIGINT      NOT NULL,
  short_balance  BIGINT      NOT NULL,
  short_change   BIGINT      NOT NULL,
  short_limit    BIGINT      NOT NULL,
  "offset"       BIGINT,
  PRIMARY KEY (date, stock_id)
);

SELECT create_hypertable(
  'margin_trading', 'date',
  chunk_time_interval => INTERVAL '7 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_margin_stock_date
  ON margin_trading (stock_id, date DESC);

-- ── sector_performance 表（類股）──
CREATE TABLE IF NOT EXISTS sector_performance (
  date        DATE          NOT NULL,
  sector_name VARCHAR(50)   NOT NULL,
  index_value NUMERIC(12,2) NOT NULL,
  change      NUMERIC(10,2) NOT NULL,
  change_pct  NUMERIC(8,2)  NOT NULL,
  volume      BIGINT,
  value       BIGINT,
  PRIMARY KEY (date, sector_name)
);

SELECT create_hypertable(
  'sector_performance', 'date',
  chunk_time_interval => INTERVAL '30 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_sector_date
  ON sector_performance (date DESC);

-- ── news 表（新聞）──
CREATE TABLE IF NOT EXISTS news (
  id                UUID              NOT NULL DEFAULT gen_random_uuid(),
  title             VARCHAR(500)      NOT NULL,
  summary           TEXT,
  source            news_source_enum  NOT NULL,
  url               VARCHAR(1000)     NOT NULL,
  published_at      TIMESTAMPTZ       NOT NULL,
  crawled_at        TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  category          news_category_enum NOT NULL,
  is_mops_permanent BOOLEAN           NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id, published_at),
  CONSTRAINT uq_news_url UNIQUE (url, published_at)
);

SELECT create_hypertable(
  'news', 'published_at',
  chunk_time_interval => INTERVAL '30 days',
  if_not_exists => TRUE
);

CREATE INDEX IF NOT EXISTS idx_news_source      ON news (source);
CREATE INDEX IF NOT EXISTS idx_news_category    ON news (category);
CREATE INDEX IF NOT EXISTS idx_news_published   ON news (published_at DESC);

-- 保留政策：一般新聞 180 天（MOPS 永久保留由應用層控制）
SELECT add_retention_policy(
  'news',
  INTERVAL '180 days',
  if_not_exists => TRUE
);

-- ── news_stock_relations 表（新聞與股票關聯）──
CREATE TABLE IF NOT EXISTS news_stock_relations (
  news_id  UUID        NOT NULL,
  stock_id VARCHAR(10) NOT NULL,
  PRIMARY KEY (news_id, stock_id)
);

CREATE INDEX IF NOT EXISTS idx_news_stock_stock_id
  ON news_stock_relations (stock_id);

-- ── crawler_logs 表（爬蟲執行紀錄）──
CREATE TABLE IF NOT EXISTS crawler_logs (
  id             SERIAL          PRIMARY KEY,
  crawler_name   VARCHAR(100)    NOT NULL,
  run_at         TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  status         crawler_status_enum NOT NULL,
  records_count  INTEGER,
  error_message  TEXT,
  duration_ms    INTEGER
);

CREATE INDEX IF NOT EXISTS idx_crawler_logs_name   ON crawler_logs (crawler_name);
CREATE INDEX IF NOT EXISTS idx_crawler_logs_run_at ON crawler_logs (run_at DESC);
CREATE INDEX IF NOT EXISTS idx_crawler_logs_status ON crawler_logs (status);

-- ── updated_at 自動更新觸發器（stocks 表）──
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS stocks_updated_at ON stocks;
CREATE TRIGGER stocks_updated_at
  BEFORE UPDATE ON stocks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 完成
-- ============================================================
DO $$
BEGIN
  RAISE NOTICE 'stocks DB initialized successfully';
END $$;
