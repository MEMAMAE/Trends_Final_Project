<?php
// POST /api/auth/logout.php — destroys the session
session_start();
require_once __DIR__ . '/../../config/helpers.php';
setCorsHeaders();
session_destroy();
respond(['status' => 'logged_out']);