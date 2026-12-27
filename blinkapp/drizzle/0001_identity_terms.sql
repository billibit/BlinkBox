DO $$ BEGIN
  CREATE TYPE user_status AS ENUM ('anonymous', 'email_pending', 'verified');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE terms_type AS ENUM ('general', 'budget_payment');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_email varchar(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS status user_status NOT NULL DEFAULT 'verified';
ALTER TABLE users ADD COLUMN IF NOT EXISTS about_yourself text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at timestamptz;

ALTER TABLE addresses ADD COLUMN IF NOT EXISTS line2 varchar(255);

CREATE TABLE IF NOT EXISTS email_login_tokens (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  email varchar(255) NOT NULL,
  token_hash varchar(255) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);

CREATE TABLE IF NOT EXISTS terms_acceptances (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  terms_type terms_type NOT NULL,
  version varchar(120) NOT NULL,
  text_hash varchar(255) NOT NULL,
  accepted_at timestamptz NOT NULL,
  ip_address varchar(80) NOT NULL,
  user_agent text NOT NULL,
  subject_id varchar(64)
);
