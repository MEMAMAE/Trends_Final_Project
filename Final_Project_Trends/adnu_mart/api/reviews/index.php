<?php
// ============================================================
//  AdNU Mart — Reviews API
//  /api/reviews/index.php
//
//  GET  ?listing_id=123  → all reviews for a listing
//  POST                  → submit a review (auth required)
// ============================================================
session_start();
require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
setCorsHeaders();

$pdo    = getDB();
$method = $_SERVER['REQUEST_METHOD'];

// ── GET ──────────────────────────────────────────────────────
if ($method === 'GET') {
    $listingId = (int) ($_GET['listing_id'] ?? 0);
    if (!$listingId) respond(['error' => 'Missing listing_id.'], 422);

    $stmt = $pdo->prepare(
        'SELECT r.id, r.stars, r.comment, r.created_at,
                u.username AS rater_username
         FROM   reviews r
         JOIN   users   u ON u.id = r.reviewer_id
         WHERE  r.listing_id = ?
         ORDER  BY r.created_at DESC'
    );
    $stmt->execute([$listingId]);
    respond(['reviews' => $stmt->fetchAll()]);
}

// ── POST (Submit a review) ────────────────────────────────────
if ($method === 'POST') {
    $user = requireAuth();
    $body = jsonBody();

    $listingId = (int) ($body['listing_id'] ?? 0);
    $stars     = (int) ($body['stars']      ?? 0);
    $comment   = trim($body['comment']      ?? '');

    if (!$listingId || !$comment) {
        respond(['error' => 'listing_id and comment are required.'], 422);
    }
    if ($stars < 1 || $stars > 5) {
        respond(['error' => 'Stars must be between 1 and 5.'], 422);
    }

    // Prevent reviewing own listing
    $ownerCheck = $pdo->prepare('SELECT seller_id FROM listings WHERE id = ? AND is_active = 1');
    $ownerCheck->execute([$listingId]);
    $listing = $ownerCheck->fetch();
    if (!$listing) respond(['error' => 'Listing not found.'], 404);
    if ((int) $listing['seller_id'] === (int) $user['id']) {
        respond(['error' => 'You cannot review your own listing.'], 403);
    }

    // Insert (unique key prevents duplicate reviews)
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO reviews (listing_id, reviewer_id, stars, comment)
             VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([$listingId, $user['id'], $stars, $comment]);
        respond(['status' => 'created', 'review_id' => (int) $pdo->lastInsertId()], 201);

    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {   // Duplicate entry (unique key)
            respond(['error' => 'You have already reviewed this listing.'], 409);
        }
        respond(['error' => 'Could not post review. Please try again.'], 500);
    }
}

respond(['error' => 'Method not allowed.'], 405);