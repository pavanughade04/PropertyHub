CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  action_type VARCHAR(64) NOT NULL,
  target_type VARCHAR(32) NOT NULL,
  target_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admin_audit_logs_action_check
    CHECK (char_length(btrim(action_type)) BETWEEN 2 AND 64),
  CONSTRAINT admin_audit_logs_target_check
    CHECK (char_length(btrim(target_type)) BETWEEN 2 AND 32)
);

CREATE INDEX IF NOT EXISTS admin_audit_logs_created_idx
  ON admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_logs_action_created_idx
  ON admin_audit_logs (action_type, created_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_logs_admin_created_idx
  ON admin_audit_logs (admin_id, created_at DESC);

