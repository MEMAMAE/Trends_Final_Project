<?php
// ============================================================
//  AdNU Mart — API Helper Functions
// ============================================================

/**
 * Send a JSON response and stop execution.
 */
function respond(array $data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

/**
 * Return the current logged-in user from session,
 * or send a 401 and stop if not logged in.
 */
function requireAuth(): array {
    if (session_status() === PHP_SESSION_NONE) session_start();
    if (empty($_SESSION['user'])) {
        respond(['error' => 'Unauthorised. Please log in.'], 401);
    }
    return $_SESSION['user'];
}

/**
 * Decode the JSON body sent by the frontend fetch() call.
 */
function jsonBody(): array {
    $raw = file_get_contents('php://input');
    return json_decode($raw, true) ?? [];
}

/**
 * Allow cross-origin requests from the same origin (adjust in prod).
 */
function setCorsHeaders(): void {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit; // preflight
}