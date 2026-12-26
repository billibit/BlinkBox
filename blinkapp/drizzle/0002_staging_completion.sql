CREATE TABLE IF NOT EXISTS storefront_settings (
  id varchar(16) PRIMARY KEY CHECK (id = 'storefront'),
  is_open boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by varchar(64) REFERENCES users(id)
);
INSERT INTO storefront_settings (id) VALUES ('storefront') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS checkout_setup_sessions (
  id varchar(255) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  budget_id varchar(64) REFERENCES payment_budgets(id),
  stripe_customer_id varchar(255) NOT NULL,
  stripe_setup_intent_id varchar(255),
  stripe_payment_method_id varchar(255),
  provider varchar(32) NOT NULL,
  url text NOT NULL,
  status varchar(16) NOT NULL,
  shipping_address jsonb,
  customer_email varchar(255),
  consent_accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS feedback (
  id varchar(64) PRIMARY KEY,
  order_id varchar(64) NOT NULL REFERENCES orders(id),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  liked boolean NOT NULL,
  comment text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS support_requests (
  id varchar(64) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  order_id varchar(64) REFERENCES orders(id),
  type varchar(20) NOT NULL,
  status varchar(20) NOT NULL,
  message text NOT NULL,
  resolution text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS stripe_events (
  id varchar(255) PRIMARY KEY,
  type varchar(100) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS budget_periods_budget_key ON budget_periods (budget_id, period_key);
CREATE UNIQUE INDEX IF NOT EXISTS orders_decision_unique ON orders (decision_id);
CREATE UNIQUE INDEX IF NOT EXISTS orders_stripe_intent_unique ON orders (stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stripe_customer_id varchar(255);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stripe_payment_method_id varchar(255);
CREATE TABLE IF NOT EXISTS notifications (
  id varchar(255) PRIMARY KEY,
  user_id varchar(64) NOT NULL REFERENCES users(id),
  subject text NOT NULL,
  message text NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);
