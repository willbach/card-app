-- Only high-entropy code digests belong here. Never store codes in analytics.
CREATE TABLE promotion_codes (
  digest TEXT PRIMARY KEY NOT NULL CHECK(length(digest)=64),
  offer TEXT NOT NULL CHECK(offer IN ('free','annual_promo')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  duration_days INTEGER CHECK(duration_days > 0),
  UNIQUE (digest, offer)
);

-- A discounted selection is not evidence of payment. Only a free row grants
-- access here. Paid subscriptions require a verified StoreKit transaction.
CREATE TABLE promotion_redemptions (
  user_id TEXT NOT NULL,
  offer TEXT NOT NULL,
  digest TEXT NOT NULL,
  redeemed_at INTEGER NOT NULL,
  expires_at INTEGER,
  PRIMARY KEY (user_id, offer),
  FOREIGN KEY (digest,offer) REFERENCES promotion_codes(digest,offer)
);
