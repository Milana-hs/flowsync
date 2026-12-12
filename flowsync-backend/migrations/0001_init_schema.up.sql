-- 0001_init_schema.up.sql

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- USERS & AUTH
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email       VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name   VARCHAR(255) NOT NULL,
    role        VARCHAR(20) NOT NULL DEFAULT 'user', -- 'user' | 'admin'
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token TEXT NOT NULL UNIQUE,
    expires_at    TIMESTAMPTZ NOT NULL,
    ip_address    VARCHAR(50),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id           UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    theme             VARCHAR(20) NOT NULL DEFAULT 'dark',
    accent_color      VARCHAR(20) NOT NULL DEFAULT '#3b82f6',
    sidebar_collapsed BOOLEAN NOT NULL DEFAULT false,
    language          VARCHAR(10) NOT NULL DEFAULT 'en',
    timezone          VARCHAR(60) NOT NULL DEFAULT 'UTC',
    date_format       VARCHAR(30) NOT NULL DEFAULT 'MM/DD/YYYY',
    currency_display  VARCHAR(10) NOT NULL DEFAULT 'USD'
);

-- ============================================================
-- BROKER ACCOUNTS
-- ============================================================
CREATE TABLE IF NOT EXISTS broker_accounts (
    id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    broker_name        VARCHAR(50) NOT NULL DEFAULT 'alpaca',
    api_key_encrypted  TEXT NOT NULL,
    api_secret_encrypted TEXT NOT NULL,
    is_paper           BOOLEAN NOT NULL DEFAULT true,
    is_active          BOOLEAN NOT NULL DEFAULT true,
    account_id         VARCHAR(100),
    last_synced_at     TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- MASTER TRADERS
-- ============================================================
CREATE TABLE IF NOT EXISTS master_traders (
    id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name               VARCHAR(100) NOT NULL,
    description        TEXT,
    broker_account_id  UUID REFERENCES broker_accounts(id),
    total_trades       INT NOT NULL DEFAULT 0,
    win_rate           NUMERIC(5,2) NOT NULL DEFAULT 0,
    total_pnl          NUMERIC(12,2) NOT NULL DEFAULT 0,
    max_drawdown       NUMERIC(5,2) NOT NULL DEFAULT 0,
    is_active          BOOLEAN NOT NULL DEFAULT true,
    avatar_url         TEXT,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- COPY RELATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS copy_relations (
    id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    follower_user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    master_trader_id          UUID NOT NULL REFERENCES master_traders(id) ON DELETE CASCADE,
    follower_broker_account_id UUID NOT NULL REFERENCES broker_accounts(id),
    copy_mode                 VARCHAR(20) NOT NULL DEFAULT 'proportional',
    lot_multiplier            NUMERIC(6,2) NOT NULL DEFAULT 1.0,
    fixed_quantity            NUMERIC(12,4),
    risk_percent              NUMERIC(5,2),
    max_open_trades           INT NOT NULL DEFAULT 10,
    max_daily_loss_usd        NUMERIC(10,2),
    allowed_symbols           JSONB,
    blocked_symbols           JSONB,
    copy_tp                   BOOLEAN NOT NULL DEFAULT true,
    copy_sl                   BOOLEAN NOT NULL DEFAULT true,
    is_active                 BOOLEAN NOT NULL DEFAULT true,
    is_paused                 BOOLEAN NOT NULL DEFAULT false,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TRADE SIGNALS & COPIED TRADES
-- ============================================================
CREATE TABLE IF NOT EXISTS trade_signals (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    master_trader_id UUID NOT NULL REFERENCES master_traders(id) ON DELETE CASCADE,
    symbol           VARCHAR(20) NOT NULL,
    side             VARCHAR(10) NOT NULL, -- 'buy' | 'sell'
    quantity         NUMERIC(12,4) NOT NULL,
    price            NUMERIC(12,4),
    order_type       VARCHAR(20) NOT NULL DEFAULT 'market',
    tp_price         NUMERIC(12,4),
    sl_price         NUMERIC(12,4),
    alpaca_order_id  VARCHAR(100),
    status           VARCHAR(20) NOT NULL DEFAULT 'detected',
    detected_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS copied_trades (
    id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trade_signal_id           UUID NOT NULL REFERENCES trade_signals(id),
    copy_relation_id          UUID NOT NULL REFERENCES copy_relations(id),
    follower_user_id          UUID NOT NULL REFERENCES users(id),
    follower_broker_account_id UUID NOT NULL REFERENCES broker_accounts(id),
    symbol                    VARCHAR(20) NOT NULL,
    side                      VARCHAR(10) NOT NULL,
    quantity                  NUMERIC(12,4) NOT NULL,
    price                     NUMERIC(12,4),
    alpaca_order_id            VARCHAR(100),
    status                    VARCHAR(20) NOT NULL DEFAULT 'pending',
    error_message             TEXT,
    executed_at               TIMESTAMPTZ,
    closed_at                 TIMESTAMPTZ,
    pnl_usd                   NUMERIC(12,2),
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type          VARCHAR(50) NOT NULL,
    title         VARCHAR(255) NOT NULL,
    message       TEXT NOT NULL,
    is_read       BOOLEAN NOT NULL DEFAULT false,
    metadata_json JSONB,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_settings (
    user_id               UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    notify_trade_opened   BOOLEAN NOT NULL DEFAULT true,
    notify_trade_closed   BOOLEAN NOT NULL DEFAULT true,
    notify_daily_loss     BOOLEAN NOT NULL DEFAULT true,
    email_enabled         BOOLEAN NOT NULL DEFAULT false,
    telegram_enabled      BOOLEAN NOT NULL DEFAULT false
);

-- ============================================================
-- ENGINE LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS engine_logs (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    level       VARCHAR(20) NOT NULL,
    message     TEXT NOT NULL,
    metadata    JSONB,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_refresh_token ON sessions(refresh_token);
CREATE INDEX IF NOT EXISTS idx_broker_accounts_user_id ON broker_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_master_traders_user_id ON master_traders(user_id);
CREATE INDEX IF NOT EXISTS idx_copy_relations_follower ON copy_relations(follower_user_id);
CREATE INDEX IF NOT EXISTS idx_copy_relations_master ON copy_relations(master_trader_id);
CREATE INDEX IF NOT EXISTS idx_trade_signals_master ON trade_signals(master_trader_id);
CREATE INDEX IF NOT EXISTS idx_copied_trades_follower ON copied_trades(follower_user_id);
CREATE INDEX IF NOT EXISTS idx_copied_trades_signal ON copied_trades(trade_signal_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_engine_logs_created ON engine_logs(created_at);
