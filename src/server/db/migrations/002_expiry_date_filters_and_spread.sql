-- Replace hours-to-expiry with date-based expiry filters and update default spread

ALTER TABLE screener_settings ADD COLUMN expiry_after TEXT;
ALTER TABLE screener_settings ADD COLUMN expiry_before TEXT;

-- Update default max_spread from 0.10 to 0.05
UPDATE screener_settings SET max_spread = 0.05 WHERE id = 1 AND max_spread = 0.10;
