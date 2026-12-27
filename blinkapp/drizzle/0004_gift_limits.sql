ALTER TABLE blinkbox_staging.users
  ADD COLUMN IF NOT EXISTS max_monthly_gifts integer,
  ADD COLUMN IF NOT EXISTS min_gift_days integer,
  ADD COLUMN IF NOT EXISTS max_gift_cents integer;
