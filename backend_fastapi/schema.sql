-- PostgreSQL Relational Schema for VeriGuard AI Content Moderation System

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'moderator', 'user')),
  preferred_language VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'mr')),
  specialties TEXT[] DEFAULT '{}',
  active_workload INT NOT NULL DEFAULT 0,
  accuracy_score NUMERIC(5,2) NOT NULL DEFAULT 95.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_accounts (
  id SERIAL PRIMARY KEY,
  platform VARCHAR(32) NOT NULL CHECK (platform IN ('Website', 'Instagram', 'Facebook', 'YouTube', 'TikTok', 'X', 'Reddit', 'Discord')),
  account_handle VARCHAR(120) NOT NULL,
  oauth_status VARCHAR(40) NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  automated_actions_supported BOOLEAN NOT NULL DEFAULT FALSE,
  rate_limit_remaining INT NOT NULL DEFAULT 0,
  encrypted_token_ref VARCHAR(255),
  owner_user_id INT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content (
  id SERIAL PRIMARY KEY,
  source_platform VARCHAR(32) NOT NULL,
  content_type VARCHAR(20) NOT NULL CHECK (content_type IN ('text', 'image', 'video', 'comment')),
  author_handle VARCHAR(120) NOT NULL,
  original_url VARCHAR(500),
  text_body TEXT,
  ocr_extracted_text TEXT,
  detected_language VARCHAR(5) NOT NULL DEFAULT 'en',
  submitted_by_user_id INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_content (
  id SERIAL PRIMARY KEY,
  platform_account_id INT NOT NULL REFERENCES platform_accounts(id) ON DELETE CASCADE,
  external_post_id VARCHAR(180) NOT NULL,
  content_id INT NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform_account_id, external_post_id)
);

CREATE TABLE IF NOT EXISTS ai_predictions (
  id SERIAL PRIMARY KEY,
  content_id INT NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  model_name VARCHAR(120) NOT NULL,
  detected_category VARCHAR(120) NOT NULL,
  risk_score NUMERIC(5,2) NOT NULL,
  risk_level VARCHAR(10) NOT NULL CHECK (risk_level IN ('Low', 'Medium', 'High')),
  explanation TEXT NOT NULL,
  signals TEXT[] NOT NULL DEFAULT '{}',
  pii_detected TEXT[] NOT NULL DEFAULT '{}',
  misinformation_verdict VARCHAR(255),
  deepfake_probability NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderation_cases (
  id SERIAL PRIMARY KEY,
  content_id INT NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  latest_prediction_id INT REFERENCES ai_predictions(id),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'escalated', 'appealed')),
  platform_action_taken VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderator_assignments (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES moderation_cases(id) ON DELETE CASCADE,
  moderator_id INT NOT NULL REFERENCES users(id),
  assigned_by VARCHAR(40) NOT NULL DEFAULT 'smart_router',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES moderation_cases(id) ON DELETE CASCADE,
  reporter_user_id INT REFERENCES users(id),
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appeals (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES moderation_cases(id) ON DELETE CASCADE,
  appellant_user_id INT REFERENCES users(id),
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'upheld', 'overturned')),
  resolution_note TEXT,
  reviewed_by_user_id INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS model_feedback (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES moderation_cases(id) ON DELETE CASCADE,
  reviewer_user_id INT REFERENCES users(id),
  ai_predicted_level VARCHAR(10) NOT NULL,
  verdict VARCHAR(30) NOT NULL CHECK (verdict IN ('accurate', 'false_positive', 'false_negative')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_user_id INT REFERENCES users(id),
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  target_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integration_activity (
  id SERIAL PRIMARY KEY,
  platform_account_id INT REFERENCES platform_accounts(id) ON DELETE SET NULL,
  items_fetched INT NOT NULL DEFAULT 0,
  flagged_count INT NOT NULL DEFAULT 0,
  status VARCHAR(40) NOT NULL,
  duration_ms INT NOT NULL DEFAULT 0,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
