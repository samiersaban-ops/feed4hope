-- Feed4Hope database (MySQL 8.0.16+ or MariaDB 10.4+)
-- Import this once, e.g. with phpMyAdmin: select your database > Import > choose this file.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  account_type   VARCHAR(20)  NOT NULL,
  name           VARCHAR(150) NOT NULL,            -- person's name, or group/company name
  contact_person VARCHAR(150) NULL,                -- for groups and companies
  email          VARCHAR(200) NOT NULL,
  phone          VARCHAR(40)  NULL,
  city           VARCHAR(100) NULL,
  password_hash  VARCHAR(255) NOT NULL,
  role           VARCHAR(10)  NOT NULL DEFAULT 'user',
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY users_email_uq (email),
  CONSTRAINT users_type_chk CHECK (account_type IN ('individual', 'group', 'company')),
  CONSTRAINT users_role_chk CHECK (role IN ('user', 'admin'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Where, what and how much people are feeding or giving
CREATE TABLE IF NOT EXISTS activities (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED  NOT NULL,
  activity_type  VARCHAR(10)   NOT NULL,
  what           VARCHAR(200)  NOT NULL,
  quantity       DECIMAL(12,2) NOT NULL,
  unit           VARCHAR(40)   NOT NULL,
  people_reached INT UNSIGNED  NULL,
  frequency      VARCHAR(10)   NOT NULL DEFAULT 'once',
  activity_date  DATE          NOT NULL,
  location_name  VARCHAR(150)  NOT NULL,
  address        VARCHAR(250)  NULL,               -- admin-only, never shown publicly
  suburb         VARCHAR(100)  NULL,
  city           VARCHAR(100)  NOT NULL,
  province       VARCHAR(60)   NULL,
  lat            DOUBLE        NULL,
  lng            DOUBLE        NULL,
  is_public      TINYINT(1)    NOT NULL DEFAULT 1,
  notes          TEXT          NULL,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY activities_user_idx (user_id),
  KEY activities_public_idx (is_public, activity_date),
  CONSTRAINT activities_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT activities_type_chk CHECK (activity_type IN ('feeding', 'giving')),
  CONSTRAINT activities_freq_chk CHECK (frequency IN ('once', 'daily', 'weekly', 'monthly')),
  CONSTRAINT activities_qty_chk CHECK (quantity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cash (EFT or card) and in-kind donations, from members or guests
CREATE TABLE IF NOT EXISTS donations (
  id                    INT UNSIGNED  NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reference             VARCHAR(20)   NULL,        -- F4H-000123, set straight after insert
  user_id               INT UNSIGNED  NULL,
  donor_type            VARCHAR(20)   NOT NULL,
  donor_name            VARCHAR(150)  NOT NULL,
  contact_person        VARCHAR(150)  NULL,
  email                 VARCHAR(200)  NOT NULL,
  phone                 VARCHAR(40)   NULL,
  donation_kind         VARCHAR(10)   NOT NULL,
  amount                DECIMAL(12,2) NULL,
  items                 VARCHAR(500)  NULL,
  quantity              DECIMAL(12,2) NULL,
  unit                  VARCHAR(40)   NULL,
  estimated_value       DECIMAL(12,2) NULL,
  delivery_method       VARCHAR(12)   NULL,
  collection_address    VARCHAR(300)  NULL,
  wants_tax_certificate TINYINT(1)    NOT NULL DEFAULT 0,
  tax_number            VARCHAR(40)   NULL,
  status                VARCHAR(10)   NOT NULL DEFAULT 'pledged',
  notes                 TEXT          NULL,
  payment_method        VARCHAR(4)    NOT NULL DEFAULT 'eft',
  payment_status        VARCHAR(10)   NULL,
  public_token          VARCHAR(64)   NULL,        -- lets the donor check a card payment
  yoco_checkout_id      VARCHAR(100)  NULL,
  yoco_payment_id       VARCHAR(100)  NULL,
  paid_at               DATETIME      NULL,
  created_at            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY donations_reference_uq (reference),
  UNIQUE KEY donations_token_uq (public_token),
  KEY donations_user_idx (user_id),
  KEY donations_checkout_idx (yoco_checkout_id),
  CONSTRAINT donations_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT donations_donor_chk CHECK (donor_type IN ('individual', 'company')),
  CONSTRAINT donations_kind_chk CHECK (donation_kind IN ('cash', 'in_kind')),
  CONSTRAINT donations_delivery_chk CHECK (delivery_method IS NULL OR delivery_method IN ('drop_off', 'collection')),
  CONSTRAINT donations_status_chk CHECK (status IN ('pledged', 'received', 'cancelled')),
  CONSTRAINT donations_method_chk CHECK (payment_method IN ('eft', 'card')),
  CONSTRAINT donations_paystatus_chk CHECK (payment_status IS NULL OR payment_status IN ('pending', 'paid', 'failed', 'cancelled')),
  CONSTRAINT donations_content_chk CHECK (
    (donation_kind = 'cash' AND amount IS NOT NULL AND amount > 0) OR
    (donation_kind = 'in_kind' AND items IS NOT NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Simple per-IP rate limiting for sign-up, login and donations
CREATE TABLE IF NOT EXISTS rate_limits (
  rl_key       VARCHAR(120) NOT NULL PRIMARY KEY,
  window_start DATETIME     NOT NULL,
  hits         INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
