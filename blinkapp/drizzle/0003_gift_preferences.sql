ALTER TABLE blinkbox_staging.users
  ADD COLUMN IF NOT EXISTS personality text,
  ADD COLUMN IF NOT EXISTS gift_format text,
  ADD COLUMN IF NOT EXISTS favorite_categories text,
  ADD COLUMN IF NOT EXISTS blocked_categories text;
ALTER TABLE blinkbox_staging.orders ADD COLUMN IF NOT EXISTS delivery_message text;
