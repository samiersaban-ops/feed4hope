-- Runs on every API start; safe to re-run.

CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  account_type   TEXT NOT NULL CHECK (account_type IN ('individual', 'group', 'company')),
  name           TEXT NOT NULL,              -- person's name, or group/company name
  contact_person TEXT,                       -- for groups and companies
  email          TEXT NOT NULL UNIQUE,
  phone          TEXT,
  city           TEXT,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Where, what and how much people are feeding or giving
CREATE TABLE IF NOT EXISTS activities (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_type  TEXT NOT NULL CHECK (activity_type IN ('feeding', 'giving')),
  what           TEXT NOT NULL,
  quantity       NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit           TEXT NOT NULL,
  people_reached INTEGER CHECK (people_reached >= 0),
  frequency      TEXT NOT NULL DEFAULT 'once' CHECK (frequency IN ('once', 'daily', 'weekly', 'monthly')),
  activity_date  DATE NOT NULL,
  location_name  TEXT NOT NULL,
  address        TEXT,                       -- admin-only, never shown publicly
  suburb         TEXT,
  city           TEXT NOT NULL,
  province       TEXT,
  lat            DOUBLE PRECISION,
  lng            DOUBLE PRECISION,
  is_public      BOOLEAN NOT NULL DEFAULT true,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activities_user_idx ON activities (user_id);
CREATE INDEX IF NOT EXISTS activities_public_idx ON activities (is_public, activity_date DESC);

-- Cash pledges and in-kind donations, from members or guests
CREATE TABLE IF NOT EXISTS donations (
  id                    SERIAL PRIMARY KEY,
  reference             TEXT NOT NULL UNIQUE,
  user_id               INTEGER REFERENCES users(id) ON DELETE SET NULL,
  donor_type            TEXT NOT NULL CHECK (donor_type IN ('individual', 'company')),
  donor_name            TEXT NOT NULL,
  contact_person        TEXT,
  email                 TEXT NOT NULL,
  phone                 TEXT,
  donation_kind         TEXT NOT NULL CHECK (donation_kind IN ('cash', 'in_kind')),
  amount                NUMERIC(12, 2) CHECK (amount > 0),
  items                 TEXT,
  quantity              NUMERIC(12, 2),
  unit                  TEXT,
  estimated_value       NUMERIC(12, 2),
  delivery_method       TEXT CHECK (delivery_method IN ('drop_off', 'collection')),
  collection_address    TEXT,
  wants_tax_certificate BOOLEAN NOT NULL DEFAULT false,
  tax_number            TEXT,
  status                TEXT NOT NULL DEFAULT 'pledged' CHECK (status IN ('pledged', 'received', 'cancelled')),
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (donation_kind = 'cash' AND amount IS NOT NULL) OR
    (donation_kind = 'in_kind' AND items IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS donations_user_idx ON donations (user_id);

-- Card payments via Yoco (added later, so columns are added if missing)
ALTER TABLE donations ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'eft'
  CHECK (payment_method IN ('eft', 'card'));
ALTER TABLE donations ADD COLUMN IF NOT EXISTS payment_status TEXT
  CHECK (payment_status IN ('pending', 'paid', 'failed', 'cancelled'));
ALTER TABLE donations ADD COLUMN IF NOT EXISTS public_token TEXT UNIQUE;  -- lets the donor check their payment
ALTER TABLE donations ADD COLUMN IF NOT EXISTS yoco_checkout_id TEXT;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS yoco_payment_id TEXT;
ALTER TABLE donations ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS donations_checkout_idx ON donations (yoco_checkout_id);
