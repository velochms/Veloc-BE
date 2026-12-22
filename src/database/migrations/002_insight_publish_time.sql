-- Blog posts can be scheduled to the minute: the publish date becomes a timestamp.
-- Existing dates are kept at 12:00 UTC so they show the same calendar day in every
-- time zone from UTC-12 to UTC+11.
ALTER TABLE insights ALTER COLUMN published_at DROP DEFAULT;
ALTER TABLE insights ALTER COLUMN published_at TYPE timestamptz
  USING ((published_at + time '12:00') AT TIME ZONE 'UTC');
ALTER TABLE insights ALTER COLUMN published_at SET DEFAULT now();

-- Finds scheduled posts that are due (used every minute by the scheduler).
CREATE INDEX insights_scheduled_idx ON insights (published_at) WHERE status = 'scheduled';
