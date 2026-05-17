<?php
// ============================================================
//  POST /api/auth/setup.php
//  Creates a new user profile after email verification.
// ============================================================
session_start();
require_once __DIR__ . '/../../config/db.php';
require_once __DIR__ . '/../../config/helpers.php';
setCorsHeaders();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(['error' => 'Method not allowed.'], 405);
}

if (empty($_SESSION['pending_email'])) {
    respond(['error' => 'No email verified. Please log in first.'], 401);
}

$body     = jsonBody();
$fullName = trim($body['full_name'] ?? '');
$username = trim($body['username'] ?? '');

if (!$fullName || !$username) {
    respond(['error' => 'Full name and username are required.'], 422);
}

// Ensure username starts with @
if (!str_starts_with($username, '@')) {
    $username = '@' . $username;
}

$email = $_SESSION['pending_email'];
$pdo   = getDB();

// Check username uniqueness
$check = $pdo->prepare('SELECT id FROM users WHERE username = ?');
$check->execute([$username]);
if ($check->fetch()) {
    respond(['error' => 'That username is already taken. Please choose another.'], 409);
}

// Insert new user
$stmt = $pdo->prepare(
    'INSERT INTO users (email, full_name, username) VALUES (?, ?, ?)'
);
$stmt->execute([$email, $fullName, $username]);
$userId = (int) $pdo->lastInsertId();

$user = [
    'id'        => $userId,
    'email'     => $email,
    'full_name' => $fullName,
    'username'  => $username,
];

// Promote session from pending to active
unset($_SESSION['pending_email']);
$_SESSION['user'] = $user;

respond(['status' => 'created', 'user' => $user], 201);