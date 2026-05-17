<?php
// ============================================================
//  AdNU Mart — Listings API
//  /api/listings/index.php
//
//  GET    ?search=&category=   → all active listings (with ratings)
//  GET    ?id=123              → single listing with photos + reviews
//  GET    ?mine=1              → listings by the logged-in user
//  GET    ?top=1               → top 3 rated listings (home widget)
//  GET    ?count=1             → total active listing count (stat badge)
//  POST                        → create a new listing
//  PUT    ?id=123              → update contact info on own listing
//  DELETE ?id=123              → soft-delete own listing
// ============================================================
session_start();
require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
setCorsHeaders();

$pdo    = getDB();
$method = $_SERVER['REQUEST_METHOD'];

// ── GET ──────────────────────────────────────────────────────
if ($method === 'GET') {

    // Count only
    if (isset($_GET['count'])) {
        $row = $pdo->query('SELECT COUNT(*) AS total FROM listings WHERE is_active = 1')->fetch();
        respond(['total' => (int) $row['total']]);
    }

    // Top rated (home widget)
    if (isset($_GET['top'])) {
        $stmt = $pdo->query('SELECT * FROM vw_top_rated');
        respond(['listings' => $stmt->fetchAll()]);
    }

    // Single listing (with photos and reviews)
    if (isset($_GET['id'])) {
        $id   = (int) $_GET['id'];
        $stmt = $pdo->prepare('SELECT * FROM vw_listings_rated WHERE id = ?');
        $stmt->execute([$id]);
        $listing = $stmt->fetch();
        if (!$listing) respond(['error' => 'Listing not found.'], 404);

        // Fetch photos
        $photos = $pdo->prepare(
            'SELECT id, photo_data, sort_order FROM listing_photos WHERE listing_id = ? ORDER BY sort_order'
        );
        $photos->execute([$id]);
        $listing['photos'] = $photos->fetchAll();

        // Fetch reviews
        $reviews = $pdo->prepare(
            'SELECT r.id, r.stars, r.comment, r.created_at, u.username AS rater_username
             FROM reviews r
             JOIN users u ON u.id = r.reviewer_id
             WHERE r.listing_id = ?
             ORDER BY r.created_at DESC'
        );
        $reviews->execute([$id]);
        $listing['reviews'] = $reviews->fetchAll();

        respond(['listing' => $listing]);
    }

    // My listings (requires auth)
    if (isset($_GET['mine'])) {
        $user = requireAuth();
        $stmt = $pdo->prepare('SELECT * FROM vw_listings_rated WHERE seller_email = ? ORDER BY created_at DESC');
        $stmt->execute([$user['email']]);
        $listings = $stmt->fetchAll();

        // Attach photos and reviews to each
        foreach ($listings as &$l) {
            $p = $pdo->prepare('SELECT photo_data, sort_order FROM listing_photos WHERE listing_id = ? ORDER BY sort_order');
            $p->execute([$l['id']]);
            $l['photos'] = $p->fetchAll();

            $r = $pdo->prepare(
                'SELECT r.stars, r.comment, r.created_at, u.username AS rater_username
                 FROM reviews r JOIN users u ON u.id = r.reviewer_id
                 WHERE r.listing_id = ? ORDER BY r.created_at DESC'
            );
            $r->execute([$l['id']]);
            $l['reviews'] = $r->fetchAll();
        }
        respond(['listings' => $listings]);
    }

    // Browse / Search
    $search   = '%' . trim($_GET['search']   ?? '') . '%';
    $category = trim($_GET['category'] ?? 'all');

    if ($category === 'all') {
        $stmt = $pdo->prepare(
            'SELECT * FROM vw_listings_rated
             WHERE is_active = 1
               AND (name LIKE ? OR description LIKE ?)
             ORDER BY created_at DESC'
        );
        $stmt->execute([$search, $search]);
    } else {
        $stmt = $pdo->prepare(
            'SELECT * FROM vw_listings_rated
             WHERE is_active = 1
               AND (name LIKE ? OR description LIKE ?)
               AND category = ?
             ORDER BY created_at DESC'
        );
        $stmt->execute([$search, $search, $category]);
    }

    // Attach photo thumbnails (first photo only, for cards)
    $listings = $stmt->fetchAll();
    foreach ($listings as &$l) {
        $p = $pdo->prepare(
            'SELECT photo_data FROM listing_photos WHERE listing_id = ? ORDER BY sort_order LIMIT 5'
        );
        $p->execute([$l['id']]);
        $l['photos'] = array_column($p->fetchAll(), 'photo_data');
    }
    respond(['listings' => $listings]);
}

// ── POST (Create listing) ─────────────────────────────────────
if ($method === 'POST') {
    $user = requireAuth();
    $body = jsonBody();

    $name     = trim($body['name']        ?? '');
    $category = trim($body['category']    ?? 'retail');
    $desc     = trim($body['description'] ?? '');
    $phone    = trim($body['phone']       ?? '');
    $altEmail = trim($body['alt_email']   ?? '');
    $photos   = $body['photos']           ?? [];  // array of base64 data-URLs

    if (!$name || !$desc) {
        respond(['error' => 'Name and description are required.'], 422);
    }

    $allowed = ['food', 'services', 'retail'];
    if (!in_array($category, $allowed, true)) {
        respond(['error' => 'Invalid category.'], 422);
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO listings (seller_id, name, category, description, contact_phone, contact_email)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $user['id'], $name, $category, $desc,
            $phone ?: null,
            $altEmail ?: null,
        ]);
        $listingId = (int) $pdo->lastInsertId();

        // Insert photos (max 5)
        $photoStmt = $pdo->prepare(
            'INSERT INTO listing_photos (listing_id, photo_data, sort_order) VALUES (?, ?, ?)'
        );
        foreach (array_slice($photos, 0, 5) as $i => $dataUrl) {
            $photoStmt->execute([$listingId, $dataUrl, $i]);
        }

        $pdo->commit();
        respond(['status' => 'created', 'listing_id' => $listingId], 201);

    } catch (Exception $e) {
        $pdo->rollBack();
        respond(['error' => 'Could not create listing. Please try again.'], 500);
    }
}

// ── PUT (Update contact info) ─────────────────────────────────
if ($method === 'PUT') {
    $user = requireAuth();
    $id   = (int) ($_GET['id'] ?? 0);
    $body = jsonBody();

    if (!$id) respond(['error' => 'Missing listing ID.'], 422);

    $phone    = trim($body['phone']     ?? '');
    $altEmail = trim($body['alt_email'] ?? '');

    // Ensure the listing belongs to this user
    $check = $pdo->prepare('SELECT id FROM listings WHERE id = ? AND seller_id = ? AND is_active = 1');
    $check->execute([$id, $user['id']]);
    if (!$check->fetch()) respond(['error' => 'Listing not found or unauthorised.'], 404);

    $stmt = $pdo->prepare(
        'UPDATE listings SET contact_phone = ?, contact_email = ? WHERE id = ?'
    );
    $stmt->execute([$phone ?: null, $altEmail ?: null, $id]);
    respond(['status' => 'updated']);
}

// ── DELETE (Soft-delete) ──────────────────────────────────────
if ($method === 'DELETE') {
    $user = requireAuth();
    $id   = (int) ($_GET['id'] ?? 0);
    if (!$id) respond(['error' => 'Missing listing ID.'], 422);

    $stmt = $pdo->prepare(
        'UPDATE listings SET is_active = 0 WHERE id = ? AND seller_id = ?'
    );
    $stmt->execute([$id, $user['id']]);

    if ($stmt->rowCount() === 0) {
        respond(['error' => 'Listing not found or unauthorised.'], 404);
    }
    respond(['status' => 'deleted']);
}

respond(['error' => 'Method not allowed.'], 405);