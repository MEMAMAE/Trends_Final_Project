<?php
// ============================================================
//  AdNU Mart — Account API
//  /api/account/index.php
//
//  PUT    → update full_name and username
//  DELETE → delete account and all related data
// ============================================================
session_start();
require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
setCorsHeaders();

$pdo    = getDB();
$method = $_SERVER['REQUEST_METHOD'];
$user   = requireAuth();

// ── PUT (Update profile) ──────────────────────────────────────
if ($method === 'PUT') {
    $body     = jsonBody();
    $fullName = trim($body['full_name'] ?? '');
    $username = trim($body['username']  ?? '');

    if (!$fullName || !$username) {
        respond(['error' => 'Full name and username are required.'], 422);
    }

    if (!str_starts_with($username, '@')) {
        $username = '@' . $username;
    }

    // Check username uniqueness (exclude current user)
    $check = $pdo->prepare('SELECT id FROM users WHERE username = ? AND id != ?');
    $check->execute([$username, $user['id']]);
    if ($check->fetch()) {
        respond(['error' => 'That username is already taken.'], 409);
    }

    $pdo->beginTransaction();
    try {
        // Update user record
        $pdo->prepare('UPDATE users SET full_name = ?, username = ? WHERE id = ?')
            ->execute([$fullName, $username, $user['id']]);

        $pdo->commit();

        // Refresh session
        $_SESSION['user']['full_name'] = $fullName;
        $_SESSION['user']['username']  = $username;

        respond(['status' => 'updated', 'user' => $_SESSION['user']]);

    } catch (Exception $e) {
        $pdo->rollBack();
        respond(['error' => 'Could not update account.'], 500);
    }
}

// ── DELETE (Delete account) ───────────────────────────────────
if ($method === 'DELETE') {
    // CASCADE constraints in the DB automatically delete:
    //   listings → listing_photos, reviews written about those listings
    //   reviews written BY this user
    $stmt = $pdo->prepare('DELETE FROM users WHERE id = ?');
    $stmt->execute([$user['id']]);

    session_destroy();
    respond(['status' => 'deleted']);
}

respond(['error' => 'Method not allowed.'], 405);