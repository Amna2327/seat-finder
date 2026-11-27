<?php
session_start();
$pdo = new PDO('sqlite:' . __DIR__ . '/../labs.db');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

header('Content-Type: application/json');
$sentToken = $_POST['csrf_token'] ?? '';
$storedToken = $_SESSION['csrf_token'] ?? '';

if ($storedToken === '' || !hash_equals($storedToken, $sentToken)) {
    http_response_code(403);
    echo json_encode(['error' => 'Invalid or missing security token. Refresh the page and try again.']);
    exit;
}
$labId = $_POST['lab_id'] ?? null;
$occupied = $_POST['occupied'] ?? null;

$stmt = $pdo->prepare('SELECT capacity FROM labs WHERE id = :id');
$stmt->execute([':id' => $labId]);
$lab = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$lab) {
    http_response_code(404);
    echo json_encode(['error' => 'Lab not found.']);
    exit;
}

if (!ctype_digit((string) $occupied)) {
    http_response_code(422);
    echo json_encode(['error' => 'Enter a whole number of occupied seats.']);
    exit;
}

if ((int) $occupied > $lab['capacity']) {
    http_response_code(422);
    echo json_encode(['error' => "This lab only has {$lab['capacity']} seats."]);
    exit;
}

$stmt = $pdo->prepare('UPDATE labs SET occupied = :occupied, updated_at = :updated_at WHERE id = :id');
$stmt->execute([
    ':occupied' => (int) $occupied,
    ':updated_at' => date('Y-m-d H:i:s'),
    ':id' => $labId,
]);

echo json_encode(['ok' => true]);
