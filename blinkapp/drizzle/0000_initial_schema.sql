CREATE TYPE role AS ENUM ('user', 'admin');
CREATE TYPE user_status AS ENUM ('anonymous', 'email_pending', 'verified');
CREATE TYPE terms_type AS ENUM ('general', 'budget_payment');
CREATE TYPE gift_type AS ENUM ('physical', 'digital');
CREATE TYPE decision_status AS ENUM ('pending_admin_review', 'approved', 'rejected', 'order_created');
CREATE TYPE order_status AS ENUM ('payment_pending', 'paid', 'manual_fulfillment', 'fulfilled', 'failed', 'refunded');
CREATE TYPE budget_status AS ENUM ('active', 'paused', 'canceled', 'expired');
CREATE TYPE budget_period_type AS ENUM ('weekly', 'monthly', 'custom');
CREATE TYPE budget_reservation_status AS ENUM ('reserved', 'captured', 'released');

CREATE TABLE users (
  id varchar(64) PRIMARY KEY,
  email varchar(255) UNIQUE,
  pending_email varchar(255),
  name varchar(255) NOT NULL,
  role role NOT NULL DEFAULT 'user',
  is_admin boolean NOT NULL DEFAULT false,
  status user_status NOT NULL DEFAULT 'anonymous',
  timezone varchar(100) NOT NULL DEFAULT 'America/Los_Angeles',
  about_yourself text,
  email_verified_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE addresses (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  recipient_name varchar(255) NOT NULL,
  line1 varchar(255) NOT NULL,
  line2 varchar(255),
  city varchar(120) NOT NULL,
  state varchar(60) NOT NULL,
  zip varchar(30) NOT NULL,
  country varchar(2) NOT NULL DEFAULT 'US'
);

CREATE TABLE email_login_tokens (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  email varchar(255) NOT NULL,
  token_hash varchar(255) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);

CREATE TABLE terms_acceptances (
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

CREATE TABLE payment_methods (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  stripe_customer_id varchar(255) NOT NULL,
  stripe_payment_method_id varchar(255) NOT NULL,
  stripe_setup_intent_id varchar(255),
  stripe_mandate_id varchar(255),
  is_default boolean NOT NULL DEFAULT true,
  setup_complete boolean NOT NULL DEFAULT false
);

CREATE TABLE payment_budgets (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  payment_method_id varchar(64) REFERENCES payment_methods(id),
  budget_amount_cents integer NOT NULL,
  currency varchar(3) NOT NULL DEFAULT 'usd',
  period_type budget_period_type NOT NULL,
  period_interval_count integer NOT NULL DEFAULT 1,
  period_anchor_at timestamptz NOT NULL,
  period_timezone varchar(100) NOT NULL,
  status budget_status NOT NULL DEFAULT 'active',
  consent_version varchar(120) NOT NULL,
  consent_text_hash varchar(255) NOT NULL,
  accepted_at timestamptz NOT NULL,
  ip_address varchar(80) NOT NULL,
  user_agent text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE budget_periods (
  id varchar(64) PRIMARY KEY,
  budget_id varchar(64) NOT NULL REFERENCES payment_budgets(id),
  period_key varchar(120) NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  used_amount_cents integer NOT NULL DEFAULT 0,
  reserved_amount_cents integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE budget_reservations (
  id varchar(64) PRIMARY KEY,
  budget_id varchar(64) NOT NULL REFERENCES payment_budgets(id),
  period_key varchar(120) NOT NULL,
  order_id varchar(64) NOT NULL,
  amount_cents integer NOT NULL,
  status budget_reservation_status NOT NULL DEFAULT 'reserved',
  idempotency_key varchar(255) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  captured_at timestamptz,
  released_at timestamptz
);

CREATE TABLE gift_schedules (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  cadence varchar(20) NOT NULL DEFAULT 'monthly',
  next_run_at timestamptz NOT NULL,
  last_run_at timestamptz,
  paused boolean NOT NULL DEFAULT false
);

CREATE TABLE gift_items (
  id varchar(64) PRIMARY KEY,
  name varchar(255) NOT NULL,
  type gift_type NOT NULL,
  price_cents integer NOT NULL,
  stock integer NOT NULL,
  category varchar(120) NOT NULL,
  mood_tags text NOT NULL,
  personality_tags text NOT NULL,
  supplier_notes text NOT NULL,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE decisions (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  item_id varchar(64) NOT NULL REFERENCES gift_items(id),
  status decision_status NOT NULL DEFAULT 'pending_admin_review',
  reasoning_text text NOT NULL,
  context_state text NOT NULL,
  risk_flags text NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by varchar(64)
);

CREATE TABLE orders (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  decision_id varchar(64) NOT NULL REFERENCES decisions(id),
  budget_id varchar(64) NOT NULL REFERENCES payment_budgets(id),
  period_key varchar(120) NOT NULL,
  item_id varchar(64) NOT NULL REFERENCES gift_items(id),
  amount_cents integer NOT NULL,
  currency varchar(3) NOT NULL DEFAULT 'usd',
  status order_status NOT NULL DEFAULT 'payment_pending',
  stripe_payment_intent_id varchar(255),
  tracking_code varchar(255),
  fulfillment_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  fulfilled_at timestamptz
);

CREATE TABLE ledger_entries (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  order_id varchar(64) REFERENCES orders(id),
  budget_id varchar(64) REFERENCES payment_budgets(id),
  period_key varchar(120),
  type varchar(40) NOT NULL,
  amount_cents integer NOT NULL,
  stripe_payment_intent_id varchar(255),
  idempotency_key varchar(255) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
