<?php
// ============================================================
//  POST /api/auth/login.php
//  Verifies @gbox.adnu.edu.ph email; returns user or 'new'.
// ============================================================
session_start();
require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
setCorsHeaders();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(['error' => 'Method not allowed.'], 405);
}

$body  = jsonBody();
$email = strtolower(trim($body['email'] ?? ''));

// Validate domain
if (!str_ends_with($email, '@gbox.adnu.edu.ph')) {
    respond(['error' => 'Access denied. Must be a valid @gbox.adnu.edu.ph address.'], 403);
}

$pdo  = getDB();
$stmt = $pdo->prepare('SELECT id, email, full_name, username FROM users WHERE email = ?');
$stmt->execute([$email]);
$user = $stmt->fetch();

if ($user) {
    // Existing user — start session immediately
    $_SESSION['user'] = $user;
    respond(['status' => 'existing', 'user' => $user]);
} else {
    // New user — store email in session temporarily for setup step
    $_SESSION['pending_email'] = $email;
    respond(['status' => 'new', 'email' => $email]);
}