-- Leave approved_at NULL for drafts. Set it to the approval time in Unix
-- milliseconds to publish the quote and optional public byline. Clear it to revoke.
CREATE TABLE onboarding_reviews (
  id INTEGER PRIMARY KEY,
  quote TEXT NOT NULL CHECK (length(trim(quote, char(9,10,11,12,13,32))) > 0),
  author TEXT,
  approved_at INTEGER CHECK (approved_at IS NULL OR (typeof(approved_at) = 'integer' AND approved_at > 0))
);
CREATE INDEX onboarding_reviews_latest ON onboarding_reviews(approved_at DESC, id DESC)
  WHERE approved_at IS NOT NULL;
