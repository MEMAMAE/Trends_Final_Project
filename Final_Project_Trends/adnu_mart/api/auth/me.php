<?php
// GET /api/auth/me.php — returns the logged-in user (used on page reload)
session_start();
require_once __DIR__ . '/../../config/helpers.php';
setCorsHeaders();
if (empty($_SESSION['user'])) {
    respond(['user' => null]);
}
respond(['user' => $_SESSION['user']]);