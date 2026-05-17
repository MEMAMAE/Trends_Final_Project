-- ============================================================
--  AdNU Mart — MySQL Database Schema
--  Ateneo de Naga University Marketplace
--  Tables: users, listings, listing_photos, reviews
-- ============================================================

CREATE DATABASE IF NOT EXISTS adnu_mart
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE adnu_mart;

-- ============================================================
-- TABLE 1: users
-- Stores all registered Atenean marketplace accounts.
-- Login is via @gbox.adnu.edu.ph email only.
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id            INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    email         VARCHAR(191)     NOT NULL,           -- must end in @gbox.adnu.edu.ph
    full_name     VARCHAR(100)     NOT NULL,
    username      VARCHAR(50)      NOT NULL,           -- stored with leading @
    created_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP
                                            ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email    (email),
    UNIQUE KEY uq_users_username (username),

    CONSTRAINT chk_users_email
        CHECK (email LIKE '%@gbox.adnu.edu.ph')
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Registered AdNU Mart users (Gbox accounts only)';


-- ============================================================
-- TABLE 2: listings
-- Products and services posted by users.
-- ============================================================
CREATE TABLE IF NOT EXISTS listings (
    id               INT UNSIGNED     NOT NULL AUTO_INCREMENT,
    seller_id        INT UNSIGNED     NOT NULL,
    name             VARCHAR(150)     NOT NULL,
    category         ENUM(
                         'food',
                         'services',
                         'retail'
                     )                NOT NULL DEFAULT 'retail',
    description      TEXT             NOT NULL,
    contact_phone    VARCHAR(20)               DEFAULT NULL,   -- optional
    contact_email    VARCHAR(191)              DEFAULT NULL,   -- optional alt email
    is_active        TINYINT(1)       NOT NULL DEFAULT 1,      -- soft-delete flag
    created_at       DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP
                                               ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_listings_seller  (seller_id),
    KEY idx_listings_category (category),
    KEY idx_listings_active  (is_active),

    CONSTRAINT fk_listings_seller
        FOREIGN KEY (seller_id)
        REFERENCES users (id)
        ON DELETE CASCADE          -- deleting a user removes their listings
        ON UPDATE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Product and service listings posted by Ateneans';


-- ============================================================
-- TABLE 3: listing_photos
-- Up to 5 photos per listing, stored as base64 data-URLs
-- (or swap `photo_data` for a VARCHAR path if using file storage).
-- ============================================================
CREATE TABLE IF NOT EXISTS listing_photos (
    id           INT UNSIGNED   NOT NULL AUTO_INCREMENT,
    listing_id   INT UNSIGNED   NOT NULL,
    photo_data   LONGTEXT       NOT NULL,   -- base64 data-URL  (or file path)
    sort_order   TINYINT        NOT NULL DEFAULT 0,
    created_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_photos_listing (listing_id),

    CONSTRAINT fk_photos_listing
        FOREIGN KEY (listing_id)
        REFERENCES listings (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Photos attached to a listing (max 5 enforced at app level)';


-- ============================================================
-- TABLE 4: reviews
-- Star ratings and comments left by buyers on listings.
-- One review per user per listing is enforced by a unique key.
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews (
    id           INT UNSIGNED   NOT NULL AUTO_INCREMENT,
    listing_id   INT UNSIGNED   NOT NULL,
    reviewer_id  INT UNSIGNED   NOT NULL,
    stars        TINYINT        NOT NULL,   -- 1 – 5
    comment      TEXT                    DEFAULT NULL,
    created_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                          ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_reviews_one_per_user (listing_id, reviewer_id),
    KEY idx_reviews_listing  (listing_id),
    KEY idx_reviews_reviewer (reviewer_id),

    CONSTRAINT chk_reviews_stars
        CHECK (stars BETWEEN 1 AND 5),

    CONSTRAINT fk_reviews_listing
        FOREIGN KEY (listing_id)
        REFERENCES listings (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_reviews_reviewer
        FOREIGN KEY (reviewer_id)
        REFERENCES users (id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Buyer reviews and star ratings for listings';


-- ============================================================
-- VIEWS (handy shortcuts for the backend)
-- ============================================================

-- listings with average rating and review count
CREATE OR REPLACE VIEW vw_listings_rated AS
SELECT
    l.id,
    l.name,
    l.category,
    l.description,
    l.contact_phone,
    l.contact_email,
    l.is_active,
    l.created_at,
    u.username      AS seller_username,
    u.email         AS seller_email,
    u.full_name     AS seller_name,
    ROUND(AVG(r.stars), 2)   AS avg_rating,
    COUNT(r.id)              AS review_count
FROM listings  l
JOIN users     u ON u.id = l.seller_id
LEFT JOIN reviews r ON r.listing_id = l.id
GROUP BY
    l.id, l.name, l.category, l.description,
    l.contact_phone, l.contact_email, l.is_active, l.created_at,
    u.username, u.email, u.full_name;


-- top-rated active listings (mirrors getTopRatedProducts)
CREATE OR REPLACE VIEW vw_top_rated AS
SELECT *
FROM  vw_listings_rated
WHERE is_active = 1
  AND review_count > 0
ORDER BY avg_rating DESC, review_count DESC
LIMIT 3;


-- ============================================================
-- SAMPLE DATA (mirrors app.js seed data)
-- ============================================================

INSERT INTO users (email, full_name, username) VALUES
    ('baker@gbox.adnu.edu.ph',  'Baker Guy',       '@baker_guy'),
    ('coder@gbox.adnu.edu.ph',  'Code Master',     '@code_master'),
    ('crafts@gbox.adnu.edu.ph', 'Crafty Atenean',  '@crafty_atenean');

INSERT INTO listings (seller_id, name, category, description, contact_phone) VALUES
    (1, 'Fresh Baked Cookies',    'food',     'Assorted cookies sold per box. Perfect for study sessions!',               '09123456789'),
    (2, 'CS Tutoring Services',   'services', 'HTML, CSS, JS help. I can help debug your code and explain concepts clearly.', NULL),
    (3, 'Handmade Scrunchies',    'retail',   'Cute handmade scrunchies in different colors and fabrics. ₱30 each.',       '09987654321');

INSERT INTO reviews (listing_id, reviewer_id, stars, comment) VALUES
    (1, 2, 5, 'These are amazing! Highly recommend.'),
    (1, 3, 4, 'A bit too sweet, but still good.'),
    (3, 2, 5, 'Love the quality! Already ordered 3.');


-- ============================================================
-- USEFUL QUERIES (reference for the backend / PHP layer)
-- ============================================================

-- Get all active listings with ratings
-- SELECT * FROM vw_listings_rated WHERE is_active = 1 ORDER BY created_at DESC;

-- Search by keyword and category
-- SELECT * FROM vw_listings_rated
-- WHERE is_active = 1
--   AND (name LIKE ? OR description LIKE ?)
--   AND (category = ? OR ? = 'all')
-- ORDER BY created_at DESC;

-- Get top rated (homepage widget)
-- SELECT * FROM vw_top_rated;

-- Get reviews for a listing
-- SELECT r.*, u.username AS rater_username
-- FROM reviews r
-- JOIN users u ON u.id = r.reviewer_id
-- WHERE r.listing_id = ?
-- ORDER BY r.created_at DESC;

-- Count active listings (stats badge)
-- SELECT COUNT(*) AS total FROM listings WHERE is_active = 1;

-- Get my listings
-- SELECT * FROM vw_listings_rated WHERE seller_email = ? ORDER BY created_at DESC;

-- Insert a new listing (use prepared statements!)
-- INSERT INTO listings (seller_id, name, category, description, contact_phone, contact_email)
-- VALUES (?, ?, ?, ?, ?, ?);

-- Soft-delete a listing (keeps data, hides from browse)
-- UPDATE listings SET is_active = 0 WHERE id = ? AND seller_id = ?;